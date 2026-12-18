const { FIELDS, canonical, normalize } = require('./fieldCompare');
const labels = require('../../../Frontend/src/shared/scanFieldLabels.json');

const cues = {
  netQuantity: /\bnet\s*(?:wt|weight|qty?|quantity|contents?)\b/,
  mrp: /\bm\.?r\.?p\b|\brs\b|₹/,
  mfgDate: /\b(?:mfd|mfg|pkd|packed\s+on|manufactured\s+on|manufacturing\s+date)\b/,
  manufacturer: /\b(?:manufactured|marketed|packed|mkt\.?|mktd\.?)\s*by\b/,
  consumerCare: /\b(?:call|e-?mail|consumer\s+(?:care|services?)|customer\s+care|helpline|toll[ -]?free)\b/,
  genericName: /\b(?:generic\s+name|name of (?:the )?(?:commodity|product)|product name|proprietary food)\b/,
  countryOfOrigin: /\b(?:country of origin|made in)\b/,
};

// Compare complete tokens, so 100g cannot match 1100g or 0.100g.
const tokens = {
  netQuantity: /(?<![\w.,+-])\d+(?:\.\d+)?\s*(?:kg|gms?|g|ml|l)\b/g,
  mrp: /(?<![\w.,+-])\d+(?:\.\d{1,2})?(?!\w|[.,]\d)/g,
  mfgDate: /(?<![\w/-])(?:\d{1,2}[\s.-]*[a-z]{3}[\s.-]*(?:\d{2}|\d{4})|\d{1,2}[/-]\d{1,2}[/-](?:\d{2}|\d{4})|\d{4}[-/]\d{1,2}(?:[-/]\d{1,2})?|\d{1,2}[-/]\d{4}|[a-z]+[ -]*\d{4})(?![\w/-])/g,
};

// An exact standalone commodity term can be the whole declaration.
// Never treat a brand, ingredient list or arbitrary AI text as a generic name.
const commodity = /^(?:namkeen|bhujia|potato chips|biscuits?|cookies|wheat flour|atta|rice|oats|sugar|salt|tea|coffee|milk powder|soap|shampoo|toothpaste)$/i;

function supportedReading(name, value, quote, scan, panel) {
  const text = normalize(quote);
  if (name === 'genericName' && /^proprietary food\s*[-:]\s*/.test(text) &&
      text === normalize(value) && commodity.test(text.replace(/^proprietary food\s*[-:]\s*/, ''))) return true;
  const cue = cues[name].exec(text);
  if (!cue && name === 'genericName') return text === normalize(value) && commodity.test(text);
  if (!cue && name === 'consumerCare' && Number.isInteger(panel)) {
    // A phone-only quote needs a contact heading on the very same OCR panel.
    const page = (scan.ocrRawText || '').split(/^--- Image \d+ ---\r?$/m)[panel + 1];
    const phone = canonical(name, value);
    return !!page && /\b(?:consumer\s+(?:care|services?)|customer\s+care|helpline|toll[ -]?free)\b/i.test(page)
      && /^(?:\+?91)?[6-9]\d{9}$|^1800\d{6,7}$/.test(phone)
      && canonical(name, text) === phone;
  }
  if (!cue) return false;
  if (name === 'consumerCare') {
    const contact = /[\w.+-]+@[\w.-]+\.[a-z]{2,}|\+?\d(?:[ ()-]*\d){6,14}\b/;
    const raw = normalize(value);
    const key = canonical(name, raw);
    if (!contact.test(raw)) return false;
    if (!key) return text.includes(raw) && raw.match(contact)[0] === text.match(contact)?.[0];
    return Array.from(text.matchAll(new RegExp(contact, 'g')), m => canonical(name, m[0])).includes(key);
  }
  const key = canonical(name, value);
  if (!key) return false;
  const tail = text.slice(cue.index + cue[0].length).trim();
  if (name === 'manufacturer') {
    // Do not accept a partial company prefix or copied address as a complete name.
    return canonical(name, tail) === key && /\p{L}{2}/u.test(key);
  }
  if (!tail) return false;
  if (!tokens[name]) return (canonical(name, tail) + ' ').startsWith(key + ' ');
  // On paired stamps the first date belongs to MFD and the second to use-by.
  const stamped = name === 'mfgDate' ? tail.replace(/^(?:&|and)\s*use by\s*:?\s*(?=\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\s*&\s*\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b)/, '') : tail;
  const suffix = stamped.replace(/^(?:\.(?!\d)|[:\s])*/, '');
  const cleaned = name === 'mrp' ? suffix.replace(/^(?:rs\.?|₹|inr)\s*/, '') : suffix;
  const first = cleaned.match(tokens[name])?.[0];
  if (!first || !cleaned.startsWith(first)) return false;
  return canonical(name, first) === key;
}

