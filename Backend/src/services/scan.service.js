const sharp = require('sharp');
const { projectReadings } = require('./officerSignoff');
const { uploadImage } = require('../config/cloudinary');
const { Scan, Product, Violation, User, Company, Report, Rule } = require('../models');
const { ApiError, getImageDimensions } = require('../utils');
const { getPagination, paginatedResponse } = require('../utils/pagination.util');
const { createOcrSession } = require('./ocr.service');
const { extractFields } = require('./extraction.service');
const { recoverMissing, applyRecovered } = require('./ocrRecovery');
const { extractGemini } = require('./geminiExtractor');
const { FIELDS, compareField } = require('./fieldCompare');
const { runRuleEngine } = require('./ruleEngine.service');
const { updateRiskScore } = require('./riskScore.service');
const reportService = require('./report.service');
const MIN_OCR_WORDS = 20;
const MIN_OCR_CHARS = 60;

// Only prepare bytes locally during OCR. A rejected panel must never start an upload.
async function prepareUpload(buffer) {
  try {
    return await sharp(buffer).autoOrient()
      .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: 'white' }).jpeg({ quality: 85 }).toBuffer();
  } catch {
    // Defer the error until after the OCR gate, including when OCR rejects first.
    return null;
  }
}

async function uploadPanels(copies, timings) {
  const buffers = await Promise.all(copies);
  if (buffers.includes(null)) throw new ApiError(400, 'Cannot prepare label image', 'INVALID_IMAGE');
  const started = Date.now();
  const results = await Promise.all(buffers.map(buffer => uploadImage(buffer)));
  timings.cloudinaryMs = Date.now() - started;
  return results;
}

const resolveCompanyId = async (reqUser, bodyCompanyId) => {
  if (reqUser.role === 'company') {
    const user = await User.findById(reqUser.userId);
    if (!user?.companyId) throw new ApiError(403, 'Company account not linked to a company', 'FORBIDDEN');
    return user.companyId.toString();
  }
  if (reqUser.role === 'user') {
    if (bodyCompanyId) throw new ApiError(403, 'Public scans cannot be attributed to a company', 'FORBIDDEN');
    return null;
  }
  if (reqUser.role === 'inspector' && bodyCompanyId) {
    const company = await Company.findById(bodyCompanyId);
    if (!company) throw new ApiError(404, 'Company not found', 'NOT_FOUND');
    return company._id.toString();
  }
  return null;
};

const resolveMode = (role) => {
  if (role === 'inspector') return 'field-inspection';
  if (role === 'company') return 'self-check';
  return 'public-check';
};

