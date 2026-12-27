import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import type { Order, OrderStatus } from '@/types';
import { formatCurrency, getStatusBadgeClasses } from '@/utils/format';

export function AdminOrdersPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('all');

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['admin-orders', statusFilter],
    queryFn: () =>
      api.get<Order[]>(
        statusFilter === 'all' ? '/staff/orders' : `/staff/orders?status=${statusFilter}`
      ),
    refetchInterval: 15_000,
  });

  const updateMut = useMutation({
    mutationFn: ({ id, status, reason }: { id: string; status: OrderStatus; reason?: string }) =>
      api.patch(`/staff/orders/${id}/status`, { status, reason: reason || 'Updated by Admin' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-orders'] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-serif text-3xl font-bold text-ink">Live &amp; Historical Orders</h1>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
        >
          <option value="all">All Statuses</option>
          {['Pending', 'Accepted', 'Preparing', 'Ready', 'Served', 'Completed', 'Rejected', 'Cancelled'].map(
            (s) => (
              <option key={s} value={s}>
                {s}
              </option>
            )
          )}
        </select>
      </div>

      {isLoading ? (
        <p className="text-sm text-ink-muted">Loading orders...</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-earth/15 bg-ivory-50 p-4 shadow-card">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-earth/15 text-xs uppercase text-ink-subtle">
                <th className="py-2 pr-4">Order</th>
                <th className="py-2 pr-4">Table</th>
                <th className="py-2 pr-4">Items</th>
                <th className="py-2 pr-4">Total</th>
                <th className="py-2 pr-4">Payment</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-earth/10">
              {orders.map((o) => (
                <tr key={o._id}>
                  <td className="py-3 pr-4 font-mono text-xs font-bold">{o.orderNumber}</td>
                  <td className="py-3 pr-4">Table {o.tableNumber}</td>
                  <td className="py-3 pr-4 text-xs text-ink-muted">
                    {o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                  </td>
                  <td className="py-3 pr-4 font-mono">{formatCurrency(o.totalAmount)}</td>
                  <td className="py-3 pr-4 text-xs">
                    {o.paymentStatus.toUpperCase()} ({o.paymentMethod})
                  </td>
                  <td className="py-3 pr-4">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(
                        o.status
                      )}`}
                    >
                      {o.status}
                    </span>
                  </td>
                  <td className="py-3 flex flex-wrap gap-1.5 text-xs">
                    {o.status === 'Pending' && (
                      <button
                        type="button"
                        onClick={() => updateMut.mutate({ id: o._id, status: 'Accepted' })}
                        className="rounded bg-sage-dark px-2 py-1 text-ivory"
                      >
                        Accept
                      </button>
                    )}
                    {o.status === 'Served' && (
                      <button
                        type="button"
                        onClick={() => updateMut.mutate({ id: o._id, status: 'Completed' })}
                        className="rounded bg-ink px-2 py-1 text-ivory"
                      >
                        Complete
                      </button>
                    )}
                    {['Pending', 'Accepted', 'Preparing'].includes(o.status) && (
                      <button
                        type="button"
                        onClick={() =>
                          updateMut.mutate({
                            id: o._id,
                            status: 'Cancelled',
                            reason: 'Cancelled by restaurant administration',
                          })
                        }
                        className="rounded border border-red-300 px-2 py-1 text-red-800"
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
