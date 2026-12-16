import assert from 'node:assert/strict';
import { groupDeclarations, fieldDisplayStatus } from '../src/services/scanAdapter.js';
import { adaptScanResponse, getScanField, getFontMeasurement, normalizeFieldStatus, scanErrorMessage } from '../src/services/scanAdapter.js';

for (const status of [undefined, null, '', 'unknown', 'exempt', 'warning', 'needs_review']) {
  assert.equal(normalizeFieldStatus(status), 'needs-review');
}
const scan = adaptScanResponse({ data: {
  scanId: 'sample-id', overallStatus: 'non_compliant',
  fields: [{ fieldName: 'mrp', value: 'Rs 50', status: 'fail', ruleRef: 'Rule 6' },
    { fieldName: 'genericName', value: 'Soap' }],
  scan: { analysis: { fields: [{ fieldName: 'mrp', status: 'pass' }] } },
} });
assert.equal(scan.scanId, 'sample-id');
assert.equal(scan.overallStatus, 'non-compliant');
assert.equal(getScanField(scan.fields, 'mrp').status, 'fail');
assert.equal(getScanField(scan.fields, 'genericName').status, 'needs-review');
assert.equal(getScanField(scan.fields, 'netQuantity').status, 'needs-review');
assert.deepEqual(getFontMeasurement({ value: null }), { measuredMm: null, reqMinMm: null });
assert.deepEqual(getFontMeasurement({ value: '1.25mm (min 1.5mm)' }), { measuredMm: 1.25, reqMinMm: 1.5 });
assert.match(scanErrorMessage({ code: 'UNREADABLE_OR_NON_LABEL_IMAGE' }), /clear, well-lit/);
console.log('PASS: unknown/missing statuses need review; contract ID, fields, font and 422 mapping');
for (const [ruleStatus, expected] of [
  ['exempt', 'exempt'], ['warning', 'needs-review'],
  ['requires-visual-verification', 'needs-review'], ['unknown', 'needs-review'],
  [undefined, 'needs-review'], [null, 'needs-review'], ['pass', 'pass'], ['fail', 'fail'],
]) {
  const field = adaptScanResponse({ fields: [{ fieldName: 'manufacturer',
    status: 'pass', ruleStatus, reason: 'Engine reason' }] }).fields[0];
  assert.equal(fieldDisplayStatus(field.ruleStatus), expected);
  assert.equal(field.reason, 'Engine reason');
}
console.log('PASS: exempt, warning, visual verification and unknown ruleStatus preserve safe display and reason');
assert.equal(scan.reviewRequired, false);
assert.equal(scan.fields[0].aiSuggestion, null);
for (const value of [null, '94g']) {
  const evidence = { quote: 'NET WT 949g', imageIndex: 1 };
  const result = adaptScanResponse({ overallStatus: 'compliant', fields: [{
    fieldName: 'netQuantity', value, ruleStatus: value ? 'pass' : null,
    status: 'pass', aiSuggestion: '949g', evidence,
  }] });
  assert.equal(result.reviewRequired, true);
  assert.equal(result.overallStatus, 'compliant');
  assert.equal(result.fields[0].value, value);
  assert.equal(result.fields[0].status, 'needs-review');
  assert.equal(result.fields[0].aiSuggestion, '949g');
  assert.deepEqual(result.fields[0].evidence, evidence);
}
console.log('PASS: suggestion-only, disagreement and absent advice preserve OCR and engine verdict');

const summary = ruleStatus => groupDeclarations(adaptScanResponse({ fields: [
  { fieldName: 'countryOfOrigin', ruleStatus },
  { fieldName: 'manufacturer', ruleStatus: 'exempt', aiSuggestion: 'GITS', readBy: 'ai' },
  { fieldName: 'fontSize', value: '1mm' },
] }).fields);
const local = summary('exempt');
assert.equal(local.count, 1);
assert.equal(local.attention, 5);
assert.equal(local.read.find(f => f.fieldName === 'manufacturer').displayStatus, 'exempt');
assert(local.read.some(f => f.domestic));
const imported = summary('needs-review');
assert.equal(imported.attention, 6);
assert(imported.missing.some(f => f.fieldName === 'countryOfOrigin'));
assert(!imported.read.some(f => f.fieldName === 'fontSize'));
console.log('PASS: domestic origin excluded, imported origin required, exempt value counted once');
