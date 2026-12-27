import { AnimatePresence, motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { Minus, Plus, ShoppingBag, Sparkles, Trash2, X, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '@/services/api';
import { useCartStore } from '@/store/useCartStore';
import { useTableStore } from '@/store/useTableStore';
import type { Offer } from '@/types';
import { formatCurrency } from '@/utils/format';

export function CartDrawer({ currencySymbol = '₹' }: { currencySymbol?: string }) {
  const { items, isDrawerOpen, closeDrawer, updateQuantity, removeItem, getEstimatedSubtotal } =
    useCartStore();
  const table = useTableStore((s) => s.table);

  const { data: offers = [] } = useQuery({
    queryKey: ['public-offers'],
    queryFn: () => api.get<Offer[]>('/offers'),
    staleTime: 60_000,
  });

  const subtotal = getEstimatedSubtotal();
  const sortedOffers = [...offers].sort((a, b) => a.minOrderAmount - b.minOrderAmount);
  const nextOffer = sortedOffers.find((o) => subtotal < o.minOrderAmount);
  const unlockedOffer = [...sortedOffers].reverse().find((o) => subtotal >= o.minOrderAmount);

  return (
    <AnimatePresence>
      {isDrawerOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeDrawer}
            className="fixed inset-0 z-50 bg-ink/45 backdrop-blur-[1px]"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            aria-label="Table Order Cart"
            className="fixed bottom-0 right-0 top-0 z-50 flex w-full max-w-md flex-col border-l border-earth/20 bg-ivory shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-earth/15 px-6 py-4">
              <div>
                <h2 className="font-serif text-xl font-semibold text-ink">Your Table Tray</h2>
                <p className="text-xs text-ink-muted">
                  {table
                    ? `${table.label} (${table.zone}) • Direct Kitchen Order`
                    : 'Scan a table QR code before submitting'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close cart drawer"
                className="rounded-md p-2 text-ink-muted hover:bg-ivory-200 hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <ShoppingBag className="h-10 w-10 text-earth/40" />
                  <p className="mt-3 font-serif text-lg text-ink">Your tray is empty</p>
                  <p className="mt-1 text-sm text-ink-muted">
                    Explore our tandoor starters, slow-simmered curries, and dum biryanis.
                  </p>
                  <Link
                    to="/menu"
                    onClick={closeDrawer}
                    className="mt-5 rounded-md bg-earth px-5 py-2.5 text-sm font-semibold text-ivory hover:bg-earth-dark"
                  >
                    Browse Menu
                  </Link>
                </div>
              ) : (
                <ul className="space-y-4">
                  {items.map((item) => {
                    const addOnSum = item.selectedAddOns.reduce((s, a) => s + a.price, 0);
                    const custSum = (item.selectedCustomizations || []).reduce(
                      (s, c) => s + c.priceDelta,
                      0
                    );
                    const lineTotal = (item.unitPrice + addOnSum + custSum) * item.quantity;
                    return (
                      <li
                        key={item.cartKey}
                        className="flex gap-3.5 rounded-lg border border-earth/15 bg-ivory-50 p-3"
                      >
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-16 w-16 shrink-0 rounded object-cover"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-serif text-sm font-semibold text-ink truncate">
                              {item.name}
                            </p>
                            <button
                              type="button"
                              onClick={() => removeItem(item.cartKey)}
                              aria-label={`Remove ${item.name}`}
                              className="text-ink-subtle hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                          {item.selectedAddOns.length > 0 && (
                            <p className="mt-0.5 text-xs text-ink-muted">
                              Add-ons: {item.selectedAddOns.map((a) => a.name).join(', ')}
                            </p>
                          )}
                          {(item.selectedCustomizations || []).length > 0 && (
                            <p className="mt-0.5 text-xs text-sage-dark">
                              {(item.selectedCustomizations || [])
                                .map((c) => `${c.groupName}: ${c.optionName}`)
                                .join(' • ')}
                            </p>
                          )}
                          {item.specialInstructions && (
                            <p className="mt-0.5 text-xs italic text-earth">
                              Note: {item.specialInstructions}
                            </p>
                          )}
                          <div className="mt-2.5 flex items-center justify-between">
                            <div className="inline-flex items-center rounded border border-earth/20 bg-ivory">
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.cartKey, item.quantity - 1)}
                                aria-label="Decrease quantity"
                                className="px-2 py-1 text-ink hover:bg-ivory-200"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="px-2.5 font-mono text-xs font-semibold">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.cartKey, item.quantity + 1)}
                                aria-label="Increase quantity"
                                className="px-2 py-1 text-ink hover:bg-ivory-200"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <span className="font-mono text-sm font-semibold text-earth">
                              {formatCurrency(lineTotal, currencySymbol)}
                            </span>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {items.length > 0 && (
              <div className="border-t border-earth/15 bg-ivory-50 px-6 py-4">
                {unlockedOffer ? (
                  <div className="mb-3 flex items-center gap-2 rounded-md border border-sage/40 bg-sage-light/50 px-3 py-2 text-xs font-medium text-sage-dark">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    <span>Offer eligible: {unlockedOffer.title}</span>
                  </div>
                ) : nextOffer ? (
                  <div className="mb-3 rounded-md border border-amber-gold/30 bg-amber-light/40 px-3 py-2 text-xs text-earth-dark">
                    <p>
                      Add{' '}
                      <strong className="font-mono">
                        {formatCurrency(nextOffer.minOrderAmount - subtotal, currencySymbol)}
                      </strong>{' '}
                      more to unlock <strong>{nextOffer.title}</strong>
                    </p>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-ivory-300">
                      <div
                        className="h-full bg-amber-gold transition-all"
                        style={{
                          width: `${Math.min(100, Math.round((subtotal / nextOffer.minOrderAmount) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                ) : null}

                <div className="flex items-center justify-between text-sm">
                  <span className="text-ink-muted">Estimated Subtotal</span>
                  <span className="font-mono text-base font-semibold text-ink">
                    {formatCurrency(subtotal, currencySymbol)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink-subtle">
                  Final taxes, active offers, and coupons are verified at checkout.
                </p>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <Link
                    to="/cart"
                    onClick={closeDrawer}
                    className="rounded-md border border-earth/30 px-4 py-2.5 text-center text-sm font-semibold text-earth hover:bg-ivory-200"
                  >
                    View Cart
                  </Link>
                  <Link
                    to="/checkout"
                    onClick={closeDrawer}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md bg-earth px-4 py-2.5 text-sm font-semibold text-ivory hover:bg-earth-dark"
                  >
                    Checkout <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
