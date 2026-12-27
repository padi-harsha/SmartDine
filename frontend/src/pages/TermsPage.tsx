import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';
import type { RestaurantSettings } from '@/types';

export function TermsPage() {
  const { data: settings } = useQuery({
    queryKey: ['public-settings'],
    queryFn: () => api.get<RestaurantSettings>('/settings'),
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
      <h1 className="font-serif text-4xl font-bold text-ink">Terms &amp; Conditions</h1>
      {settings?.legalNoticePendingOwnerReview && (
        <div className="rounded-lg border border-amber-gold/40 bg-amber-light/50 p-4 text-xs text-earth-dark">
          <strong>Owner Review Required:</strong> Cancellation rules, GST registration notices, and
          jurisdiction clauses require formal sign-off by {settings.legalEntityName} before
          production launch.
        </div>
      )}
      <section className="space-y-3 text-sm leading-relaxed text-ink-muted">
        <h2 className="font-serif text-xl font-semibold text-ink">1. QR Table Orders</h2>
        <p>
          Orders submitted through a verified table QR code are routed directly to the kitchen.
          Once an order moves to Preparing, cancellations or modifications require staff assistance.
        </p>
        <h2 className="font-serif text-xl font-semibold text-ink">2. Pricing &amp; Taxes</h2>
        <p>
          All dish prices, add-ons, offers, coupons, and applicable taxes are verified authoritatively
          by the SmartDine server at checkout.
        </p>
        <h2 className="font-serif text-xl font-semibold text-ink">3. Allergen Disclaimer</h2>
        <p>
          Menu ingredient and allergen notes are provided for guidance. Because dishes share kitchen
          preparation equipment, we cannot guarantee any dish is allergen-free. Please alert your
          waiter to severe food allergies before placing your order.
        </p>
      </section>
    </div>
  );
}
