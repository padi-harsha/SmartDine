import { Link, Outlet, useNavigate } from 'react-router-dom';
import { ChefHat, LogOut } from 'lucide-react';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/useAuthStore';

export function KitchenLayout() {
  const { user, clearSession } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Clear local session regardless
    }
    clearSession();
    navigate('/staff/login');
  };

  return (
    <div className="min-h-screen bg-[#1C1B15] text-ivory">
      <header className="border-b border-ivory/15 bg-[#242319] px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-amber-gold text-earth-dark">
              <ChefHat className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-serif text-lg font-bold tracking-tight text-ivory">
                SmartDine Kitchen Display
              </h1>
              <p className="text-xs text-ivory/70">
                Real-time pass queue • {user?.name} ({user?.role})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {(user?.role === 'admin' || user?.role === 'manager') && (
              <Link
                to="/admin"
                className="rounded-md border border-ivory/25 px-3 py-1.5 text-xs font-semibold text-ivory hover:bg-ivory/10"
              >
                Admin Panel
              </Link>
            )}
            <Link
              to="/"
              className="rounded-md border border-ivory/25 px-3 py-1.5 text-xs font-semibold text-ivory/85 hover:bg-ivory/10"
            >
              Guest View
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-md bg-earth px-3 py-1.5 text-xs font-semibold text-ivory hover:bg-earth-dark"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1600px] p-4 sm:p-6">
        <Outlet />
      </main>
    </div>
  );
}
