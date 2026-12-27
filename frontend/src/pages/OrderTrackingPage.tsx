import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { BellRing, CheckCircle2, Clock, Receipt, RefreshCw, XCircle } from 'lucide-react';
import { useSocketConnection } from '@/hooks/useSocket';
import { api } from '@/services/api';
import { useTableStore } from '@/store/useTableStore';
import { useToastStore } from '@/store/useToastStore';
import type { Order, OrderStatus } from '@/types';
import { formatCurrency, getStatusBadgeClasses, ORDER_FLOW } from '@/utils/format';

const STATUS_DESCRIPTIONS: Record<OrderStatus, string> = {
  Pending: 'Your order is queued for kitchen confirmation.',
  Accepted: 'The chef has confirmed your ticket and scheduled preparation.',
  Preparing: 'Your dishes are being cooked fresh right now.',
  Ready: 'Your order is ready on the pass, our server is bringing it over.',
  Served: 'Dishes have been served to your table. Enjoy your meal!',
  Completed: 'Order completed. Thank you for dining with SmartDine!',
  Rejected: 'The kitchen could not fulfill this ticket.',
  Cancelled: 'This order was cancelled.',
};

export function OrderTrackingPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const [params] = useSearchParams();
  const accessToken = params.get('token') || '';
  const queryClient = useQueryClient();
  const socket = useSocketConnection();
  const [socketJoined, setSocketJoined] = useState(false);
  const { table, session } = useTableStore();
  const pushToast = useToastStore((s) => s.pushToast);

  const callTableService = async (type: 'waiter_call' | 'bill_request') => {
    if (!table?.qrToken) return;
    try {
      await api.post('/service-requests', {
        tableToken: table.qrToken,
        sessionToken: session?.sessionToken,
        type,
      });
      pushToast({
        title:
          type === 'waiter_call'
            ? `Waiter called to ${table.label}`
            : `Bill requested for ${table.label}`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'Unable to reach service desk',
        variant: 'error',
      });
    }
  };

  const {
    data: order,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['track-order', orderId, accessToken],
    queryFn: () =>
      api.get<Order>(`/orders/${orderId}/track?accessToken=${encodeURIComponent(accessToken)}`),
    enabled: Boolean(orderId && accessToken),
    refetchInterval: 15_000,
  });

  useEffect(() => {
    if (!socket || !orderId || !accessToken) return;

    const joinRoom = () => {
      socket.emit(
        'order:join',
        { orderId, orderAccessToken: accessToken },
        (ack: { ok: boolean }) => {
          setSocketJoined(Boolean(ack?.ok));
        }
      );
    };

    if (socket.connected) joinRoom();
    socket.on('connect', joinRoom);
    socket.on('order:updated', (updated: Order) => {
      if (updated._id === orderId) {
        queryClient.setQueryData(['track-order', orderId, accessToken], updated);
      }
    });

    return () => {
      socket.off('connect', joinRoom);
      socket.off('order:updated');
    };
  }, [socket, orderId, accessToken, queryClient]);

  if (!orderId || !accessToken) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-serif text-3xl font-bold text-ink">Order Access Token Required</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Order tracking is restricted to the table guest who placed the order.
        </p>
        <Link to="/orders/history" className="mt-4 inline-block text-sm font-semibold text-earth">
          View Your Saved Orders →
        </Link>
      </div>
    );
  }

  if (isLoading) {
    return <div className="mx-auto max-w-3xl px-4 py-16 text-center text-sm">Loading live status...</div>;
  }

  if (isError || !order) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-serif text-3xl font-bold text-ink">Order Not Found</h1>
        <p className="mt-2 text-sm text-ink-muted">
          This order link is invalid or unauthorized.
        </p>
      </div>
    );
  }

  const currentIdx = ORDER_FLOW.indexOf(order.status);
  const isTerminated = order.status === 'Rejected' || order.status === 'Cancelled';

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-earth/15 pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage-dark">
            {socketJoined ? 'Live WebSocket Connected' : 'REST Fallback Polling Active'}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-bold text-ink">
            Order <span className="font-mono">{order.orderNumber}</span>
          </h1>
          <p className="text-sm text-ink-muted">
            Table {order.tableNumber} • Guest: {order.customerName}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`rounded-md border px-3.5 py-1 text-xs font-bold uppercase tracking-wider ${getStatusBadgeClasses(
              order.status
            )}`}
          >
            {order.status}
          </span>
          <button
            type="button"
            onClick={() => refetch()}
            aria-label="Refresh order status"
            className="rounded-md border border-earth/20 p-2 text-earth hover:bg-ivory-200"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Progress Tracker */}
      <div className="mt-8 rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card">
        {isTerminated ? (
          <div className="flex items-start gap-3 text-red-900">
            <XCircle className="mt-0.5 h-6 w-6 shrink-0" />
            <div>
              <h2 className="font-serif text-xl font-bold">Order {order.status}</h2>
              {order.statusReason && <p className="mt-1 text-sm">Reason: {order.statusReason}</p>}
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-6">
              {ORDER_FLOW.map((step, idx) => {
                const done = currentIdx >= idx;
                const active = currentIdx === idx;
                return (
                  <div key={step} className="flex flex-col items-center text-center">
                    <motion.div
                      animate={{ scale: active ? 1.12 : 1 }}
                      transition={{ duration: 0.3 }}
                      className={`flex h-9 w-9 items-center justify-center rounded-full border-2 text-xs font-bold ${
                        done
                          ? 'border-sage-dark bg-sage-dark text-ivory'
                          : 'border-earth/25 bg-ivory text-ink-subtle'
                      }`}
                    >
                      {done ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                    </motion.div>
                    <span
                      className={`mt-2 text-xs font-semibold ${
                        active ? 'text-earth-dark' : done ? 'text-ink' : 'text-ink-subtle'
                      }`}
                    >
                      {step}
                    </span>
                  </div>
                );
              })}
            </div>

            {order.estimatedPrepMinutes && order.status !== 'Completed' && (
              <div className="mt-6 flex items-center justify-center gap-2 rounded-md bg-amber-light/50 px-4 py-2.5 text-sm font-medium text-earth-dark">
                <Clock className="h-4 w-4 text-amber-dark" />
                Kitchen estimated prep time: <strong>{order.estimatedPrepMinutes} minutes</strong>
              </div>
            )}
            <p className="mt-4 text-center text-sm text-ink-muted">
              {STATUS_DESCRIPTIONS[order.status]}
            </p>
            {table && (
              <div className="mt-5 flex flex-wrap justify-center gap-3 border-t border-earth/10 pt-4">
                <button
                  type="button"
                  onClick={() => callTableService('waiter_call')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-earth/25 bg-ivory px-3.5 py-2 text-xs font-semibold text-earth hover:bg-ivory-200"
                >
                  <BellRing className="h-3.5 w-3.5" /> Call Waiter
                </button>
                <button
                  type="button"
                  onClick={() => callTableService('bill_request')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-earth/25 bg-ivory px-3.5 py-2 text-xs font-semibold text-earth hover:bg-ivory-200"
                >
                  <Receipt className="h-3.5 w-3.5" /> Request Bill
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card">
          <h2 className="font-serif text-xl font-semibold text-ink">Ordered Dishes</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            {order.items.map((it, idx) => (
              <li key={idx} className="flex justify-between">
                <span>
                  {it.quantity}× {it.name}
                </span>
                <span className="font-mono font-medium">{formatCurrency(it.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex justify-between border-t border-earth/15 pt-3 text-sm font-bold">
            <span>Total ({order.paymentStatus.toUpperCase()})</span>
            <span className="font-mono text-earth">{formatCurrency(order.totalAmount)}</span>
          </div>
        </div>

        <div className="rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card">
          <h2 className="font-serif text-xl font-semibold text-ink">Status Timeline</h2>
          <ul className="mt-4 space-y-3 text-xs">
            {order.statusHistory.map((h, i) => (
              <li key={i} className="flex items-start justify-between gap-3 border-b border-earth/10 pb-2">
                <div>
                  <span className="font-semibold text-ink">{h.status}</span>
                  <p className="text-ink-muted">{h.note}</p>
                </div>
                <span className="font-mono text-ink-subtle shrink-0">
                  {new Date(h.timestamp).toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {order.status === 'Completed' && (
        <div className="mt-8 rounded-xl border border-sage/40 bg-sage-light/40 p-5 text-center">
          <p className="font-serif text-lg font-semibold text-ink">
            Enjoyed your meal at Table {order.tableNumber}?
          </p>
          <Link
            to="/reviews"
            className="mt-3 inline-block rounded-md bg-earth px-5 py-2 text-sm font-semibold text-ivory hover:bg-earth-dark"
          >
            Rate Dishes &amp; Leave Verified Review
          </Link>
        </div>
      )}
    </div>
  );
}
