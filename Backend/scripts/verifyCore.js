// Offline regression checks for deterministic backend logic. Run this even
// when Atlas is unavailable; database-backed verification is test:models.
const assert = require('node:assert/strict');
const { getPagination } = require('../src/utils/pagination.util');
const { getImageDimensions } = require('../src/utils/imageDimensions.util');
const { signupSchema } = require('../src/validators/auth.validator');
const { Rule } = require('../src/models');
const { runRuleEngine } = require('../src/services/ruleEngine.service');

assert.deepEqual(getPagination({}), { page: 1, limit: 20, skip: 0 });
assert.deepEqual(getPagination({ page: '-2', limit: '999' }), { page: 1, limit: 100, skip: 0 });

const png = Buffer.alloc(24);
Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(png, 0);
png.writeUInt32BE(640, 16);
png.writeUInt32BE(480, 20);
assert.deepEqual(getImageDimensions(png), { width: 640, height: 480 });

assert.equal(signupSchema.validate({ name: 'A User', email: 'a@example.com', password: 'password123', role: 'admin' }).error !== undefined, true);
assert.equal(signupSchema.validate({ name: 'A User', email: 'a@example.com', password: 'password123', role: 'user' }).error, undefined);

console.log('Offline core verification PASSED');

// Exercise Rule 26 and missing-field status without connecting to MongoDB.
async function verifyRule26Quantity() {
  const originalFind = Rule.find;
  Rule.find = () => ({ sort() { return this; }, lean: async () => [] });
  const run = async (netQuantity) => runRuleEngine({
    category: 'other',
    extracted: {
      fields: { netQuantity }, fieldConfidence: {}, conflicts: {}, overallConfidence: 90,
    },
    matchedBlocks: {}, rawText: '', imageHeightPx: 100,
  });
  try {
    const zero = await run('0g');
    assert.equal(zero.exemptionsApplied.length, 0);
    assert.equal(zero.overallStatus, 'needs-review');
    const missing = await run(null);
    assert.equal(missing.exemptionsApplied.length, 0);
    assert.equal(missing.overallStatus, 'needs-review');
    const small = await run('5g');
    assert.equal(small.fields[0]?.status, 'exempt');
    assert.equal(small.overallStatus, 'compliant');
    const large = await run('50g');
    assert.equal(large.exemptionsApplied.length, 0);
    assert.equal(large.overallStatus, 'needs-review');
    console.log('Rule 26 quantity cases passed: 0g and missing are not exempt; 5g exempt; 50g not exempt');
  } finally {
    Rule.find = originalFind;
  }
}

