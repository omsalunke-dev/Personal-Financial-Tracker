import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export function SignupPage() {
  const { user, signup, loading } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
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
      await signup(email, password, fullName || undefined);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Signup failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-md space-y-5 rounded-2xl border border-mist bg-white/80 backdrop-blur p-8 shadow-sm"
      >
        <div>
          <p className="font-display text-2xl text-pine">FinTrack</p>
          <h1 className="font-display text-3xl mt-2">Create account</h1>
          <p className="text-slate text-sm mt-1">Start tracking in under a minute</p>
        </div>
        {error && (
          <div className="rounded-xl bg-coral/10 text-coral px-4 py-3 text-sm">{error}</div>
        )}
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-slate">Full name</span>
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full rounded-xl border border-mist bg-white px-4 py-3 outline-none focus:border-leaf focus:ring-2 focus:ring-leaf/20"
          />
        </label>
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
          {busy ? 'Creating…' : 'Sign up'}
        </button>
        <p className="text-sm text-slate text-center">
          Already have an account?{' '}
          <Link to="/login" className="text-pine font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}
