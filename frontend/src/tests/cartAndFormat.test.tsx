import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { MenuCard } from '@/components/MenuCard';
import { useCartStore } from '@/store/useCartStore';
import type { MenuItem } from '@/types';
import { formatCurrency } from '@/utils/format';

const sampleItem: MenuItem = {
  _id: '507f1f77bcf86cd799439011',
  name: 'Paneer Tikka',
  slug: 'paneer-tikka',
  categoryId: '507f1f77bcf86cd799439012',
  categoryName: 'Starters',
  description: 'Charred cottage cheese marinated in spices.',
  price: 320,
  imageUrl: '/images/dishes/paneer-tikka.webp',
  imageAlt: 'Paneer Tikka skewers',
  isVeg: true,
  spiceLevel: 'medium',
  portionSize: '8 Pieces',
  ingredients: ['Paneer', 'Yogurt'],
  allergens: ['Dairy'],
  customizationOptions: [],
  addOns: [{ name: 'Extra Chutney', price: 30, isAvailable: true }],
  prepTimeMinutes: 15,
  isAvailable: true,
  isChefRecommended: true,
  tags: [],
  averageRating: 4.8,
  ratingCount: 12,
  orderCount: 25,
};

describe('SmartDine Frontend Cart & Components', () => {
  beforeEach(() => {
    useCartStore.getState().clearCart();
  });

  it('formats INR currency accurately', () => {
    expect(formatCurrency(320)).toBe('₹320');
    expect(formatCurrency(735.5)).toBe('₹735.50');
  });

  it('calculates cart quantities and add-on totals correctly', () => {
    const store = useCartStore.getState();
    store.addItem(sampleItem, 2, [{ name: 'Extra Chutney', price: 30 }], 'Less salt');
    expect(useCartStore.getState().getItemCount()).toBe(2);
    expect(useCartStore.getState().getEstimatedSubtotal()).toBe(700);

    const key = useCartStore.getState().items[0].cartKey;
    store.updateQuantity(key, 3);
    expect(useCartStore.getState().getEstimatedSubtotal()).toBe(1050);

    store.removeItem(key);
    expect(useCartStore.getState().items).toHaveLength(0);
  });

  it('renders MenuCard with descriptive alt text and accessible Add button', () => {
    render(
      <MemoryRouter>
        <MenuCard item={sampleItem} />
      </MemoryRouter>
    );

    expect(screen.getByText('Paneer Tikka')).toBeInTheDocument();
    expect(screen.getByAltText('Paneer Tikka skewers')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add/i })).toBeEnabled();
  });
});
