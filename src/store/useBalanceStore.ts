import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { BalanceData, RiskProfile } from '../types';

export interface ClientBalanceEntry {
  balance: BalanceData;
  riskProfile: RiskProfile;
}

interface BalanceState {
  clientsBalance: Record<string, ClientBalanceEntry>;
  getClientBalance: (clientId: string) => ClientBalanceEntry;
  setBalance: (clientId: string, data: Partial<BalanceData>) => void;
  computeRiskProfile: (clientId: string) => void;
}

const defaultBalance: BalanceData = { liquidity: 0, ebitda: 0, revenue: 0, maxBudget: 0 };
const defaultRiskProfile: RiskProfile = { capacityPct: 0, riskTier: 'UNDEFINED', lvrRatio: '-- : --', financingScore: 0 };

function makeDefaultEntry(): ClientBalanceEntry {
  return { balance: { ...defaultBalance }, riskProfile: { ...defaultRiskProfile } };
}

function computeProfile(balance: BalanceData): RiskProfile {
  const { liquidity, ebitda, revenue, maxBudget } = balance;

  if (!liquidity && !ebitda && !revenue && !maxBudget) {
    return { capacityPct: 0, riskTier: 'UNDEFINED', lvrRatio: '-- : --', financingScore: 0 };
  }

  const rawCapacity = ebitda > 0 ? Math.min((maxBudget / ebitda) * 100, 100) : 0;
  const capacityPct = Math.round(rawCapacity);

  const lvrNum = revenue > 0 ? liquidity / (revenue * 0.1) : 0;
  const lvrRatio = lvrNum > 0 ? `${lvrNum.toFixed(1)} : 1` : '-- : --';

  const financingScore = Math.min(
    Math.round(((liquidity / 1_000_000) * 20 + (ebitda / 1_000_000) * 15 + (maxBudget / 100_000) * 10) / 3),
    100
  );

  let riskTier: RiskProfile['riskTier'];
  if (capacityPct < 10) riskTier = 'LOW';
  else if (capacityPct < 30) riskTier = 'MEDIUM';
  else riskTier = 'HIGH';

  return { capacityPct, riskTier, lvrRatio, financingScore };
}

export const useBalanceStore = create<BalanceState>()(
  persist(
    (set, get) => ({
      clientsBalance: {},

      getClientBalance: (clientId) => {
        return get().clientsBalance[clientId] ?? makeDefaultEntry();
      },

      setBalance: (clientId, data) => {
        set((s) => {
          const existing = s.clientsBalance[clientId] ?? makeDefaultEntry();
          return {
            clientsBalance: {
              ...s.clientsBalance,
              [clientId]: { ...existing, balance: { ...existing.balance, ...data } },
            },
          };
        });
      },

      computeRiskProfile: (clientId) => {
        const { clientsBalance } = get();
        const existing = clientsBalance[clientId] ?? makeDefaultEntry();
        const riskProfile = computeProfile(existing.balance);
        set((s) => ({
          clientsBalance: {
            ...s.clientsBalance,
            [clientId]: { ...existing, riskProfile },
          },
        }));
      },
    }),
    { name: 'hedge-ai-balance' }
  )
);
