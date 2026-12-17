import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import ReportDownloadButton from '../../components/scan/ReportDownloadButton';
import { WorkList, Action, LocationForm, button, card, input } from './WorkList';
import { create, updateStatus } from '../../services/workflow';

const stages = { submitted: 'Submitted', 'under-review': 'In progress', resolved: 'Resolved' };

export function Complaint({ item, admin, refresh }) {
  const next = { submitted: 'under-review', 'under-review': 'resolved', escalated: 'resolved' }[item.status];
  return <article className={card + ' break-words'}>
    <div className="flex flex-wrap justify-between gap-2">
      <h2 className="font-bold">{item.productName} · {item.issue}</h2>
      <strong className="text-primary">{stages[item.status] || item.status}</strong>
    </div>
    <p className="text-sm">#{item._id} · {new Date(item.createdAt).toLocaleDateString('en-IN')}</p>
    {admin && <p>{item.raisedBy?.name} ({item.raisedBy?.role})</p>}
    <p>{item.shopName} · {item.address}</p>
    {item.latitude != null && <p>GPS {item.latitude}, {item.longitude}</p>}
    <p>{item.description}</p>
    <div className="flex gap-3 flex-wrap">
      {!admin && item.scanId && <Link className="underline self-center" to={'/scan/' + item.scanId + '/result'}>View scan</Link>}
      {admin && item.scanId && ['pdf','docx'].map(format =>
        <ReportDownloadButton key={format} className={button} scanId={item.scanId} format={format}>
          {format.toUpperCase()}
        </ReportDownloadButton>)}
      {admin && next && <Action label={next === 'resolved' ? 'Mark resolved' : 'Start review'} submit={async () => {
        await updateStatus('/complaints/' + item._id, next);
        await refresh();
      }} />}
    </div>
  </article>;
}

export default function ComplaintsPage() {
  const { role } = useAuth();
  const admin = role === 'admin';
  const [params] = useSearchParams();
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const scanId = params.get('scan');
  if (pathname === '/complaints/new') {
    if (!/^[a-f0-9]{24}$/i.test(scanId || '')) return <Link to="/scan">Scan a product first</Link>;
    return <section className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">File a complaint</h1>
      <p>The administrator receives your complaint and the attached scan report.</p>
      <Link className="block underline" to={'/scan/' + scanId + '/result'}>Check attached scan</Link>
      <LocationForm label="Submit complaint" submit={async form => {
        const saved = await create('/complaints', form);
        navigate('/complaints', { replace: true, state: { submitted: saved._id } });
      }}>
        <input type="hidden" name="scanId" value={scanId} />
        <label className="block">Product and brand<input className={input} name="productName" required maxLength={120} /></label>
        <label className="block">Shop or seller<input className={input} name="shopName" required maxLength={120} /></label>
        <label className="block">Issue
          <select name="issue" className={input} required>
            <option value="">Select an issue</option>
            <option>Price</option><option>Quantity</option><option>Missing declaration</option>
            <option>Incorrect details</option><option>Other</option>
          </select>
        </label>
        <label className="block">What did you observe?
          <textarea className={input} name="description" required minLength={10} maxLength={1000} rows={3} />
        </label>
      </LocationForm>
    </section>;
  }
  return <section className="space-y-4">
    <h1 className="text-2xl font-bold">{admin ? 'Complaint register' : 'My complaints'}</h1>
    {state?.submitted && <p role="status">Complaint submitted. Reference #{state.submitted}</p>}
    {!admin && <p>Open a scan result to file a complaint.</p>}
    <WorkList path="/complaints" empty="No complaints yet.">
      {(rows, refresh) => rows.map(item => <Complaint key={item._id} {...{ item, admin, refresh }} />)}
    </WorkList>
  </section>;
}
