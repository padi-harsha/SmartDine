import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';
import type { RestaurantSettings } from '@/types';

export function PrivacyPage() {
  const { data: settings } = useQuery({
    queryKey: ['public-settings'],
    queryFn: () => api.get<RestaurantSettings>('/settings'),
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
      <h1 className="font-serif text-4xl font-bold text-ink">Privacy Policy</h1>
      {settings?.legalNoticePendingOwnerReview && (
        <div className="rounded-lg border border-amber-gold/40 bg-amber-light/50 p-4 text-xs text-earth-dark">
          <strong>Owner Review Required:</strong> Legal entity details, retention periods, and
          regional data-protection officer contacts should be reviewed and finalized by{' '}
          {settings.legalEntityName} prior to public production launch.
        </div>
      )}
      <section className="space-y-3 text-sm leading-relaxed text-ink-muted">
        <h2 className="font-serif text-xl font-semibold text-ink">1. Table Ordering Data</h2>
        <p>
          SmartDine allows guests to browse and submit dining orders without mandatory account
          registration. When you scan a table QR code, we store a temporary table session token,
          optional guest name, order items, and payment status to fulfill and track your meal.
        </p>
        <h2 className="font-serif text-xl font-semibold text-ink">2. Payments</h2>
        <p>
          Online card and UPI payments are processed by Razorpay. SmartDine does not store raw card
          numbers, CVVs, or UPI PINs on its servers.
        </p>
        <h2 className="font-serif text-xl font-semibold text-ink">3. Contact</h2>
        <p>
          For privacy questions, contact {settings?.email || 'restaurant management'} at{' '}
          {settings?.address || 'the restaurant desk'}.
        </p>
      </section>
    </div>
  );
}
