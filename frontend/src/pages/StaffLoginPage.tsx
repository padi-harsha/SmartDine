import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, UtensilsCrossed } from 'lucide-react';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/useAuthStore';
import type { StaffUser } from '@/types';

export function StaffLoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await api.post<{ accessToken: string; user: StaffUser }>('/auth/login', {
        email: email.trim(),
        password,
      });
      setSession(data.accessToken, data.user);

      if (data.user.role === 'kitchen') navigate('/kitchen');
      else if (data.user.role === 'waiter') navigate('/waiter');
      else navigate('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="texture-linen flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-earth/20 bg-ivory-50 p-8 shadow-editorial">
        <div className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-earth text-ivory">
            <UtensilsCrossed className="h-5 w-5 text-amber-light" />
          </span>
          <h1 className="mt-4 font-serif text-3xl font-bold text-ink">SmartDine Staff Portal</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Sign in for Kitchen Display, Waiter Service Desk, or Restaurant Administration.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="staff-email"
              className="block text-xs font-semibold uppercase tracking-wider text-earth"
            >
              Staff Email
            </label>
            <input
              id="staff-email"
              autoComplete="username"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@restaurant.com"
              className="mt-1.5 w-full rounded-md border border-earth/25 bg-ivory px-3.5 py-2.5 text-sm outline-none focus:border-amber-gold"
            />
          </div>

          <div>
            <label
              htmlFor="staff-password"
              className="block text-xs font-semibold uppercase tracking-wider text-earth"
            >
              Password
            </label>
            <input
              id="staff-password"
              autoComplete="current-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-md border border-earth/25 bg-ivory px-3.5 py-2.5 text-sm outline-none focus:border-amber-gold"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-md border border-red-300 bg-red-50 p-3 text-xs text-red-900"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-earth py-3 text-sm font-semibold text-ivory hover:bg-earth-dark disabled:opacity-50"
          >
            <Lock className="h-4 w-4" />
            {loading ? 'Signing in...' : 'Sign In to Operations'}
          </button>
        </form>

        <div className="mt-6 border-t border-earth/10 pt-4 text-center">
          <Link to="/" className="text-xs font-semibold text-earth hover:text-amber-dark">
            ← Return to Customer Dining Site
          </Link>
        </div>
      </div>
    </div>
  );
}
