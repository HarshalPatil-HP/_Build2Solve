// Local images only. No Atlas, provider calls or uploads. Run from Backend.
const fs = require('node:fs');
const sharp = require('sharp');
const { Rule } = require('../src/models');
const { runOcr } = require('../src/services/ocr.service');
const { extractFields } = require('../src/services/extraction.service');
const { recoverMissing, applyRecovered } = require('../src/services/ocrRecovery');
const { runRuleEngine } = require('../src/services/ruleEngine.service');

async function compare(file) {
  const buffer = fs.readFileSync('../' + file);
  const panel = await runOcr(buffer);
  panel.dimensions = await sharp(buffer).metadata();
  panel.imageIndex = 0;
  const extracted = await extractFields([panel], 'food');
  const before = extracted.fields.netQuantity;
  const start = Date.now();
  const rows = await recoverMissing([{ buffer }], [panel], extracted);
  applyRecovered(extracted, rows);
  const elapsed = Date.now() - start;
  const result = await runRuleEngine({ category: 'food', extracted,
    matchedBlocks: extracted.matchedBlocks, rawText: panel.rawText, imageHeightPx: panel.dimensions.height });
  const quantity = result.fields.find(row => row.fieldName === 'netQuantity');
  console.log(file, before, '=>', extracted.fields.netQuantity, quantity?.status,
    elapsed, 'ms', rows.map(r => r.field + ' ' + r.block.confidence));
}

async function main() {
  for (const lang of ['eng','hin']) fs.accessSync(lang + '.traineddata');
  // Use built-in extraction and a minimal rule fixture for the declaration under test.
  Rule.find = query => ({ sort() { return this; },
    lean: async () => query.validationType ? [] : [{fieldName:'netQuantity',ruleNumber:'Rule 6(c)'}] });
  for (const file of fs.readdirSync('..').filter(name => /^(Gemini_Generated_Image_|test).*\.(jpeg|jpg|png|webp)$/i.test(name))) {
    await compare(file);
  }
}
main().catch(error => { console.error(error.name); process.exitCode = 1; });
