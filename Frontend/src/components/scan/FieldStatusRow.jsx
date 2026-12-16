import PropTypes from 'prop-types';
import { fieldDisplayStatus } from '../../services/scanAdapter';

const colors = {
  pass: 'bg-green-50 border-green-200 text-green-900',
  exempt: 'bg-slate-50 border-slate-200 text-slate-700',
  fail: 'bg-red-50 border-red-200 text-red-900',
  'needs-review': 'bg-amber-50 border-amber-200 text-amber-950',
  manual: 'bg-blue-50 border-blue-200 text-blue-900',
};

export default function FieldStatusRow({ fieldName, title, ruleRef, ruleStatus, extractedValue, reason, confidence,
  reviewRequired, aiSuggestion, evidence, source, status, readBy, effectiveStatus, mismatch, confirmed,
  isOwner, onMismatch, reporting, displayStatus, manual, declaration, children }) {
  const technicalValue = manual || fieldName === 'readability';
  const result = displayStatus ?? fieldDisplayStatus(ruleStatus);
  const tone = manual && result === 'needs-review' ? 'manual' : result;
  const matched = readBy === 'both' || (!effectiveStatus && source === 'both' && ruleStatus === 'pass' &&
    status === 'pass' && extractedValue && !reviewRequired && !aiSuggestion);
  const badge = matched ? 'Confirmed by 2 readers' : readBy === 'ai' ? 'AI-read' :
    aiSuggestion ? 'AI suggestion, verify' : readBy === 'ocr' ? 'OCR' : null;

  function shortReason() {
    if (mismatch) return 'Mismatch reported. Check the label.';
    if (result === 'fail' || result === 'exempt') return reason;
    if (tone !== 'needs-review') return null;
    if (!declaration) return reason;
    if (aiSuggestion && extractedValue) return 'Gemini and OCR disagree. Check the photo.';
    if (aiSuggestion) return 'Only Gemini read this value. Check the photo.';
    if (!extractedValue) return 'Not found by OCR or AI. Check the label.';
    return 'Check the reading against the label.';
  }
  const message = shortReason();
  return (
    <article className={`space-y-1 rounded-xl border p-3 text-sm break-words ${colors[tone]}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-semibold">{title}</h4>
        <span className="text-xs font-bold">{tone === 'exempt' ? 'Exempt' : tone === 'manual' ? 'Manual check' : tone}</span>
      </div>
      {extractedValue && !technicalValue && <p>{aiSuggestion && 'OCR: '}{extractedValue}</p>}
      {aiSuggestion && <p className="font-semibold">{aiSuggestion}</p>}
      {badge && <span className="inline-block rounded bg-white/80 px-2 py-1 text-xs font-semibold">{badge}</span>}
      {message && <p>{message}</p>}
      <details className="text-xs">
        <summary className="cursor-pointer py-1 font-semibold">Technical details</summary>
        <p>Engine status: {ruleStatus || 'unknown'} · Contract status: {status || 'unknown'}</p>
        {ruleRef && <p>{ruleRef}</p>}
        <p>OCR confidence: {Number.isFinite(confidence) ? confidence + '%' : 'Unavailable'}</p>
        {technicalValue && extractedValue && <p>{extractedValue}</p>}
        {reason && reason !== message && <p>{reason}</p>}
        {evidence?.quote && <blockquote className="whitespace-pre-wrap">
          {Number.isInteger(evidence.imageIndex) && <span>Panel {evidence.imageIndex + 1} · </span>}
          “{evidence.quote}”
        </blockquote>}
        {confirmed && <p>{isOwner ? 'Confirmed by you · not independently verified'
          : 'Confirmed by scan owner · not independently verified'}</p>}
        {children}
      </details>
      {isOwner && onMismatch && !mismatch && (
        <button type="button" disabled={reporting} onClick={onMismatch}
          aria-label={`Report mismatch for ${title}`}
          className="text-xs font-semibold underline disabled:opacity-50">
          Report mismatch
        </button>
      )}
    </article>
  );
}

FieldStatusRow.propTypes = {
  fieldName: PropTypes.string,
  displayStatus: PropTypes.string,
  manual: PropTypes.bool,
  declaration: PropTypes.bool,
  confidence: PropTypes.number,
  children: PropTypes.node,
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
