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
  const consent = page.match(/<input[^>]*name="useAi"[^>]*>/)?.[0];
  assert.match(consent, /type="checkbox"/);
  assert.doesNotMatch(consent, /checked/);
  assert(page.includes('Images are processed by Google Gemini; do not upload personal or confidential photos.'));
  console.log('PASS: optional Gemini checkbox starts unchecked with privacy notice');
  const { default: Row } = await server.ssrLoadModule('/src/components/scan/FieldStatusRow.jsx');
  const { default: Font } = await server.ssrLoadModule('/src/components/scan/FontCalibratorBox.jsx');
  for (const status of [undefined, null, '', 'unknown', 'exempt']) {
    const html = renderToStaticMarkup(createElement(Row, { title: 'MRP', status }));
    assert.match(html, />needs-review</);
    assert.doesNotMatch(html, />pass</);
  }
  const missing = renderToStaticMarkup(createElement(Font));
  const exempt = renderToStaticMarkup(createElement(Row, {
    title: 'Manufacturer', status: 'needs-review', ruleStatus: 'exempt', reason: 'Food exemption',
  }));
  assert.match(exempt, />Exempt</);
  assert.match(exempt, /Food exemption/);
  assert.match(missing, /Measurement unavailable/);
  assert.doesNotMatch(missing, /2\.8|4\.0|330/);
  const measured = renderToStaticMarkup(createElement(Font, { measuredMm: 1.25, reqMinMm: 1.5 }));
  assert.match(measured, /1\.25/);
  assert.match(measured, /1\.5/);
  console.log('PASS: rendered unknown statuses need review; missing font stays unavailable; real measurements render');
  const { default: Card } = await server.ssrLoadModule('/src/components/scan/ScanResultCard.jsx');
  const render = data => renderToStaticMarkup(createElement(Card, {
    role: 'user', scanData: { overallStatus: 'compliant', ...data },
  }));
  for (const value of [null, '94g']) {
    const html = render({ fields: [{ fieldName: 'netQuantity', value, ruleStatus: value ? 'pass' : null,
      reviewRequired: true, aiSuggestion: '949g', evidence: { quote: 'NET WT 949g', imageIndex: 1 } }] });
    assert.match(html, /AI suggestion, verify/);
    assert.match(html, />949g</);
    assert.match(html, /NET WT 949g/);
    assert.match(html, /Panel 2/);
    assert.match(html, /AI review required/);
    assert.doesNotMatch(html, /Automated checks passed|bg-status-compliant|>pass</);
    if (value) assert.match(html, /94g/);
  }
  assert.doesNotMatch(render({ reviewRequired: true }), /Automated checks passed/);
  assert.match(render({ reviewRequired: true, overallStatus: 'non-compliant' }), /Non-Compliance Flagged/);
  assert.match(render({}), /Automated checks passed/);
  assert.doesNotMatch(render({}), /AI suggestion, verify|AI review required/);
  console.log('PASS: Result shows quoted advice, suppresses green while pending and retains violations');
} finally {
  await server.close();
}
