const { projectReadings } = require('./officerSignoff');
const { FIELDS } = require('./fieldCompare');
const path = require('node:path');
const PDFDocument = require('pdfkit');
const { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell,
  WidthType, ImageRun, Footer, PageNumber } = require('docx');
const { uploadRaw } = require('../config/cloudinary');
const { Report } = require('../models');
const { getImageDimensions } = require('../utils/imageDimensions.util');
const fieldLabels = require('../../../Frontend/src/shared/scanFieldLabels.json');

const FONT = path.join(__dirname, '../../assets/fonts/NotoSansDevanagari.ttf');
const TITLE = 'SahiScan | सही स्कैन - Label Compliance Inspection Report';
const NOTICE = 'Missing declarations are listed under Findings requiring review, not under Violations.';
const DISCLAIMER = 'AI findings are advisory and must be verified by an inspector.';
const label = name => Object.hasOwn(fieldLabels, name) ? fieldLabels[name] : name;
const date = value => value && !Number.isNaN(new Date(value).getTime()) ? new Date(value).toISOString() : 'Unavailable';
const status = field => field.ruleStatus || field.status || 'needs-review';
const HEADERS = ['Field', 'Reading', 'Reading status', 'Rule', 'Remarks'];

function content(scan, violations, viewerId) {
  // Keep stored findings intact. Only the export excludes physical height measurements.

  const { fields: projected, signoff } = projectReadings(scan);
  const hidden = new Set(projected.filter(row => row.effectiveStatus === 'exempt').map(row => row.fieldName));
  const visible = field => field.fieldName !== 'fontSize' && !hidden.has(field.fieldName) &&
    (status(field) !== 'exempt' || projected.some(row => row.fieldName === field.fieldName));
  const readings = projected.filter(visible);
  const fields = (scan.analysis?.fields || []).filter(visible).map(field => {
    const row = readings.find(f => f.fieldName === field.fieldName);
    return row?.reason ? { ...field, reason: row.reason } : field;
  });
  for (const row of readings) {
    if (!fields.some(f => f.fieldName === row.fieldName)) fields.push(row);
  }
  const notes = [];
  for (const row of readings) {
    const name = label(row.fieldName);
    const panel = row.evidence?.imageIndex;
    const quote = row.evidence?.quote ? ' — ' + (Number.isInteger(panel) ? 'Panel ' + (panel + 1) : 'Quote') +
      ' “' + row.evidence.quote + '”' : '';
    if (row.readBy === 'both') notes.push(name + ' — Confirmed by 2 readers' + quote);
    if (row.aiSuggestion) {
      const badge = row.readBy === 'ai' ? 'AI-read' : 'Readers disagree';
      notes.push(name + ' — ' + badge + ': ' + row.aiSuggestion + quote);
    }
    if (row.mismatch) notes.push(name + ' — Mismatch reported');
  }
  for (const entry of scan.confirmations || []) {
    if (!visible(entry) || entry.type === 'mismatch') continue;
    const who = viewerId && String(viewerId) === String(entry.confirmedBy) ? 'you' : 'scan owner';
    notes.push(label(entry.fieldName) + ' — Confirmed by ' + who + ' · not independently verified: ' +
      entry.value + ' — “' + entry.quote + '”');
  }
  const counts = { pass: 0, 'needs-review': 0, exempt: 0, fail: 0 };
  fields.forEach(field => { const key = status(field); counts[key in counts ? key : 'needs-review']++; });
  const rows = fields.map(field => {
    const row = readings.find(f => f.fieldName === field.fieldName);
    const value = field.value || row?.aiSuggestion;
    const estimated = field.estimated || scan.analysis?.estimatedValues?.includes(field.fieldName);
    return [
      label(field.fieldName), value || (row?.effectiveStatus === 'exempt' ? '—' : 'Not detected'),
      row?.effectiveStatus || 'needs-review', field.ruleRef || field.ruleReference || 'Unavailable',
      ['Engine result: ' + status(field), row?.readBy === 'ai' && row.effectiveStatus === 'pass' ? '' : field.reason,
        estimated ? 'Estimated. Physical dimensions are required for precise measurement.' : ''].filter(Boolean).join(' '),
    ];
  });
  // Use the exact result column printed by both export formats.
  const failed = fields.filter((_, i) => rows[i][2] === 'fail');
  const declaration = field => FIELDS.includes(field.fieldName);
  // Missing evidence is listed for review; violations contain only stored findings with evidence.
  const recorded = failed.map(field => violations?.find(v => v.fieldName === field.fieldName) || field);
  return {
    id: String(scan._id || 'Unavailable'),
    product: [['Product', scan.productId?.name || 'Unavailable'], ['Category', scan.productId?.category || 'Unavailable'],
      ['Scan ID', String(scan._id || 'Unavailable')], ['Scan date', date(scan.createdAt)],
      ['Report date', new Date().toISOString()]],
    summary: [
      'Verdict: ' + (failed.length ? 'Violations flagged' : signoff.allDeclarationsRead ? 'Declaration reading complete' : 'Needs review'),
      ...(['timeout', 'error'].includes(scan.geminiStatus)
        ? ['AI reader unavailable. Showing OCR results only.'] : []),
      ...(!failed.length && signoff.allDeclarationsRead ? ['All Rule 6 declarations read. Pending officer sign-off.'] : []),
      ...(signoff.manualChecks.length ? ['Manual checks: ' + signoff.manualChecks.join(', ')] : []),
      'Engine counts: ' + Object.entries(counts).map(([key, count]) => key + ' ' + count).join(' / '),
      'Warning, unknown and visual-verification statuses count as needs-review.', NOTICE, ...notes],
    declarations: rows.filter((_, i) => declaration(fields[i])),
    checks: rows.filter((_, i) => !declaration(fields[i])),
    findings: [...fields.filter((_, i) => rows[i][2] === 'needs-review').map(f => label(f.fieldName) + ' — ' + (f.reason || 'Verification required'))],
    violations: recorded.map(v => label(v.fieldName) + ' — ' + (v.reason || 'Stored violation')),
    exemptions: (scan.analysis?.exemptionsApplied || []).filter(note => !/fontSize|numeral height|rule\s*7\b/i.test(note)),
  };
}

