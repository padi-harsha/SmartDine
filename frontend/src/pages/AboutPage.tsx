import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '@/services/api';
import type { RestaurantSettings } from '@/types';

export function AboutPage() {
  const { data: settings } = useQuery({
    queryKey: ['public-settings'],
    queryFn: () => api.get<RestaurantSettings>('/settings'),
  });

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage-dark">
        Our Dining Room
      </p>
      <h1 className="mt-1 font-serif text-4xl font-bold text-ink">
        About {settings?.restaurantName || 'SmartDine Kitchen & Table'}
      </h1>
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        {settings?.description ||
          'A modern Indian dining experience built around fresh tandoor craft, slow-simmered regional gravies, and unhurried table hospitality.'}
      </p>

      <div className="mt-10 grid gap-8 md:grid-cols-2 items-center">
        <img
          src="/images/dishes/hyderabadi-chicken-biryani.webp"
          alt="Dum-sealed Hyderabadi biryani prepared fresh in clay handi"
          className="rounded-xl border border-earth/15 object-cover shadow-editorial aspect-[4/3]"
        />
        <div className="space-y-4">
          <h2 className="font-serif text-2xl font-bold text-ink">
            Crafted for Clarity &amp; Hospitality
          </h2>
          <p className="text-sm leading-relaxed text-ink-muted">
            SmartDine connects your dining table directly to our kitchen pass. Guests inspect full
            ingredients, spice indicators, and declared allergens before customizing add-ons and
            sending tickets straight to the chefs.
          </p>
          <p className="text-sm leading-relaxed text-ink-muted">
            Restaurant details, menu pricing, seasonal offers, and operating hours displayed on this
            site are maintained live by restaurant management, never fabricated or hardcoded.
          </p>
          <Link
            to="/menu"
            className="inline-block rounded-md bg-earth px-5 py-2.5 text-sm font-semibold text-ivory hover:bg-earth-dark"
          >
            Explore Our Menu
          </Link>
        </div>
      </div>
    </div>
  );
}
