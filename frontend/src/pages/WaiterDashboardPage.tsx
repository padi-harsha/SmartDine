import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banknote, BellRing, CheckCircle2, Receipt, Utensils } from 'lucide-react';
import { useSocketConnection } from '@/hooks/useSocket';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/useAuthStore';
import type { Order, ServiceRequest, TableInfo } from '@/types';
import { formatCurrency, formatElapsedMinutes, getStatusBadgeClasses } from '@/utils/format';

interface WaiterOverviewData {
  tables: TableInfo[];
  readyOrders: Order[];
  activeOrders: Order[];
  serviceRequests: ServiceRequest[];
}

export function WaiterDashboardPage() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const currentUser = useAuthStore((s) => s.user);
  const socket = useSocketConnection(accessToken);
  const [tableScope, setTableScope] = useState<'all' | 'mine'>('all');

  const { data, isLoading } = useQuery({
    queryKey: ['waiter-overview'],
    queryFn: () => api.get<WaiterOverviewData>('/waiter/overview'),
    refetchInterval: 15_000,
  });

  useEffect(() => {
    if (!socket) return;
    const refresh = () => queryClient.invalidateQueries({ queryKey: ['waiter-overview'] });
    socket.on('order:new', refresh);
    socket.on('order:updated', refresh);
    socket.on('service-request:new', refresh);
    socket.on('service-request:updated', refresh);
    socket.on('table:updated', refresh);
    return () => {
      socket.off('order:new', refresh);
      socket.off('order:updated', refresh);
      socket.off('service-request:new', refresh);
      socket.off('service-request:updated', refresh);
      socket.off('table:updated', refresh);
    };
  }, [socket, queryClient]);

  const orderStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'Served' | 'Completed' }) =>
      api.patch(`/staff/orders/${id}/status`, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['waiter-overview'] }),
  });

  const cashPaymentMut = useMutation({
    mutationFn: ({ orderId, method }: { orderId: string; method: 'counter_cash' | 'counter_upi' }) =>
      api.post('/staff/payments/counter', { orderId, method }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['waiter-overview'] }),
  });

  const serviceReqMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'acknowledged' | 'resolved' }) =>
      api.patch(`/staff/service-requests/${id}`, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['waiter-overview'] }),
  });

  const closeSessionMut = useMutation({
    mutationFn: (tableId: string) => api.post(`/staff/tables/${tableId}/close-session`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['waiter-overview'] }),
  });

  if (isLoading || !data) {
    return <p className="text-sm text-ink-muted">Loading Waiter Service Desk...</p>;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-3xl font-bold text-ink">Waiter Service Desk</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Manage ready-to-serve dishes, table calls, bill requests, cash confirmations, and table
          sessions.
        </p>
      </div>

      {/* Customer Waiter Calls & Bill Requests */}
      <section className="rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card">
        <div className="flex items-center gap-2">
          <BellRing className="h-5 w-5 text-amber-dark" />
          <h2 className="font-serif text-xl font-semibold text-ink">
            Active Guest Requests ({data.serviceRequests.length})
          </h2>
        </div>

        {data.serviceRequests.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">No open waiter calls or bill requests.</p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.serviceRequests.map((req) => (
              <div
                key={req._id}
                className="flex flex-col justify-between rounded-lg border border-amber-gold/40 bg-amber-light/30 p-4"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-bold text-ink">
                      Table {req.tableNumber}
                    </span>
                    <span className="text-xs text-ink-subtle">
                      {formatElapsedMinutes(req.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-earth-dark">
                    {req.type === 'bill_request' ? (
                      <span className="inline-flex items-center gap-1">
                        <Receipt className="h-4 w-4" /> Bill Requested
                      </span>
                    ) : (
                      'Waiter Assistance Requested'
                    )}
                  </p>
                  {req.note && <p className="mt-1 text-xs text-ink-muted">{req.note}</p>}
                </div>

                <div className="mt-3 flex gap-2">
                  {req.status === 'open' && (
                    <button
                      type="button"
                      onClick={() => serviceReqMut.mutate({ id: req._id, status: 'acknowledged' })}
                      className="flex-1 rounded bg-amber-gold py-1.5 text-xs font-semibold text-earth-dark"
                    >
                      Acknowledge
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => serviceReqMut.mutate({ id: req._id, status: 'resolved' })}
                    className="flex-1 rounded bg-earth py-1.5 text-xs font-semibold text-ivory"
                  >
                    Resolve
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Ready-to-Serve Orders */}
      <section className="rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card">
        <div className="flex items-center gap-2">
          <Utensils className="h-5 w-5 text-sage-dark" />
          <h2 className="font-serif text-xl font-semibold text-ink">
            Ready to Serve ({data.readyOrders.length})
          </h2>
        </div>

        {data.readyOrders.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">No dishes currently waiting on the pass.</p>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {data.readyOrders.map((order) => (
              <div
                key={order._id}
                className="rounded-lg border border-sage/40 bg-sage-light/30 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-base font-bold text-ink">
                    Table {order.tableNumber} - {order.orderNumber}
                  </span>
                  <span className="rounded bg-sage-dark px-2.5 py-0.5 text-xs font-bold text-ivory">
                    Ready
                  </span>
                </div>
                <ul className="text-xs text-ink-muted space-y-1">
                  {order.items.map((it, idx) => (
                    <li key={idx}>
                      {it.quantity}× {it.name}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => orderStatusMut.mutate({ id: order._id, status: 'Served' })}
                  className="flex w-full items-center justify-center gap-1.5 rounded-md bg-earth py-2 text-xs font-semibold text-ivory hover:bg-earth-dark"
                >
                  <CheckCircle2 className="h-4 w-4" /> Mark Served to Table
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Active Orders & Cash Confirmation */}
      <section className="rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Active Floor Orders ({data.activeOrders.length})
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-earth/15 text-xs uppercase tracking-wider text-ink-subtle">
                <th className="py-2 pr-4">Order</th>
                <th className="py-2 pr-4">Table</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Amount</th>
                <th className="py-2 pr-4">Payment</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-earth/10">
              {data.activeOrders.map((order) => (
                <tr key={order._id}>
                  <td className="py-3 pr-4 font-mono text-xs font-semibold">{order.orderNumber}</td>
                  <td className="py-3 pr-4">Table {order.tableNumber}</td>
                  <td className="py-3 pr-4">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(
                        order.status
                      )}`}
                    >
                      {order.status}
                    </span>
                  </td>
                  <td className="py-3 pr-4 font-mono">{formatCurrency(order.totalAmount)}</td>
                  <td className="py-3 pr-4 text-xs">
                    <span
                      className={
                        order.paymentStatus === 'paid'
                          ? 'font-semibold text-sage-dark'
                          : 'font-semibold text-amber-dark'
                      }
                    >
                      {order.paymentStatus.toUpperCase()} ({order.paymentMethod})
                    </span>
                  </td>
                  <td className="py-3 flex flex-wrap gap-2">
                    {order.paymentStatus !== 'paid' && (
                      <button
                        type="button"
                        onClick={() =>
                          cashPaymentMut.mutate({ orderId: order._id, method: 'counter_cash' })
                        }
                        className="inline-flex items-center gap-1 rounded border border-sage-dark px-2.5 py-1 text-xs font-semibold text-sage-dark hover:bg-sage-light/40"
                      >
                        <Banknote className="h-3.5 w-3.5" /> Confirm Cash
                      </button>
                    )}
                    {order.status === 'Served' && (
                      <button
                        type="button"
                        onClick={() => orderStatusMut.mutate({ id: order._id, status: 'Completed' })}
                        className="rounded bg-ink px-2.5 py-1 text-xs font-semibold text-ivory"
                      >
                        Complete Order
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Active Tables & Session Closure */}
      <section className="rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-xl font-semibold text-ink">Table Sessions</h2>
          <div className="inline-flex rounded-md border border-earth/20 bg-ivory p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTableScope('all')}
              className={`rounded px-3 py-1 ${tableScope === 'all' ? 'bg-earth text-ivory' : 'text-ink-muted'}`}
            >
              All Tables ({data.tables.length})
            </button>
            <button
              type="button"
              onClick={() => setTableScope('mine')}
              className={`rounded px-3 py-1 ${tableScope === 'mine' ? 'bg-earth text-ivory' : 'text-ink-muted'}`}
            >
              Assigned to Me
            </button>
          </div>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {data.tables
            .filter((t) =>
              tableScope === 'mine'
                ? t.assignedWaiterId === (currentUser?.id || currentUser?._id)
                : true
            )
            .map((t) => (
            <div
              key={t._id}
              className="rounded-lg border border-earth/15 bg-ivory p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-serif text-lg font-semibold text-ink">{t.label}</span>
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                      t.status === 'occupied'
                        ? 'bg-amber-light text-earth-dark'
                        : 'bg-sage-light text-sage-dark'
                    }`}
                  >
                    {t.status}
                  </span>
                </div>
                <p className="text-xs text-ink-muted">
                  {t.zone} • {t.capacity} seats
                </p>
                {t.assignedWaiterName && (
                  <p className="mt-1 text-[11px] font-medium text-sage-dark">
                    Server: {t.assignedWaiterName}
                  </p>
                )}
              </div>
              {t.status === 'occupied' && t._id && (
                <button
                  type="button"
                  onClick={() => closeSessionMut.mutate(t._id!)}
                  className="mt-3 rounded border border-earth/30 py-1.5 text-xs font-semibold text-earth hover:bg-ivory-200"
                >
                  Clear &amp; Close Session
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
