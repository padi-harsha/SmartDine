import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MenuPage } from '@/pages/MenuPage';
import { api } from '@/services/api';

function renderMenu() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <MenuPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('MenuPage data states', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows an error with a retry button, not an empty menu, when the API fails', async () => {
    vi.spyOn(api, 'get').mockRejectedValue(new Error('Request failed with status 500'));
    renderMenu();
    // The page retries once (about 1s backoff) before surfacing the error.
    await waitFor(
      () => expect(screen.getByText(/menu could not be loaded/i)).toBeInTheDocument(),
      { timeout: 6000 }
    );
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    expect(screen.queryByText(/showing/i)).not.toBeInTheDocument();
  });

  it('renders dishes returned by the API', async () => {
    const dish = {
      _id: '1', name: 'Test Paneer', slug: 'test-paneer', categoryId: 'c1', categoryName: 'Veg Starters',
      description: 'A test dish for the menu page.', price: 250, imageUrl: '/images/dishes/paneer-tikka.webp',
      imageAlt: 'Test', isVeg: true, spiceLevel: 'mild', portionSize: '6 pieces', ingredients: ['paneer'],
      allergens: [], customizationOptions: [], addOns: [], prepTimeMinutes: 15, trackInventory: false,
      stockCount: null, isAvailable: true, isChefRecommended: false, isSampleData: true, tags: [],
      averageRating: 0, ratingCount: 0, orderCount: 0,
    };
    vi.spyOn(api, 'get').mockImplementation(async (path: string) => {
      if (path.startsWith('/menu')) return [dish] as never;
      if (path.startsWith('/categories')) return [] as never;
      return {} as never;
    });
    renderMenu();
    expect(await screen.findByText('Test Paneer')).toBeInTheDocument();
    expect(screen.getByText(/showing/i)).toBeInTheDocument();
  });
});
