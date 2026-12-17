import { Link, useNavigate, useParams } from 'react-router-dom';
import { WorkList, LocationForm, Action, card, button, input } from '../shared/WorkList';
import { create, updateStatus } from '../../services/workflow';

export function Visit({ visit, refresh }) {
  const open = visit.status === 'open';
  return <>
    <h1 className="text-2xl font-bold">{visit.companyName} · {visit.status}</h1>
    <p>{visit.address} · {new Date(visit.createdAt).toLocaleDateString('en-IN')}</p>
    {open && <Link className={button} to={'/scan?inspection=' + visit._id}>Scan a product here</Link>}
    <h2 className="font-bold">Products ({visit.scans.length})</h2>
    {visit.scans.map(scan => <article className={card} key={scan._id}>
      <h3>{scan.productId?.name || 'Product'} · {new Date(scan.createdAt).toLocaleString('en-IN')}</h3>
      <Link className="underline mr-4" to={'/scan/' + scan._id + '/result'}>View result</Link>
      <Link className="underline" to={'/complaints/new?scan=' + scan._id}>File complaint</Link>
    </article>)}
    {open && <Action label="Close inspection" submit={async () => {
      if (!window.confirm('Close this inspection? No further products can be added.')) return;
      await updateStatus('/inspections/' + visit._id, 'closed');
      await refresh();
    }} />}
    <Link className="block underline" to="/inspections">All inspections</Link>
  </>;
}

export default function InspectionsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  if (id) return <section className="space-y-4">
    <WorkList path={'/inspections/' + encodeURIComponent(id)} paged={false}>
      {(visit, refresh) => <Visit visit={visit} refresh={refresh} />}
    </WorkList>
  </section>;
  return <section className="max-w-3xl space-y-4">
    <h1 className="text-2xl font-bold">New inspection</h1>
    <LocationForm label="Start inspection" submit={async form => {
      const visit = await create('/inspections', form);
      navigate('/inspections/' + visit._id);
    }}>
      <label className="block">Company or premises
        <input name="companyName" className={input} required maxLength={120} />
      </label>
    </LocationForm>
    <h2 className="text-xl font-bold">My inspections</h2>
    <WorkList path="/inspections" empty="No inspections yet.">
      {rows => rows.map(row => <Link className={card + ' block'} key={row._id} to={'/inspections/' + row._id}>
        <strong>{row.companyName} · {row.status}</strong>
        <p>{row.address} · {new Date(row.createdAt).toLocaleDateString('en-IN')}</p>
      </Link>)}
    </WorkList>
  </section>;
}
