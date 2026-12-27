import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, QrCode, Search, SlidersHorizontal, X } from 'lucide-react';
import { DishQuickViewModal } from '@/components/DishQuickViewModal';
import { MenuCard } from '@/components/MenuCard';
import { SkeletonCard } from '@/components/SkeletonCard';
import { api } from '@/services/api';
import { useTableStore } from '@/store/useTableStore';
import { useToastStore } from '@/store/useToastStore';
import type { Category, MenuItem, RestaurantSettings } from '@/types';

export function MenuPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tableTokenParam = searchParams.get('table');
  const initialCategory = searchParams.get('category') || 'all';
  const initialSort = searchParams.get('sort') || 'default';

  const [category, setCategory] = useState(initialCategory);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [dietary, setDietary] = useState<'all' | 'veg' | 'non-veg'>('all');
  const [spiceLevel, setSpiceLevel] = useState('all');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [sort, setSort] = useState(initialSort);
  const [availableOnly, setAvailableOnly] = useState(false);
  const [quickViewItem, setQuickViewItem] = useState<MenuItem | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const {
    table,
    validationError,
    isValidatingTable: validatingTable,
    validateQrToken,
  } = useTableStore();
  const pushToast = useToastStore((s) => s.pushToast);
  const [showManualEntry, setShowManualEntry] = useState(false);
  const [manualToken, setManualToken] = useState('');

  useEffect(() => {
    const catParam = searchParams.get('category');
    if (catParam) setCategory(catParam);
  }, [searchParams]);

  useEffect(() => {
    if (!tableTokenParam) return;
    void validateQrToken(tableTokenParam);
  }, [tableTokenParam, validateQrToken]);

  const { data: settings } = useQuery({
    queryKey: ['public-settings'],
    queryFn: () => api.get<RestaurantSettings>('/settings'),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get<Category[]>('/categories'),
  });

  const queryStr = new URLSearchParams();
  if (category !== 'all') queryStr.set('category', category);
  if (debouncedSearch) queryStr.set('search', debouncedSearch);
  if (dietary !== 'all') queryStr.set('dietary', dietary);
  if (spiceLevel !== 'all') queryStr.set('spiceLevel', spiceLevel);
  if (maxPrice) queryStr.set('maxPrice', maxPrice);
  if (sort !== 'default') queryStr.set('sort', sort);
  if (availableOnly) queryStr.set('availableOnly', 'true');

  const {
    data: items = [],
    isLoading,
    isError: menuFailed,
    error: menuError,
    refetch: refetchMenu,
    isFetching,
  } = useQuery({
    queryKey: ['menu-items', queryStr.toString()],
    queryFn: () => api.get<MenuItem[]>(`/menu?${queryStr.toString()}`),
    retry: 1,
  });

  const selectCategory = (slug: string) => {
    setCategory(slug);
    const next = new URLSearchParams(searchParams);
    if (slug === 'all') next.delete('category');
    else next.set('category', slug);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* QR Table Status Banner */}
      {validatingTable && (
        <div className="mb-6 rounded-lg border border-amber-gold/40 bg-amber-light/50 p-4 text-sm text-earth-dark">
          Verifying your table QR code with the restaurant...
        </div>
      )}

      {validationError && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-900"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
          <div>
            <p className="font-semibold">Invalid or Inactive Table QR Code</p>
            <p className="mt-0.5">{validationError}</p>
          </div>
        </div>
      )}

      {table && !validationError && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sage/40 bg-sage-light/45 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-sage-dark" />
            <div>
              <p className="text-sm font-semibold text-ink">
                Table Verified: {table.label} ({table.zone})
              </p>
              <p className="text-xs text-ink-muted">
                Orders placed from this menu will be routed straight to your table.
              </p>
            </div>
          </div>
          <span className="rounded bg-ivory px-3 py-1 font-mono text-xs font-semibold text-earth">
            Session Active
          </span>
        </div>
      )}

      {!table && !validationError && !validatingTable && (
        <div className="mb-6 rounded-lg border border-earth/20 bg-ivory-50 p-4 text-sm text-ink-muted">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <QrCode className="mt-0.5 h-5 w-5 shrink-0 text-amber-dark" />
              <div>
                <span className="font-semibold text-ink">Browsing Menu Only:</span> Scan the QR
                code on your dining table to bind your tray and place an order directly to the
                kitchen.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowManualEntry((v) => !v)}
              className="rounded-md border border-earth/30 px-3 py-1.5 text-xs font-semibold text-earth hover:bg-ivory-200"
            >
              {showManualEntry ? 'Hide Token Box' : 'Have a Table Token?'}
            </button>
          </div>
          {showManualEntry && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!manualToken.trim()) return;
                const res = await validateQrToken(manualToken.trim());
                if (res) {
                  setShowManualEntry(false);
                  setManualToken('');
                  pushToast({
                    title: `Verified ${res.table.label}`,
                    description: `${res.table.zone} session active`,
                    variant: 'success',
                  });
                }
              }}
              className="mt-3 flex flex-wrap gap-2 border-t border-earth/10 pt-3"
            >
              <input
                type="text"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                placeholder="Paste table QR token..."
                className="flex-1 min-w-[200px] rounded-md border border-earth/25 bg-ivory px-3 py-1.5 text-xs text-ink"
              />
              <button
                type="submit"
                className="rounded-md bg-earth px-4 py-1.5 text-xs font-semibold text-ivory"
              >
                Verify Table
              </button>
            </form>
          )}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-earth/15 pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage-dark">
            Freshly Prepared
          </p>
          <h1 className="mt-1 font-serif text-4xl font-bold text-ink">Digital Menu</h1>
        </div>
        {!menuFailed && !isLoading && (
          <p className="text-sm text-ink-muted" aria-live="polite">
            Showing <strong>{items.length}</strong> dishes
          </p>
        )}
      </div>

      {/* Sticky Category Tabs */}
      <div
        className="sticky top-[72px] z-20 -mx-4 mt-6 flex gap-2 overflow-x-auto border-b border-earth/10 bg-ivory/95 px-4 py-3 backdrop-blur-sm sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
        role="tablist"
        aria-label="Food categories"
      >
        <button
          type="button"
          role="tab"
          aria-selected={category === 'all'}
          onClick={() => selectCategory('all')}
          className={`relative shrink-0 rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
            category === 'all' ? 'text-ivory' : 'border border-earth/20 bg-ivory-50 text-ink hover:bg-ivory-200'
          }`}
        >
          {category === 'all' && (
            <motion.span
              layoutId="category-pill"
              className="absolute inset-0 rounded-md bg-earth"
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            />
          )}
          <span className="relative z-10">All Courses</span>
        </button>

        {categories.map((cat) => (
          <button
            key={cat._id}
            type="button"
            role="tab"
            aria-selected={category === cat.slug}
            onClick={() => selectCategory(cat.slug)}
            className={`relative shrink-0 rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
              category === cat.slug
                ? 'text-ivory'
                : 'border border-earth/20 bg-ivory-50 text-ink hover:bg-ivory-200'
            }`}
          >
            {category === cat.slug && (
              <motion.span
                layoutId="category-pill"
                className="absolute inset-0 rounded-md bg-earth"
                transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              />
            )}
            <span className="relative z-10">{cat.name}</span>
          </button>
        ))}
      </div>

      {/* Filters Toolbar */}
      <div className="mt-5 grid gap-3 rounded-lg border border-earth/15 bg-ivory-50 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-subtle" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search dishes or ingredients..."
            aria-label="Search menu dishes"
            className="w-full rounded-md border border-earth/20 bg-ivory py-2 pl-9 pr-3 text-sm text-ink outline-none focus:border-amber-gold"
          />
        </div>

        <select
          value={dietary}
          onChange={(e) => setDietary(e.target.value as 'all' | 'veg' | 'non-veg')}
          aria-label="Filter by dietary type"
          className="rounded-md border border-earth/20 bg-ivory px-3 py-2 text-sm text-ink"
        >
          <option value="all">Veg &amp; Non-Veg</option>
          <option value="veg">Pure Veg Only</option>
          <option value="non-veg">Non-Veg Only</option>
        </select>

        <select
          value={spiceLevel}
          onChange={(e) => setSpiceLevel(e.target.value)}
          aria-label="Filter by spice level"
          className="rounded-md border border-earth/20 bg-ivory px-3 py-2 text-sm text-ink"
        >
          <option value="all">Any Spice Level</option>
          <option value="none">Non-Spicy</option>
          <option value="mild">Mild</option>
          <option value="medium">Medium</option>
          <option value="hot">Hot</option>
        </select>

        <select
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          aria-label="Filter by max price"
          className="rounded-md border border-earth/20 bg-ivory px-3 py-2 text-sm text-ink"
        >
          <option value="">Any Price</option>
          <option value="200">Under ₹200</option>
          <option value="350">Under ₹350</option>
          <option value="450">Under ₹450</option>
        </select>

        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-earth" />
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort dishes"
            className="w-full rounded-md border border-earth/20 bg-ivory px-2.5 py-2 text-sm text-ink"
          >
            <option value="default">Chef Curated</option>
            <option value="popular">Most Popular</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
          </select>
        </div>

        <label className="flex items-center gap-2 text-xs font-medium text-ink-muted sm:col-span-2 lg:col-span-6">
          <input
            type="checkbox"
            checked={availableOnly}
            onChange={(e) => setAvailableOnly(e.target.checked)}
            className="rounded border-earth/30 accent-earth"
          />
          Show currently available dishes only
        </label>
      </div>

      {/* Active Filter Chips */}
      {(category !== 'all' ||
        search.trim() !== '' ||
        dietary !== 'all' ||
        spiceLevel !== 'all' ||
        maxPrice !== '' ||
        availableOnly) && (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-ink-subtle font-medium">Active filters:</span>
          {category !== 'all' && (
            <button
              type="button"
              onClick={() => selectCategory('all')}
              className="inline-flex items-center gap-1 rounded-md bg-earth/10 px-2.5 py-1 font-medium text-earth hover:bg-earth/20"
            >
              Course: {category} <X className="h-3 w-3" />
            </button>
          )}
          {dietary !== 'all' && (
            <button
              type="button"
              onClick={() => setDietary('all')}
              className="inline-flex items-center gap-1 rounded-md bg-sage-light px-2.5 py-1 font-medium text-sage-dark"
            >
              {dietary === 'veg' ? 'Pure Veg' : 'Non-Veg'} <X className="h-3 w-3" />
            </button>
          )}
          {spiceLevel !== 'all' && (
            <button
              type="button"
              onClick={() => setSpiceLevel('all')}
              className="inline-flex items-center gap-1 rounded-md bg-amber-light px-2.5 py-1 font-medium text-earth-dark"
            >
              Spice: {spiceLevel} <X className="h-3 w-3" />
            </button>
          )}
          {maxPrice && (
            <button
              type="button"
              onClick={() => setMaxPrice('')}
              className="inline-flex items-center gap-1 rounded-md bg-ivory-200 px-2.5 py-1 font-medium text-ink"
            >
              Under ₹{maxPrice} <X className="h-3 w-3" />
            </button>
          )}
          {search.trim() && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="inline-flex items-center gap-1 rounded-md bg-ivory-200 px-2.5 py-1 font-medium text-ink"
            >
              &ldquo;{search.trim()}&rdquo; <X className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              selectCategory('all');
              setSearch('');
              setDietary('all');
              setSpiceLevel('all');
              setMaxPrice('');
              setAvailableOnly(false);
            }}
            className="ml-1 font-semibold text-amber-dark underline hover:text-earth"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Menu Grid */}
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {isLoading ? (
          Array.from({ length: 6 }).map((_, idx) => <SkeletonCard key={idx} />)
        ) : menuFailed ? (
          <div
            role="alert"
            className="col-span-full rounded-lg border border-red-300 bg-red-50 p-6 text-sm text-red-900"
          >
            <p className="font-semibold">The menu could not be loaded from the server.</p>
            <p className="mt-1">
              {menuError instanceof Error ? menuError.message : 'Unknown error'}. Check that the
              backend is running on port 5000 and that MongoDB is connected
              (open /api/v1/health).
            </p>
            <button
              type="button"
              onClick={() => void refetchMenu()}
              disabled={isFetching}
              className="mt-4 rounded-md bg-earth px-4 py-2 font-semibold text-ivory hover:bg-earth-dark disabled:opacity-60"
            >
              {isFetching ? 'Retrying...' : 'Try again'}
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="col-span-full rounded-lg border border-dashed border-earth/25 bg-ivory-50 p-10 text-center">
            <p className="font-serif text-xl text-ink">No dishes matched your current filters</p>
            <button
              type="button"
              onClick={() => {
                setCategory('all');
                setSearch('');
                setDietary('all');
                setSpiceLevel('all');
                setMaxPrice('');
                setAvailableOnly(false);
              }}
              className="mt-4 rounded-md bg-earth px-4 py-2 text-sm font-semibold text-ivory"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          items.map((item) => (
            <MenuCard
              key={item._id}
              item={item}
              currencySymbol={settings?.currencySymbol || '₹'}
              onQuickView={setQuickViewItem}
            />
          ))
        )}
      </div>

      <DishQuickViewModal
        item={quickViewItem}
        currencySymbol={settings?.currencySymbol || '₹'}
        onClose={() => setQuickViewItem(null)}
      />
    </div>
  );
}
