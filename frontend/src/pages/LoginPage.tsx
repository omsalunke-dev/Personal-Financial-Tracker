import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export function LoginPage() {
  const { user, login, loading } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!loading && user) return <Navigate to="/" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="relative hidden lg:flex flex-col justify-between p-12 bg-pine-deep text-fog overflow-hidden">
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 30%, rgba(45,138,102,0.5), transparent 45%), radial-gradient(circle at 80% 70%, rgba(196,120,42,0.35), transparent 40%)',
          }}
        />
        <p className="relative font-display text-4xl">FinTrack</p>
        <div className="relative space-y-4 max-w-md">
          <h1 className="font-display text-5xl leading-tight">See where your money actually goes.</h1>
          <p className="text-fog/80 text-lg">
            Import bank CSVs, categorize with rules + ML, and track spending in one place.
          </p>
        </div>
        <p className="relative text-sm text-fog/60">Built for clarity, not clutter.</p>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-10">
        <form onSubmit={onSubmit} className="w-full max-w-md space-y-6">
          <div className="lg:hidden">
            <p className="font-display text-3xl text-pine">FinTrack</p>
          </div>
          <div>
            <h2 className="font-display text-3xl text-ink">Welcome back</h2>
            <p className="text-slate mt-1">Sign in to your account</p>
          </div>
          {error && (
            <div className="rounded-xl bg-coral/10 text-coral px-4 py-3 text-sm">{error}</div>
          )}
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-slate">Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-mist bg-white px-4 py-3 outline-none focus:border-leaf focus:ring-2 focus:ring-leaf/20"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-slate">Password</span>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-mist bg-white px-4 py-3 outline-none focus:border-leaf focus:ring-2 focus:ring-leaf/20"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-pine text-white font-medium py-3 hover:bg-pine-deep transition-colors disabled:opacity-60"
          >
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
          <p className="text-sm text-slate text-center">
            No account?{' '}
            <Link to="/signup" className="text-pine font-medium hover:underline">
              Create one
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
