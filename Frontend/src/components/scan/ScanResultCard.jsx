import { useState } from 'react';
import PropTypes from 'prop-types';
import FieldStatusRow from './FieldStatusRow';
import FontCalibratorBox from './FontCalibratorBox';
import { ShieldCheck, AlertTriangle, XCircle, FileText, Download, AlertCircle, Lock, Building } from 'lucide-react';
import { fieldDisplayStatus, adaptScanResponse, getScanField, getFontMeasurement } from '../../services/scanAdapter';
import ReportDownloadButton from '../../components/scan/ReportDownloadButton';
import fieldLabels from '../../shared/scanFieldLabels.json';

const label = name => Object.hasOwn(fieldLabels, name) ? fieldLabels[name] : name;

const declarations = ['genericName', 'netQuantity', 'mrp', 'mfgDate', 'manufacturer', 'consumerCare', 'countryOfOrigin'];
const physical = ['fontSize', 'placement', 'gmLabel', 'vegNonVegDot'];

// Older responses have no effectiveStatus. Keep unresolved advice under review.
function readingStatus(field) {
  if (field.mismatch) return 'needs-review';
  if (field.effectiveStatus) return fieldDisplayStatus(field.effectiveStatus);
  if (field.reviewRequired && !['fail', 'exempt'].includes(field.ruleStatus)) return 'needs-review';
  return fieldDisplayStatus(field.ruleStatus);
}

