import { useState, useEffect } from 'react';
import { useParams, useLocation, useNavigate, Link } from 'react-router-dom';
import ScanResultCard from '../../components/scan/ScanResultCard';
import { scanService } from '../../services/scanService';
import { useAuth } from '../../context/AuthContext';
import { adaptScanResponse } from '../../services/scanAdapter';
import { ArrowLeft, Loader2, AlertCircle } from 'lucide-react';

export default function ScanResultPage({ guest = false }) {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { role } = useAuth();

  const visit = role === 'inspector' && location.state?.visit;
  const [linkError, setLinkError] = useState(false);
  const [linked, setLinked] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!visit) return;
    let current = true;
    import('../../services/workflow').then(({ addScan }) => addScan(visit, id))
      .then(() => { if (current) setLinked(true); })
      .catch(() => { if (current) setLinkError(true); });
    return () => { current = false; };
  }, [visit, id, attempt]);

  const [scan, setScan] = useState(location.state?.scan || null);
  const [loading, setLoading] = useState(!location.state?.scan);
  const [error, setError] = useState(null);
  const [reporting, setReporting] = useState(false);
  const [mismatchError, setMismatchError] = useState(null);

  const reportMismatch = async fieldName => {
    setReporting(true);
    setMismatchError(null);
    try {
      const response = await scanService.reportMismatch(id, fieldName);
      const updated = response.data ?? response;
      // Replace the original upload snapshot so refresh retains the mismatch.
      navigate(location.pathname, { replace: true, state: { ...location.state, scan: updated } });
    } catch {
      setMismatchError('Could not record mismatch. Please try again.');
    } finally {
      setReporting(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const uploaded = location.state?.scan;
    if (uploaded && adaptScanResponse(uploaded).scanId === id) {
      setScan(uploaded);
      setLoading(false);
      setError(null);
    } else if (id) {
      setLoading(true);
      setError(null);
      scanService.getScanById(id, guest)
        .then((res) => {
          if (!cancelled) setScan(res.data || res);
        })
        .catch((err) => {
          if (!cancelled) setError(err.message || 'Failed to fetch scan details');
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }
    return () => { cancelled = true; };
  }, [id, location.state, guest]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center space-y-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm font-semibold text-text-secondary">Retrieving statutory scan docket...</p>
      </div>
    );
  }

  if (error || !scan) {
    return (
      <div className="max-w-lg mx-auto py-12 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-status-non-compliant">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h3 className="text-lg font-bold text-text-primary">Scan Docket Not Found</h3>
        <p className="text-xs text-text-secondary">{error || 'Unable to load scan details.'}</p>
        <button
          type="button"
          onClick={() => navigate(guest ? '/try' : '/history')}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-primary-light"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{guest ? 'Scan again' : 'Return to History'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate(guest ? '/try' : visit ? '/inspections/' + visit : '/history')}
          className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text-secondary hover:bg-bg transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>

        <span className="text-xs font-mono text-text-secondary">
          Docket ID: <span className="font-bold text-text-primary">{id}</span>
        </span>
      </div>

      {mismatchError && <p role="alert" className="text-red-700">{mismatchError}</p>}
      <div className="flex flex-wrap items-center gap-4">
        {(guest || role === 'user' || role === 'inspector') &&
          <Link className="rounded-lg bg-primary px-5 py-3 text-white" to={'/complaints/new?scan=' + id + (guest ? '&guest=1' : '')}>
            {guest ? 'Sign in to file a complaint' : 'File a complaint'}
          </Link>}
        {guest && <Link to="/try">Scan another product</Link>}
        {visit && (linked ? <>
          <Link to={'/scan?inspection=' + visit}>Scan next product</Link>
          <Link to={'/inspections/' + visit}>View inspection</Link>
        </> : linkError ? <button onClick={() => { setLinkError(false); retry(attempt + 1); }}>Scan saved separately. Retry adding to inspection</button> : <span>Adding to inspection...</span>)}
      </div>
      <ScanResultCard
        hideReports={guest || role === 'user'}
        onMismatch={reportMismatch}
        reporting={reporting}
        scanData={scan}
        role={role}
      />
    </div>
  );
}