// Duplicate words have deliberately different locations and confidence scores.
async function verifyExtraction() {
  const { extractFields } = require('../src/services/extraction.service');
  const originalFind = Rule.find;
  const rules = [{ fieldName: 'netQuantity', ruleNumber: 'Rule 6(c)' },
    { fieldName: 'fontSize', ruleNumber: 'Rule 7' },
    { fieldName: 'consumerCare', ruleNumber: 'Rule 6(2)' }];
  Rule.find = query => ({ sort() { return this; }, lean: async () => query.validationType ? [] : rules });
  const evaluate = extracted => runRuleEngine({ category: 'other', extracted,
    matchedBlocks: extracted.matchedBlocks, rawText: '', imageHeightPx: 100 });
  try {
    const extract = async (text) => {
      const blocks = [];
      text.split('\n').forEach((line, row) => {
        for (const word of line.matchAll(/\S+/g)) {
          blocks.push({ text: word[0], x: word.index * 8, y: row * 18,
            width: word[0].length * 8, height: 12, confidence: text.startsWith('OR CALL US') ? 95 : 50 + blocks.length });
        }
      });
      return extractFields([{ rawText: text, blocks, imageIndex: 0 }]);
    };
    const prefix = 'Acme sugars 0g\nCook 100g each\nManufacturer: Acme\nNET WT';
    const valid = await extract(prefix + ' 100g');
    assert.equal(valid.fields.netQuantity, '100g');
    assert.equal(valid.matchedBlocks.netQuantity.x, 56);
    assert.equal(valid.matchedBlocks.netQuantity.y, 54);
    assert.equal(valid.fieldConfidence.netQuantity, 60);
    const manufacturer = await extract('Acme\nMarketed by: Acme');
    assert.equal(manufacturer.matchedBlocks.manufacturer.y, 18);
    assert.equal(manufacturer.fieldConfidence.manufacturer, 53);
    for (const heading of ['NET QTY', 'NET CONTENT', 'NET CONTENTS']) {
      assert.equal((await extract(heading + ': 94g')).fields.netQuantity, '94g');
    }
    for (const text of ['NET QTY:94g', 'NET WT.100g']) {
      const joined = await extract(text);
      assert.equal(joined.fields.netQuantity, text.endsWith('94g') ? '94g' : '100g');
      assert.equal(joined.matchedBlocks.netQuantity, null);
    }
    assert.equal((await extract('NET QTY:0g')).fields.netQuantity, null);
    assert.equal((await extract('Sugars NET QTY:94g')).fields.netQuantity, null);
    const fragments = await extract('Manufactured & Marketed by:\nLTD-, Plot No.6 and 7, Indi\nfssai MRP 2:\nNet Weight: 1 k');
    for (const name of ['manufacturer', 'netQuantity', 'mrp']) assert.equal(fragments.fields[name], null);
    const complete = await extract('Manufactured & Marketed by:\nSPROUTLIFE FOODS PVT. LTD.\nNet Weight: 1 kg');
    assert.equal(complete.fields.manufacturer, 'SPROUTLIFE FOODS PVT. LTD.');
    assert.equal(complete.fields.netQuantity, '1 kg');
    console.log('PASS: incomplete manufacturer, unit and MRP fragments discarded, complete declarations retained');
    const junk = await extract('Acidity Regulators (330\nOR CALL US AT 1800');
    assert.equal(junk.fields.mrp, null);
    assert.equal(junk.fields.mfgDate, null);
    assert.equal((await extract('M.R.P. Rs 85.00')).fields.mrp, 'M.R.P. Rs 85.00');
    assert.equal((await extract('MFD: Jan 2026')).fields.mfgDate, 'Jan 2026');
    assert.equal((await extract('PKD.: 11DEC26')).fields.mfgDate, '11DEC26');
    assert.equal((await extract('EXPIRY DATE: 11DEC26')).fields.mfgDate, null);
    assert.equal((await extract('MFD 31FEB26')).fields.mfgDate, null);
    assert.equal((await extract('Net Qt. 925 g')).fields.netQuantity, '925 g');
    assert.equal((await extract('Net Qt. 9258')).fields.netQuantity, null);
    assert.equal((await extract('MKT.BY Example Foods Ltd.')).fields.manufacturer, 'Example Foods Ltd.');
    assert.equal((await extract('MFG: 09/08/26\nUSE BY: 07/12/26')).fields.mfgDate, '09/08/26');
    assert.equal((await extract('USE BY: 07/12/26')).fields.mfgDate, null);
    assert.equal((await extract('MFD 31/02/26')).fields.mfgDate, null);
    const below = await extract('NET WEIGHT\n100g');
    assert.equal(below.fields.netQuantity, '100g');
    for (const text of ['NETQTY: 949g', prefix + ' wg', '0g', 'NET WT 0g', 'NET WT 20g each']) {
      const unresolved = await extract(text);
      assert.equal(unresolved.fields.netQuantity, null);
      assert.equal(unresolved.matchedBlocks.netQuantity, null);
      const analysis = await evaluate(unresolved);
      assert.equal(analysis.fields.some(row => row.fieldName === 'fontSize'), false);
      for (const name of ['netQuantity']) {
        assert.equal(analysis.fields.find(field => field.fieldName === name)?.status, 'needs-review');
      }
    }
    const contact = await extract('OR CALL US AT 1800 22 4020 OR EMAIL US AT CONSUMER.FEEDBACK@PEPSICO.COM');
    assert.deepEqual(contact.allDetectedValues.consumerCare.sort(), ['1800 22 4020', 'CONSUMER.FEEDBACK@PEPSICO.COM']);
    assert.equal((await evaluate(contact)).fields.find(f => f.fieldName === 'consumerCare').status, 'pass');
    assert.equal((await extract('UNRELATED person@example.com 1800 22 4020')).fields.consumerCare, null);
    console.log('Consumer care passed: anchored spaced phone and email detected; unrelated contacts ignored');
    assert.equal((await extract('ORCALLUSAT1800224020')).fields.consumerCare, '1800224020');
    const legacy = await extract('NET WT 100g');
    legacy.fields.netQuantity = '0g';
    legacy.fieldConfidence.netQuantity = 99;
    assert.equal((await evaluate(legacy)).fields.find(f => f.fieldName === 'netQuantity').status, 'needs-review');
    console.log('Rule checks passed: unresolved quantity needs review and Rule 7 is absent; high-confidence zero needs review');
    console.log('Extraction passed: anchored quantity, word offsets and confidence, unresolved values');
  } finally {
    Rule.find = originalFind;
  }
}

