import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Calendar, Tag } from 'lucide-react';
import { api } from '@/services/api';
import type { Offer, RestaurantSettings } from '@/types';
import { formatCurrency } from '@/utils/format';

export function OffersPage() {
  const { data: settings } = useQuery({
    queryKey: ['public-settings'],
    queryFn: () => api.get<RestaurantSettings>('/settings'),
  });

  const { data: offers = [], isLoading } = useQuery({
    queryKey: ['public-offers'],
    queryFn: () => api.get<Offer[]>('/offers'),
  });

  const currency = settings?.currencySymbol || '₹';

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-b border-earth/15 pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage-dark">
          Verified Promotions
        </p>
        <h1 className="mt-1 font-serif text-4xl font-bold text-ink">Daily Dining Offers</h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-muted">
          Eligible offers are automatically calculated and applied on the backend when your table
          order meets the stated minimum spend.
        </p>
      </div>

      {isLoading ? (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div className="h-44 animate-pulse rounded-xl bg-ivory-200" />
          <div className="h-44 animate-pulse rounded-xl bg-ivory-200" />
        </div>
      ) : offers.length === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed border-earth/25 bg-ivory-50 p-10 text-center">
          <Tag className="mx-auto h-8 w-8 text-earth/50" />
          <h2 className="mt-3 font-serif text-xl text-ink">No active offers at this moment</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Check back soon or ask your server about seasonal tasting menus.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {offers.map((offer) => (
            <article
              key={offer._id}
              className="flex flex-col justify-between rounded-xl border border-earth/20 bg-ivory-50 p-6 shadow-card"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-amber-gold px-3 py-1 font-mono text-xs font-bold text-earth-dark">
                    {offer.discountType === 'percentage'
                      ? `${offer.discountValue}% OFF`
                      : `${formatCurrency(offer.discountValue, currency)} OFF`}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-ink-subtle">
                    <Calendar className="h-3.5 w-3.5" />
                    Valid through {new Date(offer.expiresAt).toLocaleDateString('en-IN')}
                  </span>
                </div>
                <h2 className="mt-4 font-serif text-2xl font-bold text-ink">{offer.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{offer.description}</p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-earth/10 pt-4 text-xs">
                <span className="text-ink-muted">
                  Min Order: <strong>{formatCurrency(offer.minOrderAmount, currency)}</strong>
                </span>
                <Link
                  to="/menu"
                  className="font-semibold text-earth hover:text-amber-dark"
                >
                  Order from Menu →
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
