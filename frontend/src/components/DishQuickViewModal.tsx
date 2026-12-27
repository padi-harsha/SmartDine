import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Clock, Flame, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { type SelectedCustomization, useCartStore } from '@/store/useCartStore';
import { useToastStore } from '@/store/useToastStore';
import type { MenuItem } from '@/types';
import { formatCurrency, SPICE_LABELS } from '@/utils/format';

export function DishQuickViewModal({
  item,
  currencySymbol = '₹',
  onClose,
}: {
  item: MenuItem | null;
  currencySymbol?: string;
  onClose: () => void;
}) {
  const addItem = useCartStore((s) => s.addItem);
  const openDrawer = useCartStore((s) => s.openDrawer);
  const pushToast = useToastStore((s) => s.pushToast);

  const [quantity, setQuantity] = useState(1);
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>([]);
  const [selectedCustom, setSelectedCustom] = useState<Record<string, string>>({});
  const [instructions, setInstructions] = useState('');

  useEffect(() => {
    if (!item) return;
    setQuantity(1);
    setSelectedAddOns([]);
    setInstructions('');
    const defaults: Record<string, string> = {};
    for (const grp of item.customizationOptions || []) {
      if (grp.options.length > 0) {
        defaults[grp.groupName] = grp.options[0].name;
      }
    }
    setSelectedCustom(defaults);
  }, [item]);

  if (!item) return null;

  const spice = SPICE_LABELS[item.spiceLevel] || SPICE_LABELS.medium;
  const chosenAddOns = item.addOns.filter((a) => selectedAddOns.includes(a.name));
  const chosenCustomizations: SelectedCustomization[] = (item.customizationOptions || [])
    .map((grp) => {
      const optName = selectedCustom[grp.groupName];
      const opt = grp.options.find((o) => o.name === optName);
      return opt
        ? { groupName: grp.groupName, optionName: opt.name, priceDelta: opt.priceDelta }
        : null;
    })
    .filter((x): x is SelectedCustomization => Boolean(x));

  const unitTotal =
    item.price +
    chosenAddOns.reduce((s, a) => s + a.price, 0) +
    chosenCustomizations.reduce((s, c) => s + c.priceDelta, 0);

  const handleAdd = () => {
    addItem(
      item,
      quantity,
      chosenAddOns.map((a) => ({ name: a.name, price: a.price })),
      instructions,
      chosenCustomizations
    );
    pushToast({
      title: `Added ${quantity}× ${item.name} to tray`,
      variant: 'success',
      actionLabel: 'View Tray',
      onAction: openDrawer,
    });
    onClose();
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4 backdrop-blur-[2px]"
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`Quick view for ${item.name}`}
          initial={{ opacity: 0, scale: 0.96, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          onClick={(e) => e.stopPropagation()}
          className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-earth/25 bg-ivory shadow-2xl"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick view"
            className="absolute right-4 top-4 z-10 rounded-md bg-ivory/90 p-2 text-ink shadow hover:bg-ivory-200"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="grid sm:grid-cols-5">
            <div className="sm:col-span-2 bg-ivory-200">
              <img
                src={item.imageUrl}
                alt={item.imageAlt}
                className="h-56 w-full object-cover sm:h-full"
              />
            </div>

            <div className="p-6 sm:col-span-3 space-y-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-sage-dark">
                  {item.categoryName} • {item.portionSize || 'Standard Portion'}
                </p>
                <h2 className="mt-1 font-serif text-2xl font-bold text-ink">{item.name}</h2>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                  <span className="font-mono text-lg font-bold text-earth">
                    {formatCurrency(item.price, currencySymbol)}
                  </span>
                  {spice.level > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <Flame className="h-3.5 w-3.5 text-amber-gold" /> {spice.label}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> {item.prepTimeMinutes}m
                  </span>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-ink-muted">{item.description}</p>

              <div className="rounded-md border border-amber-gold/30 bg-amber-light/40 p-2.5 text-[11px] text-earth-dark flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-dark" />
                <span>
                  Allergens:{' '}
                  {item.allergens.length > 0 ? item.allergens.join(', ') : 'None declared'}.
                  Confirm severe allergies with staff.
                </span>
              </div>

              {(item.customizationOptions || []).map((grp) => (
                <div key={grp.groupName} className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-earth">
                    {grp.groupName}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {grp.options.map((opt) => {
                      const active = selectedCustom[grp.groupName] === opt.name;
                      return (
                        <button
                          key={opt.name}
                          type="button"
                          onClick={() =>
                            setSelectedCustom((prev) => ({ ...prev, [grp.groupName]: opt.name }))
                          }
                          className={`rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                            active
                              ? 'border-earth bg-earth text-ivory'
                              : 'border-earth/20 bg-ivory-50 text-ink hover:bg-ivory-200'
                          }`}
                        >
                          {opt.name}
                          {opt.priceDelta > 0 && ` (+${formatCurrency(opt.priceDelta, currencySymbol)})`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              {item.addOns.filter((a) => a.isAvailable).length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-earth">
                    Add-Ons
                  </p>
                  <div className="space-y-1.5">
                    {item.addOns
                      .filter((a) => a.isAvailable)
                      .map((addOn) => {
                        const checked = selectedAddOns.includes(addOn.name);
                        return (
                          <label
                            key={addOn.name}
                            className="flex cursor-pointer items-center justify-between rounded border border-earth/15 bg-ivory-50 px-3 py-1.5 text-xs"
                          >
                            <span className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setSelectedAddOns((prev) =>
                                    prev.includes(addOn.name)
                                      ? prev.filter((x) => x !== addOn.name)
                                      : [...prev, addOn.name]
                                  )
                                }
                                className="accent-earth"
                              />
                              <span>{addOn.name}</span>
                            </span>
                            <span className="font-mono text-earth">
                              +{formatCurrency(addOn.price, currencySymbol)}
                            </span>
                          </label>
                        );
                      })}
                  </div>
                </div>
              )}

              <input
                type="text"
                maxLength={300}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Special cooking instructions (optional)"
                className="w-full rounded-md border border-earth/20 bg-ivory-50 px-3 py-2 text-xs"
              />

              <div className="flex items-center gap-3 pt-2">
                <div className="inline-flex items-center rounded-md border border-earth/25 bg-ivory-50">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="px-2.5 py-2"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="px-3 font-mono text-sm font-bold">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(50, q + 1))}
                    aria-label="Increase quantity"
                    className="px-2.5 py-2"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!item.isAvailable}
                  onClick={handleAdd}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-earth px-4 py-2.5 text-xs font-semibold text-ivory hover:bg-earth-dark disabled:opacity-50"
                >
                  <ShoppingBag className="h-4 w-4" />
                  Add - {formatCurrency(unitTotal * quantity, currencySymbol)}
                </button>
              </div>

              <div className="text-right">
                <Link
                  to={`/menu/${item.slug}`}
                  onClick={onClose}
                  className="text-xs font-semibold text-amber-dark underline"
                >
                  Open Full Dish Page →
                </Link>
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