async function verifyReviewPolicy() {
  const declarations = ['manufacturer', 'genericName', 'netQuantity', 'mfgDate', 'mrp', 'consumerCare', 'countryOfOrigin'];
  const rules = [...declarations, 'readability'].map(fieldName => ({ fieldName }));
  const originalFind = Rule.find;
  Rule.find = () => ({ sort() { return this; }, lean: async () => rules });
  const evaluate = extracted => runRuleEngine({ category: 'other', isImported: true,
    extracted, matchedBlocks: {}, rawText: '', imageHeightPx: 100 });
  try {
    const high = await evaluate({ fields: {}, overallConfidence: 99 });
    for (const name of declarations) {
      const field = high.fields.find(row => row.fieldName === name);
      assert.equal(field.status, 'needs-review');
      assert.equal(field.reason, 'Not detected in this photo; it may be on another panel or missed by OCR');
    }
    assert(!high.fields.some(field => field.status === 'fail'));
    assert.equal(high.overallStatus, 'needs-review');

    const fields = Object.fromEntries(declarations.map(name => [name, name === 'netQuantity' ? '50g' : 'verified']));
    const fieldConfidence = Object.fromEntries(declarations.map(name => [name, 99]));
    const low = await evaluate({ fields, fieldConfidence, overallConfidence: 28 });
    assert.equal(low.fields.find(field => field.fieldName === 'readability').status, 'needs-review');
    assert.equal(low.overallStatus, 'needs-review');
    assert.equal((await evaluate({ fields, fieldConfidence, overallConfidence: 99 })).overallStatus, 'compliant');

    const violation = await evaluate({ fields: { ...fields, mrp: 'MRP 85' }, fieldConfidence,
      overallConfidence: 99, mrpTaxPhraseMissing: true });
    assert.equal(violation.fields.find(field => field.fieldName === 'mrp').status, 'fail');
    assert.equal(violation.overallStatus, 'non-compliant');
    console.log('Review policy passed: missing declarations and low readability need review; verified declarations pass; extracted MRP violation still fails');
  } finally {
    Rule.find = originalFind;
  }
}

verifyRule26Quantity().then(verifyExtraction).then(verifyReviewPolicy).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

const { checkPlacement } = require('../src/services/ruleEngine.service');
const placementBlocks = Object.fromEntries(['mrp', 'netQuantity', 'consumerCare'].map(field =>
  [field, { x: 10, y: 10, width: 10, height: 10 }]));
assert.equal(checkPlacement({ matchedBlocks: placementBlocks, imageHeightPx: 100 }).status, 'needs-review');
assert.equal(checkPlacement({ matchedBlocks: placementBlocks, imageHeightPx: 100,
  verifiedFields: ['mrp', 'netQuantity'] }).status, 'needs-review');
assert.equal(checkPlacement({ matchedBlocks: placementBlocks, imageHeightPx: 100,
  verifiedFields: Object.keys(placementBlocks) }).status, 'pass');
console.log('Placement passed: fewer than three verified declarations need review');
