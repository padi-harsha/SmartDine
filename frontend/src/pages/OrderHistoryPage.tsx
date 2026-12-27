import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Clock, ExternalLink } from 'lucide-react';
import { api } from '@/services/api';
import { useTableStore } from '@/store/useTableStore';
import type { Order } from '@/types';
import { formatCurrency, getStatusBadgeClasses } from '@/utils/format';

export function OrderHistoryPage() {
  const { session, recentOrders } = useTableStore();

  const { data: sessionOrders = [] } = useQuery({
    queryKey: ['session-orders', session?.sessionToken],
    queryFn: () =>
      api.get<Order[]>(`/orders/session?sessionToken=${encodeURIComponent(session!.sessionToken)}`),
    enabled: Boolean(session?.sessionToken),
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="font-serif text-3xl font-bold text-ink">Your Table Order History</h1>
      <p className="mt-1 text-sm text-ink-muted">
        Track active kitchen tickets or review receipts from orders placed on this device.
      </p>

      {sessionOrders.length === 0 && recentOrders.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-earth/25 bg-ivory-50 p-10 text-center">
          <Clock className="mx-auto h-8 w-8 text-earth/50" />
          <p className="mt-3 font-serif text-lg text-ink">No orders placed yet</p>
          <Link
            to="/menu"
            className="mt-4 inline-block rounded-md bg-earth px-5 py-2.5 text-sm font-semibold text-ivory"
          >
            Browse Menu
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {sessionOrders.length > 0
            ? sessionOrders.map((order) => (
                <div
                  key={order._id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-earth/15 bg-ivory-50 p-5 shadow-card"
                >
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-base font-bold text-ink">
                        {order.orderNumber}
                      </span>
                      <span
                        className={`rounded-md border px-2.5 py-0.5 text-xs font-semibold ${getStatusBadgeClasses(
                          order.status
                        )}`}
                      >
                        {order.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-ink-muted">
                      Table {order.tableNumber} • {order.items.length} item(s) •{' '}
                      {formatCurrency(order.totalAmount)} ({order.paymentStatus})
                    </p>
                  </div>

                  <Link
                    to={`/orders/${order._id}?token=${encodeURIComponent(order.orderAccessToken)}`}
                    className="inline-flex items-center gap-1.5 rounded-md bg-earth px-4 py-2 text-xs font-semibold text-ivory hover:bg-earth-dark"
                  >
                    Live Tracking <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ))
            : recentOrders.map((ref) => (
                <div
                  key={ref.orderId}
                  className="flex items-center justify-between rounded-xl border border-earth/15 bg-ivory-50 p-5 shadow-card"
                >
                  <div>
                    <span className="font-mono text-base font-bold text-ink">
                      {ref.orderNumber}
                    </span>
                    <p className="text-xs text-ink-muted">
                      Table {ref.tableNumber} • {new Date(ref.createdAt).toLocaleString('en-IN')}
                    </p>
                  </div>
                  <Link
                    to={`/orders/${ref.orderId}?token=${encodeURIComponent(ref.orderAccessToken)}`}
                    className="inline-flex items-center gap-1.5 rounded-md bg-earth px-4 py-2 text-xs font-semibold text-ivory"
                  >
                    Track Order <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ))}
        </div>
      )}
    </div>
  );
}
