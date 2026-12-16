// Standalone process. Replace all external services before loading the scan service.
const sharp = require('sharp');
const { mock: testMock } = require('node:test');
let originals, uploaded, ocrCount, saves, releaseExtraction, aiInputs;
const assert = require('node:assert/strict');
const { ObjectId } = require('mongoose').Types;
const Scan = require('../src/models/scan.model');
const { scanSchema } = require('../src/validators/resource.validator');
const { FIELDS } = require('../src/services/fieldCompare');

function mock(path, exports) {
  const id = require.resolve(path);
  require.cache[id] = { id, loaded: true, exports };
}

const user = { role: 'user', userId: new ObjectId().toString() };
const productId = new ObjectId();
let stored, input, calls, uploads, signal, scenario;
// Mock timings are not measurements of real OCR or provider performance.
let timing;
console.info = (label, data) => {
  if (label === '[scan timing]') timing = JSON.parse(data);
};
function checkTiming(expected) {
  assert.equal(timing?.geminiStatus, expected);
  if (['skipped', 'not-configured'].includes(expected)) assert.equal(timing.geminiMs, null);
  else assert(Number.isInteger(timing.geminiMs) && timing.geminiMs >= 0);
}
function checkDiagnostics(errorClass, httpStatus = null, accepted = 0, suggestions = 0) {
  assert.deepEqual([timing.geminiErrorClass, timing.geminiHttpStatus,
    timing.geminiAcceptedFieldCount, timing.geminiSuggestionCount],
  [errorClass, httpStatus, accepted, suggestions]);
}
mock('../src/models', {
  Scan: {
    async create(data) {
      const doc = new Scan(data);
      await doc.validate();
      stored = doc.toObject();
      return doc;
    },
    findById: () => ({ populate: () => Scan.hydrate(stored) }),
  },
  Product: { create() { saves++; return { _id: productId, scanCount: 0, save() {} }; } },
  Violation: { find: () => [] },
});
mock('../src/config/cloudinary', { uploadImage(buffer) {
  assert.equal(ocrCount, originals.length);
  assert.equal(saves, 0);
  uploaded.push(buffer);
  uploads++;
  releaseExtraction?.();
  return { secure_url: null };
} });
mock('../src/services/report.service', {});
mock('../src/services/riskScore.service', {});
mock('../src/utils', {
  getImageDimensions: () => ({ width: 100, height: 100 }),
  ApiError: class extends Error {
    constructor(statusCode, message, code) { super(message); Object.assign(this, { statusCode, code }); }
  },
});
mock('../src/services/ocr.service', { createOcrSession: () => ({ close() {}, read(buffer) {
  assert.equal(buffer, originals[ocrCount++]);
  assert.equal(uploads, 0);
  if (scenario.started) assert.equal(calls, 1);
  return scenario.blank || scenario.rejectLast && ocrCount === originals.length ? { rawText: '', blocks: [] } :
    { rawText: 'label '.repeat(20), blocks: Array(20).fill({}) };
} }) });
mock('../src/services/extraction.service', { async extractFields() {
  if (scenario.overlap) {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Upload waited for extraction')), 3000);
      releaseExtraction = () => { clearTimeout(timer); resolve(); };
    });
  }
  return {
    fields: { netQuantity: '94g', mrp: null },
    matchedBlocks: { netQuantity: { imageIndex: 0, x: 1, y: 2, width: 3, height: 4 } },
    fieldConfidence: { netQuantity: 90 },
  };
} });
mock('../src/services/ruleEngine.service', { runRuleEngine(args) {
  input = structuredClone(args);
  return { overallStatus: 'needs-review', exemptionsApplied: [], estimatedValues: [], fields: [
    { fieldName: 'netQuantity', value: args.extracted.fields.netQuantity, status: 'pass' },
    { fieldName: 'mrp', value: null, status: 'needs-review' },
    { fieldName: 'fontSize', value: null, status: 'needs-review' },
  ] };
} });

// Mock fetch itself so the HTTP status handling runs without any network access.
let panelLabels;
global.fetch = async (_, args) => {
  calls++;
  signal = args.signal;
  aiInputs = JSON.parse(args.body).contents[0].parts.filter(p => p.inlineData)
    .map(p => Buffer.from(p.inlineData.data, 'base64'));
  panelLabels = JSON.parse(args.body).contents[0].parts.slice(1).filter(p => p.text).map(p => p.text);
  const text = await scenario.reply();
  const status = scenario.httpStatus ?? 200;
  return { status, ok: status === 200, json: async () => ({
    candidates: [{ content: { parts: [{ text }] } }],
  }) };
};
const { createScan, getScanById } = require('../src/services/scan.service');
function answer(values, index = 0) {
  return JSON.stringify({ fields: FIELDS.map(fieldName => ({
    fieldName, value: values[fieldName] ?? null,
    quote: values[fieldName] ? 'Label: ' + values[fieldName] : null,
    imageIndex: values[fieldName] ? index : null,
  })) });
}