const createScan = async (req) => {
  const started = Date.now();
  const timings = { ocrMs: [], cloudinaryMs: null, rulesAndSaveMs: null,
    geminiStatus: 'skipped', geminiMs: null, geminiErrorClass: null, geminiHttpStatus: null,
    geminiAcceptedFieldCount: 0, geminiSuggestionCount: 0 };
  const ocr = createOcrSession();
  let aiController;
  let aiStarted;
  try {
  const files = req.scanFiles || [];
  if (!files.length) throw new ApiError(400, 'At least one image is required (field: images)', 'VALIDATION_ERROR');

  const {
    productName,
    category,
    productId,
    isTobacco,
    isRestaurantFastFood,
    isImported,
    location,
  } = req.body;

  if (!productName || !category) {
    throw new ApiError(400, 'productName and category are required', 'VALIDATION_ERROR');
  }

  if (req.user.role === 'guest' && (productId || req.body.companyId)) {
    throw new ApiError(403, 'Guest scans require a new product', 'FORBIDDEN');
  }
  const companyId = await resolveCompanyId(req.user, req.body.companyId);

  let product;
  if (productId) {
    product = await Product.findById(productId);
    if (!product) throw new ApiError(404, 'Product not found', 'NOT_FOUND');
    if (req.user.role === 'company' && product.companyId?.toString() !== companyId) {
      throw new ApiError(403, 'You can only scan products owned by your company', 'FORBIDDEN');
    }
    if (companyId && product.companyId && product.companyId.toString() !== companyId) {
      throw new ApiError(409, 'Product is linked to a different company', 'PRODUCT_COMPANY_MISMATCH');
    }
  }

  const effectiveCategory = product?.category || category;
  const ocrResults = [];
  const copies = [];
  let pendingAi;
  const consent = req.body.useAi === true || req.body.useAi === 'true';
  if (consent && (!process.env.GEMINI_API_KEY?.trim() || !process.env.GEMINI_MODEL?.trim())) {
    timings.geminiStatus = 'not-configured';
    timings.geminiErrorClass = 'CONFIG';
  } else if (consent) {
    aiController = new AbortController();
    aiStarted = performance.now();
    const panels = files.map(file => ({ buffer: file.buffer, mimeType: file.mimetype }));
    // Stop the clock when extraction settles, even if OCR is still running.
    pendingAi = extractGemini(panels, { signal: aiController.signal }).then(result => {
      timings.geminiMs = Math.round(performance.now() - aiStarted);
      timings.geminiStatus = result.ok ? 'ok' : result.code === 'TIMEOUT' ? 'timeout' : 'error';
      timings.geminiErrorClass = result.errorClass;
      timings.geminiHttpStatus = result.httpStatus;
      timings.geminiAcceptedFieldCount = result.fields?.filter(field => field.value != null).length ?? 0;
      return result;
    });
  }
  // OCR is intentionally sequential: four simultaneous Tesseract workers can
  // exhaust a small hosted instance and cause a scan request to crash.
  for (const [imageIndex, file] of files.entries()) {
    const dimensions = getImageDimensions(file.buffer);
    if (!dimensions?.height) throw new ApiError(400, `Could not read dimensions for image ${imageIndex + 1}`, 'INVALID_IMAGE');
    copies.push(prepareUpload(file.buffer));
    const ocrStarted = Date.now();
    const { rawText, blocks } = await ocr.read(file.buffer);
    timings.ocrMs.push(Date.now() - ocrStarted);
    // This catches blank or unreadable images, not unrelated images containing text.
    if (blocks.length < MIN_OCR_WORDS || rawText.trim().length < MIN_OCR_CHARS) {
      throw new ApiError(422, `Image ${imageIndex + 1} (index ${imageIndex}) is unreadable; provide a clear label image`, 'UNREADABLE_OR_NON_LABEL_IMAGE');
    }
    ocrResults.push({
      rawText,
      imageIndex,
      dimensions,
      blocks: blocks.map((block) => ({ ...block, imageIndex, imageHeightPx: dimensions.height })),
    });
  }
  await ocr.close();
  const rawText = ocrResults.map((result, index) => `--- Image ${index + 1} ---\n${result.rawText}`).join('\n\n');
  // Every panel passed. Overlap network transfer with extraction and any remaining AI work.
  const readFields = async () => {
    const fields = await extractFields(ocrResults, effectiveCategory);
    const started = Date.now();
    try {
      const recovered = await recoverMissing(files, ocrResults, fields);
      applyRecovered(fields, recovered);
      timings.recoveredFields = recovered.length;
    } catch {
      // An optional enhancement failure must not discard the original reading.
      timings.recoveredFields = null;
    }
    timings.recoveryMs = Date.now() - started;
    return fields;
  };
  const [cloudResults, extracted, ai] = await Promise.all([
    uploadPanels(copies, timings), readFields(), pendingAi,
  ]);
  aiController = undefined;

  // Includes rule queries and persistence; OCR and upload are measured separately.
  const persistenceStarted = Date.now();
  if (!product) product = await Product.create({ name: productName, category, companyId });

  const analysis = await runRuleEngine({
    category: effectiveCategory,
    extracted,
    matchedBlocks: extracted.matchedBlocks,
    rawText,
    imageHeightPx: ocrResults[0].blocks[0]?.imageHeightPx || 1,
    isTobacco: isTobacco === 'true' || isTobacco === true,
    isRestaurantFastFood: isRestaurantFastFood === 'true' || isRestaurantFastFood === true,
    isImported: isImported === 'true' || isImported === true,
    categoryMismatchHint: effectiveCategory !== 'food' && /\b(ingredients|nutrition(?:al)?\s*(?:information|facts)?|fssai)\b/i.test(rawText),
  });

  // Preserve the evidence required to return the same contract on later reads.
  const contractImages = cloudResults.map((result, imageIndex) => ({
    url: result.secure_url, imageIndex, ...ocrResults[imageIndex].dimensions,
  }));
  // Exempt scans can have only a summary row. Keep any extra suggestions
  // in the contract, never in the engine analysis or violation list.
  const rows = [...analysis.fields];
  for (const suggestion of ai?.fields ?? []) {
    if (suggestion.value && !rows.some(row => row.fieldName === suggestion.fieldName)) {
      rows.push({ fieldName: suggestion.fieldName, value: extracted.fields[suggestion.fieldName] });
    }
  }
  const contractFields = rows.map((field) => {
    const block = extracted.matchedBlocks[field.fieldName];
    const ocr = { value: extracted.fields[field.fieldName], imageIndex: block?.imageIndex };
    const suggestion = ai?.fields?.find(row => row.fieldName === field.fieldName);
    const advisory = compareField(field.fieldName, ocr, suggestion, files.length);
    const status = ['pass', 'fail'].includes(field.status) ? field.status : 'needs-review';
    return {
      fieldName: field.fieldName, value: field.value ?? null, ruleStatus: field.status ?? null,
      status: advisory.reviewRequired ? 'needs-review' : status,
      source: advisory.source, aiSuggestion: advisory.aiSuggestion,
      evidence: advisory.evidence, reviewRequired: advisory.reviewRequired,
      confidence: block ? extracted.fieldConfidence[field.fieldName] : null,
      box: block ? { x: block.x, y: block.y, width: block.width, height: block.height } : null,
      imageIndex: block?.imageIndex ?? null, ruleRef: field.ruleReference ?? null,
    };
  });

  timings.geminiSuggestionCount = contractFields.filter(field => field.aiSuggestion != null).length;
  const scan = await Scan.create({
    ...(req.user.guestDigest && { guestDigest: req.user.guestDigest }),
    scannedBy: req.user.userId,
    scannerRole: req.user.role,
    companyId,
    productId: product._id,
    imageUrls: cloudResults.map((result) => result.secure_url),
    contractImages,
    contractFields,
    geminiStatus: timings.geminiStatus,
    reviewRequired: contractFields.some(field => field.reviewRequired),
    ocrRawText: rawText,
    extractedFields: {
      manufacturer: extracted.fields.manufacturer,
      mrp: extracted.fields.mrp,
      netQuantity: extracted.fields.netQuantity,
      mfgDate: extracted.fields.mfgDate,
      genericName: extracted.fields.genericName,
      consumerCare: extracted.fields.consumerCare,
      countryOfOrigin: extracted.fields.countryOfOrigin,
    },
    supplementaryMetadata: extracted.supplementaryMetadata,
    mode: resolveMode(req.user.role),
    location: parseLocation(location),
    overallStatus: analysis.overallStatus,
    analysis: {
      fields: analysis.fields,
      estimatedValues: analysis.estimatedValues,
      exemptionsApplied: analysis.exemptionsApplied,
    },
  });

  const violations = [];
  for (const field of analysis.fields.filter((f) => f.status === 'fail')) {
    let rule = await Rule.findOne({ ruleNumber: field.ruleReference, fieldName: field.fieldName, isActive: true });
    if (!rule) rule = await Rule.findOne({ fieldName: field.fieldName, isActive: true });
    if (!rule) rule = await Rule.findOne({ isActive: true });
    if (!rule) {
      rule = await Rule.create({
        ruleNumber: field.ruleReference || 'General',
        description: field.reason,
        fieldName: field.fieldName,
        category: 'all',
        validationType: 'presence',
        isActive: true,
      });
    }
    const v = await Violation.create({
      scanId: scan._id,
      companyId,
      ruleId: rule._id,
      fieldName: field.fieldName,
      reason: field.reason,
      severity: ['mrp', 'netQuantity', 'manufacturer'].includes(field.fieldName) ? 'major' : 'minor',
    });
    violations.push(v);
  }

  if (companyId) await updateRiskScore(companyId, analysis.overallStatus, violations);

  // Product summary must preserve uncertainty; `needs-review` is not a
  // confirmed violation and must never be collapsed into non-compliant.
  product.lastScanStatus = scan.overallStatus;
  product.lastScannedAt = new Date();
  product.scanCount += 1;
  await product.save();
  timings.rulesAndSaveMs = Date.now() - persistenceStarted;

  if (req.user.role === 'guest') {
    req.saveGuestCookie(scan._id);
    return guestResult(scan, product);
  }
  return { ...toContract(scan, req.user), scan, analysis, violations, product };
  } finally {
    // Stop preparation or fetch if the OCR gate or another scan stage failed.
    aiController?.abort();
    await ocr.close();
    if (aiController && timings.geminiMs === null) {
      // The scan stopped before Gemini settled. Do not wait for cancellation.
      timings.geminiStatus = 'error';
      timings.geminiErrorClass = 'ABORTED';
      timings.geminiMs = Math.round(performance.now() - aiStarted);
    }
    console.info('[scan timing]', JSON.stringify({ ...timings, totalMs: Date.now() - started }));
  }
};

