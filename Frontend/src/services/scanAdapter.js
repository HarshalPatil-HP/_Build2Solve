// Normalize API responses in one place. Unknown evidence must never pass.
export function normalizeFieldStatus(status) {
  return status === 'pass' || status === 'fail' ? status : 'needs-review';
}
// Display original rule evidence; never promote a missing rule status to pass.
export function fieldDisplayStatus(ruleStatus) {
  return ruleStatus === 'exempt' ? 'exempt' : normalizeFieldStatus(ruleStatus);
}
export function normalizeOverallStatus(status) {
  const value = typeof status === 'string' ? status.replaceAll('_', '-') : '';
  if (value === 'compliant' || value === 'pass') return 'compliant';
  if (value === 'non-compliant' || value === 'fail') return 'non-compliant';
  return 'needs-review';
}
export function adaptScanResponse(response) {
  const data = response?.data ?? response ?? {};
  const legacy = data.scan ?? data;
  const confirmations = data.confirmations ?? legacy.confirmations ?? [];
  const legacyFields = Array.isArray(legacy.analysis?.fields) ? legacy.analysis.fields : [];
  const rows = Array.isArray(data.fields) ? data.fields : legacy.contractFields ?? legacyFields;
  const fields = rows.map(field => {
    const aiSuggestion = field.aiSuggestion || null;
    const reviewRequired = field.reviewRequired === true || Boolean(aiSuggestion);
    return {
      ...field, value: field.value ?? null, aiSuggestion, reviewRequired,
      mismatch: field.mismatch || confirmations.some(entry => entry.type === 'mismatch' && entry.fieldName === field.fieldName),
      confirmed: confirmations.some(entry => entry.type !== 'mismatch' && entry.fieldName === field.fieldName),
      evidence: field.evidence ?? null,
      status: reviewRequired ? 'needs-review' : normalizeFieldStatus(field.status),
      ruleStatus: field.ruleStatus ?? null,
      ruleRef: field.ruleRef ?? field.ruleReference ?? null,
      reason: field.reason ?? legacyFields.find(row => row.fieldName === field.fieldName)?.reason ?? null,
    };
  });
  return {
    scanId: data.scanId ?? legacy._id ?? legacy.id ?? null,
    signoff: data.signoff,
    geminiStatus: legacy.geminiStatus ?? data.geminiStatus,
    isOwner: data.isOwner === true,
    overallStatus: normalizeOverallStatus(data.overallStatus ?? legacy.overallStatus),
    productName: data.product?.name ?? legacy.productId?.name ?? legacy.productName,
    category: data.product?.category ?? legacy.productId?.category ?? legacy.category ?? null,
    images: (Array.isArray(data.images) ? data.images : legacy.imageUrls ?? [])
      .map((image, imageIndex) => typeof image === 'string' ? { url: image, imageIndex } : image),
    fields,
    reviewRequired: data.reviewRequired === true || legacy.reviewRequired === true ||
      fields.some(field => field.reviewRequired),
    estimatedValues: legacy.analysis?.estimatedValues ?? data.estimatedValues ?? [],
    supplementaryMetadata: legacy.supplementaryMetadata ?? data.supplementaryMetadata ?? {},
    violations: data.violations ?? [],
  };
}
export function getScanField(fields, fieldName) {
  const field = fields.find(row => row.fieldName === fieldName);
  return { fieldName, value: null, ruleRef: null, ...field, status: normalizeFieldStatus(field?.status) };
}
// Only parse the backend's known font format; never infer millimetres from pixels.
export function getFontMeasurement(field) {
  const match = typeof field?.value === 'string'
    ? field.value.match(/^(\d+(?:\.\d+)?)mm \(min (\d+(?:\.\d+)?)mm\)$/) : null;
  return match ? { measuredMm: Number(match[1]), reqMinMm: Number(match[2]) }
    : { measuredMm: null, reqMinMm: null };
}
export function scanErrorMessage(error) {
  return error?.code === 'UNREADABLE_OR_NON_LABEL_IMAGE'
    ? 'Not enough readable text was found. Upload a clear, well-lit photo of the label and try again.'
    : error?.message || 'Scan failed. Please check your connection and try again.';
}

// Use the engine's origin exemption. Missing legacy metadata does not prove domestic origin.
export function groupDeclarations(fields) {
  const names = ['genericName', 'netQuantity', 'mrp', 'mfgDate', 'manufacturer', 'consumerCare', 'countryOfOrigin'];
  const read = [], missing = [], checking = [];
  let count = 0;
  for (const name of names) {
    const field = getScanField(fields, name);
    const exempt = field.ruleStatus === 'exempt' || field.effectiveStatus === 'exempt';
    const domestic = name === 'countryOfOrigin' && exempt;
    const hasValue = Boolean(field.value || field.aiSuggestion);
    const status = exempt ? 'exempt' : field.mismatch || !hasValue ? 'needs-review'
      : field.effectiveStatus || (field.reviewRequired ? 'needs-review' : fieldDisplayStatus(field.ruleStatus));
    const row = { ...field, domestic, displayStatus: status };
    if (exempt || status === 'pass') {
      read.push(row);
      if (!domestic && hasValue && !field.mismatch) count++;
    } else if (!hasValue && !field.mismatch) missing.push(row);
    else checking.push(row);
  }
  return { read, missing, checking, count, attention: missing.length + checking.length };
}
