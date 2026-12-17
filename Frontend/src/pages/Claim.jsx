import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import apiClient from '../services/apiClient';

export default function Claim({ children }) {
  const [params, setParams] = useSearchParams();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!params.has('guest')) return children;
  async function claim() {
    const scan = params.get('scan');
    setBusy(true);
    try {
      if (!/^[a-f0-9]{24}$/.test(scan)) throw new Error('Invalid scan');
      await apiClient.post('/scans/' + scan + '/claim');
      setParams({ scan }, { replace: true });
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <section className="space-y-4">
    <h1 className="text-2xl font-bold">Attach this scan to your complaint</h1>
    <p>This will save the guest scan to your account history. You can review your complaint before submitting.</p>
    {error && <p role="alert">{error}</p>}
    <button className="rounded-lg bg-primary p-3 text-white" disabled={busy} onClick={claim}>Save and continue</button>
    <Link className="ml-4" to="/scan">Scan again</Link>
  </section>;
}
