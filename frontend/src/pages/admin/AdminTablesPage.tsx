import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, Download, Plus, Printer, RefreshCw } from 'lucide-react';
import { api } from '@/services/api';
import type { StaffUser, TableInfo } from '@/types';

export function AdminTablesPage() {
  const queryClient = useQueryClient();
  const [tableNumber, setTableNumber] = useState(9);
  const [zone, setZone] = useState('Main Dining');
  const [capacity, setCapacity] = useState(4);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const { data: tables = [], isLoading } = useQuery({
    queryKey: ['admin-tables'],
    queryFn: () => api.get<TableInfo[]>('/admin/tables'),
  });

  const { data: staff = [] } = useQuery({
    queryKey: ['admin-staff-waiters'],
    queryFn: () => api.get<StaffUser[]>('/admin/staff').catch(() => []),
  });

  const waiters = staff.filter((u) => u.isActive !== false && (u.role === 'waiter' || u.role === 'manager' || u.role === 'admin'));

  const assignWaiterMut = useMutation({
    mutationFn: ({ id, assignedWaiterId }: { id: string; assignedWaiterId: string | null }) =>
      api.patch(`/admin/tables/${id}`, { assignedWaiterId }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-tables'] }),
  });

  const createMut = useMutation({
    mutationFn: () =>
      api.post('/admin/tables', {
        tableNumber,
        label: `Table ${tableNumber}`,
        zone,
        capacity,
        isActive: true,
      }),
    onSuccess: () => {
      setTableNumber((n) => n + 1);
      queryClient.invalidateQueries({ queryKey: ['admin-tables'] });
    },
  });

  const toggleActiveMut = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.patch(`/admin/tables/${id}`, { isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-tables'] }),
  });

  const regenTokenMut = useMutation({
    mutationFn: (id: string) => api.post(`/admin/tables/${id}/regenerate-token`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-tables'] }),
  });

  const downloadQr = (t: TableInfo) => {
    if (!t.qrDataUrl) return;
    const a = document.createElement('a');
    a.href = t.qrDataUrl;
    a.download = `smartdine-table-${t.tableNumber}-qr.png`;
    a.click();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-ink">Tables &amp; QR Codes</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Create restaurant tables, download/print QR codes, regenerate tokens, and toggle
            active status.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-md border border-earth/30 px-4 py-2 text-xs font-semibold text-earth hover:bg-ivory-200"
        >
          <Printer className="h-4 w-4" /> Print QR Sheet
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMut.mutate();
        }}
        className="flex flex-wrap items-end gap-3 rounded-xl border border-earth/15 bg-ivory-50 p-5 shadow-card"
      >
        <div>
          <label className="block text-xs font-semibold text-earth">Table #</label>
          <input
            type="number"
            min={1}
            required
            value={tableNumber}
            onChange={(e) => setTableNumber(Number(e.target.value))}
            className="mt-1 w-24 rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-earth">Zone</label>
          <input
            type="text"
            required
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            className="mt-1 rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-earth">Capacity</label>
          <input
            type="number"
            min={1}
            max={24}
            required
            value={capacity}
            onChange={(e) => setCapacity(Number(e.target.value))}
            className="mt-1 w-24 rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-md bg-earth px-4 py-2 text-sm font-semibold text-ivory hover:bg-earth-dark"
        >
          <Plus className="h-4 w-4" /> Create Table
        </button>
      </form>

      {isLoading ? (
        <p className="text-sm text-ink-muted">Loading tables &amp; QR codes...</p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {tables.map((t) => (
            <div
              key={t._id}
              className="flex flex-col items-center rounded-xl border border-earth/15 bg-ivory-50 p-5 text-center shadow-card"
            >
              <div className="flex w-full items-center justify-between text-xs">
                <span className="font-serif text-lg font-bold text-ink">{t.label}</span>
                <span
                  className={`rounded px-2 py-0.5 font-semibold ${
                    t.isActive ? 'bg-sage-light text-sage-dark' : 'bg-red-100 text-red-800'
                  }`}
                >
                  {t.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
              <p className="w-full text-left text-xs text-ink-muted">
                {t.zone} • {t.capacity} seats
              </p>

              {t.qrDataUrl && (
                <img
                  src={t.qrDataUrl}
                  alt={`QR Code for ${t.label}`}
                  className="my-4 h-40 w-40 rounded border border-earth/15 bg-ivory p-1"
                />
              )}

              <div className="mb-3 flex w-full items-center justify-center gap-2">
                <a
                  href={`/menu?table=${t.qrToken}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-amber-dark underline"
                >
                  Open Menu Link
                </a>
                <button
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}/menu?table=${t.qrToken}`;
                    navigator.clipboard?.writeText(url);
                    setCopiedId(t._id || null);
                    window.setTimeout(() => setCopiedId(null), 1500);
                  }}
                  className="inline-flex items-center gap-1 rounded border border-earth/20 px-2 py-0.5 text-[11px] font-medium text-earth hover:bg-ivory-200"
                >
                  {copiedId === t._id ? (
                    <>
                      <Check className="h-3 w-3 text-sage-dark" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Copy
                    </>
                  )}
                </button>
              </div>

              <div className="grid w-full grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => downloadQr(t)}
                  className="inline-flex items-center justify-center gap-1 rounded border border-earth/25 py-1.5 font-semibold text-earth hover:bg-ivory-200"
                >
                  <Download className="h-3.5 w-3.5" /> PNG
                </button>
                <button
                  type="button"
                  onClick={() => t._id && regenTokenMut.mutate(t._id)}
                  className="inline-flex items-center justify-center gap-1 rounded border border-earth/25 py-1.5 font-semibold text-earth hover:bg-ivory-200"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Rotate
                </button>
              </div>

              <button
                type="button"
                onClick={() => t._id && toggleActiveMut.mutate({ id: t._id, isActive: !t.isActive })}
                className="mt-2 w-full rounded bg-ivory-200 py-1.5 text-xs font-semibold text-ink hover:bg-ivory-300"
              >
                {t.isActive ? 'Deactivate Table' : 'Activate Table'}
              </button>

              {waiters.length > 0 && t._id && (
                <select
                  aria-label={`Assign waiter for ${t.label}`}
                  value={t.assignedWaiterId || ''}
                  onChange={(e) =>
                    assignWaiterMut.mutate({
                      id: t._id!,
                      assignedWaiterId: e.target.value || null,
                    })
                  }
                  className="mt-2 w-full rounded border border-earth/20 bg-ivory px-2 py-1 text-[11px] text-ink"
                >
                  <option value="">Unassigned Waiter</option>
                  {waiters.map((w) => {
                    const wid = w._id || w.id || '';
                    return (
                      <option key={wid} value={wid}>
                        {w.name} ({w.role})
                      </option>
                    );
                  })}
                </select>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
