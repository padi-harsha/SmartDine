import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { api } from '@/services/api';
import type { Coupon, Offer } from '@/types';

export function AdminOffersPage() {
  const queryClient = useQueryClient();

  const { data: offers = [] } = useQuery({
    queryKey: ['admin-offers'],
    queryFn: () => api.get<Offer[]>('/admin/offers'),
  });

  const { data: coupons = [] } = useQuery({
    queryKey: ['admin-coupons'],
    queryFn: () => api.get<Coupon[]>('/admin/coupons'),
  });

  const todayStr = new Date().toISOString().slice(0, 10);
  const nextMonthStr = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

  const [offerForm, setOfferForm] = useState({
    title: '',
    description: '',
    discountType: 'percentage' as 'percentage' | 'fixed',
    discountValue: 10,
    minOrderAmount: 500,
    startsAt: todayStr,
    expiresAt: nextMonthStr,
  });

  const [couponForm, setCouponForm] = useState({
    code: '',
    description: '',
    discountType: 'percentage' as 'percentage' | 'fixed',
    discountValue: 10,
    minOrderAmount: 400,
    startsAt: todayStr,
    expiresAt: nextMonthStr,
  });

  const createOfferMut = useMutation({
    mutationFn: () => api.post('/admin/offers', { ...offerForm, isActive: true }),
    onSuccess: () => {
      setOfferForm((p) => ({ ...p, title: '', description: '' }));
      queryClient.invalidateQueries({ queryKey: ['admin-offers'] });
    },
  });

  const toggleOfferMut = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.patch(`/admin/offers/${id}`, { isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-offers'] }),
  });

  const deleteOfferMut = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/offers/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-offers'] }),
  });

  const createCouponMut = useMutation({
    mutationFn: () => api.post('/admin/coupons', { ...couponForm, isActive: true }),
    onSuccess: () => {
      setCouponForm((p) => ({ ...p, code: '', description: '' }));
      queryClient.invalidateQueries({ queryKey: ['admin-coupons'] });
    },
  });

  const deleteCouponMut = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/coupons/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-coupons'] }),
  });

  return (
    <div className="space-y-8">
      <h1 className="font-serif text-3xl font-bold text-ink">Daily Offers &amp; Coupons</h1>

      {/* Offers */}
      <section className="rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card space-y-5">
        <h2 className="font-serif text-xl font-semibold text-ink">Create Dining Offer</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createOfferMut.mutate();
          }}
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          <input
            type="text"
            required
            placeholder="Offer Title"
            value={offerForm.title}
            onChange={(e) => setOfferForm({ ...offerForm, title: e.target.value })}
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
          <select
            value={offerForm.discountType}
            onChange={(e) =>
              setOfferForm({ ...offerForm, discountType: e.target.value as 'percentage' | 'fixed' })
            }
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          >
            <option value="percentage">Percentage (%)</option>
            <option value="fixed">Fixed Amount (₹)</option>
          </select>
          <input
            type="number"
            min={1}
            required
            placeholder="Discount Value"
            value={offerForm.discountValue}
            onChange={(e) => setOfferForm({ ...offerForm, discountValue: Number(e.target.value) })}
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={0}
            required
            placeholder="Min Order (₹)"
            value={offerForm.minOrderAmount}
            onChange={(e) =>
              setOfferForm({ ...offerForm, minOrderAmount: Number(e.target.value) })
            }
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
          <input
            type="date"
            required
            value={offerForm.startsAt}
            onChange={(e) => setOfferForm({ ...offerForm, startsAt: e.target.value })}
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
          <input
            type="date"
            required
            value={offerForm.expiresAt}
            onChange={(e) => setOfferForm({ ...offerForm, expiresAt: e.target.value })}
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Description"
            value={offerForm.description}
            onChange={(e) => setOfferForm({ ...offerForm, description: e.target.value })}
            className="sm:col-span-2 lg:col-span-3 rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="w-fit rounded-md bg-earth px-4 py-2 text-sm font-semibold text-ivory"
          >
            Publish Offer
          </button>
        </form>

        <div className="space-y-2 border-t border-earth/10 pt-4">
          {offers.map((o) => (
            <div
              key={o._id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-earth/15 bg-ivory p-3 text-sm"
            >
              <div>
                <p className="font-semibold text-ink">{o.title}</p>
                <p className="text-xs text-ink-muted">
                  {o.discountValue}
                  {o.discountType === 'percentage' ? '%' : '₹'} off (min ₹{o.minOrderAmount}) •
                  Expires {new Date(o.expiresAt).toLocaleDateString('en-IN')}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => toggleOfferMut.mutate({ id: o._id, isActive: !o.isActive })}
                  className="rounded border border-earth/25 px-3 py-1 text-xs font-semibold"
                >
                  {o.isActive ? 'Deactivate' : 'Activate'}
                </button>
                <button
                  type="button"
                  onClick={() => deleteOfferMut.mutate(o._id)}
                  className="text-red-700"
                  aria-label="Delete offer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Coupons */}
      <section className="rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card space-y-5">
        <h2 className="font-serif text-xl font-semibold text-ink">Promo Coupons</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createCouponMut.mutate();
          }}
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          <input
            type="text"
            required
            placeholder="CODE (e.g. DINNER15)"
            value={couponForm.code}
            onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })}
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm uppercase"
          />
          <select
            value={couponForm.discountType}
            onChange={(e) =>
              setCouponForm({
                ...couponForm,
                discountType: e.target.value as 'percentage' | 'fixed',
              })
            }
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          >
            <option value="percentage">Percentage (%)</option>
            <option value="fixed">Fixed (₹)</option>
          </select>
          <input
            type="number"
            min={1}
            required
            value={couponForm.discountValue}
            onChange={(e) =>
              setCouponForm({ ...couponForm, discountValue: Number(e.target.value) })
            }
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={0}
            required
            value={couponForm.minOrderAmount}
            onChange={(e) =>
              setCouponForm({ ...couponForm, minOrderAmount: Number(e.target.value) })
            }
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Coupon Description"
            value={couponForm.description}
            onChange={(e) => setCouponForm({ ...couponForm, description: e.target.value })}
            className="sm:col-span-2 lg:col-span-4 rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="w-fit rounded-md bg-earth px-4 py-2 text-sm font-semibold text-ivory"
          >
            Create Coupon
          </button>
        </form>

        <div className="space-y-2 border-t border-earth/10 pt-4">
          {coupons.map((c) => (
            <div
              key={c._id}
              className="flex items-center justify-between rounded-md border border-earth/15 bg-ivory p-3 text-sm"
            >
              <div>
                <span className="font-mono font-bold text-earth">{c.code}</span> -{' '}
                <span className="text-ink-muted">{c.description}</span>
              </div>
              <button
                type="button"
                onClick={() => deleteCouponMut.mutate(c._id)}
                className="text-red-700"
                aria-label="Delete coupon"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
