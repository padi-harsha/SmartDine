import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { StaffUser } from '@/types';

interface AuthState {
  accessToken: string | null;
  user: StaffUser | null;
  setSession: (accessToken: string, user: StaffUser) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      user: null,
      setSession: (accessToken, user) => set({ accessToken, user }),
      clearSession: () => set({ accessToken: null, user: null }),
    }),
    {
      name: 'smartdine-staff-auth-v1',
      partialize: (state) => ({ accessToken: state.accessToken, user: state.user }),
    }
  )
);
