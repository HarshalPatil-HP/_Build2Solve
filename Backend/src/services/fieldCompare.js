const FIELDS = ['netQuantity', 'mrp', 'mfgDate', 'manufacturer', 'genericName', 'consumerCare', 'countryOfOrigin'];
const normalize = text => text.normalize('NFKC').trim().toLowerCase();

// Scale decimal strings as integers, avoiding floating-point rounding.
function decimal(text, power) {
  const [whole, fraction = ''] = text.split('.');
  const digits = BigInt(whole + fraction + '0'.repeat(power)).toString();
  return digits === '0' ? '0' : digits.replace(/0+$/, '') + ':' +
    (digits.length - digits.replace(/0+$/, '').length - fraction.length);
}

function canonical(field, input) {
  if (typeof input !== 'string' || !input.trim()) return null;
  const text = normalize(input);
  if (field === 'netQuantity') {
    const m = text.match(/^(\d+(?:\.\d+)?)\s*(kg|g|gm|gms|ml|l)$/);
    if (!m || Number(m[1]) === 0) return null;
    return (/^(ml|l)$/.test(m[2]) ? 'volume:' : 'mass:') + decimal(m[1], ['kg', 'l'].includes(m[2]) ? 3 : 0);
  }
  if (field === 'mrp') {
    // A bare MRP amount uses the application's INR context.
    const m = text.match(/^(?:m\.?r\.?p\.?\s*[:=-]?\s*)?(?:(?:rs\.?|inr|₹)\s*)?(\d+(?:\.\d{1,2})?)(?:\s*\/-)?$/);
    return m ? decimal(m[1], 0) : null;
  }
  if (field === 'mfgDate') {
    // Keep the printed year length. A compact date must still be a real day.
    const compact = text.match(/^(\d{1,2})[\s.-]*([a-z]{3})[\s.-]*(\d{2}|\d{4})$/);
    if (compact) {
      const month = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(compact[2]) + 1;
      return month ? canonical(field, compact[1] + '/' + month + '/' + compact[3]) : null;
    }
    // Day-first pack stamps. Keep a short year distinct from a four-digit year.
    const stamp = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4})$/);
    if (stamp) {
      const [, day, month, year] = stamp;
      const calendarYear = year.length === 2 ? 2000 + Number(year) : Number(year);
      if (!calendarYear || +month < 1 || +month > 12 || +day < 1 ||
          +day > new Date(Date.UTC(calendarYear, +month, 0)).getUTCDate()) return null;
      return [year, +month, +day].join('-');
    }
    const m = text.match(/^(\d{4})[-/](\d{1,2})(?:[-/](\d{1,2}))?$/);
    const monthYear = text.match(/^(\d{1,2})[-/](\d{4})$/);
    const named = text.match(/^(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[ -]*(\d{4})$/);
    const year = Number(m?.[1] || monthYear?.[2] || named?.[2]);
    const month = named ? 1 + 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(named[1].slice(0,3)) : Number(m?.[2] || monthYear?.[1]);
    if (!year || month < 1 || month > 12) return null;
    const day = m?.[3];
    if (day && (+day < 1 || +day > new Date(Date.UTC(year, month, 0)).getUTCDate())) return null;
    return [year, month, day ? +day : 'month'].join('-');
  }
  if (field === 'consumerCare') {
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return text;
    if (/^\+?[\d ()-]+$/.test(text)) return text.replace(/[ ()-]/g, '');
    return null;
  }
  return FIELDS.includes(field) ? text.replace(/[\s\p{P}]+/gu, ' ').trim() : null;
}

function supported(row, panels) {
  if (!row || typeof row.value !== 'string' || !row.value.trim() || typeof row.quote !== 'string' ||
      !Number.isInteger(row.imageIndex) || row.imageIndex < 0 || row.imageIndex >= panels) return false;
  const literal = row.value.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('(?<![\\p{L}\\p{N}.])' + literal + '(?![\\p{L}\\p{N}]|\\.\\d)', 'u').test(row.quote);
}

function compareField(fieldName, ocr, ai, panelCount) {
  const value = ocr?.value ?? null;
  const result = { value, source: value ? 'tesseract' : null, aiSuggestion: null, evidence: null, reviewRequired: false };
  if (ai?.fieldName !== fieldName || !supported(ai, panelCount)) return result;
  result.evidence = { quote: ai.quote, imageIndex: ai.imageIndex };
  const key = canonical(fieldName, value);
  if (key && ocr?.imageIndex === ai.imageIndex && key === canonical(fieldName, ai.value)) {
    return { ...result, source: 'both' };
  }
  return { ...result, source: value ? 'tesseract' : 'gemini', aiSuggestion: ai.value, reviewRequired: true, status: 'needs-review' };
}
module.exports = { FIELDS, compareField, supported, canonical, normalize };
