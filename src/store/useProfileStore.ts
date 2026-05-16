import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { UserProfile, ClientProfile, ClientNotes } from '../types';
import { DEFAULT_CLIENT_ID } from './useClientStore';

export interface ClientData {
  profile: ClientProfile;
  notes: ClientNotes[];
}

interface ProfileState {
  userProfile: UserProfile;
  clientsData: Record<string, ClientData>;
  getClientData: (clientId: string) => ClientData;
  updateUserProfile: (data: Partial<UserProfile>) => void;
  updateClientProfile: (clientId: string, data: Partial<ClientProfile>) => void;
  addClientNote: (clientId: string, note: Omit<ClientNotes, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateClientNote: (clientId: string, id: string, content: string) => void;
  removeClientNote: (clientId: string, id: string) => void;
}

const defaultUserProfile: UserProfile = {
  userId: '1',
  name: 'Executive User',
  email: 'admin@hedgeai.com',
  role: 'Executive / Risk Manager',
  avatarInitials: 'EU',
  updatedAt: new Date().toISOString(),
};

function makeDefaultClientProfile(id: string): ClientProfile {
  return { id, ragioneSociale: '', settore: '', updatedAt: new Date().toISOString() };
}

function makeDefaultClientData(id: string): ClientData {
  return { profile: makeDefaultClientProfile(id), notes: [] };
}

export const useProfileStore = create<ProfileState>()(
  persist(
    (set, get) => ({
      userProfile: defaultUserProfile,
      clientsData: {
        [DEFAULT_CLIENT_ID]: makeDefaultClientData(DEFAULT_CLIENT_ID),
      },

      getClientData: (clientId) => {
        const { clientsData } = get();
        return clientsData[clientId] ?? makeDefaultClientData(clientId);
      },

      updateUserProfile: (data) =>
        set((s) => ({
          userProfile: { ...s.userProfile, ...data, updatedAt: new Date().toISOString() },
        })),

      updateClientProfile: (clientId, data) =>
        set((s) => {
          const existing = s.clientsData[clientId] ?? makeDefaultClientData(clientId);
          return {
            clientsData: {
              ...s.clientsData,
              [clientId]: {
                ...existing,
                profile: { ...existing.profile, ...data, updatedAt: new Date().toISOString() },
              },
            },
          };
        }),

      addClientNote: (clientId, note) =>
        set((s) => {
          const existing = s.clientsData[clientId] ?? makeDefaultClientData(clientId);
          return {
            clientsData: {
              ...s.clientsData,
              [clientId]: {
                ...existing,
                notes: [
                  ...existing.notes,
                  {
                    ...note,
                    id: `note-${Date.now()}`,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                  },
                ],
              },
            },
          };
        }),

      updateClientNote: (clientId, id, content) =>
        set((s) => {
          const existing = s.clientsData[clientId] ?? makeDefaultClientData(clientId);
          return {
            clientsData: {
              ...s.clientsData,
              [clientId]: {
                ...existing,
                notes: existing.notes.map((n) =>
                  n.id === id ? { ...n, content, updatedAt: new Date().toISOString() } : n
                ),
              },
            },
          };
        }),

      removeClientNote: (clientId, id) =>
        set((s) => {
          const existing = s.clientsData[clientId] ?? makeDefaultClientData(clientId);
          return {
            clientsData: {
              ...s.clientsData,
              [clientId]: {
                ...existing,
                notes: existing.notes.filter((n) => n.id !== id),
              },
            },
          };
        }),
    }),
    { name: 'hedge-ai-profile' }
  )
);
