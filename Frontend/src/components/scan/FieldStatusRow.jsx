import PropTypes from 'prop-types';
import { CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { fieldDisplayStatus } from '../../services/scanAdapter';

export default function FieldStatusRow({ title, ruleRef, ruleStatus, extractedValue, reason, isEstimated,
  reviewRequired, aiSuggestion, evidence, source, status, readBy, effectiveStatus, mismatch, confirmed, isOwner, onMismatch, reporting }) {
  const matched = readBy === 'both' || (!effectiveStatus && source === 'both' && ruleStatus === 'pass' && status === 'pass' &&
    extractedValue && !reviewRequired && !aiSuggestion);
  const getStatusBadge = () => {
    const legacy = reviewRequired && !['exempt', 'fail'].includes(ruleStatus) ? 'needs-review' : ruleStatus;
    switch (fieldDisplayStatus(mismatch ? 'needs-review' : effectiveStatus ?? legacy)) {
      case 'exempt':
        return {
          bg: 'bg-slate-50 text-slate-700 border-slate-200',
          icon: null,
          label: 'Exempt',
        };
      case 'pass':
        return {
          bg: 'bg-green-50 text-status-compliant border-green-200',
          icon: <CheckCircle2 className="h-4 w-4 text-status-compliant" />,
          label: 'pass',
        };
      case 'fail':
        return {
          bg: 'bg-red-50 text-status-non-compliant border-red-200',
          icon: <XCircle className="h-4 w-4 text-status-non-compliant" />,
          label: 'fail',
        };
      case 'needs-review':
      default:
        return {
          bg: 'bg-amber-50 text-status-needs-review border-amber-200',
          icon: <AlertTriangle className="h-4 w-4 text-status-needs-review" />,
          label: 'needs-review',
        };
    }
  };

  const badge = getStatusBadge();

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-border bg-surface hover:bg-bg/50 transition-colors">
      <div className="space-y-1 min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-sm text-text-primary">{title}</span>
          {ruleRef && (
            <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary">
              {ruleRef}
            </span>
          )}
          {isEstimated && (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
              Estimated
            </span>
          )}
        </div>

        {(!aiSuggestion || extractedValue) && <p className="text-xs font-mono text-text-secondary break-words">
          <span className="font-sans text-[11px] text-text-secondary/70">{aiSuggestion ? 'OCR reading: ' : 'Extracted: '}</span>
          {extractedValue ? `"${extractedValue}"` : <span className="italic text-text-secondary/50">Not detected</span>}
        </p>}
        {effectiveStatus && <p className="text-xs">Engine result: {ruleStatus || 'unknown'}</p>}
        {reason && <p className="text-xs text-text-secondary">{reason}</p>}
        {(matched || aiSuggestion) && (
          <div className="rounded-lg bg-slate-50 p-2 text-xs break-words">
            <span className="rounded bg-indigo-100 px-2 py-1 font-semibold">
              {matched ? 'Confirmed by 2 readers' : readBy === 'ai' ? 'AI-read' : 'AI suggestion, verify'}
            </span>
            {aiSuggestion && <>
              <p className="my-1 text-sm font-semibold">{aiSuggestion}</p>
              {extractedValue ? 'Gemini and OCR disagree. Check the photo.' : 'Only Gemini read this value. Check the photo.'}
            </>}
            {evidence?.quote && <blockquote className="whitespace-pre-wrap">
              {Number.isInteger(evidence.imageIndex) && <span>Panel {evidence.imageIndex + 1} · </span>}
              “{evidence.quote}”
            </blockquote>}
          </div>
        )}
        {confirmed && <p className="text-xs">{isOwner ? 'Confirmed by you · not independently verified'
          : 'Confirmed by scan owner · not independently verified'}</p>}
        {mismatch ? <p className="text-sm font-semibold">Mismatch reported</p> :
          isOwner && onMismatch && (
            <button type="button" disabled={reporting} onClick={onMismatch}
              aria-label={`Report mismatch for ${title}`}
              className="text-sm font-semibold text-primary underline disabled:opacity-50">
              Report mismatch
            </button>
          )}
      </div>

      <div className="shrink-0 flex items-center">
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${badge.bg}`}>
          {badge.icon}
          <span>{badge.label}</span>
        </span>
      </div>
    </div>
  );
}

FieldStatusRow.propTypes = {
  effectiveStatus: PropTypes.string,
  readBy: PropTypes.string,
  mismatch: PropTypes.bool,
  confirmed: PropTypes.bool,
  isOwner: PropTypes.bool,
  reporting: PropTypes.bool,
  onMismatch: PropTypes.func,
  title: PropTypes.string.isRequired,
  ruleRef: PropTypes.string,
  status: PropTypes.string.isRequired,
  ruleStatus: PropTypes.string,
  source: PropTypes.string,
  reviewRequired: PropTypes.bool,
  aiSuggestion: PropTypes.string,
  evidence: PropTypes.shape({ quote: PropTypes.string, imageIndex: PropTypes.number }),
  extractedValue: PropTypes.string,
  reason: PropTypes.string,
  isEstimated: PropTypes.bool,
};
