import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getPostLoginPath } from '../utils/roleGuards';

export default function Home() {
  const { user, isAuthenticated } = useAuth();
  return <section className="mx-auto max-w-3xl py-12">
    <p className="font-semibold text-primary">SahiScan / Packaged products</p>
    <h1 className="my-5 text-4xl font-bold">Check a product label</h1>
    <p>Photograph the printed details, compare readings with the pack and report a concern. Findings are advisory and require human inspection.</p>
    <div className="my-8 flex flex-wrap items-center gap-5">
      <Link className="rounded-xl bg-primary px-6 py-3 text-white" to={isAuthenticated ? getPostLoginPath(user) : '/try'}>
        {isAuthenticated ? 'Open workspace' : 'Scan without signing in'}
      </Link>
      {!isAuthenticated && <Link to="/auth">Sign in or register</Link>}
    </div>
    <h2 className="mb-3 text-xl font-semibold">How it works</h2>
    <ol className="list-decimal space-y-3 pl-6">
      <li>Capture up to four label panels. Avoid personal photos. Photos are stored online and may be sent to Google Gemini.</li>
      <li>Compare price, quantity and printed declarations against the original photos.</li>
      <li>Sign in to attach a scan to a complaint and follow its progress. Inspectors can group products by visit.</li>
    </ol>
  </section>;
}
