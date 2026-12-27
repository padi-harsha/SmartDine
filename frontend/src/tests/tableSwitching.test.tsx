import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CustomerLayout } from '@/layouts/CustomerLayout';
import { CheckoutPage } from '@/pages/CheckoutPage';
import { MenuPage } from '@/pages/MenuPage';
import { api } from '@/services/api';
import { useCartStore } from '@/store/useCartStore';
import { useTableStore } from '@/store/useTableStore';
import type { MenuItem, Order, PublicTableInfo, TableInfo, TableSessionInfo } from '@/types';

const sampleDish: MenuItem = {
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
  addOns: [],
  prepTimeMinutes: 15,
  isAvailable: true,
  isChefRecommended: true,
  tags: [],
  averageRating: 4.8,
  ratingCount: 12,
  orderCount: 25,
};

const table1: TableInfo = {
  id: 'tbl-1',
  tableNumber: 1,
  label: 'Table 1',
  zone: 'Main Dining',
  capacity: 4,
  qrToken: 'token-table-01-abcdef',
};

const session1: TableSessionInfo = {
  id: 'sess-1',
  sessionToken: 'session-table-01-abcdef',
  status: 'active',
  startedAt: new Date().toISOString(),
};

const table3: TableInfo = {
  id: 'tbl-3',
  tableNumber: 3,
  label: 'Table 3',
  zone: 'Courtyard',
  capacity: 6,
  qrToken: 'token-table-03-ghijkl',
};

const session3: TableSessionInfo = {
  id: 'sess-3',
  sessionToken: 'session-table-03-ghijkl',
  status: 'active',
  startedAt: new Date().toISOString(),
};

const publicTables: PublicTableInfo[] = [
  {
    id: 'tbl-1',
    tableNumber: 1,
    label: 'Table 1',
    zone: 'Main Dining',
    capacity: 4,
    status: 'occupied',
    isActive: true,
  },
  {
    id: 'tbl-2',
    tableNumber: 2,
    label: 'Table 2',
    zone: 'Main Dining',
    capacity: 4,
    status: 'available',
    isActive: true,
  },
  {
    id: 'tbl-3',
    tableNumber: 3,
    label: 'Table 3',
    zone: 'Courtyard',
    capacity: 6,
    status: 'available',
    isActive: true,
  },
];

