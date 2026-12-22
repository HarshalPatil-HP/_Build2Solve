import { Link, useNavigate } from 'react-router-dom';
import PropTypes from 'prop-types';
import { useAuth } from '../../context/AuthContext';
import StatusPill from '../common/StatusPill';
import { Menu, LogOut, Shield, User } from 'lucide-react';

const APP_NAME = 'SahiScan | सही स्कैन';

export default function Header({ onMenuClick, showUserChrome }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/auth');
  };

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-surface shadow-xs">
      <div className="flex items-center gap-3 px-4 py-3">
        {showUserChrome && onMenuClick ? (
          <button
            type="button"
            className="rounded-md border border-border p-2 text-text-secondary hover:bg-bg md:hidden"
            onClick={onMenuClick}
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
        ) : null}

        <Link to="/" className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-white shadow-xs">
            <Shield className="h-6 w-6 text-accent-saffron" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold tracking-tight text-primary md:text-base">
              {APP_NAME}
            </p>
            <p className="hidden truncate text-xs font-medium text-text-secondary sm:block">
              MCA semester project · Label compliance assistant
            </p>
          </div>
        </Link>

        <div className="ml-auto flex shrink-0 items-center gap-3">
          {showUserChrome && user ? (
            <>
              <div className="hidden text-right sm:block">
                <p className="max-w-40 truncate text-sm font-semibold text-text-primary leading-tight">{user.name}</p>
                <div className="flex justify-end gap-1 mt-0.5">
                  <StatusPill status={user.role === 'inspector' ? (user.status || 'active') : user.role} />
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                aria-label="Log out"
                className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-text-secondary hover:bg-red-50 hover:text-status-non-compliant transition-colors"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Log out</span>
              </button>
            </>
          ) : (
            <Link
              to="/auth"
              className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-primary-light transition-colors"
            >
              <User className="h-4 w-4" />
              <span>Sign in</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

Header.propTypes = {
  onMenuClick: PropTypes.func,
  showUserChrome: PropTypes.bool,
};

Header.defaultProps = {
  onMenuClick: undefined,
  showUserChrome: false,
};
