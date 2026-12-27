import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  ChefHat,
  CreditCard,
  LogOut,
  Menu,
  QrCode,
  Settings,
  Star,
  Tag,
  UserCheck,
  Utensils,
  Users,
  X,
  ClipboardCheck,
} from 'lucide-react';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/useAuthStore';

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview & Analytics', icon: BarChart3, end: true },
  { to: '/admin/orders', label: 'Live & Order History', icon: ClipboardCheck },
  { to: '/admin/menu', label: 'Menu & Categories', icon: Utensils },
  { to: '/admin/tables', label: 'Tables & QR Codes', icon: QrCode },
  { to: '/admin/offers', label: 'Offers & Coupons', icon: Tag },
  { to: '/admin/reviews', label: 'Reviews & Ratings', icon: Star },
  { to: '/admin/payments', label: 'Payments', icon: CreditCard },
  { to: '/admin/staff', label: 'Staff & Audit Logs', icon: Users },
  { to: '/admin/settings', label: 'Restaurant Settings', icon: Settings },
];

export function AdminLayout() {
  const { user, clearSession } = useAuthStore();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isWaiterOnly = user?.role === 'waiter';

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    clearSession();
    navigate('/staff/login');
  };

  return (
    <div className="flex min-h-screen bg-ivory text-ink">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-earth/20 bg-earth-dark text-ivory transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-ivory/15 px-5 py-4">
          <div>
            <span className="font-serif text-lg font-bold text-ivory">SmartDine Ops</span>
            <p className="text-[11px] uppercase tracking-wider text-amber-light">
              {user?.role} Console
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded p-1 text-ivory/75 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {!isWaiterOnly &&
            ADMIN_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-amber-gold text-earth-dark'
                        : 'text-ivory/80 hover:bg-ivory/10 hover:text-ivory'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}

          <div className="my-3 border-t border-ivory/15 pt-3">
            <NavLink
              to="/waiter"
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-sage-dark text-ivory'
                    : 'text-ivory/80 hover:bg-ivory/10 hover:text-ivory'
                }`
              }
            >
              <UserCheck className="h-4 w-4 shrink-0" />
              <span>Waiter Service Desk</span>
            </NavLink>
            {!isWaiterOnly && (
              <Link
                to="/kitchen"
                className="mt-1 flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium text-ivory/80 hover:bg-ivory/10 hover:text-ivory"
              >
                <ChefHat className="h-4 w-4 shrink-0" />
                <span>Kitchen Display (KDS)</span>
              </Link>
            )}
          </div>
        </nav>

        <div className="border-t border-ivory/15 p-4">
          <p className="text-xs font-semibold text-ivory truncate">{user?.name}</p>
          <p className="text-[11px] text-ivory/65 truncate">{user?.email}</p>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-md border border-ivory/25 px-3 py-2 text-xs font-semibold text-ivory hover:bg-ivory/10"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex items-center justify-between border-b border-earth/15 bg-ivory-50 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              className="rounded-md border border-earth/20 p-2 text-earth lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="font-serif text-base font-semibold text-ink">
              Restaurant Operations
            </span>
          </div>
          <Link
            to="/"
            className="rounded-md border border-earth/25 px-3 py-1.5 text-xs font-semibold text-earth hover:bg-ivory-200"
          >
            Open Customer Site
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
