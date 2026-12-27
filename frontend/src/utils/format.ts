import type { OrderStatus, SpiceLevel } from '@/types';

export function formatCurrency(amount: number, symbol = '₹'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${symbol}${safe.toLocaleString('en-IN', {
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export const SPICE_LABELS: Record<SpiceLevel, { label: string; level: number }> = {
  none: { label: 'Non-Spicy', level: 0 },
  mild: { label: 'Mild', level: 1 },
  medium: { label: 'Medium Spice', level: 2 },
  hot: { label: 'Hot', level: 3 },
  extra_hot: { label: 'Extra Hot', level: 4 },
};

export const ORDER_FLOW: OrderStatus[] = [
  'Pending',
  'Accepted',
  'Preparing',
  'Ready',
  'Served',
  'Completed',
];

export function getStatusBadgeClasses(status: OrderStatus): string {
  switch (status) {
    case 'Pending':
      return 'bg-amber-gold/15 text-amber-dark border-amber-gold/30';
    case 'Accepted':
      return 'bg-sage-light text-sage-dark border-sage/40';
    case 'Preparing':
      return 'bg-amber-gold/25 text-earth-dark border-amber-gold/50';
    case 'Ready':
      return 'bg-sage text-ivory border-sage-dark';
    case 'Served':
      return 'bg-earth text-ivory border-earth-dark';
    case 'Completed':
      return 'bg-ink text-ivory border-ink';
    case 'Rejected':
    case 'Cancelled':
      return 'bg-red-100 text-red-900 border-red-300';
    default:
      return 'bg-ivory-200 text-ink border-ivory-300';
  }
}

export function formatTableNumber(tableNumber: number): string {
  return `Table ${String(tableNumber).padStart(2, '0')}`;
}

export function formatElapsedMinutes(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m ago`;
}
