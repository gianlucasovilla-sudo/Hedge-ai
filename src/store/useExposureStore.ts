import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Exposure } from '../types';

interface ExposureState {
  clientsExposures: Record<string, Exposure[]>;
  isLoading: boolean;
  getExposures: (clientId: string) => Exposure[];
  addExposure: (clientId: string, exposure: Omit<Exposure, 'id' | 'createdAt'>) => Exposure;
  updateExposure: (clientId: string, id: string, updates: Partial<Exposure>) => void;
  removeExposure: (clientId: string, id: string) => void;
  importExposures: (clientId: string, exposures: Omit<Exposure, 'id' | 'createdAt'>[]) => void;
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 11);
}

export const useExposureStore = create<ExposureState>()(
  persist(
    (set, get) => ({
      clientsExposures: {},
      isLoading: false,

      getExposures: (clientId) => {
        return get().clientsExposures[clientId] ?? [];
      },

      addExposure: (clientId, data) => {
        const exposure: Exposure = {
          ...data,
          id: generateId(),
          createdAt: new Date().toISOString(),
        };
        set((s) => {
          const existing = s.clientsExposures[clientId] ?? [];
          return { clientsExposures: { ...s.clientsExposures, [clientId]: [...existing, exposure] } };
        });
        return exposure;
      },

      updateExposure: (clientId, id, updates) => {
        set((s) => {
          const existing = s.clientsExposures[clientId] ?? [];
          return {
            clientsExposures: {
              ...s.clientsExposures,
              [clientId]: existing.map((e) => (e.id === id ? { ...e, ...updates } : e)),
            },
          };
        });
      },

      removeExposure: (clientId, id) => {
        set((s) => {
          const existing = s.clientsExposures[clientId] ?? [];
          return {
            clientsExposures: {
              ...s.clientsExposures,
              [clientId]: existing.filter((e) => e.id !== id),
            },
          };
        });
      },

      importExposures: (clientId, data) => {
        const exposures: Exposure[] = data.map((d) => ({
          ...d,
          id: generateId(),
          createdAt: new Date().toISOString(),
        }));
        set((s) => {
          const existing = s.clientsExposures[clientId] ?? [];
          return {
            clientsExposures: {
              ...s.clientsExposures,
              [clientId]: [...existing, ...exposures],
            },
          };
        });
      },
    }),
    { name: 'hedge-ai-exposures' }
  )
);