async function evidence(scan, fetchImage) {
  return Promise.all((scan.imageUrls || []).map(async url => {
    try {
      const response = await fetchImage(url, { signal: AbortSignal.timeout(10000) });
      if (!response.ok) return null;
      const buffer = Buffer.from(await response.arrayBuffer());
      const png = buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
      const jpeg = buffer[0] === 255 && buffer[1] === 216;
      if (!png && !jpeg) return null;
      const dimensions = getImageDimensions(buffer);
      if (!(dimensions.width > 0 && dimensions.height > 0)) return null;
      return { buffer, type: png ? 'png' : 'jpg', ...dimensions };
    } catch { return null; }
  }));
}

async function buildPdfBuffer(scan, violations, { fetchImage = fetch, viewerId } = {}) {
  const data = content(scan, violations, viewerId);
  const images = await evidence(scan, fetchImage);
  const doc = new PDFDocument({ size: 'A4', margin: 51, bufferPages: true });
  const chunks = [];
  const done = new Promise((resolve, reject) => {
    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  doc.font(FONT).fontSize(16).fillColor('#3730a3').text(TITLE);
  doc.moveDown().fontSize(10).fillColor('#111827')
    .text('Subject: Compliance check under Legal Metrology (Packaged Commodities) Rules, 2011');
  const heading = text => {
    if (doc.y > 710) doc.addPage();
    doc.moveDown().fontSize(13).fillColor('#3730a3').text(text);
    doc.moveDown(0.4).fontSize(10).fillColor('#111827');
  };
  const table = (headers, rows, widths) => {
    const drawRow = (values, header = false) => {
      const height = Math.max(...values.map((value, i) =>
        doc.heightOfString(String(value), { width: widths[i] - 10 }))) + 12;
      if (doc.y + height > 765) {
        doc.addPage();
        if (!header) drawRow(headers, true);
      }
      const y = doc.y;
      let x = 51;
      values.forEach((value, i) => {
        doc.rect(x, y, widths[i], height).fillAndStroke(header ? '#eef2ff' : '#ffffff', '#cbd5e1');
        doc.fillColor('#111827').text(String(value), x + 5, y + 5, { width: widths[i] - 10 });
        x += widths[i];
      });
      doc.x = 51;
      doc.y = y + height;
    };
    drawRow(headers, true);
    (rows.length ? rows : [['Unavailable', ...headers.slice(1).map(() => '')]]).forEach(row => drawRow(row));
  };
  heading('1. Product details'); table(['Detail', 'Value'], data.product, [125, 368]);
  heading('2. Automated summary');
  data.summary.forEach(line => doc.text(line));
  heading('3. Rule 6 declarations'); table(HEADERS, data.declarations, [85, 90, 65, 60, 193]);
  heading('4. Rules 8, 9 and other checks'); table(HEADERS, data.checks, [85, 90, 65, 60, 193]);
  for (const [title, lines, empty] of [
    ['5. Findings requiring review', data.findings, 'No recorded review findings'],
    ['6. Violations', data.violations, 'No recorded violations'],
    ['7. Exemptions', data.exemptions, 'No recorded exemptions'],
  ]) { heading(title); (lines.length ? lines : [empty]).forEach(line => doc.text(line)); }
  heading('8. Evidence');
  if (!images.length) doc.text('Evidence unavailable');
  for (let i = 0; i < images.length; i++) {
    const image = images[i];
    if (doc.y > 430) doc.addPage();
    doc.text('Panel ' + (i + 1));
    if (!image) { doc.text('Evidence unavailable'); continue; }
    try {
      const height = Math.min(300, image.height * 493 / image.width);
      doc.image(image.buffer, 51, doc.y + 5, { fit: [493, height] });
      doc.y += height + 15;
    } catch { doc.text('Evidence unavailable'); }
  }
  heading('9. Verification');
  doc.text(DISCLAIMER).moveDown().text('Verified by ____________________')
    .text('Date ____________________').text('Signature ____________________');
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(i);
    doc.fontSize(8).fillColor('#475569').text(data.id + ' | Page ' + (i + 1), 51, 790, { lineBreak: false });
  }
  doc.end();
  return done;
}

// Keep Latin text in the document font and let Word shape Hindi runs separately.
function wordRuns(text, bold = false) {
  return String(text).split(/([\u0900-\u097f]+(?:[ \u200c\u200d]+[\u0900-\u097f]+)*)/u)
    .filter(Boolean).map(part => new TextRun({
      text: part, bold,
      ...(/[\u0900-\u097f]/u.test(part) && {
        font: { cs: 'Noto Sans Devanagari' }, complexScript: true,
      }),
    }));
}

async function buildDocxBuffer(scan, violations, { fetchImage = fetch, viewerId } = {}) {
  const data = content(scan, violations, viewerId);
  const images = await evidence(scan, fetchImage);
  const children = [];
  const para = text => new Paragraph({ children: wordRuns(text), spacing: { after: 120 } });
  const heading = text => children.push(new Paragraph({ children: wordRuns(text), heading: HeadingLevel.HEADING_1, keepNext: true }));
  const table = (headers, rows) => children.push(new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [headers, ...rows].map((row, index) => new TableRow({
      tableHeader: index === 0,
      children: row.map(value => new TableCell({ children: [new Paragraph({
        children: wordRuns(value, index === 0),
      })] })),
    })),
  }));
  children.push(new Paragraph({ children: wordRuns(TITLE), heading: HeadingLevel.TITLE }),
    para('Subject: Compliance check under Legal Metrology (Packaged Commodities) Rules, 2011'));
  heading('1. Product details'); table(['Detail', 'Value'], data.product);
  heading('2. Automated summary'); children.push(...data.summary.map(para));
  heading('3. Rule 6 declarations'); table(HEADERS, data.declarations);
  heading('4. Rules 8, 9 and other checks'); table(HEADERS, data.checks);
  for (const [title, lines, empty] of [
    ['5. Findings requiring review', data.findings, 'No recorded review findings'],
    ['6. Violations', data.violations, 'No recorded violations'],
    ['7. Exemptions', data.exemptions, 'No recorded exemptions'],
  ]) { heading(title); children.push(...(lines.length ? lines : [empty]).map(para)); }
  heading('8. Evidence');
  if (!images.length) children.push(para('Evidence unavailable'));
  images.forEach((image, index) => {
    children.push(para('Panel ' + (index + 1)));
    if (!image) { children.push(para('Evidence unavailable')); return; }
    const scale = Math.min(493 / image.width, 300 / image.height);
    children.push(new Paragraph({ children: [new ImageRun({
      data: image.buffer, type: image.type,
      transformation: { width: Math.round(image.width * scale), height: Math.round(image.height * scale) },
    })] }));
  });
  heading('9. Verification');
  children.push(para(DISCLAIMER), para('Verified by ____________________'),
    para('Date ____________________'), para('Signature ____________________'));
  return Packer.toBuffer(new Document({
    styles: { default: { document: { run: { font: 'Calibri', size: 20 } } } },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 },
      margin: { top: 1020, bottom: 1020, left: 1020, right: 1020 } } },
      footers: { default: new Footer({ children: [new Paragraph({
        children: [new TextRun(data.id + ' | Page '), new TextRun({ children: [PageNumber.CURRENT] })],
      })] }) }, children }],
  }));
}

const generatePdf = async (scan, violations, generatedBy) => {
  const generatedAt = new Date();
  const buffer = await buildPdfBuffer(scan, violations, { viewerId: generatedBy });
  const filename = `report-${scan._id}-${Date.now()}.pdf`;
  const result = await uploadRaw(buffer, filename);
  return Report.create({ templateVersion: 8, scanId: scan._id, fileUrl: result.secure_url, format: 'pdf', generatedBy, generatedAt });
};
const generateDocx = async (scan, violations, generatedBy) => {
  const generatedAt = new Date();
  const buffer = await buildDocxBuffer(scan, violations, { viewerId: generatedBy });
  const filename = `report-${scan._id}-${Date.now()}.docx`;
  const result = await uploadRaw(buffer, filename);
  return Report.create({ templateVersion: 8, scanId: scan._id, fileUrl: result.secure_url, format: 'docx', generatedBy, generatedAt });
};
module.exports = { generatePdf, generateDocx, buildPdfBuffer, buildDocxBuffer };
