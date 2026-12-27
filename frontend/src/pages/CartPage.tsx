import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Minus, Plus, QrCode, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { api } from '@/services/api';
import { useCartStore } from '@/store/useCartStore';
import { useTableStore } from '@/store/useTableStore';
import type { RestaurantSettings, TableInfo, TableSessionInfo } from '@/types';
import { formatCurrency } from '@/utils/format';

interface OrderPreview {
  subtotal: number;
  offerDiscount: number;
  appliedOfferTitle: string;
  couponCode: string | null;
  couponDiscount: number;
  taxRatePercent: number;
  taxAmount: number;
  serviceCharge: number;
  totalAmount: number;
}

export function CartPage() {
  const navigate = useNavigate();
  const { items, couponCode, setCouponCode, updateQuantity, removeItem } = useCartStore();
  const { table, setTableSession } = useTableStore();

  const [couponInput, setCouponInput] = useState(couponCode);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [manualToken, setManualToken] = useState('');
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [preview, setPreview] = useState<OrderPreview | null>(null);

  const { data: settings } = useQuery({
    queryKey: ['public-settings'],
    queryFn: () => api.get<RestaurantSettings>('/settings'),
  });

  const currency = settings?.currencySymbol || '₹';

  const fetchPreview = async (codeToTest?: string) => {
    if (items.length === 0) {
      setPreview(null);
      return;
    }
    try {
      setCouponError(null);
      const res = await api.post<OrderPreview>('/orders/preview', {
        items: items.map((i) => ({
          menuItemId: i.menuItemId,
          quantity: i.quantity,
          selectedAddOns: i.selectedAddOns.map((a) => a.name),
          selectedCustomizations: (i.selectedCustomizations || []).map((c) => ({
            groupName: c.groupName,
            optionName: c.optionName,
          })),
          specialInstructions: i.specialInstructions,
        })),
        couponCode: codeToTest !== undefined ? codeToTest : couponCode || undefined,
      });
      setPreview(res);
      if (codeToTest !== undefined) {
        setCouponCode(codeToTest);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to apply coupon';
      setCouponError(msg);
      if (codeToTest) {
        setCouponCode('');
      }
    }
  };

  useEffect(() => {
    void fetchPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  const handleValidateManualToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualToken.trim()) return;
    setTokenError(null);
    try {
      const res = await api.get<{ table: TableInfo; session: TableSessionInfo }>(
        `/tables/validate-qr?token=${encodeURIComponent(manualToken.trim())}`
      );
      setTableSession(res.table, res.session);
      setManualToken('');
    } catch (err) {
      setTokenError(err instanceof Error ? err.message : 'Invalid table token');
    }
  };

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <ShoppingBag className="mx-auto h-12 w-12 text-earth/40" />
        <h1 className="mt-4 font-serif text-3xl font-bold text-ink">Your Tray is Empty</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Add dishes from our digital menu to review pricing, offers, and send your order to the
          kitchen.
        </p>
        <Link
          to="/menu"
          className="mt-6 inline-block rounded-md bg-earth px-6 py-3 text-sm font-semibold text-ivory hover:bg-earth-dark"
        >
          Explore Digital Menu
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-serif text-3xl font-bold text-ink sm:text-4xl">Review Table Cart</h1>
      <p className="mt-1 text-sm text-ink-muted">
        All totals, active offers, coupons, and taxes are verified directly by the SmartDine server.
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          {!table && (
            <div className="rounded-xl border border-amber-gold/40 bg-amber-light/40 p-5">
              <div className="flex items-start gap-3">
                <QrCode className="mt-0.5 h-5 w-5 shrink-0 text-amber-dark" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-ink">
                    Table QR Verification Required Before Checkout
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Scan the QR code on your dining table, or paste a valid table token below.
                  </p>
                  <form onSubmit={handleValidateManualToken} className="mt-3 flex gap-2">
                    <input
                      type="text"
                      value={manualToken}
                      onChange={(e) => setManualToken(e.target.value)}
                      placeholder="Paste table QR token..."
                      className="flex-1 rounded-md border border-earth/25 bg-ivory px-3 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      className="rounded-md bg-earth px-3.5 py-1.5 text-xs font-semibold text-ivory"
                    >
                      Verify Table
                    </button>
                  </form>
                  {tokenError && <p className="mt-1.5 text-xs text-red-800">{tokenError}</p>}
                </div>
              </div>
            </div>
          )}

          {items.map((item) => {
            const addOnSum = item.selectedAddOns.reduce((s, a) => s + a.price, 0);
            const custSum = (item.selectedCustomizations || []).reduce(
              (s, c) => s + c.priceDelta,
              0
            );
            const lineTotal = (item.unitPrice + addOnSum + custSum) * item.quantity;
            return (
              <div
                key={item.cartKey}
                className="flex flex-wrap items-center gap-4 rounded-xl border border-earth/15 bg-ivory-50 p-4 shadow-card sm:flex-nowrap"
              >
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="h-20 w-24 shrink-0 rounded-md object-cover"
                />
                <div className="flex-1 min-w-0">
                  <Link
                    to={`/menu/${item.slug}`}
                    className="font-serif text-lg font-semibold text-ink hover:text-earth"
                  >
                    {item.name}
                  </Link>
                  <p className="font-mono text-xs text-ink-muted">
                    {formatCurrency(item.unitPrice, currency)} each
                  </p>
                  {item.selectedAddOns.length > 0 && (
                    <p className="mt-1 text-xs text-sage-dark">
                      Add-ons:{' '}
                      {item.selectedAddOns
                        .map((a) => `${a.name} (+${formatCurrency(a.price, currency)})`)
                        .join(', ')}
                    </p>
                  )}
                  {item.specialInstructions && (
                    <p className="mt-1 text-xs italic text-earth">
                      Instructions: {item.specialInstructions}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-4">
                  <div className="inline-flex items-center rounded border border-earth/25 bg-ivory">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.cartKey, item.quantity - 1)}
                      aria-label="Decrease quantity"
                      className="px-2.5 py-1.5 hover:bg-ivory-200"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="px-3 font-mono text-sm font-semibold">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.cartKey, item.quantity + 1)}
                      aria-label="Increase quantity"
                      className="px-2.5 py-1.5 hover:bg-ivory-200"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <span className="w-20 text-right font-mono text-base font-semibold text-earth">
                    {formatCurrency(lineTotal, currency)}
                  </span>

                  <button
                    type="button"
                    onClick={() => removeItem(item.cartKey)}
                    aria-label={`Remove ${item.name}`}
                    className="text-ink-subtle hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Summary & Coupon Box */}
        <aside className="h-fit rounded-xl border border-earth/20 bg-ivory-50 p-6 shadow-card">
          <h2 className="font-serif text-xl font-bold text-ink">Bill Breakdown</h2>
          {table && (
            <p className="mt-1 text-xs font-medium text-sage-dark">
              Seated at {table.label} ({table.zone})
            </p>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchPreview(couponInput.trim().toUpperCase());
            }}
            className="mt-4 flex gap-2"
          >
            <div className="relative flex-1">
              <Tag className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-ink-subtle" />
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="Coupon (e.g. WELCOME10)"
                className="w-full rounded-md border border-earth/20 bg-ivory py-2 pl-8 pr-2 text-xs uppercase"
              />
            </div>
            <button
              type="submit"
              className="rounded-md border border-earth/30 px-3 py-2 text-xs font-semibold text-earth hover:bg-ivory-200"
            >
              Apply
            </button>
          </form>
          {couponError && <p className="mt-1.5 text-xs text-red-700">{couponError}</p>}

          {preview && (
            <dl className="mt-5 space-y-2.5 border-t border-earth/10 pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-muted">Subtotal</dt>
                <dd className="font-mono font-medium">
                  {formatCurrency(preview.subtotal, currency)}
                </dd>
              </div>
              {preview.offerDiscount > 0 && (
                <div className="flex justify-between text-sage-dark">
                  <dt>Offer ({preview.appliedOfferTitle || 'Auto'})</dt>
                  <dd className="font-mono">-{formatCurrency(preview.offerDiscount, currency)}</dd>
                </div>
              )}
              {preview.couponDiscount > 0 && (
                <div className="flex justify-between text-sage-dark">
                  <dt>Coupon ({preview.couponCode})</dt>
                  <dd className="font-mono">-{formatCurrency(preview.couponDiscount, currency)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-ink-muted">GST ({preview.taxRatePercent}%)</dt>
                <dd className="font-mono">{formatCurrency(preview.taxAmount, currency)}</dd>
              </div>
              {preview.serviceCharge > 0 && (
                <div className="flex justify-between">
                  <dt className="text-ink-muted">Service Charge</dt>
                  <dd className="font-mono">{formatCurrency(preview.serviceCharge, currency)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-earth/15 pt-3 text-base font-bold text-ink">
                <dt>Total Payable</dt>
                <dd className="font-mono text-earth">
                  {formatCurrency(preview.totalAmount, currency)}
                </dd>
              </div>
            </dl>
          )}

          <button
            type="button"
            onClick={() => navigate('/checkout')}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-md bg-earth py-3 text-sm font-semibold text-ivory hover:bg-earth-dark"
          >
            Proceed to Checkout <ArrowRight className="h-4 w-4" />
          </button>
        </aside>
      </div>
    </div>
  );
}
