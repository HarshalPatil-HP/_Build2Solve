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
  for (const name of ['exemptions', 'unavailable-font', 'failing-image', 'suggestion-only', 'disagreement', 'agreement',
    'confirmed-owner', 'confirmed-viewer', 'mismatch', 'all-read', 'hidden-font-fail', 'visible-mrp-fail', 'timeout', 'error', 'ok']) {
    const scan = { ...base, imageUrls: name === 'failing-image' ? ['https://example.invalid/image.png'] : [] };
    if (['timeout', 'error', 'ok'].includes(name)) scan.geminiStatus = name;
    if (name === 'hidden-font-fail' || name === 'visible-mrp-fail') {
      const hidden = name === 'hidden-font-fail';
      scan.overallStatus = hidden ? 'non-compliant' : 'needs-review';
      scan.analysis = { ...base.analysis, fields: base.analysis.fields.map(field =>
        field.fieldName === (hidden ? 'fontSize' : 'mrp')
          ? { ...field, value: hidden ? '1mm' : 'Rs 0', status: 'fail', reason: 'Mock failed check' }
          : field) };
      scan.analysis.fields.push({ fieldName: 'genericName', value: null, status: 'needs-review' });
    }
    const advice = name === 'suggestion-only' || name === 'disagreement';
    if (name === 'agreement') {
      const qty = { fieldName: 'netQuantity', value: '94g', status: 'pass', ruleStatus: 'pass', ruleReference: 'Rule 6(c)' };
      scan.analysis = { ...base.analysis, fields: [...base.analysis.fields, qty] };
      scan.contractFields = [{ ...qty, source: 'both', evidence: { quote: 'NET WT 94g', imageIndex: 0 }, reviewRequired: false }];
    }
    const confirmed = name.startsWith('confirmed-');
    if (confirmed) scan.confirmations = [{ fieldName: 'mrp', value: '85.00', quote: 'MRP Rs 85.00', confirmedBy: 'owner' }];
    if (name === 'all-read') {
      scan.contractFields = [
        ['netQuantity','100g','NET WT. 100g'], ['mrp','85','MRP 85'], ['manufacturer','ABC','Packed by ABC'],
        ['genericName','Soap','Generic name Soap'], ['countryOfOrigin','India','Made in India'],
        ['consumerCare','1800224020','Call 1800224020'], ['mfgDate','09/2026','MFG 09/2026'],
      ].map(([fieldName, aiSuggestion, quote]) => ({ fieldName, aiSuggestion, ruleStatus: 'needs-review',
        evidence: { quote, imageIndex: 0 } }));
      scan.contractFields.push(base.analysis.fields[2]);
    }
    if (name === 'mismatch') scan.confirmations = [{ type: 'mismatch', fieldName: 'mrp' }];
    if (advice || confirmed || name === 'mismatch') {
      scan.reviewRequired = true;
      const value = name === 'disagreement' ? 'Rs 75' : null;
      scan.contractFields = [{ fieldName: 'mrp', value, reviewRequired: true,
        aiSuggestion: '85.00', evidence: { quote: 'MRP Rs 85.00', imageIndex: 1 } }];
      if (value) scan.analysis = { ...base.analysis, fields: base.analysis.fields.map(row =>
        row.fieldName === 'mrp' ? { ...row, value, status: 'pass', reason: 'Detected' } : row) };
    }
    if (name === 'exemptions') {
      scan.contractFields = [...base.analysis.fields, { fieldName: 'countryOfOrigin', ruleStatus: 'exempt' }];
      scan.contractFields[0] = { ...scan.contractFields[0], aiSuggestion: 'GITS', source: 'gemini',
        evidence: { quote: 'Manufactured by GITS', imageIndex: 0 } };
    }
    if (name === 'unavailable-font') {
      scan.contractFields = [...base.analysis.fields, { fieldName: 'countryOfOrigin', ruleStatus: 'needs-review' }];
    }
    const options = { fetchImage: async () => { fetches++; throw new Error('Mock fetch failure'); } };
    options.viewerId = name === 'confirmed-owner' ? 'owner' : 'viewer';
    const pdf = path.join(folder, name + '.pdf');
    const docx = path.join(folder, name + '.docx');
    fs.writeFileSync(pdf, await buildPdfBuffer(scan, [{ fieldName: 'fontSize', reason: 'Rule 7' }], options));
    fs.writeFileSync(docx, await buildDocxBuffer(scan, [{ fieldName: 'fontSize', reason: 'Rule 7' }], options));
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
      if (name === 'all-read') assert(text.includes('100g') && !text.includes('Not detected'));
      else if (!advice && !confirmed && name !== 'mismatch') assert(text.includes('Not detected'));
      assert.doesNotMatch(text, /Rule[s]?\s*7\b|Numeral height|fontSize|Measurement unavailable/i);
      const unwrapped = text.replace(/\s+/g, ' ');
      const notice = 'AI reader unavailable. Showing OCR results only.';
      assert.equal(unwrapped.split(notice).length - 1, ['timeout', 'error'].includes(name) ? 1 : 0);
      const flagged = name === 'visible-mrp-fail';
      assert.equal(unwrapped.includes('Verdict: Violations flagged'), flagged);
      assert.equal(unwrapped.includes('Verdict: Needs review'), !flagged && name !== 'all-read');
      assert.equal(unwrapped.includes('Verdict: Declaration reading complete'), name === 'all-read');
      if (flagged) assert(unwrapped.includes('Rs 0') && unwrapped.includes('Mock failed check'));
      if (name === 'hidden-font-fail') assert(!unwrapped.includes('Mock failed check'));
      assert.equal(unwrapped.includes('Confirmed by 2 readers'), name === 'agreement');
      if (name === 'exemptions') assert(unwrapped.includes('Not found by OCR or AI. Check the label.'));
      assert.equal(unwrapped.includes('Mismatch reported'), name === 'mismatch');
      assert.equal(unwrapped.includes('All Rule 6 declarations read. Pending officer sign-off.'), name === 'all-read');
      if (name === 'all-read') assert(!unwrapped.includes('Manual checks:'));
      if (name === 'exemptions') {
        assert(!unwrapped.includes('Country of origin'));
        assert(unwrapped.includes('AI-read: GITS'));
      }
      if (name === 'unavailable-font') {
        assert(unwrapped.includes('Country of origin'));
        assert(!unwrapped.includes('domestic product'));
      }
      if (name === 'agreement') assert(unwrapped.includes('NET WT 94g'));
      assert.equal(unwrapped.includes('Confirmed by you · not independently verified'), name === 'confirmed-owner');
      assert.equal(unwrapped.includes('Confirmed by scan owner · not independently verified'), name === 'confirmed-viewer');
      if (confirmed) assert(unwrapped.includes('MRP Rs 85.00'));
      assert(!/verified by AI|\bcompliant\b/i.test(unwrapped));
      if (advice) {
        assert(unwrapped.includes(name === 'disagreement' ? 'Readers disagree: 85.00' : 'AI-read: 85.00'));
        assert(unwrapped.includes('Panel 2'));
        assert(unwrapped.includes('MRP Rs 85.00'));
        assert(unwrapped.includes('No recorded violations'));
        if (name === 'disagreement') assert(unwrapped.includes('Rs 75'));
      }
      assert.equal(unwrapped.includes('Manufacturer / packer'), ['all-read', 'exemptions'].includes(name));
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
