import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { MenuItem } from '@/types';

export interface SelectedCustomization {
  groupName: string;
  optionName: string;
  priceDelta: number;
}

export interface CartItem {
  cartKey: string;
  menuItemId: string;
  name: string;
  slug: string;
  imageUrl: string;
  unitPrice: number;
  isVeg: boolean;
  quantity: number;
  selectedAddOns: Array<{ name: string; price: number }>;
  selectedCustomizations: SelectedCustomization[];
  specialInstructions: string;
}

interface CartState {
  items: CartItem[];
  couponCode: string;
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (
    item: MenuItem,
    quantity?: number,
    selectedAddOns?: Array<{ name: string; price: number }>,
    specialInstructions?: string,
    selectedCustomizations?: SelectedCustomization[]
  ) => void;
  updateQuantity: (cartKey: string, quantity: number) => void;
  removeItem: (cartKey: string) => void;
  setCouponCode: (code: string) => void;
  clearCart: () => void;
  getItemCount: () => number;
  getEstimatedSubtotal: () => number;
}

function buildCartKey(
  menuItemId: string,
  addOns: Array<{ name: string; price: number }>,
  instructions: string,
  customizations: SelectedCustomization[] = []
): string {
  const addOnKey = addOns
    .map((a) => a.name)
    .sort()
    .join('|');
  const custKey = customizations
    .map((c) => `${c.groupName}:${c.optionName}`)
    .sort()
    .join('|');
  return `${menuItemId}::${addOnKey}::${custKey}::${instructions.trim().toLowerCase()}`;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      couponCode: '',
      isDrawerOpen: false,
      openDrawer: () => set({ isDrawerOpen: true }),
      closeDrawer: () => set({ isDrawerOpen: false }),
      addItem: (
        item,
        quantity = 1,
        selectedAddOns = [],
        specialInstructions = '',
        selectedCustomizations = []
      ) => {
        const cartKey = buildCartKey(
          item._id,
          selectedAddOns,
          specialInstructions,
          selectedCustomizations
        );
        set((state) => {
          const existing = state.items.find((i) => i.cartKey === cartKey);
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.cartKey === cartKey
                  ? { ...i, quantity: Math.min(50, i.quantity + quantity) }
                  : i
              ),
            };
          }
          return {
            items: [
              ...state.items,
              {
                cartKey,
                menuItemId: item._id,
                name: item.name,
                slug: item.slug,
                imageUrl: item.imageUrl,
                unitPrice: item.price,
                isVeg: item.isVeg,
                quantity,
                selectedAddOns,
                selectedCustomizations,
                specialInstructions: specialInstructions.trim(),
              },
            ],
          };
        });
      },
      updateQuantity: (cartKey, quantity) =>
        set((state) => ({
          items:
            quantity <= 0
              ? state.items.filter((i) => i.cartKey !== cartKey)
              : state.items.map((i) =>
                  i.cartKey === cartKey ? { ...i, quantity: Math.min(50, quantity) } : i
                ),
        })),
      removeItem: (cartKey) =>
        set((state) => ({
          items: state.items.filter((i) => i.cartKey !== cartKey),
        })),
      setCouponCode: (code) => set({ couponCode: code.trim().toUpperCase() }),
      clearCart: () => set({ items: [], couponCode: '' }),
      getItemCount: () => get().items.reduce((sum, i) => sum + i.quantity, 0),
      getEstimatedSubtotal: () =>
        get().items.reduce((sum, i) => {
          const addOnSum = i.selectedAddOns.reduce((a, b) => a + b.price, 0);
          const custSum = (i.selectedCustomizations || []).reduce((a, b) => a + b.priceDelta, 0);
          return sum + Math.max(1, i.unitPrice + addOnSum + custSum) * i.quantity;
        }, 0),
    }),
    {
      name: 'smartdine-cart-v1',
      partialize: (state) => ({ items: state.items, couponCode: state.couponCode }),
    }
  )
);