function reading(field, scan) {
  const { fieldName, ruleStatus, value, aiSuggestion, evidence, source } = field;
  const review = 'needs-review';
  if (!FIELDS.includes(fieldName)) {
    return { readBy: null, effectiveStatus: ['fail', 'exempt'].includes(ruleStatus) ? ruleStatus : review };
  }
  const hasValue = typeof value === 'string' && value.trim();
  const hasSuggestion = typeof aiSuggestion === 'string' && aiSuggestion.trim();
  // Applicability is decided by the engine, independently of a reader finding text.
  const mismatch = scan.confirmations?.some(c => c.type === 'mismatch' && c.fieldName === fieldName);
  const readBy = source === 'both' ? 'both' : hasSuggestion && !hasValue && source !== 'tesseract'
    ? 'ai' : hasValue || source === 'tesseract' ? 'ocr' : null;
  const result = { readBy, mismatch: !!mismatch, effectiveStatus: review };
  // Food may be exempt from the rule but its printed company name is still readable.
  const printedMaker = fieldName === 'manufacturer' && (hasValue || hasSuggestion);
  if (ruleStatus === 'exempt' && !printedMaker) {
    return { ...result, effectiveStatus: 'exempt',
      ...(fieldName === 'countryOfOrigin' ? { reason: 'Not applicable (domestic product)' } : {}) };
  }
  if (!hasValue && !hasSuggestion) {
    return { readBy: null, effectiveStatus: review, reason: 'Not found by OCR or AI. Check the label.' };
  }
  if (mismatch) return result;
  if (ruleStatus === 'fail') return { ...result, effectiveStatus: 'fail' };
  if ((readBy === 'ocr' && aiSuggestion) || (source === 'both' && (!value || field.reviewRequired))) return result;
  // Also protect saved readings when OCR skipped the start of a company name.
  if (fieldName === 'manufacturer' && /^(?:ltd|pvt|limited|private limited|plot no|industrial area)\b/i.test((value || aiSuggestion).trim())) return result;
  // OCR-only rows have no provider quote, including after a timeout.
  if (readBy === 'ocr') {
    if ((ruleStatus !== 'pass' && !(printedMaker && ruleStatus === 'exempt' && field.confidence >= 85)) || field.reviewRequired || !hasValue) return result;
    if (fieldName === 'netQuantity' && !canonical(fieldName, value)) return result;
    return { ...result, effectiveStatus: 'pass' };
  }
  const candidate = value || aiSuggestion;
  if (typeof candidate !== 'string' || !candidate.trim() || typeof evidence?.quote !== 'string') return result;
  const panel = evidence.imageIndex;
  if (panel != null && (!Number.isInteger(panel) || panel < 0 ||
      (scan.contractImages?.length && panel >= scan.contractImages.length))) return result;
  if (readBy === 'both' && field.imageIndex != null && field.imageIndex !== panel) return result;
  if (supportedReading(fieldName, candidate, evidence.quote, scan, panel)) result.effectiveStatus = 'pass';
  return result;
}

function projectReadings(scan) {
  const fields = (scan.contractFields || scan.analysis.fields.map((field) => ({
    fieldName: field.fieldName, ruleStatus: field.ruleStatus, value: field.value ?? null,
    status: ['pass', 'fail'].includes(field.status) ? field.status : 'needs-review',
    confidence: null, box: null, imageIndex: null, ruleRef: field.ruleReference ?? null,
  }))).map((field) => ({
    source: FIELDS.includes(field.fieldName) && field.value ? 'tesseract' : null,
    aiSuggestion: null, evidence: null, reviewRequired: false,
    ...field,
    // Recover original engine evidence for contracts saved before ruleStatus.
    ruleStatus: field.ruleStatus ?? scan.analysis.fields.find((row) => row.fieldName === field.fieldName)?.status ?? null,
  })).map(field => ({ ...field, ...reading(field, scan) }));
  const statuses = FIELDS.map(name => fields.find(f => f.fieldName === name)?.effectiveStatus);
  const allDeclarationsRead = statuses.includes('pass') && statuses.every(s => s === 'pass' || s === 'exempt');
  const manualChecks = fields.filter(f => f.fieldName !== 'fontSize' && !FIELDS.includes(f.fieldName) && f.effectiveStatus === 'needs-review')
    .map(f => labels[f.fieldName] || f.fieldName);
  return { fields, signoff: { allDeclarationsRead, manualChecks } };
}

module.exports = { projectReadings };