const isOwner = (scan, user) => Boolean(scan.scannedBy) && String(scan.scannedBy) === String(user.userId);

const toContract = (scan, user) => ({
  isOwner: isOwner(scan, user),
  confirmations: scan.confirmations ?? [],
  scanId: scan._id.toString(), isLabel: null,
  // Historical scans predate the gate, so readability cannot be asserted.
  unreadable: scan.contractImages ? false : null,
  overallStatus: scan.overallStatus,
  reviewRequired: scan.reviewRequired ?? false,
  images: scan.contractImages || scan.imageUrls.map((url, imageIndex) => ({ url, imageIndex, width: null, height: null })),
  ...projectReadings(scan),
});

function guestResult(scan, product) {
  return { ...toContract(scan, {}), product: { name: product.name, category: product.category },
    scan: { geminiStatus: scan.geminiStatus, analysis: scan.analysis, productId: product._id } };
}

async function getGuestScan(filter) {
  const scan = filter && await Scan.findOne(filter).populate('productId', 'name category');
  if (!scan) throw new ApiError(403, 'Guest result expired. Please scan again.', 'GUEST_EXPIRED');
  return guestResult(scan, scan.productId);
}

const buildScanFilter = (user) => {
  if (user.role === 'admin') return { scannerRole: { $ne: 'guest' } };
  if (user.role === 'inspector') return { scannedBy: user.userId };
  if (user.role === 'company') return user.companyId ? { companyId: user.companyId } : { _id: null };
  return { scannedBy: user.userId };
};

