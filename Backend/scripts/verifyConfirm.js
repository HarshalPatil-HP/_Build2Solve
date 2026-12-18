const assert = require('node:assert/strict');
const { ObjectId } = require('mongoose').Types;
const { Scan, Violation, Report } = require('../src/models');
const { projectReadings } = require('../src/services/officerSignoff');
const { reportMismatch, confirmSuggestion, getScanById, getScanReport } = require('../src/services/scan.service');

// Use the real schema with an in-memory document, never a database connection.
async function main() {
  const owner = { userId: String(new ObjectId()), role: 'user' };
  const other = { userId: String(new ObjectId()), role: 'user' };
  const fieldName = 'netQuantity';
  const field = { fieldName, value: '94g', aiSuggestion: '5g', evidence: { quote: 'NET WT 5g', imageIndex: 0 },
    status: 'needs-review', ruleStatus: 'pass', reviewRequired: true };
  const doc = new Scan({
    scannedBy: owner.userId, scannerRole: 'user', mode: 'public-check', productId: new ObjectId(),
    contractFields: [field, { fieldName: 'mrp' }, { fieldName: 'genericName', aiSuggestion: 'Soap' }],
    overallStatus: 'needs-review', reviewRequired: true, extractedFields: { netQuantity: '94g' },
    analysis: { fields: [{ fieldName, value: '94g', status: 'pass' }] },
  });
  const id = String(doc._id);
  const original = doc.toObject();
  Scan.findById = () => Object.assign(Promise.resolve(doc), { populate: async () => doc });
  Violation.find = async () => [];
  Scan.updateOne = async (filter, update) => {
    const type = update.$push.confirmations.type;
    assert.deepEqual(filter, { _id: id, scannedBy: owner.userId, confirmations: { $not: { $elemMatch: {
      fieldName, type: type === 'mismatch' ? type : { $ne: 'mismatch' },
    } } } });
    assert.deepEqual(Object.keys(update), ['$push']);
    assert.deepEqual(Object.keys(update.$push), ['confirmations']);
    if (!doc.confirmations.some(c => c.fieldName === fieldName && c.type === type)) {
      doc.confirmations.push(update.$push.confirmations);
      await doc.validate();
    }
  };
  const confirm = (user, body = { fieldName }) => confirmSuggestion(user, id, body);
  for (const role of ['user', 'admin', 'inspector', 'company']) {
    await assert.rejects(confirm({ ...other, role }), { statusCode: 403 });
  }
  await assert.rejects(confirm(owner, { fieldName, value: '100g' }), { statusCode: 400 });
  await assert.rejects(confirm(owner, { fieldName: 'mrp' }), { statusCode: 409 });
  await assert.rejects(confirm(owner, { fieldName: 'genericName' }), { statusCode: 409 });
  assert.equal(doc.confirmations.length, 0);
  console.log('PASS: non-owners, corrections, missing suggestions and missing quotes refused');

  const first = await confirm(owner);
  assert.equal(first.isOwner, true);
  const [entry] = first.confirmations;
  assert.equal(String(entry.confirmedBy), owner.userId);
  assert(entry.confirmedAt instanceof Date);
  assert.equal(entry.value, '5g');
  assert.equal(entry.quote, 'NET WT 5g');
  const saved = doc.toObject();
  const repeat = await confirm(owner);
  assert.deepEqual(doc.toObject(), saved);
  const detail = await getScanById(owner, id);
  for (const result of [first, repeat, detail]) {
    assert.equal(result.confirmations.length, 1);
    assert.equal(result.overallStatus, original.overallStatus);
    assert.equal(result.fields[0].ruleStatus, 'pass');
    assert.equal(result.fields[0].status, 'needs-review');
    assert.equal(result.reviewRequired, true);
  }
  assert.deepEqual({ ...saved, confirmations: [] }, original);
  console.log('PASS: owner records stored value and quote once; repeat and GET preserve timestamp, OCR, rules and verdict');
  assert.equal(first.fields[0].effectiveStatus, 'needs-review');
  const ai = (fieldName, aiSuggestion, quote) => ({
    fieldName, aiSuggestion, source: 'gemini', evidence: { quote, imageIndex: 0 },
    value: null, status: 'needs-review', ruleStatus: 'needs-review',
  });
  const domestic = { fieldName: 'countryOfOrigin', ruleStatus: 'exempt', value: null };
  const phone = ai('consumerCare', '+91-9876543210', '+91-9876543210');
  const context = '--- Image 1 ---\nConsumer Care Executive\n--- Image 2 ---\nNutrition';
  const check = row => projectReadings({ contractFields: [row], ocrRawText: context }).fields[0].effectiveStatus;
  assert.equal(check(phone), 'pass');
  assert.equal(check({ ...phone, evidence: { ...phone.evidence, imageIndex: 1 } }), 'needs-review');
  assert.equal(check(ai('genericName', 'NAMKEEN', 'NAMKEEN')), 'pass');
  assert.equal(check(ai('genericName', 'PROPRIETARY FOOD - NAMKEEN', 'PROPRIETARY FOOD - NAMKEEN')), 'pass');
  assert.equal(check(ai('manufacturer', 'Example Foods Ltd.', 'MKT. BY Example Foods Ltd.')), 'pass');
  assert.equal(check(ai('netQuantity', '925 g', 'Net Qt. 925 g')), 'pass');
  assert.equal(check(ai('netQuantity', '925 g', 'Net Qt. 9258')), 'needs-review');
  console.log('PASS: abbreviated marketer, generic heading and Net Qt. with unit');
  assert.equal(check(ai('genericName', 'Biscuits', 'Ingredients: Biscuits')), 'needs-review');
  assert.equal(check(ai('genericName', 'FantasticBrand', 'FantasticBrand')), 'needs-review');
  assert.equal(check(ai('mfgDate', '11DEC26', 'PKD.: 11DEC26')), 'pass');
  assert.equal(check(ai('mfgDate', '31FEB26', 'PKD.: 31FEB26')), 'needs-review');
  assert.equal(check(ai('mfgDate', '11APR27', 'EXP: 11APR27')), 'needs-review');
  console.log('PASS: standalone commodity, same-panel contact and compact packed date');
  const maker = { ...ai('manufacturer','GITS','Manufactured by GITS'), ruleStatus: 'exempt' };
  const projected = projectReadings({ contractFields: [domestic, maker,
    { fieldName: 'fontSize', ruleStatus: 'needs-review' }] });
  assert.equal(projected.fields[0].effectiveStatus, 'exempt');
  assert.equal(projected.fields[0].reason, 'Not applicable (domestic product)');
  assert.equal(projected.fields[1].ruleStatus, 'exempt');
  assert.equal(projected.fields[1].effectiveStatus, 'pass');
  const partial = { ...maker, evidence: { quote: 'Manufactured by GITS Foods', imageIndex: 0 } };
  assert.equal(projectReadings({ contractFields: [partial] }).fields[0].effectiveStatus, 'needs-review');
  assert.equal(projected.fields[1].readBy, 'ai');
  assert.equal(projected.fields[1].aiSuggestion, 'GITS');
  assert.deepEqual(projected.signoff.manualChecks, []);
  const imported = { ...domestic, ruleStatus: 'needs-review' };
  assert.equal(projectReadings({ contractFields: [imported] }).fields[0].effectiveStatus, 'needs-review');
  console.log('PASS: domestic exemption, missing imported origin, exempt AI manufacturer, no font manual check');
  const qty = ai(fieldName, '100g', 'NET WT. 100g');
  const company = 'PepsiCo India Holdings Pvt. Ltd.';
  const marketed = ai('manufacturer', company, 'MARKETED BY: PepsiCo India Holdings Pvt. Ltd.');
  assert.equal(projectReadings({ contractFields: [marketed] }).fields[0].effectiveStatus, 'pass');
  for (const good of [
    ai('mfgDate','09/08/26','MFD & USE BY: 09/08/26 & 07/12/26'),
    ai('mrp','35/-','MRP Rs. 35/-'),
    ai('genericName','NAMKEEN','PROPRIETARY FOOD - NAMKEEN'),
  ]) assert.equal(projectReadings({ contractFields: [good] }).fields[0].effectiveStatus, 'pass');
  console.log('PASS: day-first paired stamp, MRP slash price and proprietary food heading');
  const rows = [qty, ai('mrp','85.00','MRP Rs 85'), ai('mfgDate','2026-09','PKD 09/2026'),
    ai('consumerCare','1800224020','Call 1800 22 4020'), ai('manufacturer','ABC','Packed by ABC'),
    ai('genericName','Soap','Generic name: Soap'), ai('countryOfOrigin','India','Made in India')];
  for (const bad of [
    ai('mfgDate','07/12/26','MFD & USE BY: 09/08/26 & 07/12/26'),
    ai('mfgDate','07/12/26','USE BY: 07/12/26'),
    ai('mfgDate','31/02/26','MFG: 31/02/26'),
    ai('manufacturer', 'Farmers', 'MFD. BY: Farmers'),
    { fieldName, value: '0g', ruleStatus: 'pass' },
    { fieldName, value: null, ruleStatus: 'pass' },
    ai('mrp','85.00','Price 85.00'), ai(fieldName,'100g','NET WT. 1100g'),
    ai(fieldName,'100g','NET WT .100g'), ai(fieldName,'0g','NET WT 0g'), ai('mfgDate','2026-02-31','MFD 2026-02-31'),
    { ...qty, value: '949g', source: 'tesseract', ruleStatus: 'pass' },
    ...['fontSize','placement'].map(fieldName => ({ ...qty, fieldName, ruleStatus: 'pass' }))]) {
    const result = projectReadings({ contractFields: [bad] });
    assert.equal(result.fields[0].effectiveStatus, 'needs-review');
    assert.equal(result.signoff.allDeclarationsRead, false);
  }
  assert.equal(projectReadings({ contractFields: [qty] }).signoff.allDeclarationsRead, false);
  console.log('PASS: MFD. BY Farmers rejected, MARKETED BY PepsiCo accepted');
  console.log('PASS: cue, value, zero, date, disagreement, missing and manual checks');
  Report.findOne = filter => ({ sort: () => ({ filter }) });
  await assert.rejects(getScanReport({ ...other, role: 'inspector' }, id), { statusCode: 403 });
  for (const viewer of [{ ...owner, role: 'inspector' }, { ...other, role: 'admin' }]) {
    const { filter } = await getScanReport(viewer, id);
    assert.equal(filter.generatedBy, viewer.userId);
    assert.equal(filter.templateVersion, 8);
    assert.deepEqual(filter.generatedAt, { $gt: entry.confirmedAt });
  }
  console.log('PASS: report lookup excludes older exports and other viewers');
  doc.contractFields = rows;
  const before = doc.toObject();
  const result = await getScanById(owner, id);
  assert.equal(result.fields[0].readBy, 'ai');
  assert.equal(result.fields[0].effectiveStatus, 'pass');
  assert.equal(result.signoff.allDeclarationsRead, true);
  await assert.rejects(reportMismatch(other, id, { fieldName }), { statusCode: 403 });
  await assert.rejects(reportMismatch(owner, id, { fieldName, value: '9g' }), { statusCode: 400 });
  for (let i = 0; i < 2; i++) {
    const after = await reportMismatch(owner, id, { fieldName });
    assert.equal(after.fields[0].effectiveStatus, 'needs-review');
    assert.equal(after.signoff.allDeclarationsRead, false);
    assert.equal(after.confirmations.length, 2);
    assert.equal(after.confirmations[1].type, 'mismatch');
    assert.deepEqual({ ...doc.toObject(), confirmations: before.confirmations }, before);
  }
  console.log('PASS: 100g AI-read, seven resolved, owner mismatch once, unchanged analysis and verdict');
}
main().catch(error => {
  console.error('Confirmation test failed', error.name, error.stack.match(/verifyConfirm\.js:\d+/)?.[0]);
  process.exitCode = 1;
});
