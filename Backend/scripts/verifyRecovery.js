const assert = require('node:assert/strict');
const sharp = require('sharp');
const { mock } = require('node:test');
const { candidate, recoverMissing, applyRecovered } = require('../src/services/ocrRecovery');

async function main() {
  for (const text of ['Sugar 0g', 'Add 100g', 'NET WT. 0g', 'NET WT. 5g',
    'NET QTY: 94', 'NET WT. 1 k', 'MRP 2:', 'USE BY 11/2026', 'PKD 13/2026']) {
    assert.equal(candidate(text), null, text);
  }
  assert.deepEqual(candidate('NET WT. 100g'), ['netQuantity', '100g']);
  assert.deepEqual(candidate('MFG: 11/2026'), ['mfgDate', '11/2026']);
  assert.deepEqual(candidate('MRP ₹85.00 incl. of all taxes'), ['mrp', 'MRP ₹85.00']);
  assert.deepEqual(candidate('OR CALL US AT 1800 22 4020'), ['consumerCare', '1800 22 4020']);

  const dimensions = { width: 200, height: 100 };
  const blank = sharp({ create: { ...dimensions, channels: 3, background: 'white' } });
  const empty = await blank.clone().png().toBuffer();
  const letter = await sharp({ create: { width: 6, height: 14, channels: 3, background: 'black' } }).png().toBuffer();
  const buffer = await blank.composite(Array.from({ length: 7 }, (_, i) =>
    ({ input: letter, left: 20 + i * 12, top: 10 }))).png().toBuffer();
  let readings, stops = 0;
  mock.method(require('tesseract.js'), 'createWorker', async () => ({
    async setParameters() {},
    async recognize() { return { data: { text: readings.shift(), confidence: 89 } }; },
    async terminate() { stops++; },
  }));
  const extracted = { fields: {}, conflicts: {}, fieldConfidence: {}, matchedBlocks: {}, allDetectedValues: {} };
  const recover = image => recoverMissing([{ buffer: image }], [{ dimensions }], extracted);
  assert.deepEqual(await recover(empty), []);
  readings = ['NET QTY: 94g', 'NET QTY: 949g'];
  assert.deepEqual(await recover(buffer), []);
  readings = ['NET QTY: 94g', 'NET QTY: 94g'];
  const results = await recover(buffer);
  assert.equal(stops, 2);
  applyRecovered(extracted, results);
  assert.equal(extracted.fields.netQuantity, '94g');
  extracted.fields.netQuantity = '120g';
  applyRecovered(extracted, results);
  assert.equal(extracted.fields.netQuantity, '120g');
  console.log('PASS: complete declarations, incomplete units, nutrition, blank, conflict, worker cleanup and existing value preserved');
}
main().finally(() => mock.restoreAll());
