import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Clock, Printer } from 'lucide-react';
import { api } from '@/services/api';
import type { Order } from '@/types';
import { formatCurrency } from '@/utils/format';

export function OrderConfirmationPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const [params] = useSearchParams();
  const token = params.get('token') || '';

  const { data: order, isLoading } = useQuery({
    queryKey: ['order-confirmation', orderId, token],
    queryFn: () => api.get<Order>(`/orders/${orderId}/track?accessToken=${encodeURIComponent(token)}`),
    enabled: Boolean(orderId && token),
  });

  if (isLoading) {
    return <div className="mx-auto max-w-2xl px-4 py-16 text-center text-sm">Loading receipt...</div>;
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-serif text-3xl font-bold text-ink">Order Not Found</h1>
        <Link to="/menu" className="mt-4 inline-block text-sm font-semibold text-earth">
          Back to Menu
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <div className="rounded-xl border border-earth/20 bg-ivory-50 p-6 shadow-editorial sm:p-8">
        <div className="text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-sage-dark" />
          <p className="mt-3 text-xs font-semibold uppercase tracking-[0.2em] text-sage-dark">
            Sent to Kitchen
          </p>
          <h1 className="mt-1 font-serif text-3xl font-bold text-ink">Order Confirmed</h1>
          <p className="mt-2 font-mono text-sm text-ink-muted">
            {order.orderNumber} • Table {order.tableNumber}
          </p>
        </div>

        <div className="mt-6 border-t border-earth/15 pt-5">
          <h2 className="font-serif text-lg font-semibold text-ink">Ordered Dishes</h2>
          <ul className="mt-3 space-y-2.5 text-sm">
            {order.items.map((item, idx) => (
              <li key={idx} className="flex justify-between gap-3">
                <div>
                  <span className="font-medium text-ink">
                    {item.quantity}× {item.name}
                  </span>
                  {item.addOns.length > 0 && (
                    <p className="text-xs text-ink-muted">
                      + {item.addOns.map((a) => a.name).join(', ')}
                    </p>
                  )}
                  {item.specialInstructions && (
                    <p className="text-xs italic text-earth">Note: {item.specialInstructions}</p>
                  )}
                </div>
                <span className="font-mono text-ink">{formatCurrency(item.lineTotal)}</span>
              </li>
            ))}
          </ul>

          <dl className="mt-4 space-y-1.5 border-t border-earth/10 pt-3 text-sm">
            <div className="flex justify-between text-ink-muted">
              <dt>Subtotal</dt>
              <dd className="font-mono">{formatCurrency(order.subtotal)}</dd>
            </div>
            {order.offerDiscount > 0 && (
              <div className="flex justify-between text-sage-dark">
                <dt>Offer Discount</dt>
                <dd className="font-mono">-{formatCurrency(order.offerDiscount)}</dd>
              </div>
            )}
            {order.couponDiscount > 0 && (
              <div className="flex justify-between text-sage-dark">
                <dt>Coupon ({order.couponCode})</dt>
                <dd className="font-mono">-{formatCurrency(order.couponDiscount)}</dd>
              </div>
            )}
            <div className="flex justify-between text-ink-muted">
              <dt>Tax</dt>
              <dd className="font-mono">{formatCurrency(order.taxAmount)}</dd>
            </div>
            <div className="flex justify-between border-t border-earth/15 pt-2 text-base font-bold text-ink">
              <dt>Total ({order.paymentStatus.toUpperCase()})</dt>
              <dd className="font-mono text-earth">{formatCurrency(order.totalAmount)}</dd>
            </div>
          </dl>
        </div>

        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            to={`/orders/${order._id}?token=${encodeURIComponent(order.orderAccessToken)}`}
            className="inline-flex items-center gap-2 rounded-md bg-earth px-6 py-3 text-sm font-semibold text-ivory hover:bg-earth-dark"
          >
            <Clock className="h-4 w-4" /> Track Live Kitchen Status
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-md border border-earth/25 px-4 py-3 text-sm font-semibold text-earth hover:bg-ivory-200"
          >
            <Printer className="h-4 w-4" /> Print Receipt
          </button>
        </div>
      </div>
    </div>
  );
}
