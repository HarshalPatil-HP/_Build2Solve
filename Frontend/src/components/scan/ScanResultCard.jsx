import { useState } from 'react';
import PropTypes from 'prop-types';
import FieldStatusRow from './FieldStatusRow';
import { CheckCircle, AlertTriangle, XCircle, FileText, Download, AlertCircle, Lock, Building } from 'lucide-react';
import { fieldDisplayStatus, adaptScanResponse, groupDeclarations } from '../../services/scanAdapter';
import ReportDownloadButton from '../../components/scan/ReportDownloadButton';
import fieldLabels from '../../shared/scanFieldLabels.json';

const label = name => Object.hasOwn(fieldLabels, name) ? fieldLabels[name] : name;

const declarations = ['genericName', 'netQuantity', 'mrp', 'mfgDate', 'manufacturer', 'consumerCare', 'countryOfOrigin'];
const physical = ['placement', 'gmLabel', 'vegNonVegDot'];

// Older responses have no effectiveStatus. Keep unresolved advice under review.
function readingStatus(field) {
  if (field.mismatch) return 'needs-review';
  if (field.effectiveStatus) return fieldDisplayStatus(field.effectiveStatus);
  if (field.reviewRequired && !['fail', 'exempt'].includes(field.ruleStatus)) return 'needs-review';
  return fieldDisplayStatus(field.ruleStatus);
}

