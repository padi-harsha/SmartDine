import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, BellOff, Check, Clock, Flame, XCircle } from 'lucide-react';
import { useSocketConnection } from '@/hooks/useSocket';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/useAuthStore';
import type { Order, OrderStatus } from '@/types';
import { formatElapsedMinutes } from '@/utils/format';

function playKitchenChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Audio playback blocked before interaction
  }
}

export function KitchenDashboardPage() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const socket = useSocketConnection(accessToken);

  const [tab, setTab] = useState<'active' | 'history'>('active');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Pending' | 'Cooking' | 'Ready'>('all');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [prepMinutesByOrder, setPrepMinutesByOrder] = useState<Record<string, number>>({});
  const [rejectOrderId, setRejectOrderId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [, setTick] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => setTick((t) => t + 1), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['kitchen-orders', tab],
    queryFn: () =>
      api.get<Order[]>(
        `/staff/orders?scope=${tab === 'active' ? 'kitchen' : 'kitchen_history'}`
      ),
    refetchInterval: 15_000,
  });

  useEffect(() => {
    if (!socket) return;

    const onNewOrder = () => {
      if (soundEnabled) playKitchenChime();
      queryClient.invalidateQueries({ queryKey: ['kitchen-orders'] });
    };
    const onOrderUpdated = () => {
      queryClient.invalidateQueries({ queryKey: ['kitchen-orders'] });
    };

    socket.on('order:new', onNewOrder);
    socket.on('order:updated', onOrderUpdated);
    return () => {
      socket.off('order:new', onNewOrder);
      socket.off('order:updated', onOrderUpdated);
    };
  }, [socket, soundEnabled, queryClient]);

  const statusMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      status: OrderStatus;
      reason?: string;
      estimatedPrepMinutes?: number;
    }) =>
      api.patch<Order>(`/staff/orders/${payload.id}/status`, {
        status: payload.status,
        reason: payload.reason || '',
        estimatedPrepMinutes: payload.estimatedPrepMinutes,
      }),
    onSuccess: () => {
      setRejectOrderId(null);
      setRejectReason('');
      queryClient.invalidateQueries({ queryKey: ['kitchen-orders'] });
    },
  });

  const pendingCount = orders.filter((o) => o.status === 'Pending').length;
  const prepCount = orders.filter((o) => o.status === 'Preparing' || o.status === 'Accepted').length;
  const readyCount = orders.filter((o) => o.status === 'Ready').length;

  const visibleOrders =
    tab === 'history' || statusFilter === 'all'
      ? orders
      : orders.filter((o) => {
          if (statusFilter === 'Pending') return o.status === 'Pending';
          if (statusFilter === 'Cooking') return o.status === 'Accepted' || o.status === 'Preparing';
          if (statusFilter === 'Ready') return o.status === 'Ready';
          return true;
        });

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-ivory/15 bg-[#242319] p-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setTab('active');
              setStatusFilter('all');
            }}
            className={`rounded-md px-4 py-2 text-sm font-semibold ${
              tab === 'active' ? 'bg-amber-gold text-earth-dark' : 'bg-ivory/10 text-ivory/80'
            }`}
          >
            Active Tickets ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`rounded-md px-4 py-2 text-sm font-semibold ${
              tab === 'history' ? 'bg-amber-gold text-earth-dark' : 'bg-ivory/10 text-ivory/80'
            }`}
          >
            Completed Kitchen History
          </button>
        </div>

        {tab === 'active' && (
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'Pending' ? 'all' : 'Pending')}
              className={`rounded px-2.5 py-1 transition-colors ${
                statusFilter === 'Pending'
                  ? 'bg-amber-gold text-earth-dark'
                  : 'bg-amber-gold/20 text-amber-light hover:bg-amber-gold/30'
              }`}
            >
              Pending: {pendingCount}
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'Cooking' ? 'all' : 'Cooking')}
              className={`rounded px-2.5 py-1 transition-colors ${
                statusFilter === 'Cooking'
                  ? 'bg-sage text-ink'
                  : 'bg-sage/20 text-sage-light hover:bg-sage/30'
              }`}
            >
              Cooking: {prepCount}
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'Ready' ? 'all' : 'Ready')}
              className={`rounded px-2.5 py-1 transition-colors ${
                statusFilter === 'Ready'
                  ? 'bg-sage-dark text-ivory ring-1 ring-ivory/50'
                  : 'bg-sage-dark/70 text-ivory hover:bg-sage-dark'
              }`}
            >
              Ready: {readyCount}
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => setSoundEnabled((s) => !s)}
          className="inline-flex items-center gap-2 rounded-md border border-ivory/25 px-3 py-2 text-xs font-semibold text-ivory hover:bg-ivory/10"
        >
          {soundEnabled ? (
            <>
              <Bell className="h-4 w-4 text-amber-light" /> Alerts On
            </>
          ) : (
            <>
              <BellOff className="h-4 w-4 text-ivory/60" /> Alerts Muted
            </>
          )}
        </button>
      </div>

      {isLoading ? (
        <p className="text-sm text-ivory/75">Loading kitchen queue...</p>
      ) : visibleOrders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-ivory/20 bg-[#242319] p-12 text-center">
          <p className="font-serif text-xl text-ivory">
            {tab === 'active' ? 'No matching active kitchen tickets right now' : 'No completed kitchen history yet'}
          </p>
          <p className="mt-1 text-xs text-ivory/65">
            New QR table orders appear here instantaneously over Socket.IO.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {visibleOrders.map((order) => (
            <article
              key={order._id}
              className={`flex flex-col rounded-xl border p-5 ${
                order.status === 'Pending'
                  ? 'border-amber-gold bg-[#2A261B]'
                  : order.status === 'Ready'
                    ? 'border-sage bg-[#1F271E]'
                    : 'border-ivory/15 bg-[#242319]'
              }`}
            >
              <div className="flex items-start justify-between gap-3 border-b border-ivory/15 pb-3">
                <div>
                  <span className="inline-block rounded bg-ivory px-2.5 py-0.5 font-mono text-sm font-bold text-ink">
                    Table {order.tableNumber}
                  </span>
                  <p className="mt-1.5 font-mono text-xs text-ivory/70">{order.orderNumber}</p>
                </div>
                <div className="text-right">
                  <span className="rounded border border-ivory/25 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-amber-light">
                    {order.status}
                  </span>
                  <p className="mt-1 flex items-center justify-end gap-1 font-mono text-[11px] text-ivory/65">
                    <Clock className="h-3 w-3" /> {formatElapsedMinutes(order.createdAt)}
                  </p>
                </div>
              </div>

              <ul className="my-4 flex-1 space-y-2.5 text-sm">
                {order.items.map((item, i) => (
                  <li key={i} className="rounded-md bg-black/25 p-2.5">
                    <div className="flex items-center justify-between font-semibold text-ivory">
                      <span>
                        <span className="mr-2 font-mono text-amber-light">{item.quantity}×</span>
                        {item.name}
                      </span>
                    </div>
                    {item.addOns.length > 0 && (
                      <p className="mt-0.5 text-xs text-sage-light">
                        + {item.addOns.map((a) => a.name).join(', ')}
                      </p>
                    )}
                    {item.specialInstructions && (
                      <p className="mt-1 rounded bg-amber-gold/15 px-2 py-1 text-xs font-medium text-amber-light">
                        Chef Note: {item.specialInstructions}
                      </p>
                    )}
                  </li>
                ))}
              </ul>

              {tab === 'active' && (
                <div className="space-y-2.5 border-t border-ivory/15 pt-3">
                  {order.status === 'Pending' && (
                    <>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <label htmlFor={`prep-${order._id}`} className="text-ivory/80">
                          Est. Prep:
                        </label>
                        {[10, 15, 20, 30].map((mins) => (
                          <button
                            key={mins}
                            type="button"
                            onClick={() =>
                              setPrepMinutesByOrder((prev) => ({ ...prev, [order._id]: mins }))
                            }
                            className={`rounded border px-2 py-1 font-mono text-[11px] ${
                              (prepMinutesByOrder[order._id] ?? 18) === mins
                                ? 'border-amber-gold bg-amber-gold text-earth-dark'
                                : 'border-ivory/25 text-ivory/80 hover:bg-ivory/10'
                            }`}
                          >
                            {mins}m
                          </button>
                        ))}
                        <input
                          id={`prep-${order._id}`}
                          type="number"
                          min={5}
                          max={120}
                          value={prepMinutesByOrder[order._id] ?? 18}
                          onChange={(e) =>
                            setPrepMinutesByOrder((prev) => ({
                              ...prev,
                              [order._id]: Number(e.target.value),
                            }))
                          }
                          className="w-16 rounded border border-ivory/25 bg-[#1C1B15] px-2 py-1 font-mono text-ivory"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            statusMutation.mutate({
                              id: order._id,
                              status: 'Accepted',
                              estimatedPrepMinutes: prepMinutesByOrder[order._id] ?? 18,
                            })
                          }
                          className="inline-flex items-center justify-center gap-1.5 rounded-md bg-sage-dark py-2.5 text-xs font-bold text-ivory hover:bg-sage"
                        >
                          <Check className="h-4 w-4" /> Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectOrderId(order._id)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-md border border-red-400/50 bg-red-950/60 py-2.5 text-xs font-bold text-red-200 hover:bg-red-900/60"
                        >
                          <XCircle className="h-4 w-4" /> Reject
                        </button>
                      </div>
                    </>
                  )}

                  {order.status === 'Accepted' && (
                    <button
                      type="button"
                      onClick={() =>
                        statusMutation.mutate({ id: order._id, status: 'Preparing' })
                      }
                      className="flex w-full items-center justify-center gap-1.5 rounded-md bg-amber-gold py-2.5 text-xs font-bold text-earth-dark hover:bg-amber-dark"
                    >
                      <Flame className="h-4 w-4" /> Start Preparing
                    </button>
                  )}

                  {order.status === 'Preparing' && (
                    <button
                      type="button"
                      onClick={() => statusMutation.mutate({ id: order._id, status: 'Ready' })}
                      className="flex w-full items-center justify-center gap-1.5 rounded-md bg-sage-dark py-2.5 text-xs font-bold text-ivory hover:bg-sage"
                    >
                      <Check className="h-4 w-4" /> Mark Ready to Serve
                    </button>
                  )}

                  {order.status === 'Ready' && (
                    <p className="rounded bg-sage/20 py-2 text-center text-xs font-semibold text-sage-light">
                      Waiting for Waiter Pickup (Table {order.tableNumber})
                    </p>
                  )}
                </div>
              )}

              {rejectOrderId === order._id && (
                <div className="mt-3 space-y-2 rounded-md border border-red-400/40 bg-red-950/40 p-3">
                  <input
                    type="text"
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Reason for rejecting order..."
                    className="w-full rounded border border-ivory/25 bg-[#1C1B15] px-2.5 py-1.5 text-xs text-ivory"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={!rejectReason.trim()}
                      onClick={() =>
                        statusMutation.mutate({
                          id: order._id,
                          status: 'Rejected',
                          reason: rejectReason.trim(),
                        })
                      }
                      className="rounded bg-red-700 px-3 py-1 text-xs font-semibold text-white disabled:opacity-40"
                    >
                      Confirm Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRejectOrderId(null);
                        setRejectReason('');
                      }}
                      className="rounded border border-ivory/25 px-3 py-1 text-xs text-ivory"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