export default function ScanResultCard({ scanData, role, onFileComplaint, onLockCase, onMismatch, reporting }) {
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  if (!scanData) return null;

  const {
    scanId,
    isOwner,
    overallStatus,
    reviewRequired, signoff,
    images = [],
    fields = [],
    estimatedValues = [],
    violations = [],
    supplementaryMetadata = {},
  } = adaptScanResponse(scanData);

  const rows = declarations.map(name => getScanField(fields, name));
  const read = rows.filter(row => ['pass', 'exempt'].includes(readingStatus(row)));
  const attention = rows.filter(row => !read.includes(row));
  const count = read.filter(row => readingStatus(row) === 'pass').length;
  const manual = fields.filter(row => physical.includes(row.fieldName));
  const quality = fields.filter(row => row.fieldName === 'readability');
  const other = fields.filter(row => !declarations.includes(row.fieldName) && !manual.includes(row) && !quality.includes(row));

  function group(title, items, empty) {
    if (!items.length && !empty) return null;
    return (
      <section className="space-y-2 rounded-2xl border border-border bg-surface p-4">
        <h3 className="font-bold text-text-primary">{title}</h3>
        {!items.length && <p className="text-sm text-text-secondary">{empty}</p>}
        {items.map(field => (
          <FieldStatusRow key={field.fieldName} {...field} title={label(field.fieldName)}
            displayStatus={readingStatus(field)} manual={manual.includes(field)}
            declaration={declarations.includes(field.fieldName)}
            extractedValue={field.value == null ? null : String(field.value)}
            isOwner={isOwner} reporting={reporting}
            onMismatch={onMismatch && field.readBy && declarations.includes(field.fieldName)
              ? () => onMismatch(field.fieldName) : undefined}>
            {field.fieldName === 'fontSize' && <FontCalibratorBox {...getFontMeasurement(field)}
              isEstimated={estimatedValues.includes('fontSize')} />}
          </FieldStatusRow>
        ))}
      </section>
    );
  }

  const getStatusBanner = () => {
    // Keep confirmed violations visible even when another field needs review.
    switch (!signoff && reviewRequired && overallStatus === 'compliant' ? 'needs-review' : overallStatus) {
      case 'compliant':
      case 'pass':
        return {
          bg: signoff ? 'bg-primary text-white' : 'bg-green-800 text-white',
          icon: <ShieldCheck className="h-6 w-6" />,
          title: 'Automated checks passed',
          subtitle: 'Verify these automated findings before relying on them.',
        };
      case 'non-compliant':
      case 'fail':
        return {
          bg: 'bg-red-800 text-white',
          icon: <XCircle className="h-6 w-6" />,
          title: 'Violations flagged',
          subtitle: `${violations.length} recorded violation(s); inspect the field findings below.`,
        };
      case 'needs-review':
      default:
        return {
          bg: 'bg-status-needs-review text-white',
          icon: <AlertTriangle className="h-6 w-6" />,
          title: 'Manual Visual Review Required',
          subtitle: 'Certain label declarations require visual verification or physical dimensions.',
        };
    }
  };

  const banner = getStatusBanner();

  return (
    <div className="space-y-6 font-sans">
      <h1 className="text-xl font-extrabold text-primary">SahiScan | सही स्कैन</h1>
      {/* Top Banner */}
      <div className={`rounded-2xl p-6 shadow-md flex items-center justify-between gap-4 ${banner.bg}`}>
        <div className="flex items-center gap-4">
          <div className="rounded-xl bg-white/20 p-3 backdrop-blur-xs">
            {banner.icon}
          </div>
          <div>
            <h2 className="text-xl font-extrabold">{banner.title}</h2>
            <p className="text-xs text-white/90">{banner.subtitle}</p>
            {signoff && <>
              {signoff.allDeclarationsRead && <p className="mt-2 font-bold">All Rule 6 declarations read. Pending officer sign-off.</p>}
            </>}
            {!signoff && reviewRequired && <p className="mt-1 text-sm font-semibold">AI review required. Check suggestions against the original photo.</p>}
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2">
          <ReportDownloadButton scanId={scanId} format="pdf"
            className="flex items-center gap-1.5 rounded-lg bg-white/20 hover:bg-white/30 px-3 py-2 text-xs font-bold backdrop-blur-xs transition-colors"
          >
            <Download className="h-4 w-4" />
            <span>PDF Docket</span>
          </ReportDownloadButton>
          <ReportDownloadButton scanId={scanId} format="docx"
            className="flex items-center gap-1.5 rounded-lg bg-white/20 hover:bg-white/30 px-3 py-2 text-xs font-bold backdrop-blur-xs transition-colors"
          >
            <FileText className="h-4 w-4" />
            <span>DOCX</span>
          </ReportDownloadButton>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Label Image Viewer (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-4 space-y-3">
            <h3 className="text-sm font-bold text-text-primary flex items-center justify-between">
              <span>Evidence Image Docket</span>
              <span className="text-xs font-normal text-text-secondary">
                {images.length} panel(s)
              </span>
            </h3>

            {/* Main Preview */}
            <div className="relative aspect-4/3 w-full overflow-hidden rounded-xl border border-border bg-black/5">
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
            <div className="rounded-2xl border border-border bg-blue-50/50 p-4 space-y-2">
              <div className="flex items-center gap-2 text-primary font-bold text-xs">
                <Building className="h-4 w-4" />
                <span>Supplementary FSSAI Food License Data</span>
              </div>
              <p className="text-xs text-text-secondary leading-normal">
                FSSAI License: <span className="font-mono font-bold text-text-primary">{supplementaryMetadata.fssaiLicenseNumbers.join(', ')}</span>
              </p>
              <p className="text-[10px] text-text-secondary italic">
                Note: Food manufacturer address is governed by FSSA 2006 (Exempt under LM Rule 6(a)).
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-4 min-w-0">
          <p className="text-lg font-bold text-text-primary">
            {count} {count === 1 ? 'declaration' : 'declarations'} read, {attention.length} {attention.length === 1 ? 'needs' : 'need'} attention
          </p>
          {group('Declarations read', read, 'No declarations read yet.')}
          {group('Requires attention', attention, 'No outstanding declarations.')}
          {group('Physical inspection', manual)}
          {!manual.length && signoff?.manualChecks?.length > 0 && (
            <p className="rounded-xl bg-blue-50 p-3 text-blue-900">Manual checks: {signoff.manualChecks.join(' · ')}</p>
          )}
          {group('Photo quality', quality)}
          {group('Other checks', other)}

          {/* User & Inspector Action Footer */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
            <div className="flex gap-2 w-full sm:w-auto">
              <ReportDownloadButton scanId={scanId} format="pdf"
                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-4 py-2.5 text-xs font-bold text-text-primary hover:bg-bg transition-colors"
              >
                <Download className="h-4 w-4 text-primary" />
                <span>PDF Docket</span>
              </ReportDownloadButton>
              <ReportDownloadButton scanId={scanId} format="docx"
                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-4 py-2.5 text-xs font-bold text-text-primary hover:bg-bg transition-colors"
              >
                <FileText className="h-4 w-4 text-primary" />
                <span>DOCX Docket</span>
              </ReportDownloadButton>
            </div>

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
  scanData: PropTypes.object.isRequired,
  role: PropTypes.string,
  onFileComplaint: PropTypes.func,
  onLockCase: PropTypes.func,
};
