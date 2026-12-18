const assert = require('node:assert/strict');
const sharp = require('sharp');
const { extractGemini } = require('../src/services/geminiExtractor');
const { FIELDS, compareField } = require('../src/services/fieldCompare');

async function main() {
  const env = { GEMINI_API_KEY: 'mock', GEMINI_MODEL: 'mock', GEMINI_MAX_EDGE: '8' };
  const buffer = await sharp({ create: { width: 32, height: 16, channels: 3, background: 'white' } }).png().toBuffer();
  const panels = [{ buffer, mimeType: 'image/png' }];
  const fields = FIELDS.map(fieldName => ({ fieldName, value: null, quote: null, imageIndex: null }));
  const qty = { fieldName: 'netQuantity', value: '0.094 kg', quote: 'NET WT 0.094 kg', imageIndex: 0 };
  fields[0] = qty;
  const run = (client, settings = env) => extractGemini(panels, { env: settings, client });
  const response = await run(async ({ parts }) => {
    const meta = await sharp(Buffer.from(parts[2].inlineData.data, 'base64')).metadata();
    assert.deepEqual([meta.width, meta.height, meta.format], [8, 4, 'jpeg']);
    assert.equal(parts[2].inlineData.mimeType, 'image/jpeg');
    return JSON.stringify({ fields });
  });
  assert.equal(response.ok, true);
  for (const count of [1, 2]) {
    const checked = await extractGemini(Array(count).fill(panels[0]), {
      env: { ...env, GEMINI_MAX_EDGE: '800' },
      client: async ({ parts }) => {
        const images = parts.filter(p => p.inlineData);
        assert.equal(images.length, 2);
        assert.equal(parts[3].text.includes('Contrast view'), count === 1);
        return JSON.stringify({ fields });
      },
    });
    assert.equal(checked.ok, true);
  }
  console.log('PASS: single photo gets contrast view, two panels stay separate');
  const compare = (value, imageIndex, ai) => compareField(ai.fieldName, { value, imageIndex }, ai, 2);
  assert.equal(compare('94g', 0, qty).source, 'both');
  assert.equal(compare('949g', 0, qty).reviewRequired, true);
  assert.equal(compare('94g', 1, qty).reviewRequired, true);
  for (const quote of [null, 'NET WT 10.094 kg']) assert.equal(compare(null, 0, { ...qty, quote }).aiSuggestion, null);
  const mrp = compare(null, 0, { fieldName: 'mrp', value: '85.00', quote: 'MRP 85.00', imageIndex: 0 });
  assert.equal(mrp.value, null);
  assert.equal(mrp.status, 'needs-review');
  assert.equal(mrp.aiSuggestion, '85.00');
  for (const [fieldName, value, aiValue] of [['mrp','₹85','85.00'], ['mfgDate','Jan 2026','01/2026'],
    ['consumerCare','1800-123456','1800123456'], ['manufacturer','Bread, Ltd','Bread Ltd']]) {
    assert.equal(compare(value, 0, { fieldName, value: aiValue, quote: aiValue, imageIndex: 0 }).source, 'both');
  }
  const malformed = await run(async () => '{');
  assert.equal(malformed.code, 'INVALID_RESPONSE');
  let signal;
  const timed = await run(args => { signal = args.signal; return new Promise(() => {}); },
    { ...env, GEMINI_MAX_EDGE: '0', GEMINI_TIMEOUT_MS: '20' });
  assert.equal(timed.code, 'TIMEOUT');
  assert.equal(signal.aborted, true);
  assert.equal((await run(null, {})).code, 'MISSING_KEY');
  assert.equal((await run(null, { GEMINI_API_KEY: 'mock' })).code, 'MISSING_MODEL');
  assert.equal((await run(async () => { throw Error(); })).code, 'EXTRACTION_FAILED');
  console.log('PASS: resize, exact quantity and panel agreement, price/date/contact/name comparisons');
  console.log('PASS: invalid quotes discarded; Gemini-only MRP stays null with needs-review suggestion');
  console.log('PASS: provider failure, invalid JSON, hard timeout with abort, missing key/model');
}
main().catch(() => { console.error('Gemini offline assertion failed'); process.exitCode = 1; });
