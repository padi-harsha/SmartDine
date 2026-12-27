import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Clock,
  Flame,
  Minus,
  Plus,
  ShoppingBag,
  Star,
} from 'lucide-react';
import { MenuCard } from '@/components/MenuCard';
import { api } from '@/services/api';
import { type SelectedCustomization, useCartStore } from '@/store/useCartStore';
import { useToastStore } from '@/store/useToastStore';
import type { MenuItem, RestaurantSettings, Review } from '@/types';
import { formatCurrency, SPICE_LABELS } from '@/utils/format';

export function FoodDetailsPage() {
  const { slug } = useParams<{ slug: string }>();
  const addItem = useCartStore((s) => s.addItem);
  const openDrawer = useCartStore((s) => s.openDrawer);
  const pushToast = useToastStore((s) => s.pushToast);

  const [quantity, setQuantity] = useState(1);
  const [selectedAddOnNames, setSelectedAddOnNames] = useState<string[]>([]);
  const [selectedCustom, setSelectedCustom] = useState<Record<string, string>>({});
  const [instructions, setInstructions] = useState('');
  const [addedFeedback, setAddedFeedback] = useState(false);

  const { data: settings } = useQuery({
    queryKey: ['public-settings'],
    queryFn: () => api.get<RestaurantSettings>('/settings'),
  });

  const { data: item, isLoading, isError } = useQuery({
    queryKey: ['menu-item', slug],
    queryFn: () => api.get<MenuItem>(`/menu/${slug}`),
    enabled: Boolean(slug),
  });

  const { data: reviewData } = useQuery({
    queryKey: ['dish-reviews', item?._id],
    queryFn: () => api.get<{ reviews: Review[] }>(`/reviews?menuItemId=${item!._id}`),
    enabled: Boolean(item?._id),
  });

  const { data: allAvailable = [] } = useQuery({
    queryKey: ['menu-items', 'pairings'],
    queryFn: () => api.get<MenuItem[]>('/menu?availableOnly=true'),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="h-96 animate-pulse rounded-xl bg-ivory-200" />
      </div>
    );
  }

  if (isError || !item) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-serif text-3xl font-bold text-ink">Dish Not Found</h1>
        <p className="mt-2 text-sm text-ink-muted">
          The requested dish could not be found on our active menu.
        </p>
        <Link
          to="/menu"
          className="mt-6 inline-flex items-center gap-2 rounded-md bg-earth px-5 py-2.5 text-sm font-semibold text-ivory"
        >
          <ArrowLeft className="h-4 w-4" /> Return to Menu
        </Link>
      </div>
    );
  }

  const currency = settings?.currencySymbol || '₹';
  const spice = SPICE_LABELS[item.spiceLevel] || SPICE_LABELS.medium;
  const chosenAddOns = item.addOns.filter((a) => selectedAddOnNames.includes(a.name));
  const chosenCustomizations: SelectedCustomization[] = (item.customizationOptions || [])
    .map((grp) => {
      const optName = selectedCustom[grp.groupName] ?? grp.options[0]?.name;
      const opt = grp.options.find((o) => o.name === optName);
      return opt
        ? { groupName: grp.groupName, optionName: opt.name, priceDelta: opt.priceDelta }
        : null;
    })
    .filter((x): x is SelectedCustomization => Boolean(x));

  const addOnTotal =
    chosenAddOns.reduce((s, a) => s + a.price, 0) +
    chosenCustomizations.reduce((s, c) => s + c.priceDelta, 0);
  const unitTotal = Math.max(1, item.price + addOnTotal);

  const toggleAddOn = (name: string) => {
    setSelectedAddOnNames((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  const handleAddToTray = () => {
    addItem(
      item,
      quantity,
      chosenAddOns.map((a) => ({ name: a.name, price: a.price })),
      instructions,
      chosenCustomizations
    );
    setAddedFeedback(true);
    pushToast({
      title: `Added ${quantity}× ${item.name} to tray`,
      description:
        chosenAddOns.length > 0
          ? `With ${chosenAddOns.map((a) => a.name).join(', ')}`
          : undefined,
      variant: 'success',
    });
    openDrawer();
    window.setTimeout(() => setAddedFeedback(false), 1600);
  };

  const pairingItems = allAvailable
    .filter((m) => m._id !== item._id)
    .filter((m) =>
      item.categoryName === 'Main Course' || item.categoryName === 'Starters'
        ? m.categoryName === 'Breads' || m.categoryName === 'Desserts and Beverages'
        : m.categoryName !== item.categoryName
    )
    .slice(0, 3);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        to="/menu"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-earth hover:text-amber-dark"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Digital Menu
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-2">
        <div className="overflow-hidden rounded-xl border border-earth/15 bg-ivory-200 shadow-editorial">
          <img
            src={item.imageUrl}
            alt={item.imageAlt}
            className="h-full max-h-[480px] w-full object-cover"
          />
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded bg-sage-light px-2.5 py-1 text-xs font-semibold uppercase tracking-wider text-sage-dark">
              {item.categoryName}
            </span>
            <span className="rounded border border-earth/20 px-2.5 py-1 text-xs font-medium text-ink">
              {item.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
            </span>
            {item.isChefRecommended && (
              <span className="rounded bg-amber-gold px-2.5 py-1 text-xs font-semibold text-earth-dark">
                Chef&apos;s Pick
              </span>
            )}
          </div>

          <h1 className="mt-3 font-serif text-3xl font-bold text-ink sm:text-4xl">{item.name}</h1>

          <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-ink-muted">
            <span className="font-mono text-2xl font-bold text-earth">
              {formatCurrency(item.price, currency)}
            </span>
            {spice.level > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <Flame className="h-4 w-4 text-amber-gold" />
                <span>{spice.label}</span>
                <span className="inline-flex gap-0.5" aria-hidden="true">
                  {[1, 2, 3, 4].map((step) => (
                    <span
                      key={step}
                      className={`h-2 w-1.5 rounded-full ${
                        step <= spice.level ? 'bg-amber-gold' : 'bg-ivory-300'
                      }`}
                    />
                  ))}
                </span>
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Clock className="h-4 w-4 text-earth" /> ~{item.prepTimeMinutes} mins
            </span>
            {item.ratingCount > 0 && (
              <span className="inline-flex items-center gap-1 font-semibold text-ink">
                <Star className="h-4 w-4 fill-amber-gold text-amber-gold" />
                {item.averageRating.toFixed(1)} ({item.ratingCount} ratings)
              </span>
            )}
          </div>

          <p className="mt-5 text-base leading-relaxed text-ink-muted">{item.description}</p>

          {item.ingredients.length > 0 && (
            <div className="mt-6">
              <h2 className="font-serif text-sm font-semibold uppercase tracking-wider text-ink">
                Key Ingredients
              </h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {item.ingredients.map((ing) => (
                  <span
                    key={ing}
                    className="rounded-md border border-earth/15 bg-ivory-50 px-2.5 py-1 text-xs text-ink"
                  >
                    {ing}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="mt-5 rounded-lg border border-amber-gold/30 bg-amber-light/40 p-3.5 text-xs text-earth-dark">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-dark" />
              <div>
                <span className="font-semibold">Allergen Notice:</span>{' '}
                {item.allergens.length > 0
                  ? `Contains ${item.allergens.join(', ')}. `
                  : 'No primary listed allergens declared. '}
                Kitchen items share prep surfaces, please confirm severe allergies with restaurant staff.
              </div>
            </div>
          </div>

          {/* Customizations */}
          {(item.customizationOptions || []).map((grp) => (
            <div key={grp.groupName} className="mt-6">
              <h2 className="font-serif text-sm font-semibold uppercase tracking-wider text-ink">
                {grp.groupName} {grp.required ? '(Required)' : ''}
              </h2>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {grp.options.map((opt) => {
                  const active = (selectedCustom[grp.groupName] ?? grp.options[0]?.name) === opt.name;
                  return (
                    <button
                      key={opt.name}
                      type="button"
                      onClick={() =>
                        setSelectedCustom((prev) => ({ ...prev, [grp.groupName]: opt.name }))
                      }
                      className={`rounded-md border px-3.5 py-2 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-earth bg-earth text-ivory'
                          : 'border-earth/20 bg-ivory-50 text-ink hover:bg-ivory-200'
                      }`}
                    >
                      {opt.name}
                      {opt.priceDelta > 0 && ` (+${formatCurrency(opt.priceDelta, currency)})`}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Add-ons */}
          {item.addOns.filter((a) => a.isAvailable).length > 0 && (
            <div className="mt-6">
              <h2 className="font-serif text-sm font-semibold uppercase tracking-wider text-ink">
                Optional Add-Ons
              </h2>
              <div className="mt-2.5 space-y-2">
                {item.addOns
                  .filter((a) => a.isAvailable)
                  .map((addOn) => {
                    const checked = selectedAddOnNames.includes(addOn.name);
                    return (
                      <label
                        key={addOn.name}
                        className={`flex cursor-pointer items-center justify-between rounded-md border px-3.5 py-2.5 text-sm transition-colors ${
                          checked
                            ? 'border-amber-gold bg-amber-light/35'
                            : 'border-earth/15 bg-ivory-50 hover:bg-ivory-200/40'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleAddOn(addOn.name)}
                            className="accent-earth"
                          />
                          <span>{addOn.name}</span>
                        </span>
                        <span className="font-mono text-xs font-semibold text-earth">
                          +{formatCurrency(addOn.price, currency)}
                        </span>
                      </label>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Special Cooking Instructions */}
          <div className="mt-6">
            <label
              htmlFor="cooking-instructions"
              className="block font-serif text-sm font-semibold uppercase tracking-wider text-ink"
            >
              Special Preparation Instructions
            </label>
            <textarea
              id="cooking-instructions"
              rows={2}
              maxLength={300}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="E.g. less oil, extra spicy, serve naan well done..."
              className="mt-2 w-full rounded-md border border-earth/20 bg-ivory-50 p-3 text-sm text-ink outline-none focus:border-amber-gold"
            />
          </div>

          {/* Quantity & Add Action */}
          <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-earth/15 pt-6">
            <div className="inline-flex items-center rounded-md border border-earth/25 bg-ivory-50">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="px-3.5 py-3 text-ink hover:bg-ivory-200"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="px-4 font-mono text-base font-semibold">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(50, q + 1))}
                aria-label="Increase quantity"
                className="px-3.5 py-3 text-ink hover:bg-ivory-200"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={!item.isAvailable}
              onClick={handleAddToTray}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-earth px-6 py-3.5 text-sm font-semibold text-ivory transition-colors hover:bg-earth-dark disabled:cursor-not-allowed disabled:bg-ivory-300 disabled:text-ink-subtle"
            >
              {!item.isAvailable ? (
                'Currently Unavailable'
              ) : addedFeedback ? (
                <>
                  <Check className="h-4 w-4" /> Added to Tray
                </>
              ) : (
                <>
                  <ShoppingBag className="h-4 w-4" />
                  Add to Tray - {formatCurrency(unitTotal * quantity, currency)}
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Pairings */}
      {pairingItems.length > 0 && (
        <section className="mt-14 border-t border-earth/15 pt-10">
          <h2 className="font-serif text-2xl font-bold text-ink">Pairs Well With</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Complete your table meal with freshly baked breads or house beverages.
          </p>
          <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {pairingItems.map((pair) => (
              <MenuCard key={pair._id} item={pair} currencySymbol={currency} />
            ))}
          </div>
        </section>
      )}

      {/* Dish Reviews */}
      <section className="mt-14 border-t border-earth/15 pt-10">
        <h2 className="font-serif text-2xl font-bold text-ink">Verified Guest Dish Ratings</h2>
        {!reviewData?.reviews?.length ? (
          <p className="mt-3 text-sm text-ink-muted">
            No verified ratings for {item.name} yet. Reviews unlock once a table order containing
            this dish is marked Completed.
          </p>
        ) : (
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {reviewData.reviews.map((rev) => (
              <div
                key={rev._id}
                className="rounded-lg border border-earth/15 bg-ivory-50 p-5 shadow-card"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-ink">{rev.reviewerName}</span>
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-amber-dark">
                    <Star className="h-3.5 w-3.5 fill-amber-gold text-amber-gold" />
                    {rev.foodRating}/5
                  </span>
                </div>
                <p className="mt-2 text-sm text-ink-muted">{rev.comment}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
