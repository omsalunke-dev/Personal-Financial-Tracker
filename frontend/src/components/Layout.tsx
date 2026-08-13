import { NavLink, Outlet, Navigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ArrowLeftRight,
  Tags,
  Upload,
  Sparkles,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../AuthContext';

const links = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/categories', label: 'Categories', icon: Tags },
  { to: '/import', label: 'Import CSV', icon: Upload },
  { to: '/smart', label: 'Auto-Categorize', icon: Sparkles },
];

export function Layout() {
  const { user, logout, loading } = useAuth();
  const [open, setOpen] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center text-slate">
        Loading…
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <aside className="md:w-60 md:min-h-screen border-b md:border-b-0 md:border-r border-mist bg-white/70 backdrop-blur-sm">
        <div className="flex items-center justify-between px-5 py-4">
          <div>
            <p className="font-display text-2xl text-pine tracking-tight">FinTrack</p>
            <p className="text-xs text-slate truncate max-w-[10rem]">{user.email}</p>
          </div>
          <button
            type="button"
            className="md:hidden p-2 rounded-lg hover:bg-mist"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
        <nav className={`${open ? 'block' : 'hidden'} md:block px-3 pb-4 space-y-1`}>
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-pine text-white'
                    : 'text-slate hover:bg-mist hover:text-ink'
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate hover:bg-mist hover:text-ink"
          >
            <LogOut size={18} />
            Log out
          </button>
        </nav>
      </aside>
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
        <Outlet />
      </main>
    </div>
  );
}