async function run(options = {}) {
  timing = undefined;
  scenario = options;
  calls = uploads = ocrCount = saves = 0;
  uploaded = [];
  releaseExtraction = aiInputs = undefined;
  stored = signal = input = undefined;
  // Synthetic process-local configuration only. No .env loading.
  Object.assign(process.env, {
    GEMINI_API_KEY: options.noKey ? '' : 'mock', GEMINI_MODEL: options.noModel ? '' : 'mock',
    GEMINI_MAX_EDGE: options.edge ?? '0', GEMINI_TIMEOUT_MS: '30',
  });
  const { error, value } = scanSchema.validate({ productName: 'Sample', category: 'other', useAi: options.useAi });
  assert.ifError(error);
  assert.equal(value.useAi, options.useAi === 'true');
  const scanFiles = originals.map(buffer => ({ buffer, mimetype: 'image/png' }));
  const post = await createScan({ user, body: value, scanFiles });
  const get = await getScanById(user, post.scanId);
  assert.equal(post.isOwner, true);
  assert.equal(post.scan.geminiStatus, timing.geminiStatus);
  assert.equal(stored.geminiStatus, timing.geminiStatus);
  assert.equal(get.scan.geminiStatus, timing.geminiStatus);
  assert.deepEqual(Object.keys(stored).filter(key => key.startsWith('gemini')), ['geminiStatus']);
  assert.deepEqual(Array.from(post.confirmations), []);
  for (const key of ['fields', 'reviewRequired', 'overallStatus', 'scanId', 'images', 'isOwner', 'confirmations']) {
    assert.deepEqual(get[key], post[key]);
  }
  assert.equal(calls, options.reply ? 1 : 0);
  return { input, analysis: post.analysis, fields: post.fields, reviewRequired: post.reviewRequired,
    overallStatus: post.overallStatus, violations: post.violations, extractedFields: stored.extractedFields };
}