function renderApp(initialEntries: string[]) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={initialEntries}>
        <Routes>
          <Route element={<CustomerLayout />}>
            <Route path="/menu" element={<MenuPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/order-confirmation/:orderId" element={<div>Order Confirmed</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Table Selection, Switching, QR Scanning, and Cart Persistence', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useTableStore.getState().clearTableSession();
    useCartStore.getState().clearCart();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('displays Change Table in navbar and checkout, switches tables via grid, preserves cart, and persists state', async () => {
    useTableStore.getState().setTableSession(table1, session1);
    useCartStore.getState().addItem(sampleDish, 2);

    vi.spyOn(api, 'get').mockImplementation(async (path: string) => {
      if (path === '/tables') return publicTables as never;
      if (path === '/settings') return { restaurantName: 'SmartDine', currencySymbol: '₹' } as never;
      if (path === '/offers') return [] as never;
      if (path === '/payments/config') {
        return {
          razorpayConfigured: false,
          razorpayKeyId: null,
          allowCashPayments: true,
          currency: 'INR',
          currencySymbol: '₹',
        } as never;
      }
      return [] as never;
    });

    const postSpy = vi.spyOn(api, 'post').mockImplementation(async (path: string) => {
      if (path === '/orders/preview') {
        return {
          subtotal: 640,
          offerDiscount: 0,
          appliedOfferTitle: '',
          couponCode: null,
          couponDiscount: 0,
          taxRatePercent: 5,
          taxAmount: 32,
          serviceCharge: 0,
          totalAmount: 672,
        } as never;
      }
      if (path === '/tables/select') {
        return { table: table3, session: session3 } as never;
      }
      if (path === '/orders') {
        return {
          _id: 'ord-new-3',
          orderNumber: 'SD-261208-AB12',
          tableId: table3.id!,
          tableNumber: 3,
          sessionId: session3.id,
          orderAccessToken: 'access-tok-1234',
          customerName: 'Table Guest',
          items: [],
          subtotal: 640,
          offerDiscount: 0,
          couponDiscount: 0,
          taxAmount: 32,
          serviceCharge: 0,
          totalAmount: 672,
          status: 'Pending',
          statusHistory: [],
          paymentMethod: 'counter_cash',
          paymentStatus: 'pending',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        } satisfies Order as never;
      }
      return {} as never;
    });

    renderApp(['/checkout']);

    // Both navbar and checkout page show Change Table button beside current table
    const changeButtons = await screen.findAllByRole('button', { name: /change table/i });
    expect(changeButtons).toHaveLength(2);

    // Open modal from Checkout page's Change Table button
    fireEvent.click(changeButtons[1]);

    // Grid displays formatted numbered tables fetched dynamically
    expect(await screen.findByRole('option', { name: /Table 01/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Table 02/i })).toBeInTheDocument();
    const table3Option = screen.getByRole('option', { name: /Table 03/i });
    expect(table3Option).toBeInTheDocument();

    // Currently selected table is highlighted
    expect(screen.getByRole('option', { name: /Table 01/i })).toHaveAttribute(
      'aria-selected',
      'true'
    );

    // Select Table 03 and confirm
    fireEvent.click(table3Option);
    const confirmBtn = screen.getByRole('button', { name: /Confirm Table 03/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/tables/select', {
        tableId: 'tbl-3',
        tableNumber: 3,
        sessionToken: session1.sessionToken,
      });
    });

    // Store & persisted localStorage updated to Table 3
    expect(useTableStore.getState().table?.tableNumber).toBe(3);
    expect(useTableStore.getState().session?.sessionToken).toBe(session3.sessionToken);
    const persistedTableRaw = window.localStorage.getItem('smartdine-table-session-v1')!;
    const persistedCartRaw = window.localStorage.getItem('smartdine-cart-v1')!;
    expect(persistedTableRaw).toContain('"tableNumber":3');

    // Simulate page refresh: wipe in-memory Zustand state, keep localStorage snapshot, and rehydrate
    await act(async () => {
      useTableStore.setState({ table: null, session: null });
      useCartStore.setState({ items: [] });
      window.localStorage.setItem('smartdine-table-session-v1', persistedTableRaw);
      window.localStorage.setItem('smartdine-cart-v1', persistedCartRaw);
      await useTableStore.persist.rehydrate();
      await useCartStore.persist.rehydrate();
    });
    expect(useTableStore.getState().table?.tableNumber).toBe(3);
    expect(useTableStore.getState().session?.sessionToken).toBe(session3.sessionToken);
    expect(useCartStore.getState().items).toHaveLength(1);
    expect(useCartStore.getState().getItemCount()).toBe(2);

    // Submit order on CheckoutPage and verify it sends Table 3's tokens
    const submitBtn = screen.getByRole('button', { name: /Submit Order to Kitchen/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/orders',
        expect.objectContaining({
          tableToken: table3.qrToken,
          sessionToken: session3.sessionToken,
        })
      );
    });
  });

  it('replaces persisted old table when scanning a new valid QR code URL', async () => {
    // Previously selected Table 1
    useTableStore.getState().setTableSession(table1, session1);

    const getSpy = vi.spyOn(api, 'get').mockImplementation(async (path: string) => {
      if (path.startsWith('/tables/validate-qr')) {
        return { table: table3, session: session3 } as never;
      }
      if (path === '/settings') return { restaurantName: 'SmartDine', currencySymbol: '₹' } as never;
      if (path === '/offers' || path === '/categories' || path.startsWith('/menu')) {
        return [] as never;
      }
      return {} as never;
    });

    renderApp([`/menu?table=${table3.qrToken}`]);

    await waitFor(() => {
      expect(useTableStore.getState().table?.tableNumber).toBe(3);
      expect(useTableStore.getState().session?.sessionToken).toBe(session3.sessionToken);
    });

    // Should NOT send Table 1's sessionToken when validating Table 3's QR token
    expect(getSpy).toHaveBeenCalledWith(`/tables/validate-qr?token=${table3.qrToken}`);
    expect(await screen.findByText(/Table Verified: Table 3/i)).toBeInTheDocument();
  });

  it('shows backend validation error if selected table becomes inactive and preserves old table', async () => {
    useTableStore.getState().setTableSession(table1, session1);

    vi.spyOn(api, 'get').mockImplementation(async (path: string) => {
      if (path === '/tables') return publicTables as never;
      if (path === '/settings') return { restaurantName: 'SmartDine', currencySymbol: '₹' } as never;
      if (path === '/offers' || path === '/categories' || path.startsWith('/menu')) {
        return [] as never;
      }
      return {} as never;
    });

    vi.spyOn(api, 'post').mockRejectedValue(
      new Error('Table 2 is currently inactive. Please select another table.')
    );

    renderApp(['/menu']);

    const changeBtn = await screen.findByRole('button', { name: /change table/i });
    fireEvent.click(changeBtn);

    const table2Option = await screen.findByRole('option', { name: /Table 02/i });
    fireEvent.click(table2Option);
    fireEvent.click(screen.getByRole('button', { name: /Confirm Table 02/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Table 2 is currently inactive/i
    );
    expect(useTableStore.getState().table?.tableNumber).toBe(1);
  });
});
