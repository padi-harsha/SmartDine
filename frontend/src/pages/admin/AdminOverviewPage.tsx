import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChefHat, Download, QrCode, UserCheck, Utensils } from 'lucide-react';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/useAuthStore';
import type { AdminAnalytics } from '@/types';
import { formatCurrency } from '@/utils/format';

export function AdminOverviewPage() {
  const accessToken = useAuthStore((s) => s.accessToken);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: () => api.get<AdminAnalytics>('/admin/analytics'),
  });

  const handleDownloadCsv = async () => {
    const res = await fetch(`${api.baseUrl}/admin/reports/sales.csv`, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      credentials: 'include',
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'smartdine-sales-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading || !data) {
    return <p className="text-sm text-ink-muted">Calculating live restaurant metrics...</p>;
  }

  const { summary, revenueSeries, popularDishes } = data;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-ink">Administration Overview</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Every figure below is computed directly from live MongoDB orders and verified payments.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          className="inline-flex items-center gap-2 rounded-md bg-earth px-4 py-2.5 text-xs font-semibold text-ivory hover:bg-earth-dark"
        >
          <Download className="h-4 w-4" /> Export Sales CSV
        </button>
      </div>

      {/* Quick Operations Bar */}
      <div className="flex flex-wrap gap-2.5">
        <Link
          to="/admin/menu"
          className="inline-flex items-center gap-1.5 rounded-md border border-earth/25 bg-ivory-50 px-3.5 py-2 text-xs font-semibold text-earth hover:bg-ivory-200"
        >
          <Utensils className="h-3.5 w-3.5" /> Manage Menu
        </Link>
        <Link
          to="/admin/tables"
          className="inline-flex items-center gap-1.5 rounded-md border border-earth/25 bg-ivory-50 px-3.5 py-2 text-xs font-semibold text-earth hover:bg-ivory-200"
        >
          <QrCode className="h-3.5 w-3.5" /> Table QR Codes
        </Link>
        <Link
          to="/kitchen"
          className="inline-flex items-center gap-1.5 rounded-md border border-earth/25 bg-ivory-50 px-3.5 py-2 text-xs font-semibold text-earth hover:bg-ivory-200"
        >
          <ChefHat className="h-3.5 w-3.5" /> Kitchen Display
        </Link>
        <Link
          to="/waiter"
          className="inline-flex items-center gap-1.5 rounded-md border border-earth/25 bg-ivory-50 px-3.5 py-2 text-xs font-semibold text-earth hover:bg-ivory-200"
        >
          <UserCheck className="h-3.5 w-3.5" /> Waiter Desk
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Verified Revenue', value: formatCurrency(summary.totalRevenue) },
          { label: 'Total Orders', value: String(summary.totalOrders) },
          { label: 'Active Kitchen/Floor Orders', value: String(summary.activeOrders) },
          {
            label: 'Active Tables (Occupied)',
            value: `${summary.activeTables} (${summary.occupiedTables})`,
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-earth/15 bg-ivory-50 p-5 shadow-card"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">
              {card.label}
            </p>
            <p className="mt-2 font-mono text-2xl font-bold text-ink">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card">
          <h2 className="font-serif text-xl font-semibold text-ink">Daily Revenue Trend</h2>
          {revenueSeries.length === 0 ? (
            <p className="mt-6 text-sm text-ink-muted">
              No completed revenue records yet. Revenue charts populate automatically as orders are
              paid.
            </p>
          ) : (
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2D6BE" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#575443' }} />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#575443' }}
                    tickFormatter={(v) => `₹${v}`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FCFBF7',
                      borderColor: '#E2D6BE',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#5A3E2B"
                    strokeWidth={2}
                    dot={{ r: 4, fill: '#D5851F', stroke: '#5A3E2B' }}
                    fill="#D5851F"
                    fillOpacity={0.22}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card">
          <h2 className="font-serif text-xl font-semibold text-ink">Most Ordered Dishes</h2>
          {popularDishes.every((d) => d.orderCount === 0) ? (
            <p className="mt-6 text-sm text-ink-muted">
              No dish order counts recorded yet. Counts update in real time as guests order.
            </p>
          ) : (
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={popularDishes.filter((d) => d.orderCount > 0)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2D6BE" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#575443' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#575443' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FCFBF7',
                      borderColor: '#E2D6BE',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="orderCount" fill="#87A96B" radius={[4, 4, 0, 0]} maxBarSize={56} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
