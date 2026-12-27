import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeftRight,
  BellRing,
  Menu as MenuIcon,
  Receipt,
  ShoppingBag,
  UtensilsCrossed,
  X,
  ClipboardList,
} from 'lucide-react';
import { CartDrawer } from '@/components/CartDrawer';
import { FoodAssistantWidget } from '@/components/FoodAssistantWidget';
import { MagneticCursor } from '@/components/MagneticCursor';
import { TableSelectorModal } from '@/components/TableSelectorModal';
import { ToastContainer } from '@/components/ToastContainer';
import { api } from '@/services/api';
import { useCartStore } from '@/store/useCartStore';
import { useTableStore } from '@/store/useTableStore';
import { useToastStore } from '@/store/useToastStore';
import type { RestaurantSettings } from '@/types';
import { formatCurrency } from '@/utils/format';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/menu', label: 'Menu' },
  { to: '/offers', label: 'Offers' },
  { to: '/recommendations', label: 'Pairings' },
  { to: '/reviews', label: 'Reviews' },
  { to: '/about', label: 'Story' },
  { to: '/contact', label: 'Contact' },
];

export function CustomerLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [serviceNotice, setServiceNotice] = useState<string | null>(null);
  const openDrawer = useCartStore((s) => s.openDrawer);
  const items = useCartStore((s) => s.items);
  const getEstimatedSubtotal = useCartStore((s) => s.getEstimatedSubtotal);
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = getEstimatedSubtotal();
  const pushToast = useToastStore((s) => s.pushToast);

  const [searchParams] = useSearchParams();
  const tableTokenParam = searchParams.get('table');
  const { table, session, recentOrders, openTableSelector, validateQrToken } = useTableStore();

  useEffect(() => {
    if (!tableTokenParam) return;
    void validateQrToken(tableTokenParam);
  }, [tableTokenParam, validateQrToken]);

  const { data: settings } = useQuery({
    queryKey: ['public-settings'],
    queryFn: () => api.get<RestaurantSettings>('/settings'),
    staleTime: 60_000,
  });

  const sendServiceCall = async (type: 'waiter_call' | 'bill_request') => {
    if (!table?.qrToken) return;
    try {
      await api.post('/service-requests', {
        tableToken: table.qrToken,
        sessionToken: session?.sessionToken,
        type,
      });
      const msg =
        type === 'waiter_call'
          ? `Waiter notified for ${table.label}.`
          : `Bill request sent for ${table.label}.`;
      setServiceNotice(msg);
      pushToast({ title: msg, variant: 'success' });
      window.setTimeout(() => setServiceNotice(null), 4000);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Unable to send request';
      setServiceNotice(errMsg);
      pushToast({ title: errMsg, variant: 'error' });
      window.setTimeout(() => setServiceNotice(null), 4000);
    }
  };

  return (
    <div className="texture-linen flex min-h-screen flex-col text-ink">
      <MagneticCursor />

      <header className="sticky top-0 z-40 border-b border-earth/15 bg-ivory/95 backdrop-blur-sm">
        {table && (
          <div className="border-b border-sage/30 bg-sage-light/65 px-4 py-1.5 text-xs text-ink">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 font-medium">
                <span className="h-2 w-2 rounded-full bg-sage-dark" />
                <span>
                  Seated at <strong>{table.label}</strong> ({table.zone})
                </span>
                <button
                  type="button"
                  onClick={openTableSelector}
                  className="inline-flex items-center gap-1 rounded border border-earth/25 bg-ivory px-2 py-0.5 text-[11px] font-semibold text-earth transition-colors hover:bg-ivory-200"
                >
                  <ArrowLeftRight className="h-3 w-3" /> Change Table
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => sendServiceCall('waiter_call')}
                  className="inline-flex items-center gap-1 rounded border border-earth/25 bg-ivory px-2.5 py-0.5 text-[11px] font-semibold text-earth hover:bg-ivory-200"
                >
                  <BellRing className="h-3 w-3" /> Call Waiter
                </button>
                <button
                  type="button"
                  onClick={() => sendServiceCall('bill_request')}
                  className="inline-flex items-center gap-1 rounded border border-earth/25 bg-ivory px-2.5 py-0.5 text-[11px] font-semibold text-earth hover:bg-ivory-200"
                >
                  <Receipt className="h-3 w-3" /> Request Bill
                </button>
              </div>
            </div>
          </div>
        )}

        {serviceNotice && (
          <div
            role="status"
            className="bg-earth px-4 py-1.5 text-center text-xs font-medium text-ivory"
          >
            {serviceNotice}
          </div>
        )}

        <div className="mx-auto flex max-w-[1380px] items-center justify-between px-5 py-4 sm:px-8 lg:px-12">
          <Link to="/" className="flex items-center gap-3 group">
            <span className="flex h-10 w-10 items-center justify-center rounded-md bg-earth text-ivory transition-colors group-hover:bg-earth-dark">
              <UtensilsCrossed className="h-5 w-5 text-amber-light" />
            </span>
            <div>
              <span className="block font-serif text-xl font-bold tracking-tight text-ink sm:text-2xl">
                {settings?.restaurantName || 'SmartDine'}
              </span>
              <span className="hidden text-[10px] uppercase tracking-[0.22em] text-earth sm:block">
                Table &amp; Kitchen
              </span>
            </div>
          </Link>

          <nav aria-label="Main navigation" className="hidden items-center gap-7 lg:flex">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `text-[15px] font-medium transition-colors ${
                    isActive
                      ? 'border-b-2 border-amber-gold pb-0.5 text-earth-dark'
                      : 'text-ink-muted hover:text-ink'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            {recentOrders.length > 0 && (
              <Link
                to="/orders/history"
                className="hidden items-center gap-1.5 rounded-md border border-earth/25 px-3 py-2 text-xs font-semibold text-earth hover:bg-ivory-200 sm:inline-flex"
              >
                <ClipboardList className="h-4 w-4" />
                <span>Orders ({recentOrders.length})</span>
              </Link>
            )}

            <button
              type="button"
              onClick={openDrawer}
              aria-label="Open order tray"
              className="relative inline-flex items-center gap-2 rounded-md bg-earth px-3.5 py-2 text-sm font-semibold text-ivory transition-colors hover:bg-earth-dark"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">Tray</span>
              <span className="rounded bg-amber-gold px-1.5 py-0.5 font-mono text-xs font-bold text-earth-dark">
                {itemCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="rounded-md border border-earth/20 p-2 text-ink lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-earth/15 bg-ivory px-4 py-4 lg:hidden"
          >
            <div className="flex flex-col space-y-2.5">
              {NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `rounded-md px-3 py-2 text-sm font-medium ${
                      isActive ? 'bg-earth text-ivory' : 'text-ink hover:bg-ivory-200'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              {recentOrders.length > 0 && (
                <Link
                  to="/orders/history"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md px-3 py-2 text-sm font-medium text-earth hover:bg-ivory-200"
                >
                  My Table Orders ({recentOrders.length})
                </Link>
              )}
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-16 border-t border-earth/20 bg-earth-dark text-ivory">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div>
            <h3 className="font-serif text-xl font-bold text-ivory">
              {settings?.restaurantName || 'SmartDine Kitchen & Table'}
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-ivory/75">
              {settings?.description ||
                'Authentic Indian dining paired with seamless QR table ordering and live kitchen preparation tracking.'}
            </p>
          </div>

          <div>
            <h4 className="font-serif text-sm font-semibold uppercase tracking-widest text-amber-light">
              Dining
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-ivory/80">
              <li>
                <Link to="/menu" className="hover:text-ivory">
                  Digital Menu
                </Link>
              </li>
              <li>
                <Link to="/offers" className="hover:text-ivory">
                  Daily Offers
                </Link>
              </li>
              <li>
                <Link to="/recommendations" className="hover:text-ivory">
                  Chef Pairings
                </Link>
              </li>
              <li>
                <Link to="/reviews" className="hover:text-ivory">
                  Guest Reviews
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-serif text-sm font-semibold uppercase tracking-widest text-amber-light">
              Visit &amp; Hours
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-ivory/80">
              <li>{settings?.address}</li>
              <li>{settings?.phone}</li>
              <li>{settings?.email}</li>
              <li>{settings?.openingHours}</li>
            </ul>
          </div>

          <div>
            <h4 className="font-serif text-sm font-semibold uppercase tracking-widest text-amber-light">
              Policies &amp; Staff
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-ivory/80">
              <li>
                <Link to="/privacy" className="hover:text-ivory">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-ivory">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link to="/staff/login" className="hover:text-ivory">
                  Kitchen / Waiter / Admin Portal
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-ivory/15 px-4 py-4 text-center text-xs text-ivory/65">
          © {new Date().getFullYear()} {settings?.restaurantName || 'SmartDine'}. All rights
          reserved.
        </div>
      </footer>

      <CartDrawer currencySymbol={settings?.currencySymbol || '₹'} />
      <TableSelectorModal />
      <FoodAssistantWidget />
      <ToastContainer />

      {/* Mobile Sticky Quick Tray Bar */}
      {(itemCount > 0 || recentOrders.length > 0) && (
        <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-earth/20 bg-ivory/95 px-4 py-2.5 backdrop-blur-md md:hidden">
          <div className="flex items-center justify-between gap-2">
            {itemCount > 0 ? (
              <button
                type="button"
                onClick={openDrawer}
                className="flex flex-1 items-center justify-between rounded-md bg-earth px-4 py-2.5 text-xs font-semibold text-ivory shadow-sm"
              >
                <span>
                  {itemCount} {itemCount === 1 ? 'item' : 'items'} in Tray
                </span>
                <span className="font-mono font-bold text-amber-light">
                  {formatCurrency(subtotal, settings?.currencySymbol || '₹')} · View Tray
                </span>
              </button>
            ) : (
              <Link
                to="/menu"
                className="flex-1 rounded-md border border-earth/30 px-3 py-2 text-center text-xs font-semibold text-earth"
              >
                Browse Menu
              </Link>
            )}

            {recentOrders.length > 0 && (
              <Link
                to={`/orders/${recentOrders[0].orderId}?token=${encodeURIComponent(
                  recentOrders[0].orderAccessToken
                )}`}
                className="shrink-0 rounded-md border border-sage-dark bg-sage-light/70 px-3 py-2.5 text-xs font-semibold text-sage-dark"
              >
                Track Order
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