export default function ScanResultCard({ scanData, hideReports = false, role, onFileComplaint, onLockCase, onMismatch, reporting }) {
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  if (!scanData) return null;

  const {
    scanId,
    isOwner,
    overallStatus,
    reviewRequired, signoff, geminiStatus,
    images = [],
    fields = [],
    productName, category,
    supplementaryMetadata = {},
  } = adaptScanResponse(scanData);

  const { read, missing, checking, count, attention } = groupDeclarations(fields);
  const manualLabels = signoff?.manualChecks?.filter(name => !/fontSize|numeral height|rule 7\b/i.test(name)) || [];
  const manual = fields.filter(row => physical.includes(row.fieldName));
  const quality = fields.filter(row => row.fieldName === 'readability');
  const other = fields.filter(row => row.fieldName !== 'fontSize' && !declarations.includes(row.fieldName) && !manual.includes(row) && !quality.includes(row));

  function group(title, items, empty) {
    if (!items.length && !empty) return null;
    return (
      <section className="mt-6 divide-y divide-border">
        <h3 className="pb-2 text-xs font-bold uppercase tracking-wider text-text-secondary">{title}</h3>
        {!items.length && <p className="text-sm text-text-secondary">{empty}</p>}
        {items.map(field => (
          <FieldStatusRow key={field.fieldName} {...field} title={label(field.fieldName)}
            category={category} displayStatus={field.displayStatus ?? readingStatus(field)} manual={manual.includes(field)}
            declaration={declarations.includes(field.fieldName)}
            extractedValue={field.value == null ? null : String(field.value)}
            isOwner={isOwner} reporting={reporting}
            onMismatch={!hideReports && onMismatch && !field.domestic && field.readBy && declarations.includes(field.fieldName)
              ? () => onMismatch(field.fieldName) : undefined} />
        ))}
      </section>
    );
  }

  // Count exactly the badges rendered by group(), including legacy results.
  const visible = [...read, ...missing, ...checking, ...manual, ...quality, ...other];
  const failures = visible.filter(row => (row.displayStatus ?? readingStatus(row)) === 'fail');
  const allRead = signoff?.allDeclarationsRead === true && attention === 0 && count > 0;
  const banner = failures.length ? {
    bg: 'bg-red-800 text-white',
    icon: <XCircle className="h-6 w-6" />,
    title: 'Violations flagged',
    subtitle: failures.map(row => label(row.fieldName)).join(' · '),
  } : allRead ? {
    bg: 'bg-emerald-800 text-white',
    icon: <CheckCircle className="h-6 w-6" />,
    title: 'Declaration reading complete',
    subtitle: 'All Rule 6 declarations read. Pending officer sign-off.',
  } : {
    bg: 'bg-amber-800 text-white',
    icon: <AlertTriangle className="h-6 w-6" />,
    title: 'Needs review',
    subtitle: 'Check the outstanding declarations against the label.',
  };

  return (
    <div className="bg-surface font-sans">

      {/* Top Banner */}
      <div className={`px-5 py-4 flex flex-wrap items-center justify-between gap-4 ${banner.bg}`}>
        <div className="flex items-center gap-4">
          <div className="rounded-xl bg-white/20 p-3 backdrop-blur-xs">
            {banner.icon}
          </div>
          <div>
            <h2 className="text-xl font-extrabold">{banner.title}</h2>
            <p className="text-xs text-white/90">{banner.subtitle}</p>
            {!allRead && (count > 0 || attention > 0) && (
              <div className="mt-2 flex flex-wrap gap-2" aria-label="Declaration reading summary">
                {count > 0 && <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-950">
                  {count} declaration{count === 1 ? '' : 's'} passed
                </span>}
                {attention > 0 && <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-950">
                  {attention} need attention
                </span>}
              </div>
            )}
            {['timeout', 'error'].includes(geminiStatus) && (
              <p className="mt-2 text-sm">AI reader unavailable. Showing OCR results only.</p>
            )}
            <details className="mt-2 text-xs">
              <summary className="cursor-pointer">Technical details</summary>
              <p>Stored overallStatus: {scanData.data?.overallStatus ?? scanData.overallStatus ?? scanData.scan?.overallStatus ?? overallStatus}</p>
            </details>
            {!signoff && reviewRequired && <p className="mt-1 text-sm font-semibold">AI review required. Check suggestions against the original photo.</p>}
          </div>
        </div>

        {!hideReports && <div className="flex items-center gap-2">
          <ReportDownloadButton scanId={scanId} format="pdf"
            className="flex items-center gap-1.5 rounded-lg bg-white/20 hover:bg-white/30 px-3 py-2 text-xs font-bold backdrop-blur-xs transition-colors"
          >
            <Download className="h-4 w-4" />
            <span>PDF</span>
          </ReportDownloadButton>
          <ReportDownloadButton scanId={scanId} format="docx"
            className="flex items-center gap-1.5 rounded-lg bg-white/20 hover:bg-white/30 px-3 py-2 text-xs font-bold backdrop-blur-xs transition-colors"
          >
            <FileText className="h-4 w-4" />
            <span>DOCX</span>
          </ReportDownloadButton>
        </div>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 lg:divide-x divide-border">
        {/* Left Column: Label Image Viewer (5 cols) */}
        <div className="lg:col-span-5 min-w-0 lg:sticky lg:top-20 self-start space-y-4">
          <div className="p-5 space-y-3">
            <h3 className="text-sm font-bold text-text-primary flex items-center justify-between">
              <span>Label photo</span>
              <span className="text-xs font-normal text-text-secondary">
                {images.length ? (activeImageIdx + 1) + ' / ' + images.length : '—'}
              </span>
            </h3>

            {/* Main Preview */}
            <div className="relative aspect-square w-full overflow-hidden bg-slate-50">
              {images.length > 0 ? (
                <img
                  src={typeof images[activeImageIdx] === 'string' ? images[activeImageIdx] : images[activeImageIdx]?.url}
                  alt="Label Panel"
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-text-secondary">
                  No image preview available
                </div>
              )}
            </div>

            {/* Thumbnail selector */}
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 transition-all ${
                      activeImageIdx === idx ? 'border-primary shadow-xs' : 'border-transparent opacity-60'
                    }`}
                  >
                    <img src={typeof img === 'string' ? img : img?.url} alt={`Panel ${idx + 1}`} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* FSSAI Supplementary Info Box */}
          {supplementaryMetadata?.fssaiLicenseNumbers?.length > 0 && (
            <div className="px-5 pb-4 space-y-2">
              <div className="flex items-center gap-2 text-primary font-bold text-xs">
                <Building className="h-4 w-4" />
                <span>Supplementary FSSAI Food License Data</span>
              </div>
              <p className="text-xs text-text-secondary leading-normal">
                FSSAI License: <span className="font-mono font-bold text-text-primary">{supplementaryMetadata.fssaiLicenseNumbers.join(', ')}</span>
              </p>

            </div>
          )}
        </div>

        <div className="lg:col-span-7 min-w-0 p-5 lg:p-7">
          <h1 className="text-2xl font-bold text-text-primary break-words">{productName || 'Label inspection'}</h1>
          <p className="mt-1 text-sm font-semibold text-text-secondary">
            {count} {count === 1 ? 'declaration' : 'declarations'} read, {attention} {attention === 1 ? 'needs' : 'need'} attention
          </p>
          {group('Declarations read', read, 'No declarations read yet.')}
          {group('Not found on this photo', missing)}
          {group('Needs checking', checking)}
          {group('Physical inspection', manual)}
          {!manual.length && manualLabels.length > 0 && (
            <p className="rounded-xl bg-blue-50 p-3 text-blue-900">Manual checks: {manualLabels.join(' · ')}</p>
          )}
          {group('Photo quality', quality)}
          {group('Other checks', other)}

          <div className="mt-3 flex gap-3">
            {role === 'user' && overallStatus === 'non-compliant' && onFileComplaint && (
              <button
                type="button"
                onClick={onFileComplaint}
                className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-red-700 transition-colors"
              >
                <AlertCircle className="h-4 w-4" />
                <span>File Consumer Complaint</span>
              </button>
            )}

            {role === 'inspector' && onLockCase && (
              <button
                type="button"
                onClick={onLockCase}
                className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-primary-light transition-colors"
              >
                <Lock className="h-4 w-4" />
                <span>Formalize & Lock Inspection Case</span>
              </button>
            )}
          </div>
        </div>
      </div>
      <footer className="border-t border-border pt-4 text-center text-sm text-text-secondary">AI findings are advisory and must be verified by an inspector.</footer>
    </div>
  );
}

ScanResultCard.propTypes = {
  onMismatch: PropTypes.func,
  reporting: PropTypes.bool,
  hideReports: PropTypes.bool,
  scanData: PropTypes.object.isRequired,
  role: PropTypes.string,
  onFileComplaint: PropTypes.func,
  onLockCase: PropTypes.func,
};
