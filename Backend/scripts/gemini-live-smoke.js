const fs = require('node:fs');
const path = require('node:path');
const { extractGemini } = require('../src/services/geminiExtractor');
async function main() {
  const root = path.resolve(__dirname, '../..');
  const files = fs.readdirSync(root).filter(name => /^Gemini_Generated_Image_.*\.png$/.test(name)).sort();
  files.push('test1.jpg', 'test2.jpeg', 'test3.jpeg', 'Test1_Kurkure.webp');
  for (const name of files) {
    const mimeType = name.endsWith('.png') ? 'image/png' : name.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
    const buffer = fs.readFileSync(path.join(root, name));
    const start = Date.now();
    const result = await extractGemini([{ buffer, mimeType }]);
    const requestMs = Date.now() - start;
    if (!result.ok) { console.error(name, result.code); process.exitCode = 1; return; }
    for (const { fieldName, value, quote } of result.fields) {
      console.log(JSON.stringify({ name, fieldName, value, quote, requestMs }));
    }
  }
}
main().catch(() => { console.error('Smoke run failed'); process.exitCode = 1; });
