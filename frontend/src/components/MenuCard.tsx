import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, Flame, Minus, Plus, SlidersHorizontal, Star } from 'lucide-react';
import { useIsTouchDevice, usePrefersReducedMotion } from '@/hooks/useCapabilities';
import { useCartStore } from '@/store/useCartStore';
import { useToastStore } from '@/store/useToastStore';
import type { MenuItem } from '@/types';
import { formatCurrency, SPICE_LABELS } from '@/utils/format';

interface MenuCardProps {
  item: MenuItem;
  currencySymbol?: string;
  onQuickView?: (item: MenuItem) => void;
}

export function MenuCard({ item, currencySymbol = '₹', onQuickView }: MenuCardProps) {
  const { items: cartItems, addItem, updateQuantity, openDrawer } = useCartStore();
  const pushToast = useToastStore((s) => s.pushToast);
  const isTouch = useIsTouchDevice();
  const reducedMotion = usePrefersReducedMotion();
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const spice = SPICE_LABELS[item.spiceLevel] || SPICE_LABELS.medium;
  const plainCartKey = `${item._id}::::::`;
  const plainCartEntry = cartItems.find((i) => i.cartKey === plainCartKey);
  const totalInTray = cartItems
    .filter((i) => i.menuItemId === item._id)
    .reduce((sum, i) => sum + i.quantity, 0);

  const hasAddOns =
    item.addOns.some((a) => a.isAvailable) || (item.customizationOptions?.length || 0) > 0;

  const handleQuickAdd = () => {
    if (!item.isAvailable) return;
    addItem(item, 1, [], '');
    pushToast({
      title: `Added ${item.name} to tray`,
      description: `${formatCurrency(item.price, currencySymbol)} • Ready in ~${item.prepTimeMinutes}m`,
      variant: 'success',
      actionLabel: 'View Tray',
      onAction: openDrawer,
    });
  };

  return (
    <motion.article
      onMouseMove={(e) => {
        if (isTouch || reducedMotion) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        setTilt({ rx: -py * 4.5, ry: px * 4.5 });
      }}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
      animate={{ rotateX: tilt.rx, rotateY: tilt.ry }}
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      style={{ transformPerspective: 900 }}
      className="group flex flex-col overflow-hidden rounded-lg border border-earth/15 bg-ivory-50 shadow-card transition-shadow duration-300 hover:border-earth/30 hover:shadow-editorial"
    >
      <Link
        to={`/menu/${item.slug}`}
        className="relative aspect-[4/3] overflow-hidden bg-ivory-200 focus-visible:outline-none"
      >
        <img
          src={item.imageUrl}
          alt={item.imageAlt}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
        />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between p-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              title={item.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
              className="inline-flex h-5 w-5 items-center justify-center rounded-sm border bg-ivory/95 shadow-sm"
              style={{ borderColor: item.isVeg ? '#4E7A34' : '#9B2C2C' }}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: item.isVeg ? '#4E7A34' : '#9B2C2C' }}
              />
            </span>
            {item.isChefRecommended && (
              <span className="rounded-sm bg-earth/95 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-ivory shadow-sm">
                Chef&apos;s Pick
              </span>
            )}
          </div>
          {totalInTray > 0 && (
            <span className="rounded-md bg-sage-dark px-2.5 py-0.5 font-mono text-[11px] font-bold text-ivory shadow-sm">
              {totalInTray} in tray
            </span>
          )}
        </div>
        {onQuickView && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onQuickView(item);
            }}
            aria-label={`Quick view ${item.name}`}
            className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-md bg-ivory/95 px-2.5 py-1 text-[11px] font-semibold text-ink opacity-90 shadow-sm transition-opacity hover:bg-ivory group-hover:opacity-100"
          >
            <Eye className="h-3 w-3" /> Quick View
          </button>
        )}
        {!item.isAvailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-ink/55">
            <span className="rounded bg-ivory px-3 py-1 text-xs font-semibold uppercase tracking-widest text-ink">
              Currently Unavailable
            </span>
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sage-dark">
              {item.categoryName}
            </p>
            <Link
              to={`/menu/${item.slug}`}
              className="mt-0.5 block font-serif text-lg font-semibold text-ink transition-colors hover:text-earth"
            >
              {item.name}
            </Link>
          </div>
          <span className="font-mono text-base font-semibold text-earth">
            {formatCurrency(item.price, currencySymbol)}
          </span>
        </div>

        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-muted">
          {item.description}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-ink-subtle">
          {spice.level > 0 && (
            <span className="inline-flex items-center gap-1 text-earth">
              <Flame className="h-3.5 w-3.5 text-amber-gold" />
              {spice.label}
            </span>
          )}
          {item.ratingCount > 0 && (
            <span className="inline-flex items-center gap-1 font-medium text-ink">
              <Star className="h-3.5 w-3.5 fill-amber-gold text-amber-gold" />
              {item.averageRating.toFixed(1)} ({item.ratingCount})
            </span>
          )}
          <span>{item.prepTimeMinutes} min</span>
          {hasAddOns && (
            <span className="inline-flex items-center gap-1 text-[11px] text-amber-dark">
              <SlidersHorizontal className="h-3 w-3" /> Customizable
            </span>
          )}
        </div>

        <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-earth/10">
          <Link
            to={`/menu/${item.slug}`}
            className="text-xs font-semibold uppercase tracking-wider text-earth hover:text-amber-dark"
          >
            {hasAddOns ? 'Customize & Details' : 'View Details'}
          </Link>

          {plainCartEntry && item.isAvailable ? (
            <div className="inline-flex items-center rounded-md border border-earth bg-earth text-ivory">
              <button
                type="button"
                onClick={() => updateQuantity(plainCartKey, plainCartEntry.quantity - 1)}
                aria-label={`Decrease ${item.name} quantity`}
                className="px-2.5 py-1.5 hover:bg-earth-dark rounded-l-md"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="px-2.5 font-mono text-xs font-bold">
                {plainCartEntry.quantity}
              </span>
              <button
                type="button"
                onClick={() => updateQuantity(plainCartKey, plainCartEntry.quantity + 1)}
                aria-label={`Increase ${item.name} quantity`}
                className="px-2.5 py-1.5 hover:bg-earth-dark rounded-r-md"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={!item.isAvailable}
              onClick={handleQuickAdd}
              className="inline-flex items-center gap-1.5 rounded-md bg-earth px-3.5 py-2 text-xs font-semibold text-ivory transition-colors hover:bg-earth-dark disabled:cursor-not-allowed disabled:bg-ivory-200 disabled:text-ink-subtle"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          )}
        </div>
      </div>
    </motion.article>
  );
}
