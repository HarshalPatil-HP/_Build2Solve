import { Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Header from './Header';
import OfflineBanner from './OfflineBanner';

export default function PublicShell() {
  const { isAuthenticated } = useAuth();
  return (
    <div className="min-h-screen bg-bg flex flex-col font-sans text-text-primary antialiased">
      <OfflineBanner />
      <Header showUserChrome={isAuthenticated} />
      <main className="mx-auto max-w-6xl px-4 py-8 flex-1 w-full">
        <Outlet />
      </main>
    </div>
  );
}
