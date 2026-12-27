import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeftRight, CreditCard, Lock, QrCode, Wallet } from 'lucide-react';
import { api } from '@/services/api';
import { useCartStore } from '@/store/useCartStore';
import { useTableStore } from '@/store/useTableStore';
import type { Order } from '@/types';
import { formatCurrency } from '@/utils/format';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

interface PaymentConfig {
  razorpayConfigured: boolean;
  razorpayKeyId: string | null;
  allowCashPayments: boolean;
  currency: string;
  currencySymbol: string;
}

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

function loadRazorpayScript(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const { items, couponCode, clearCart } = useCartStore();
  const { table, session, addOrderRef, openTableSelector } = useTableStore();

  const [customerName, setCustomerName] = useState('Table Guest');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'counter_cash' | 'razorpay'>('counter_cash');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string>(
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `ord-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );

  useEffect(() => {
    idempotencyKeyRef.current =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `ord-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }, [table?.id, session?.sessionToken]);

  const { data: payConfig } = useQuery({
    queryKey: ['payment-config'],
    queryFn: () => api.get<PaymentConfig>('/payments/config'),
  });

  const { data: preview } = useQuery({
    queryKey: ['checkout-preview', items, couponCode],
    queryFn: () =>
      api.post<OrderPreview>('/orders/preview', {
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
        couponCode: couponCode || undefined,
      }),
    enabled: items.length > 0,
  });

  useEffect(() => {
    if (payConfig && !payConfig.razorpayConfigured && paymentMethod === 'razorpay') {
      setPaymentMethod('counter_cash');
    }
  }, [payConfig, paymentMethod]);

  const currency = payConfig?.currencySymbol || '₹';

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-serif text-3xl font-bold text-ink">Nothing to Checkout</h1>
        <p className="mt-2 text-sm text-ink-muted">Your table tray is empty.</p>
        <Link
          to="/menu"
          className="mt-5 inline-block rounded-md bg-earth px-5 py-2.5 text-sm font-semibold text-ivory"
        >
          Browse Menu
        </Link>
      </div>
    );
  }

  if (!table || !session) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded-xl border border-amber-gold/40 bg-amber-light/45 p-7 text-center">
          <QrCode className="mx-auto h-10 w-10 text-amber-dark" />
          <h1 className="mt-3 font-serif text-2xl font-bold text-ink">
            Table QR Verification Needed
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            SmartDine never silently assigns orders to a default table. Please select your table,
            scan your table QR code, or validate a table token on the Cart page first.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={openTableSelector}
              className="inline-block rounded-md bg-earth px-5 py-2.5 text-sm font-semibold text-ivory hover:bg-earth-dark"
            >
              Select Table
            </button>
            <Link
              to="/cart"
              className="inline-block rounded-md border border-earth/30 bg-ivory px-5 py-2.5 text-sm font-semibold text-earth hover:bg-ivory-200"
            >
              Go to Cart &amp; Verify Table
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      const order = await api.post<Order>('/orders', {
        tableToken: table.qrToken,
        sessionToken: session.sessionToken,
        idempotencyKey: idempotencyKeyRef.current,
        customerName: customerName.trim() || 'Table Guest',
        customerPhone: customerPhone.trim() || undefined,
        paymentMethod,
        couponCode: couponCode || undefined,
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
      });

      addOrderRef({
        orderId: order._id,
        orderNumber: order.orderNumber,
        orderAccessToken: order.orderAccessToken,
        tableNumber: order.tableNumber,
        createdAt: order.createdAt,
      });

      if (paymentMethod === 'razorpay' && payConfig?.razorpayConfigured) {
        const sdkOk = await loadRazorpayScript();
        if (!sdkOk || !window.Razorpay) {
          throw new Error('Could not load Razorpay checkout SDK. You can retry from Payment Result.');
        }

        const rzpSession = await api.post<{
          razorpayOrderId: string;
          amount: number;
          currency: string;
          keyId: string;
        }>('/payments/razorpay/create-order', {
          orderId: order._id,
          orderAccessToken: order.orderAccessToken,
          idempotencyKey: `pay-${order._id}`,
        });

        clearCart();

        const rzp = new window.Razorpay({
          key: rzpSession.keyId,
          amount: rzpSession.amount,
          currency: rzpSession.currency,
          name: 'SmartDine',
          description: `Order ${order.orderNumber} - ${table.label}`,
          order_id: rzpSession.razorpayOrderId,
          handler: async (resp: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            try {
              await api.post('/payments/razorpay/verify', {
                orderId: order._id,
                orderAccessToken: order.orderAccessToken,
                razorpayOrderId: resp.razorpay_order_id,
                razorpayPaymentId: resp.razorpay_payment_id,
                razorpaySignature: resp.razorpay_signature,
              });
              navigate(
                `/payment-result?orderId=${order._id}&token=${encodeURIComponent(
                  order.orderAccessToken
                )}&status=paid`
              );
            } catch {
              navigate(
                `/payment-result?orderId=${order._id}&token=${encodeURIComponent(
                  order.orderAccessToken
                )}&status=failed`
              );
            }
          },
          modal: {
            ondismiss: async () => {
              await api.post('/payments/razorpay/fail', {
                orderId: order._id,
                orderAccessToken: order.orderAccessToken,
                reason: 'Checkout dismissed by guest',
              });
              navigate(
                `/payment-result?orderId=${order._id}&token=${encodeURIComponent(
                  order.orderAccessToken
                )}&status=failed`
              );
            },
          },
          theme: { color: '#5A3E2B' },
        });
        rzp.open();
        return;
      }

      clearCart();
      navigate(
        `/order-confirmation/${order._id}?token=${encodeURIComponent(order.orderAccessToken)}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-serif text-3xl font-bold text-ink sm:text-4xl">Table Checkout</h1>
      <div className="mt-1 flex flex-wrap items-center gap-2.5 text-sm text-ink-muted">
        <span>
          Placing order for <strong>{table.label}</strong> ({table.zone}) - no account registration
          required.
        </span>
        <button
          type="button"
          onClick={openTableSelector}
          className="inline-flex items-center gap-1 rounded border border-earth/25 bg-ivory px-2.5 py-0.5 text-xs font-semibold text-earth transition-colors hover:bg-ivory-200"
        >
          <ArrowLeftRight className="h-3 w-3" /> Change Table
        </button>
      </div>

      <form onSubmit={handleSubmitOrder} className="mt-8 grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card space-y-4">
            <h2 className="font-serif text-xl font-semibold text-ink">Guest Details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-earth">
                  Name (for table callout)
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-earth/20 bg-ivory px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-earth">
                  Phone (Optional)
                </label>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Optional receipt contact"
                  className="mt-1.5 w-full rounded-md border border-earth/20 bg-ivory px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card space-y-4">
            <h2 className="font-serif text-xl font-semibold text-ink">Payment Method</h2>

            <label
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 ${
                paymentMethod === 'counter_cash'
                  ? 'border-amber-gold bg-amber-light/30'
                  : 'border-earth/15 bg-ivory'
              }`}
            >
              <input
                type="radio"
                name="paymentMethod"
                checked={paymentMethod === 'counter_cash'}
                onChange={() => setPaymentMethod('counter_cash')}
                className="mt-1 accent-earth"
              />
              <div>
                <div className="flex items-center gap-2 font-semibold text-ink">
                  <Wallet className="h-4 w-4 text-earth" />
                  Pay at Counter / Cash or Counter UPI
                </div>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Send your ticket to the kitchen immediately and settle with your server or at the
                  reception counter.
                </p>
              </div>
            </label>

            <label
              className={`flex items-start gap-3 rounded-lg border p-4 ${
                !payConfig?.razorpayConfigured
                  ? 'cursor-not-allowed border-earth/10 bg-ivory-200/50 opacity-75'
                  : paymentMethod === 'razorpay'
                    ? 'cursor-pointer border-amber-gold bg-amber-light/30'
                    : 'cursor-pointer border-earth/15 bg-ivory'
              }`}
            >
              <input
                type="radio"
                name="paymentMethod"
                disabled={!payConfig?.razorpayConfigured}
                checked={paymentMethod === 'razorpay'}
                onChange={() => setPaymentMethod('razorpay')}
                className="mt-1 accent-earth"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                  <CreditCard className="h-4 w-4 text-earth" />
                  Online Payment (Razorpay / UPI / Cards)
                  {!payConfig?.razorpayConfigured && (
                    <span className="rounded bg-ivory-300 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-earth-dark">
                      Unconfigured in Environment
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {payConfig?.razorpayConfigured
                    ? 'Verified server-side with Razorpay HMAC signature validation.'
                    : 'Razorpay API keys are not configured on this server; Pay at Counter remains active.'}
                </p>
              </div>
            </label>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-900"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <aside className="h-fit rounded-xl border border-earth/20 bg-ivory-50 p-6 shadow-card">
          <h2 className="font-serif text-xl font-bold text-ink">Order Summary</h2>
          <ul className="mt-4 space-y-2 border-b border-earth/10 pb-4 text-sm">
            {items.map((it) => {
              const addOnSum = it.selectedAddOns.reduce((s, a) => s + a.price, 0);
              const custSum = (it.selectedCustomizations || []).reduce(
                (s, c) => s + c.priceDelta,
                0
              );
              return (
                <li key={it.cartKey} className="flex justify-between gap-2">
                  <span className="text-ink-muted">
                    {it.quantity}× {it.name}
                  </span>
                  <span className="font-mono text-ink">
                    {formatCurrency((it.unitPrice + addOnSum + custSum) * it.quantity, currency)}
                  </span>
                </li>
              );
            })}
          </ul>

          {preview && (
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-muted">Subtotal</dt>
                <dd className="font-mono">{formatCurrency(preview.subtotal, currency)}</dd>
              </div>
              {preview.offerDiscount > 0 && (
                <div className="flex justify-between text-sage-dark">
                  <dt>Offer Discount</dt>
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
                <dt className="text-ink-muted">Tax ({preview.taxRatePercent}%)</dt>
                <dd className="font-mono">{formatCurrency(preview.taxAmount, currency)}</dd>
              </div>
              <div className="flex justify-between border-t border-earth/15 pt-3 text-base font-bold text-ink">
                <dt>Total</dt>
                <dd className="font-mono text-earth">
                  {formatCurrency(preview.totalAmount, currency)}
                </dd>
              </div>
            </dl>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-md bg-earth py-3 text-sm font-semibold text-ivory hover:bg-earth-dark disabled:opacity-50"
          >
            <Lock className="h-4 w-4" />
            {submitting
              ? 'Submitting Order...'
              : paymentMethod === 'razorpay'
                ? 'Proceed to Pay Online'
                : 'Submit Order to Kitchen'}
          </button>
        </aside>
      </form>
    </div>
  );
}