async function main() {
  const png = (width, height) => sharp({ create: { width, height, channels: 3, background: 'white' } }).png().toBuffer();
  originals = [await png(2000, 1000), await png(80, 120)];
  const baseline = await run({ overlap: true });
  for (const [index, [width, height]] of [[1600, 800], [80, 120]].entries()) {
    const meta = await sharp(uploaded[index]).metadata();
    assert.deepEqual([meta.format, meta.width, meta.height], ['jpeg', width, height]);
    const expected = await sharp(originals[index]).resize(width, height).jpeg({ quality: 85 }).toBuffer();
    assert.deepEqual(uploaded[index], expected);
  }
  console.log('PASS: JPEG 85, 1600px cap, no enlargement, upload overlaps extraction after both gates');
  const storedBaseline = structuredClone(stored.contractFields);
  assert(!('effectiveStatus' in storedBaseline[0]));
  assert.equal(baseline.fields[0].effectiveStatus, 'pass');
  assert.equal(baseline.fields[1].reason, 'Not found by OCR or AI. Check the label.');
  assert.equal(baseline.fields[1].effectiveStatus, 'needs-review');
  checkTiming('skipped');
  checkDiagnostics(null);
  assert.deepEqual(baseline.input.extracted.fields, { netQuantity: '94g', mrp: null });
  assert.deepEqual(baseline.fields.map(row => [row.value, row.status, row.source]), [
    ['94g', 'pass', 'tesseract'], [null, 'needs-review', null], [null, 'needs-review', null],
  ]);
  assert.equal(baseline.reviewRequired, false);
  const consent = { useAi: 'true', started: true };
  for (const options of [{ useAi: 'false' }, { useAi: 'true', noKey: true }, { useAi: 'true', noModel: true }]) {
    assert.deepEqual(await run(options), baseline);
    checkTiming(options.useAi === 'false' ? 'skipped' : 'not-configured');
    checkDiagnostics(options.useAi === 'false' ? null : 'CONFIG');
  }
  assert.deepEqual(await run({ ...consent, reply: () => { throw Error(); } }), baseline);
  checkTiming('error');
  checkDiagnostics('NETWORK_ERROR');
  assert.deepEqual(await run({ useAi: 'true', edge: '-1' }), baseline);
  checkDiagnostics('CONFIG');
  // Simulate only Gemini's PNG conversion failing. Cloudinary still receives valid JPEGs.
  const preparationFailure = testMock.method(sharp.prototype, 'metadata', () => { throw new Error(); });
  try { assert.deepEqual(await run({ useAi: 'true', edge: '8' }), baseline); }
  finally { preparationFailure.mock.restore(); }
  checkDiagnostics('IMAGE_ERROR');
  assert.deepEqual(await run({ ...consent, httpStatus: 429, reply: () => '' }), baseline);
  checkDiagnostics('HTTP_ERROR', 429);
  assert.deepEqual(await run({ ...consent, reply: () => '{' }), baseline);
  checkDiagnostics('PARSE_ERROR', 200);
  const invalid = answer({ mrp: '85.00' }).replace('Label: 85.00', 'Price unavailable');
  assert.deepEqual(await run({ ...consent, reply: () => invalid }), baseline);
  checkDiagnostics(null, 200);
  console.log('PASS: no consent, missing key/model and provider failure match OCR fixture');

  const agree = await run({ ...consent, reply: () => answer({ netQuantity: '0.094 kg' }) });
  checkTiming('ok');
  checkDiagnostics(null, 200, 1, 0);
  assert.deepEqual(aiInputs, originals);
  assert.deepEqual(panelLabels, ['Panel 0', 'Panel 1']);
  assert.equal(agree.fields[0].source, 'both');
  assert.equal(agree.reviewRequired, false);
  const different = await run({ ...consent, reply: () => answer({ netQuantity: '949g', mrp: '85.00', manufacturer: 'Example' }) });
  const [qty, mrp, font, extra] = different.fields;
  checkDiagnostics(null, 200, 3, 3);
  assert.deepEqual([qty.value, qty.aiSuggestion, qty.status, qty.ruleStatus, qty.source],
    ['94g', '949g', 'needs-review', 'pass', 'tesseract']);
  assert.deepEqual([mrp.value, mrp.aiSuggestion, mrp.source, mrp.status, mrp.reviewRequired],
    [null, '85.00', 'gemini', 'needs-review', true]);
  assert.deepEqual(mrp.evidence, { quote: 'Label: 85.00', imageIndex: 0 });
  assert.equal(extra.ruleStatus, null);
  assert.deepEqual(font, baseline.fields[2]);
  assert.equal(different.reviewRequired, true);
  for (const key of ['input', 'analysis', 'overallStatus', 'violations', 'extractedFields']) {
    assert.deepEqual(different[key], baseline[key]);
  }
  const other = await run({ ...consent, reply: () => answer({ netQuantity: '94g' }, 1) });
  assert.equal(other.fields[0].reviewRequired, true);
  console.log('PASS: one concurrent request, agreement, disagreement, panel mismatch, advisory-only MRP and POST/GET persistence');

  let finish;
  const slow = { ...consent, reply: () => new Promise(resolve => { finish = resolve; }) };
  const timedOut = await run(slow);
  assert.deepEqual(timedOut, baseline);
  assert.equal(timedOut.fields[0].readBy, 'ocr');
  assert.equal(timedOut.fields[0].effectiveStatus, 'pass');
  assert.equal(timedOut.fields[0].evidence, null);
  checkTiming('timeout');
  console.log('PASS: Gemini timeout keeps OCR 94g pass without a quote, missing MRP needs review');
  checkDiagnostics('TIMEOUT');
  assert.equal(signal.aborted, true);
  finish(answer({ mrp: '85.00' }));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(stored.contractFields, storedBaseline);
  await assert.rejects(run({ ...slow, blank: true }), { statusCode: 422, code: 'UNREADABLE_OR_NON_LABEL_IMAGE' });
  checkTiming('error');
  checkDiagnostics('ABORTED');
  console.log('PASS: CONFIG, IMAGE_ERROR, NETWORK_ERROR, HTTP_ERROR (429), PARSE_ERROR (200), TIMEOUT, ABORTED');
  console.log('PASS: accepted/suggested counts for rejected quote (0/0), agreement (1/0), suggestions (3/3)');
  console.log('PASS: geminiStatus skipped, not-configured, ok, timeout, error and geminiMs');
  assert.equal(signal.aborted, true);
  assert.equal(uploads, 0);
  assert.equal(stored, undefined);
  console.log('PASS: timeout, late reply ignored, OCR rejection aborts before upload/save');

  await assert.rejects(run({ rejectLast: true }), { statusCode: 422 });
  assert.equal(uploads, 0);
  assert.equal(saves, 0);
  assert.equal(stored, undefined);
  console.log('PASS: original OCR and Gemini inputs, last panel rejection blocks every upload and write');
  await run();
  delete stored.contractFields;
  delete stored.reviewRequired;
  delete stored.geminiStatus;
  const legacy = await getScanById(user, stored._id);
  assert.equal(legacy.scan.geminiStatus, undefined);
  console.log('PASS: status only persisted across POST and GET, absent on legacy scans');
  assert.equal(legacy.reviewRequired, false);
  assert.equal(legacy.fields[0].source, 'tesseract');
  assert.equal(legacy.fields[0].ruleStatus, 'pass');
  assert.equal(legacy.fields[1].source, null);
  assert.equal(legacy.fields[1].aiSuggestion, null);
  console.log('PASS: legacy row');
}
main().catch(error => {
  console.error('Offline pipeline check failed', error.name, error.stack.match(/verifyGeminiPipeline\.js:\d+/)?.[0]);
  process.exitCode = 1;
});
