import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { AuthUser } from '../types';

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
}

// Demo credentials — replace with real auth in production
const DEMO_USERS: Array<AuthUser & { password: string }> = [
  { id: '1', email: 'admin@hedgeai.com', password: 'hedge2024', name: 'Executive User', role: 'executive' },
  { id: '2', email: 'analyst@hedgeai.com', password: 'analyst2024', name: 'Risk Analyst', role: 'analyst' },
];

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,

      login: async (email, password) => {
        // Simulate network delay
        await new Promise((r) => setTimeout(r, 600));
        const found = DEMO_USERS.find(
          (u) => u.email.toLowerCase() === email.toLowerCase() && u.password === password
        );
        if (!found) {
          return { success: false, error: 'Credenziali non valide. Riprova.' };
        }
        const { password: _pw, ...user } = found;
        set({ user, isAuthenticated: true });
        return { success: true };
      },

      logout: () => {
        set({ user: null, isAuthenticated: false });
      },
    }),
    {
      name: 'hedge-ai-auth',
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
    }
  )
);