const getScans = async (user, query) => {
  const { page, limit, skip } = getPagination(query);
  const filter = buildScanFilter(user);
  const [data, totalCount] = await Promise.all([
    Scan.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('productId', 'name category'),
    Scan.countDocuments(filter),
  ]);
  return paginatedResponse(data, totalCount, page, limit);
};

const getScanById = async (user, scanId) => {
  const scan = await Scan.findById(scanId).populate('productId', 'name category');
  if (!scan) throw new ApiError(404, 'Scan not found', 'NOT_FOUND');

  if (scan.scannerRole === 'guest') throw new ApiError(403, 'Guest access required', 'FORBIDDEN');
  if (['user', 'inspector'].includes(user.role) && !isOwner(scan, user)) {
    throw new ApiError(403, 'Forbidden', 'FORBIDDEN');
  }
  if (user.role === 'company' && (!user.companyId || scan.companyId?.toString() !== user.companyId)) {
    throw new ApiError(403, 'Forbidden', 'FORBIDDEN');
  }

  const violations = await Violation.find({ scanId: scan._id });
  return { ...toContract(scan, user), scan, violations };
};

const recordFeedback = async (user, scanId, body, type) => {
  const fieldName = body?.fieldName;
  if (!/^[a-f\d]{24}$/i.test(scanId) || !FIELDS.includes(fieldName) || Object.keys(body).length !== 1) {
    throw new ApiError(400, 'Supply only a declaration field name', 'VALIDATION_ERROR');
  }
  const scan = await Scan.findById(scanId);
  if (!scan) throw new ApiError(404, 'Scan not found', 'NOT_FOUND');
  if (!isOwner(scan, user)) throw new ApiError(403, 'Only the scan owner can report a reading', 'FORBIDDEN');

  const field = projectReadings(scan).fields.find(row => row.fieldName === fieldName);
  const mismatch = type === 'mismatch';
  const value = field?.aiSuggestion || (mismatch ? field?.value : null);
  const quote = field?.evidence?.quote;
  if (typeof value !== 'string' || !value.trim() || (!mismatch && (typeof quote !== 'string' || !quote.trim()))) {
    throw new ApiError(409, 'No stored suggestion with a quote for this field', 'NO_SUGGESTION');
  }
  // Only append evidence. The predicate makes repeat submissions a no-op.
  await Scan.updateOne(
    { _id: scanId, scannedBy: user.userId, confirmations: { $not: { $elemMatch: {
      fieldName, type: mismatch ? 'mismatch' : { $ne: 'mismatch' },
    } } } },
    { $push: { confirmations: { type, fieldName, confirmedBy: user.userId, confirmedAt: new Date(), value, quote } } },
    { runValidators: true }
  );
  return getScanById(user, scanId);
};

const confirmSuggestion = (user, id, body) => recordFeedback(user, id, body, 'confirm');
const reportMismatch = (user, id, body) => recordFeedback(user, id, body, 'mismatch');

const getScanReport = async (user, scanId, format = 'pdf') => {
  const { scan } = await getScanById(user, scanId);
  const violations = await Violation.find({ scanId: scan._id });

  const filter = { scanId: scan._id, format, templateVersion: 7 };
  if (scan.confirmations?.length) {
    // Acknowledged reports have viewer-specific wording. Ignore older exports.
    filter.generatedBy = user.userId;
    filter.generatedAt = { $gt: scan.confirmations.at(-1).confirmedAt };
  }
  const existing = await Report.findOne(filter).sort({ generatedAt: -1 });
  if (existing) return existing;

  const report =
    format === 'docx'
      ? await reportService.generateDocx(scan, violations, user.userId)
      : await reportService.generatePdf(scan, violations, user.userId);

  return report;
};

const parseLocation = (location) => {
  if (!location) return undefined;
  if (typeof location === 'object') return location;
  try {
    const parsed = JSON.parse(location);
    if (typeof parsed?.lat !== 'number' || typeof parsed?.lng !== 'number') throw new Error('invalid coordinates');
    return parsed;
  } catch {
    throw new ApiError(400, 'location must be JSON with numeric lat and lng', 'VALIDATION_ERROR');
  }
};

module.exports = { getGuestScan, createScan, getScans, getScanById, getScanReport, confirmSuggestion, reportMismatch };
