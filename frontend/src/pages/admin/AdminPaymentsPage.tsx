import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';
import type { PaymentRecord } from '@/types';
import { formatCurrency } from '@/utils/format';

export function AdminPaymentsPage() {
  const { data: payments = [], isLoading } = useQuery({
    queryKey: ['admin-payments'],
    queryFn: () => api.get<PaymentRecord[]>('/admin/payments'),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-ink">Payment Ledger</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Audited log of Razorpay verified transactions and staff-recorded counter settlements.
        </p>
      </div>

      {isLoading ? (
        <p className="text-sm text-ink-muted">Loading payments...</p>
      ) : payments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-earth/25 bg-ivory-50 p-10 text-center text-sm text-ink-muted">
          No payments recorded yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-earth/15 bg-ivory-50 p-4 shadow-card">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-earth/15 text-xs uppercase text-ink-subtle">
                <th className="py-2 pr-4">Receipt</th>
                <th className="py-2 pr-4">Order</th>
                <th className="py-2 pr-4">Method</th>
                <th className="py-2 pr-4">Amount</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-earth/10">
              {payments.map((p) => (
                <tr key={p._id}>
                  <td className="py-3 pr-4 font-mono text-xs">{p.receiptNumber}</td>
                  <td className="py-3 pr-4 font-mono text-xs font-semibold">{p.orderNumber}</td>
                  <td className="py-3 pr-4 text-xs">{p.method}</td>
                  <td className="py-3 pr-4 font-mono font-semibold">{formatCurrency(p.amount)}</td>
                  <td className="py-3 pr-4 text-xs font-semibold uppercase">{p.status}</td>
                  <td className="py-3 text-xs text-ink-muted">
                    {new Date(p.createdAt).toLocaleString('en-IN')}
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
