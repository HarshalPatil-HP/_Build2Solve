import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { MemoryRouter } from 'react-router-dom';

// Use the same JSX transform as the app without starting an HTTP server.
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { default: Page } = await server.ssrLoadModule('/src/pages/scan/ScanPage.jsx');
  const page = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(Page)));
  assert.match(page, /Imported product.*name="isImported"[^>]*checked=""[^>]*value="false".*No.*value="true".*Yes/s);
  assert.doesNotMatch(page, /name="useAi"/);
  assert.match(page, /Scan with Gemini and OCR/);
  assert.match(page, /Scanning sends all label photos to Google Gemini/);
  assert.match(page, /Do not upload personal or confidential photos/);
  assert.match(page, /AI findings are advisory and must be verified by an inspector/);
  console.log('PASS: Gemini scan button and privacy notice without separate checkbox');
  const { default: Row } = await server.ssrLoadModule('/src/components/scan/FieldStatusRow.jsx');
  for (const status of [undefined, null, '', 'unknown', 'exempt']) {
    const html = renderToStaticMarkup(createElement(Row, { title: 'MRP', status }));
    assert.match(html, />needs-review</);
    assert.doesNotMatch(html, />pass</);
  }
  const exempt = renderToStaticMarkup(createElement(Row, {
    title: 'Manufacturer', status: 'needs-review', ruleStatus: 'exempt', reason: 'Food exemption',
  }));
  assert.match(exempt, />Exempt</);
  assert.match(exempt, /Food exemption/);
  assert.doesNotMatch(page, /packageWidthCm|packageHeightCm|Rule 7/);
  console.log('PASS: unknown statuses need review and scan has no font controls');
  const { default: Card } = await server.ssrLoadModule('/src/components/scan/ScanResultCard.jsx');
  const render = data => renderToStaticMarkup(createElement(Card, {
    role: 'user', onMismatch: () => {}, scanData: { overallStatus: 'compliant', ...data },
  }));
  const notice = 'AI reader unavailable. Showing OCR results only.';
  for (const geminiStatus of ['timeout', 'error', 'skipped', 'not-configured', 'ok', undefined]) {
    const html = render({ scan: { geminiStatus } });
    assert.equal(html.split(notice).length - 1, ['timeout', 'error'].includes(geminiStatus) ? 1 : 0);
  }
  console.log('PASS: one OCR fallback notice for timeout and error only');
  for (const value of [null, '94g']) {
    const html = render({ fields: [{ fieldName: 'netQuantity', value, ruleStatus: value ? 'pass' : null,
      reviewRequired: true, aiSuggestion: '949g', evidence: { quote: 'NET WT 949g', imageIndex: 1 } }] });
    assert.match(html, /AI suggestion, verify/);
    assert.match(html, />949g</);
    assert.match(html, /NET WT 949g/);
    assert.match(html, /Panel 2/);
    assert.match(html, /AI review required/);
    assert.doesNotMatch(html, /Confirmed by 2 readers/);
    assert.match(html, value ? /Gemini and OCR disagree/ : /Only Gemini read this value/);
    assert.doesNotMatch(html, /Automated checks passed|bg-status-compliant|>pass</);
    if (value) assert.match(html, /94g/);
  }
  const agreed = { fieldName: 'netQuantity', value: '100g', source: 'both', status: 'pass', ruleStatus: 'pass' };
  assert.match(render({ fields: [agreed] }), /Confirmed by 2 readers/);
  for (const change of [{ source: 'tesseract' }, { ruleStatus: 'fail' }, { reviewRequired: true }, { status: 'needs-review' }]) {
    assert.doesNotMatch(render({ fields: [{ ...agreed, ...change }] }), /Confirmed by 2 readers/);
  }
  assert.doesNotMatch(render({ fields: [{ fieldName: 'manufacturer', ruleStatus: 'exempt', aiSuggestion: 'Example' }] }), />Exempt</);
  const basic = renderToStaticMarkup(createElement(Card, { hideReports: true, onMismatch: () => {},
    scanData: { isOwner: true, fields: [{ fieldName: 'mrp', value: 'Rs 10', readBy: 'ocr', ruleStatus: 'pass' }] } }));
  assert.doesNotMatch(basic, /PDF|DOCX|Report mismatch/);
  console.log('PASS: only matching passing values show Confirmed by 2 readers; empty exemptions hidden');
  assert.doesNotMatch(render({ reviewRequired: true }), /Automated checks passed/);
  const hidden = render({ overallStatus: 'non-compliant', fields: [
    { fieldName: 'fontSize', effectiveStatus: 'fail', ruleStatus: 'fail', value: '1mm' },
  ] });
  assert.match(hidden, /Needs review/);
  assert.match(hidden, /<details class="[^"]*"><summary[^>]*>Technical details<\/summary><p>Stored overallStatus: non-compliant/);
  assert.doesNotMatch(hidden, /Violations flagged/);
  const failed = render({ fields: [{ fieldName: 'mrp', value: 'Rs 0', effectiveStatus: 'fail', ruleStatus: 'fail' }] });
  assert.match(failed, /Violations flagged.*MRP.*>fail</s);
  assert.match(render({}), /Needs review/);
  assert.doesNotMatch(render({}), /AI suggestion, verify|AI review required/);
  const twoPassed = render({ fields: [
    { fieldName: 'mrp', value: 'Rs.35', ruleStatus: 'pass' },
    { fieldName: 'manufacturer', value: 'PepsiCo India Holdings Pvt. Ltd.', ruleStatus: 'pass' },
    { fieldName: 'consumerCare', ruleStatus: 'needs-review' },
    { fieldName: 'genericName', ruleStatus: 'needs-review' },
    { fieldName: 'netQuantity', ruleStatus: 'needs-review' },
    { fieldName: 'mfgDate', ruleStatus: 'needs-review' },
    { fieldName: 'countryOfOrigin', ruleStatus: 'needs-review' },
  ] });
  assert.match(twoPassed, /bg-slate-800/);
  const threePassed = render({ fields: [
    { fieldName: 'mrp', value: 'Rs.35', ruleStatus: 'pass' },
    { fieldName: 'manufacturer', value: 'PepsiCo India Holdings Pvt. Ltd.', ruleStatus: 'pass' },
    { fieldName: 'consumerCare', value: '1800 123 4567', ruleStatus: 'pass' },
    { fieldName: 'genericName', ruleStatus: 'needs-review' },
    { fieldName: 'netQuantity', ruleStatus: 'needs-review' },
    { fieldName: 'mfgDate', ruleStatus: 'needs-review' },
    { fieldName: 'countryOfOrigin', ruleStatus: 'exempt' },
  ] });
  assert.match(threePassed, /Needs review/);
  assert.match(threePassed, /3 declarations passed/);
  assert.match(threePassed, /3 need attention/);
  assert.doesNotMatch(threePassed, /Declaration reading complete/);
  assert.match(threePassed, /bg-emerald-800/);
  assert.match(threePassed, /3 declarations read, 3 need attention/);
  console.log('PASS: Result shows quoted advice, suppresses green while pending and retains violations');
  const suggestion = { fieldName: 'netQuantity', aiSuggestion: '100g', evidence: { quote: 'NET WT 100g' },
    ruleStatus: 'needs-review', status: 'needs-review', reviewRequired: true };
  const owner = { isOwner: true, fields: [suggestion] };
  const projected = { ...owner, fields: [{ ...suggestion, readBy: 'ai', effectiveStatus: 'pass' },
      ...['manufacturer', 'countryOfOrigin'].map(fieldName => ({ fieldName, ruleStatus: 'exempt' })),
      ...['mrp', 'genericName', 'mfgDate', 'consumerCare'].map(fieldName => ({ fieldName, value: 'Read', ruleStatus: 'pass' }))],
    signoff: { allDeclarationsRead: true, manualChecks: ['Placement'] } };
  const passed = render(projected);
  assert.match(passed, /Declaration reading complete/);
  assert.match(passed, />Report mismatch</);
  assert.match(passed, /AI-read/);
  assert.match(passed, />pass</);
  assert.match(passed, /NET WT 100g/);
  assert.match(passed, /All Rule 6 declarations read. Pending officer sign-off./);
  assert.match(passed, /Manual checks: Placement/);
  assert.doesNotMatch(render({ ...projected, isOwner: false }), />Report mismatch</);
  const mismatch = render({ ...projected, confirmations: [{ fieldName: 'netQuantity', type: 'mismatch' }],
    signoff: { allDeclarationsRead: false, manualChecks: [] } });
  assert.match(mismatch, /Mismatch reported/);
  assert.doesNotMatch(mismatch, /Declaration reading complete/);
  assert.doesNotMatch(mismatch, />Report mismatch<|Confirmed by you|Pending officer/);
  assert.doesNotMatch(mismatch.match(/<article[^>]*>[^]*?Net quantity[^]*?<\/article>/)?.[0].split('Net quantity').at(-1), />pass</);
  console.log('PASS: hidden font failure needs review, visible MRP failure flagged, complete declarations pending sign-off');
  assert.doesNotMatch(render(owner), />Confirm</);
  assert.doesNotMatch(render({ ...owner, isOwner: false }), />Confirm</);
  assert.doesNotMatch(render({ ...owner, fields: [agreed] }), />Confirm</);
  const recorded = { ...owner, confirmations: [{ fieldName: 'netQuantity', value: '100g', quote: 'NET WT 100g' }] };
  const html = render(recorded);
  assert.match(html, /Confirmed by you · not independently verified/);
  assert.match(html, /NET WT 100g/);
  assert.match(html, />needs-review</);
  assert.doesNotMatch(html, />Confirm<|Automated checks passed|>pass</);
  assert.match(render({ ...recorded, isOwner: false }), /Confirmed by scan owner · not independently verified/);
  console.log('PASS: AI reading, manual checks, owner-only mismatch and legacy acknowledgement');
  const grouped = render({
    overallStatus: 'non-compliant',
    signoff: { allDeclarationsRead: false, manualChecks: ['Placement'] },
    fields: [
      { ...suggestion, effectiveStatus: 'pass', readBy: 'ai', confidence: 84 },
      { ...agreed, fieldName: 'genericName', value: 'Soap', readBy: 'both', effectiveStatus: 'pass' },
      { fieldName: 'manufacturer', effectiveStatus: 'exempt', ruleStatus: 'exempt' },
      { fieldName: 'mrp', effectiveStatus: 'fail', ruleStatus: 'fail', value: 'Rs 0' },
      { fieldName: 'consumerCare', value: '1234567890', mismatch: true, effectiveStatus: 'needs-review' },
      { fieldName: 'mfgDate', value: '01/2026', aiSuggestion: '02/2026', effectiveStatus: 'needs-review' },
      ...['fontSize', 'placement', 'gmLabel', 'vegNonVegDot', 'readability', 'misleadingWords']
        .map(fieldName => ({ fieldName, effectiveStatus: 'needs-review' })),
    ],
  });
  const visible = grouped.replace(/<details\b.*?<\/details>/gs, '');
  const sections = [...visible.matchAll(/<section\b[^>]*><h3[^>]*>(.*?)<\/h3>(.*?)<\/section>/gs)];
  const byTitle = Object.fromEntries(sections.map(([, title, body]) => [title, body]));
  assert.match(grouped, /2 declarations read, 4 need attention/);
  assert.match(byTitle['Declarations read'], /bg-green-50.*Soap.*Confirmed by 2 readers.*100g.*AI-read/s);
  assert.match(byTitle['Needs checking'], /MRP.*bg-red-50.*bg-amber-50.*Gemini and OCR disagree.*Mismatch reported/s);
  assert.equal((byTitle['Physical inspection'].match(/bg-blue-50/g) || []).length, 3);
  assert.match(byTitle['Physical inspection'], /Placement.*GM label.*Veg \/ non-veg/s);
  assert.match(byTitle['Photo quality'], /Readability/);
  assert.match(byTitle['Other checks'], /Misleading words/);
  assert.equal(grouped.match(/<details\b/g).length, 12);
  assert.doesNotMatch(grouped, /<details[^>]*\bopen\b/);
  assert.doesNotMatch(visible, /NET WT 100g|Engine status|OCR confidence/);
  assert.match(grouped, /OCR confidence: 84%/);
  for (const result of [grouped, passed, mismatch]) {
    assert.doesNotMatch(result.replace(/<details\b.*?<\/details>/gs, '').replace(/<[^>]+>/g, ''), /compliant/i);
  }
  assert.match(byTitle['Not found on this photo'], /Country of origin.*Not printed or not read\. Check the label\./s);
  assert.doesNotMatch(grouped, /Numeral height|Rule 7|fontSize|Measurement unavailable/i);
  const domestic = render({ product: { category: 'food' }, fields: [
    { ...suggestion, effectiveStatus: 'pass', readBy: 'ai', reason: 'Not detected in this photo' },
    { fieldName: 'manufacturer', readBy: 'ai', aiSuggestion: 'GITS', ruleStatus: 'exempt', effectiveStatus: 'pass' },
    { fieldName: 'countryOfOrigin', ruleStatus: 'exempt', effectiveStatus: 'needs-review' },
  ], signoff: { manualChecks: ['Numeral height (Rule 7)'] } });
  assert.match(domestic, /2 declarations read, 4 need attention/);
  assert.match(domestic, /Manufacturer.*>pass<.*GITS.*AI-read/s);
  assert.doesNotMatch(domestic, /Exempt for food|Not applicable|Country of origin/);
  assert.doesNotMatch(domestic.replace(/<details\b.*?<\/details>/gs, ''), /Not detected in this photo|Rule 7|Numeral height/);
  assert.match(domestic, /<details[^>]*>.*Not detected in this photo.*<\/details>/s);
  assert.doesNotMatch(domestic.split('Not found on this photo')[1], /Country of origin/);
  console.log('PASS: domestic excluded, exempt manufacturer read, missing origin separated, no Rule 7, collapsed OCR reason');
} finally {
  await server.close();
}
