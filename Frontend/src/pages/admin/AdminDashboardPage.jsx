import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { loadDashboardSummary } from '../../services/dashboardService';

const card = 'rounded-xl border border-border bg-surface p-5 shadow-xs';

function CountChart({ title, rows, axis, empty }) {
  return <section className={card}>
    <h2 className="mb-4 font-semibold">{title}</h2>
    {!Array.isArray(rows) ? <p>Data unavailable</p> : rows.length === 0 ? <p>{empty}</p> :
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows}>
            <XAxis dataKey={axis} fontSize={11} />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="count" fill="var(--color-primary, #4338ca)" />
          </BarChart>
        </ResponsiveContainer>
      </div>}
  </section>;
}

export function DashboardSummary({ data, error }) {
  if (error) return <p role="alert">Could not load dashboard summary.</p>;
  if (data === undefined) return <p role="status">Loading dashboard summary…</p>;
  return <>
    <dl className="grid gap-4 sm:grid-cols-2">
      <div className={card}><dt>Total label scans</dt><dd className="text-2xl font-bold">{data?.totalScans ?? 'Unavailable'}</dd></div>
      <div className={card}><dt>Compliance rate</dt><dd className="text-2xl font-bold">{data?.complianceRate == null ? 'Unavailable' : data.complianceRate + '%'}</dd></div>
    </dl>
    <div className="grid gap-4 lg:grid-cols-2">
      <CountChart title="Violations by field, all time" rows={data?.violationsByField} axis="field" empty="No recorded violations." />
      <CountChart title="Scan volume, last 30 days" rows={data?.scansOverTime} axis="_id" empty="No scans in the last 30 days." />
    </div>
  </>;
}

export default function AdminDashboardPage() {
  const [state, setState] = useState({});
  useEffect(() => {
    let active = true;
    loadDashboardSummary().then(result => {
      if (active) setState(result);
    });
    return () => { active = false; };
  }, []);
  return <main className="space-y-6">
    <h1 className="text-2xl font-bold">Admin dashboard</h1>
    <nav className="flex gap-4 flex-wrap text-primary underline">
      <Link to="/admin/complaints">Complaint register</Link>
      <Link to="/admin/inspectors">Manage inspectors</Link>
    </nav>
    <DashboardSummary {...state} />
  </main>;
}
