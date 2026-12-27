import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api } from '@/services/api';
import type { TableInfo, TableSessionInfo } from '@/types';

export interface SavedGuestOrderRef {
  orderId: string;
  orderNumber: string;
  orderAccessToken: string;
  tableNumber: number;
  createdAt: string;
}

interface TableState {
  table: TableInfo | null;
  session: TableSessionInfo | null;
  validationError: string | null;
  isValidatingTable: boolean;
  isTableSelectorOpen: boolean;
  recentOrders: SavedGuestOrderRef[];
  setTableSession: (table: TableInfo, session: TableSessionInfo) => void;
  setValidationError: (err: string | null) => void;
  clearTableSession: () => void;
  openTableSelector: () => void;
  closeTableSelector: () => void;
  validateQrToken: (token: string) => Promise<{ table: TableInfo; session: TableSessionInfo } | null>;
  addOrderRef: (ref: SavedGuestOrderRef) => void;
}

let inFlightValidation: {
  token: string;
  promise: Promise<{ table: TableInfo; session: TableSessionInfo } | null>;
} | null = null;

export const useTableStore = create<TableState>()(
  persist(
    (set, get) => ({
      table: null,
      session: null,
      validationError: null,
      isValidatingTable: false,
      isTableSelectorOpen: false,
      recentOrders: [],
      setTableSession: (table, session) =>
        set({ table, session, validationError: null }),
      setValidationError: (validationError) => set({ validationError, table: null, session: null }),
      clearTableSession: () => set({ table: null, session: null, validationError: null }),
      openTableSelector: () => set({ isTableSelectorOpen: true }),
      closeTableSelector: () => set({ isTableSelectorOpen: false }),
      validateQrToken: async (rawToken: string) => {
        const token = rawToken.trim();
        if (!token) return null;

        if (inFlightValidation?.token === token) {
          return inFlightValidation.promise;
        }

        const promise = (async () => {
          set({ isValidatingTable: true, validationError: null });
          try {
            const state = get();
            const qs = new URLSearchParams({ token });
            if (state.table?.qrToken === token && state.session?.sessionToken) {
              qs.set('sessionToken', state.session.sessionToken);
            }

            const res = await api.get<{ table: TableInfo; session: TableSessionInfo }>(
              `/tables/validate-qr?${qs.toString()}`
            );
            set({ table: res.table, session: res.session, validationError: null });
            return res;
          } catch (err) {
            set({
              validationError:
                err instanceof Error ? err.message : 'Unable to validate this table QR code.',
              table: null,
              session: null,
            });
            return null;
          } finally {
            if (inFlightValidation?.token === token) {
              inFlightValidation = null;
            }
            set({ isValidatingTable: false });
          }
        })();

        inFlightValidation = { token, promise };
        return promise;
      },
      addOrderRef: (ref) =>
        set((state) => ({
          recentOrders: [
            ref,
            ...state.recentOrders.filter((o) => o.orderId !== ref.orderId),
          ].slice(0, 20),
        })),
    }),
    {
      name: 'smartdine-table-session-v1',
      partialize: (state) => ({
        table: state.table,
        session: state.session,
        recentOrders: state.recentOrders,
      }),
    }
  )
);
