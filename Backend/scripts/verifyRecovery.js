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
  assert.deepEqual(candidate('PKD.: 11DEC26'), ['mfgDate', '11DEC26']);
  assert.equal(candidate('PKD.: 31FEB26'), null);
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
  const box = (text,x,y=30) => ({text,x,y,width:25,height:20,confidence:85});
  const retry = blocks => recoverMissing([{buffer:empty}], [{dimensions,blocks,imageIndex:0}],extracted);
  const qty = [box('NET',5),box('WT:',35),box('360',125)];
  readings = ['36g','36g'];
  assert.equal((await retry(qty))[0].value,'36g');
  for (const pair of [['36g','38g'],['38g','38g'],['360','360'],['6g','6g']]) {
    readings = pair;
    assert.deepEqual(await retry(qty),[]);
  }
  assert.deepEqual(await retry([qty[0],qty[1],box('360',125,60)]),[]);
  assert.deepEqual(await retry([box('MRP:',5),box('%500',80)]),[]);
  // Two separated ink groups stand in for a currency glyph and amount.
  const stamp = await blank.clone().composite([80,92].map(left=>({input:letter,left,top:32}))).png().toBuffer();
  const pricePanel = {dimensions,imageIndex:0,rawText:'MRP: ~ %750',
    blocks:[box('MRP:',5),box('~',40),box('%750',80)]};
  const priceRetry = () => recoverMissing([{buffer:stamp}],[pricePanel],extracted);
  readings = ['7.50','7.50'];
  const [price] = await priceRetry();
  assert.equal(price.value,'7.50');
  assert.equal(price.missingTax,true);
  pricePanel.rawText += ' (INCL OF ALL TAXES)';
  readings = ['7.50','7.50'];
  assert.equal((await priceRetry())[0].missingTax,false);
  for (const pair of [['750','750'],['7.50','1.50'],['17.50','17.50']]) {
    readings = pair;
    assert.deepEqual(await priceRetry(),[]);
  }
  const dateLine = await blank.clone().composite(Array.from({length:7},(_,i)=>
    ({input:letter,left:110+i*12,top:30}))).png().toBuffer();
  const dateRetry = () => recoverMissing([{buffer:dateLine}],
    [{dimensions,imageIndex:0,blocks:[box('EXPIRY',15,56)]}],extracted);
  readings = ['09JAN26','PKD.:','09JAN26','PKD.:',''];
  assert.equal((await dateRetry())[0].value,'09JAN26');
  readings = ['09JAN26','USE BY',''];
  assert.deepEqual(await dateRetry(),[]);
  readings = ['09JAN26','PKD.:','09JAN28',''];
  assert.deepEqual(await dateRetry(),[]);
  applyRecovered(extracted, results);
  assert.equal(extracted.fields.netQuantity, '94g');
  extracted.fields.netQuantity = '120g';
  applyRecovered(extracted, results);
  assert.equal(extracted.fields.netQuantity, '120g');
  console.log('PASS: complete declarations, incomplete units, nutrition, blank, conflict, worker cleanup and existing value preserved');
}
main().finally(() => mock.restoreAll());
