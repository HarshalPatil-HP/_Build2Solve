const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { buildPdfBuffer, buildDocxBuffer } = require('../src/services/report.service');

async function main() {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'sahiscan-reports-'));
  const base = {
    _id: 'offline-report', createdAt: new Date('2026-11-23T00:00:00Z'),
    productId: { name: 'Mock product', category: 'food' }, overallStatus: 'needs-review',
    imageUrls: [], analysis: { fields: [
      { fieldName: 'manufacturer', value: null, status: 'needs-review', ruleStatus: 'exempt',
        ruleReference: 'Rule 6(a)', reason: 'Mock exemption' },
      { fieldName: 'mrp', value: null, status: 'needs-review', ruleReference: 'Rule 6(e)',
        reason: 'Declaration not detected' },
      { fieldName: 'fontSize', value: null, status: 'needs-review', ruleReference: 'Rule 7',
        estimated: true, reason: 'Measurement unavailable' },
      { fieldName: 'customField', value: 'Example', status: 'pass' },
    ], exemptionsApplied: ['Rule 6(a) — Mock exemption'], estimatedValues: ['fontSize'] },
  };
  let fetches = 0;
  for (const name of ['exemptions', 'unavailable-font', 'failing-image']) {
    const scan = { ...base, imageUrls: name === 'failing-image' ? ['https://example.invalid/image.png'] : [] };
    const options = { fetchImage: async () => { fetches++; throw new Error('Mock fetch failure'); } };
    const pdf = path.join(folder, name + '.pdf');
    const docx = path.join(folder, name + '.docx');
    fs.writeFileSync(pdf, await buildPdfBuffer(scan, [], options));
    fs.writeFileSync(docx, await buildDocxBuffer(scan, [], options));
    const pdfText = execFileSync('python', ['-c', 'from pypdf import PdfReader;import sys;print(chr(32).join(p.extract_text() for p in PdfReader(sys.argv[1]).pages))', pdf], { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
    const { unzipSync, strFromU8 } = require('fflate');
    const entries = unzipSync(fs.readFileSync(docx));
    const wordText = strFromU8(entries['word/document.xml']);
    const defaults = strFromU8(entries['word/styles.xml']).match(/<w:docDefaults>.*?<\/w:docDefaults>/s)?.[0];
    assert.match(defaults, /w:ascii="Calibri"/);
    assert.match(defaults, /w:hAnsi="Calibri"/);
    const hindi = wordText.match(/<w:r>.*?<\/w:r>/gs).find(run => run.includes('सही स्कैन'));
    assert.match(hindi, /w:cs="Noto Sans Devanagari"/);
    assert(!hindi.includes('SahiScan'));
    console.log('PASS DOCX: Calibri defaults and Hindi header complex-script font');
    for (const [file, text] of [[pdf, pdfText], [docx, wordText]]) {
      assert(fs.statSync(file).size > 1000);
      for (const heading of ['Product details', 'Automated summary', 'Rule 6 declarations',
        'Findings requiring review', 'Violations', 'Exemptions', 'Evidence', 'Verification']) {
        assert(text.includes(heading), heading + ' missing from ' + file);
      }
      assert(text.includes('Evidence unavailable'));
      assert(text.includes('Not detected'));
      assert(text.includes('Estimated'));
      const unwrapped = text.replace(/\s+/g, ' ');
      assert(unwrapped.includes('Manufacturer / packer'));
      assert(unwrapped.includes('Numeral height (Rule 7)'));
      assert(text.includes('customField'));
      assert(text.includes('Mock exemption'));
      assert(text.includes('Missing declarations are listed under Findings requiring review'));
    }
    console.log('PASS ' + name + ': PDF and DOCX non-empty; headings, evidence fallback and review wording verified');
  }
  assert.equal(fetches, 2);
  console.log('Offline reports: ' + folder);
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
