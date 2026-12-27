import { useQuery } from '@tanstack/react-query';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { api } from '@/services/api';
import type { RestaurantSettings } from '@/types';

export function ContactPage() {
  const { data: settings } = useQuery({
    queryKey: ['public-settings'],
    queryFn: () => api.get<RestaurantSettings>('/settings'),
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage-dark">
        Reach the Dining Room
      </p>
      <h1 className="mt-1 font-serif text-4xl font-bold text-ink">Contact Information</h1>
      <p className="mt-2 text-sm text-ink-muted">
        All contact details below are managed directly in the SmartDine Administration Settings.
      </p>

      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <div className="rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card">
          <MapPin className="h-5 w-5 text-amber-dark" />
          <h2 className="mt-3 font-serif text-lg font-semibold text-ink">Restaurant Address</h2>
          <p className="mt-1.5 text-sm text-ink-muted">{settings?.address}</p>
        </div>

        <div className="rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card">
          <Clock className="h-5 w-5 text-amber-dark" />
          <h2 className="mt-3 font-serif text-lg font-semibold text-ink">Opening Hours</h2>
          <p className="mt-1.5 text-sm text-ink-muted">{settings?.openingHours}</p>
        </div>

        <div className="rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card">
          <Phone className="h-5 w-5 text-amber-dark" />
          <h2 className="mt-3 font-serif text-lg font-semibold text-ink">Telephone</h2>
          <p className="mt-1.5 text-sm text-ink-muted">{settings?.phone}</p>
        </div>

        <div className="rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card">
          <Mail className="h-5 w-5 text-amber-dark" />
          <h2 className="mt-3 font-serif text-lg font-semibold text-ink">Email</h2>
          <p className="mt-1.5 text-sm text-ink-muted">{settings?.email}</p>
        </div>
      </div>
    </div>
  );
}
