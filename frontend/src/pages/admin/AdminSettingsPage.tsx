import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import type { RestaurantSettings } from '@/types';

export function AdminSettingsPage() {
  const queryClient = useQueryClient();
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const { data: settings, isLoading } = useQuery({
    queryKey: ['public-settings'],
    queryFn: () => api.get<RestaurantSettings>('/settings'),
  });

  const [form, setForm] = useState<Partial<RestaurantSettings>>({});

  useEffect(() => {
    if (settings) setForm(settings);
  }, [settings]);

  const updateMut = useMutation({
    mutationFn: () =>
      api.patch<RestaurantSettings>('/admin/settings', {
        restaurantName: form.restaurantName,
        tagline: form.tagline,
        description: form.description,
        address: form.address,
        phone: form.phone,
        email: form.email,
        openingHours: form.openingHours,
        taxRatePercent: Number(form.taxRatePercent ?? 5),
        serviceChargePercent: Number(form.serviceChargePercent ?? 0),
        kitchenSoundEnabled: Boolean(form.kitchenSoundEnabled),
        allowCashPayments: Boolean(form.allowCashPayments),
        legalEntityName: form.legalEntityName,
        legalNoticePendingOwnerReview: Boolean(form.legalNoticePendingOwnerReview),
        sampleMenuNoticeEnabled: Boolean(form.sampleMenuNoticeEnabled),
        sampleMenuNoticeText: form.sampleMenuNoticeText,
      }),
    onSuccess: () => {
      setSavedMsg('Restaurant settings updated successfully.');
      queryClient.invalidateQueries({ queryKey: ['public-settings'] });
      window.setTimeout(() => setSavedMsg(null), 3500);
    },
  });

  if (isLoading) {
    return <p className="text-sm text-ink-muted">Loading settings...</p>;
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-ink">Restaurant Settings</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Changes here update the customer website, footer, taxes, and checkout calculations
          immediately.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          updateMut.mutate();
        }}
        className="space-y-5 rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold uppercase text-earth">
              Restaurant Name
            </label>
            <input
              type="text"
              required
              value={form.restaurantName || ''}
              onChange={(e) => setForm({ ...form, restaurantName: e.target.value })}
              className="mt-1 w-full rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-earth">
              Contact Email
            </label>
            <input
              type="email"
              required
              value={form.email || ''}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mt-1 w-full rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-earth">Phone</label>
            <input
              type="text"
              required
              value={form.phone || ''}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="mt-1 w-full rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-earth">
              Opening Hours
            </label>
            <input
              type="text"
              required
              value={form.openingHours || ''}
              onChange={(e) => setForm({ ...form, openingHours: e.target.value })}
              className="mt-1 w-full rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-earth">
            Street Address
          </label>
          <input
            type="text"
            required
            value={form.address || ''}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="mt-1 w-full rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-earth">Hero Tagline</label>
          <input
            type="text"
            required
            value={form.tagline || ''}
            onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            className="mt-1 w-full rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-earth">
            Restaurant Description
          </label>
          <textarea
            rows={3}
            required
            value={form.description || ''}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="mt-1 w-full rounded-md border border-earth/25 bg-ivory p-3 text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold uppercase text-earth">GST Tax (%)</label>
            <input
              type="number"
              min={0}
              max={30}
              step={0.5}
              value={form.taxRatePercent ?? 5}
              onChange={(e) => setForm({ ...form, taxRatePercent: Number(e.target.value) })}
              className="mt-1 w-full rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-earth">
              Service Charge (%)
            </label>
            <input
              type="number"
              min={0}
              max={20}
              step={0.5}
              value={form.serviceChargePercent ?? 0}
              onChange={(e) => setForm({ ...form, serviceChargePercent: Number(e.target.value) })}
              className="mt-1 w-full rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={Boolean(form.allowCashPayments)}
              onChange={(e) => setForm({ ...form, allowCashPayments: e.target.checked })}
            />
            Allow Pay at Counter (Cash/UPI)
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={Boolean(form.legalNoticePendingOwnerReview)}
              onChange={(e) =>
                setForm({ ...form, legalNoticePendingOwnerReview: e.target.checked })
              }
            />
            Show Owner Legal Review Banner on Terms &amp; Privacy
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={Boolean(form.sampleMenuNoticeEnabled)}
              onChange={(e) =>
                setForm({ ...form, sampleMenuNoticeEnabled: e.target.checked })
              }
            />
            Display Sample Catalog Notice on Customer Site
          </label>
        </div>

        {savedMsg && <p className="text-xs font-semibold text-sage-dark">{savedMsg}</p>}

        <button
          type="submit"
          disabled={updateMut.isPending}
          className="rounded-md bg-earth px-6 py-2.5 text-sm font-semibold text-ivory hover:bg-earth-dark"
        >
          {updateMut.isPending ? 'Saving...' : 'Save Settings'}
        </button>
      </form>
    </div>
  );
}
