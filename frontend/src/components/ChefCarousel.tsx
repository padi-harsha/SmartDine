import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Flame, Plus, Sparkles } from 'lucide-react';
import { useCartStore } from '@/store/useCartStore';
import { useToastStore } from '@/store/useToastStore';
import type { MenuItem } from '@/types';
import { formatCurrency, SPICE_LABELS } from '@/utils/format';

export function ChefCarousel({
  items,
  currencySymbol = '₹',
}: {
  items: MenuItem[];
  currencySymbol?: string;
}) {
  const [index, setIndex] = useState(0);
  const addItem = useCartStore((s) => s.addItem);
  const openDrawer = useCartStore((s) => s.openDrawer);
  const pushToast = useToastStore((s) => s.pushToast);

  if (items.length === 0) return null;

  const safeIdx = index % items.length;
  const active = items[safeIdx];
  const spice = SPICE_LABELS[active.spiceLevel] || SPICE_LABELS.medium;

  const prev = () => setIndex((i) => (i - 1 + items.length) % items.length);
  const next = () => setIndex((i) => (i + 1) % items.length);

  return (
    <div className="relative overflow-hidden rounded-xl border border-earth/20 bg-ivory-50 shadow-editorial">
      <div className="grid items-stretch lg:grid-cols-12">
        <div className="relative min-h-[280px] overflow-hidden bg-ivory-200 lg:col-span-6 lg:min-h-[380px]">
          <AnimatePresence mode="wait">
            <motion.img
              key={active._id}
              src={active.imageUrl}
              alt={active.imageAlt}
              initial={{ opacity: 0.35, scale: 1.05 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0.35 }}
              transition={{ duration: 0.4 }}
              className="h-full w-full object-cover"
            />
          </AnimatePresence>
          <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded bg-earth/95 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-ivory">
            <Sparkles className="h-3.5 w-3.5 text-amber-light" />
            Chef Spotlight {safeIdx + 1}/{items.length}
          </span>
        </div>

        <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={active._id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28 }}
            >
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage-dark">
                {active.categoryName} • {active.portionSize || 'Standard Portion'}
              </p>
              <h3 className="mt-2 font-serif text-3xl font-bold text-ink">{active.name}</h3>
              <p className="mt-3 text-base leading-relaxed text-ink-muted">{active.description}</p>

              <div className="mt-5 flex flex-wrap items-center gap-4 text-sm">
                <span className="font-mono text-2xl font-bold text-earth">
                  {formatCurrency(active.price, currencySymbol)}
                </span>
                {spice.level > 0 && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-earth">
                    <Flame className="h-4 w-4 text-amber-gold" /> {spice.label}
                  </span>
                )}
                <span className="text-xs text-ink-subtle">~{active.prepTimeMinutes} mins</span>
              </div>
            </motion.div>
          </AnimatePresence>

          <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-earth/15 pt-5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  addItem(active, 1, [], '');
                  pushToast({
                    title: `Added ${active.name} to tray`,
                    actionLabel: 'View Tray',
                    onAction: openDrawer,
                  });
                }}
                disabled={!active.isAvailable}
                className="inline-flex items-center gap-1.5 rounded-md bg-earth px-4 py-2.5 text-sm font-semibold text-ivory hover:bg-earth-dark disabled:opacity-50"
              >
                <Plus className="h-4 w-4" /> Add to Tray
              </button>
              <Link
                to={`/menu/${active.slug}`}
                className="rounded-md border border-earth/25 px-4 py-2.5 text-sm font-semibold text-earth hover:bg-ivory-200"
              >
                Customize
              </Link>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={prev}
                aria-label="Previous chef recommendation"
                className="rounded-md border border-earth/25 p-2 text-earth hover:bg-ivory-200"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={next}
                aria-label="Next chef recommendation"
                className="rounded-md border border-earth/25 p-2 text-earth hover:bg-ivory-200"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
