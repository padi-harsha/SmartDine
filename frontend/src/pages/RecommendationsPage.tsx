import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChefHat, Sparkles } from 'lucide-react';
import { MenuCard } from '@/components/MenuCard';
import { api } from '@/services/api';
import type { Category, MenuItem, RestaurantSettings } from '@/types';

export function RecommendationsPage() {
  const [selectedCat, setSelectedCat] = useState('all');
  const [dietary, setDietary] = useState<'all' | 'veg' | 'non-veg'>('all');
  const [maxBudget, setMaxBudget] = useState<number>(500);

  const { data: settings } = useQuery({
    queryKey: ['public-settings'],
    queryFn: () => api.get<RestaurantSettings>('/settings'),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get<Category[]>('/categories'),
  });

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['recommendations-menu'],
    queryFn: () => api.get<MenuItem[]>('/menu?availableOnly=true'),
  });

  const filtered = items
    .filter((i) => (selectedCat === 'all' ? true : i.categoryName === selectedCat))
    .filter((i) => (dietary === 'veg' ? i.isVeg : dietary === 'non-veg' ? !i.isVeg : true))
    .filter((i) => i.price <= maxBudget)
    .sort(
      (a, b) =>
        Number(b.isChefRecommended) - Number(a.isChefRecommended) ||
        b.orderCount - a.orderCount ||
        b.averageRating - a.averageRating
    );

  const currency = settings?.currencySymbol || '₹';

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-b border-earth/15 pb-6">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-amber-dark">
          <ChefHat className="h-4 w-4" /> Personalized Dining Guide
        </p>
        <h1 className="mt-1 font-serif text-4xl font-bold text-ink">
          Chef Recommendations &amp; Pairings
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-muted">
          Filter live available dishes by course, dietary preference, and per-dish budget, ranked
          by kitchen curation and genuine table ordering history.
        </p>
      </div>

      <div className="mt-6 grid gap-4 rounded-lg border border-earth/15 bg-ivory-50 p-5 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-earth">
            Course
          </label>
          <select
            aria-label="Course"
            value={selectedCat}
            onChange={(e) => setSelectedCat(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-earth/20 bg-ivory px-3 py-2 text-sm"
          >
            <option value="all">All Courses</option>
            {categories.map((c) => (
              <option key={c._id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-earth">
            Dietary Preference
          </label>
          <select
            aria-label="Dietary preference"
            value={dietary}
            onChange={(e) => setDietary(e.target.value as 'all' | 'veg' | 'non-veg')}
            className="mt-1.5 w-full rounded-md border border-earth/20 bg-ivory px-3 py-2 text-sm"
          >
            <option value="all">Both Veg &amp; Non-Veg</option>
            <option value="veg">Vegetarian Only</option>
            <option value="non-veg">Non-Vegetarian Only</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-earth">
            Max Dish Budget: {currency}
            {maxBudget}
          </label>
          <input
            type="range"
            aria-label="Maximum price per dish"
            min={100}
            max={600}
            step={25}
            value={maxBudget}
            onChange={(e) => setMaxBudget(Number(e.target.value))}
            className="mt-3 w-full accent-earth"
          />
        </div>
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {isLoading ? (
          <p className="text-sm text-ink-muted">Loading recommendations...</p>
        ) : filtered.length === 0 ? (
          <div className="col-span-full rounded-lg border border-dashed border-earth/25 bg-ivory-50 p-10 text-center">
            <Sparkles className="mx-auto h-7 w-7 text-amber-dark" />
            <p className="mt-2 font-serif text-lg text-ink">
              No available dishes within {currency}
              {maxBudget} match those filters.
            </p>
          </div>
        ) : (
          filtered.map((item) => (
            <MenuCard key={item._id} item={item} currencySymbol={currency} />
          ))
        )}
      </div>
    </div>
  );
}
