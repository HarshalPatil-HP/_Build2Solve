import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { load } from '../../services/workflow';

export const button = 'inline-block rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';
export const card = 'space-y-3 rounded-xl border border-border bg-surface p-5';
export const input = 'block w-full rounded-lg border border-border p-2 mt-1 bg-white';

export function WorkList({ path, paged = true, empty, children }) {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const url = paged ? path + '?limit=10&page=' + page : path;
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['work', user._id || user.id || user.email, url],
    queryFn: () => load(url), staleTime: 0, gcTime: 0,
  });
  if (isPending) return <p role="status">Loading…</p>;
  if (error) return <p role="alert">{error.message} <button onClick={() => refetch()}>Retry</button></p>;
  const rows = paged ? data.data : data;
  return <>
    {rows.length === 0 ? <p>{empty}</p> : children(rows, refetch)}
    {paged && data.totalPages > 1 && <div className="flex items-center gap-4">
      <button className={button} disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
      {page} / {data.totalPages}
      <button className={button} disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>Next</button>
    </div>}
  </>;
}

export function Action({ submit, label, type = 'button' }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run() {
    setError('');
    setBusy(true);
    try { await submit(); }
    catch (err) { setError(err.message || 'Could not save. Try again.'); }
    finally { setBusy(false); }
  }
  return <div>
    <button type={type} className={button} disabled={busy} onClick={run}>{busy ? 'Saving…' : label}</button>
    {error && <p role="alert" className="text-red-800">{error}</p>}
  </div>;
}

export function LocationForm({ children, submit, label }) {
  const [gps, setGps] = useState(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  function locate() {
    if (!navigator.geolocation) return setNotice('GPS unavailable. Enter the address manually.');
    setNotice('Getting location…');
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setGps(coords);
      setNotice('Coordinates will be shared with this submission.');
    }, () => setNotice('Location unavailable. Enter the address manually.'), { timeout: 8000 });
  }
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try { await submit(event.currentTarget); }
    catch (err) { setError(err.message || 'Submission failed. Please try again.'); }
    finally { setBusy(false); }
  }
  return <form className={card} onSubmit={save}>
    {children}
    <label className="block">Site address, city and state
      <input required name="address" className={input} maxLength={300} />
    </label>
    {gps && <>
      <input type="hidden" name="latitude" value={gps.latitude} />
      <input type="hidden" name="longitude" value={gps.longitude} />
      <p>{gps.latitude.toFixed(5)}, {gps.longitude.toFixed(5)}</p>
    </>}
    <button type="button" className="text-primary underline" onClick={gps ? () => {
      setGps(null); setNotice('');
    } : locate}>{gps ? 'Remove coordinates' : 'Attach current GPS location (optional)'}</button>
    <p role="status" className="text-sm">{notice}</p>
    {error && <p role="alert" className="text-red-800">{error}</p>}
    <button className={button} disabled={busy}>{busy ? 'Saving…' : label}</button>
  </form>;
}
