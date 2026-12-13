import PropTypes from 'prop-types';
import { CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { fieldDisplayStatus } from '../../services/scanAdapter';

export default function FieldStatusRow({ title, ruleRef, ruleStatus, extractedValue, reason, isEstimated,
  reviewRequired, aiSuggestion, evidence, source, status, confirmed, isOwner, onConfirm, confirming }) {
  const matched = source === 'both' && ruleStatus === 'pass' && status === 'pass' &&
    extractedValue && !reviewRequired && !aiSuggestion;
  const getStatusBadge = () => {
    switch (reviewRequired && !['exempt', 'fail'].includes(ruleStatus) ? 'needs-review' : fieldDisplayStatus(ruleStatus)) {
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
        {matched && <p className="text-xs font-semibold text-status-compliant">
          Confirmed by 2 readers · Gemini and OCR agree on this value
        </p>}

        {reason && (!aiSuggestion || extractedValue || ruleStatus !== 'needs-review') && (
          <p className="text-xs text-text-secondary/90 leading-normal">
            {reason}
          </p>
        )}
        {reviewRequired && (
          <div className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-950 break-words">
            {aiSuggestion ? <>
              <span className="inline-block rounded bg-amber-200 px-2 py-1 font-semibold">
                {confirmed ? (isOwner ? 'Confirmed by you · not independently verified'
                  : 'Confirmed by scan owner · not independently verified') : 'AI suggestion, verify'}
              </span>
              <p className="my-1 text-sm font-semibold">{aiSuggestion}</p>
              <p>{extractedValue ? 'Gemini and OCR disagree. Check the photo.' : 'Only Gemini read this value. Check the photo.'}</p>
              {evidence?.quote && <blockquote className="whitespace-pre-wrap">
                {Number.isInteger(evidence.imageIndex) && <span>Panel {evidence.imageIndex + 1} · </span>}
                “{evidence.quote}”
              </blockquote>}
              {isOwner && !confirmed && evidence?.quote && onConfirm && (
                <button type="button" disabled={confirming} onClick={onConfirm}
                  aria-label={`Confirm ${title}`}
                  className="mt-2 rounded-lg bg-primary px-3 py-2 font-semibold text-white disabled:opacity-50">
                  Confirm
                </button>
              )}
            </> : 'AI review required'}
          </div>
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
  confirmed: PropTypes.bool,
  isOwner: PropTypes.bool,
  confirming: PropTypes.bool,
  onConfirm: PropTypes.func,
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
