import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const DEFAULT_CLIENT_ID = 'client-default';

export interface ClientEntry {
  id: string;
  displayName: string;
  createdAt: string;
}

interface ClientStoreState {
  clients: ClientEntry[];
  activeClientId: string;
  addClient: (displayName?: string) => ClientEntry;
  removeClient: (id: string) => string | null; // returns new activeClientId if switched, null otherwise
  setActiveClient: (id: string) => void;
  updateClientName: (id: string, name: string) => void;
}

export const useClientStore = create<ClientStoreState>()(
  persist(
    (set, get) => ({
      clients: [
        {
          id: DEFAULT_CLIENT_ID,
          displayName: 'Cliente 1',
          createdAt: new Date().toISOString(),
        },
      ],
      activeClientId: DEFAULT_CLIENT_ID,

      addClient: (displayName) => {
        const { clients } = get();
        const id = `client-${Date.now()}`;
        const name = displayName?.trim() || `Cliente ${clients.length + 1}`;
        const entry: ClientEntry = {
          id,
          displayName: name,
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ clients: [...s.clients, entry] }));
        return entry;
      },

      removeClient: (id) => {
        const { clients, activeClientId } = get();
        if (clients.length <= 1) return null;
        const newClients = clients.filter((c) => c.id !== id);
        const wasActive = activeClientId === id;
        const newActiveId = wasActive ? newClients[0].id : activeClientId;
        set({ clients: newClients, activeClientId: newActiveId });
        return wasActive ? newActiveId : null;
      },

      setActiveClient: (id) => set({ activeClientId: id }),

      updateClientName: (id, name) =>
        set((s) => ({
          clients: s.clients.map((c) =>
            c.id === id ? { ...c, displayName: name } : c
          ),
        })),
    }),
    { name: 'hedge-ai-clients' }
  )
);
