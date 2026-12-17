import { WorkList, Action, card } from '../shared/WorkList';
import { updateStatus } from '../../services/workflow';

export default function InspectorsPage() {
  return <section className="space-y-4">
    <h1 className="text-2xl font-bold">Inspector accounts</h1>
    <p>Verify the applicant’s identity and appointment before granting inspector access.</p>
    <WorkList path="/auth/inspectors" paged={false} empty="No inspector accounts.">
      {(rows, refresh) => rows.map(person => <article className={card} key={person._id}>
        <h2 className="font-bold">{person.name}</h2>
        <p>{person.email} · {person.status}</p>
        {person.status === 'pending' && <Action label="Approve inspector" submit={async () => {
          await updateStatus('/auth/inspectors/' + person._id, 'active');
          await refresh();
        }} />}
      </article>)}
    </WorkList>
  </section>;
}
