import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface OnboardingStep1 {
  ragioneSociale: string;
  piva:           string;
  settore:        string;
  fatturato:      string;
  numDipendenti:  string;
  paese:          string;
  città:          string;
  website:        string;
  referente:      string;
  telefono:       string;
  emailAzienda:   string;
}

export interface OnboardingStep2 {
  ruoloUtente:         string;
  principaleAttività:  string;
  clientiTarget:       string;
  fornitoriPrincipali: string;
  geografiaMercati:    string;
  modelBusiness:       'PRODUTTORE' | 'TRASFORMATORE' | 'DISTRIBUTORE' | 'COMMERCIANTE' | 'ALTRO';
}

export interface OnboardingStep3 {
  commodityPrincipali: string[];
  valutePrincipali:    string[];
  energiaTipo:         string[];
  volumiAnnui:         string;
  unitàMisura:         string;
  frequenzaAcquisti:   string;
  stagionalità:        string;
  fornitoriGeo:        string;
  trasportoIncluso:    boolean;
}

export interface OnboardingStep4 {
  ricaviAnnui:        string;
  margineOperativo:   string;
  costiVariabiliPct:  string;
  costoMatPrimePct:   string;
  margineTarget:      string;
  budgetHedging:      string;
  liquiditàDisponibile: string;
  ebitda:             string;
}

export interface OnboardingStep5 {
  esperienzaHedging:  'NESSUNA' | 'BASE' | 'INTERMEDIA' | 'AVANZATA';
  strumentiUsati:     string[];
  problemiAttuali:    string;
  obiettiviHedging:   string;
  bancaAttuale:       string;
  consulenteAttuale:  string;
  episodiPassati:     string;
}

export interface OnboardingStep6 {
  hedgeRatioMin:         number;
  hedgeRatioMax:         number;
  orizzonteMaxMesi:      number;
  strumentiConsentiti:   string[];
  approvazioneBudget:    boolean;
  sogliaPrezzoAlert:     string;
  reviewFrequenza:       'MENSILE' | 'TRIMESTRALE' | 'SEMESTRALE';
  tolleranzaRischio:     'BASSA' | 'MEDIA' | 'ALTA';
}

export interface OnboardingData {
  step1: OnboardingStep1;
  step2: OnboardingStep2;
  step3: OnboardingStep3;
  step4: OnboardingStep4;
  step5: OnboardingStep5;
  step6: OnboardingStep6;
  currentStep: number;      // 1–6
  completedAt: string | null;
  lastSavedAt: string | null;
}

const defaultStep1: OnboardingStep1 = {
  ragioneSociale: '', piva: '', settore: '', fatturato: '',
  numDipendenti: '', paese: 'Italia', città: '', website: '',
  referente: '', telefono: '', emailAzienda: '',
};
const defaultStep2: OnboardingStep2 = {
  ruoloUtente: '', principaleAttività: '', clientiTarget: '',
  fornitoriPrincipali: '', geografiaMercati: '', modelBusiness: 'PRODUTTORE',
};
const defaultStep3: OnboardingStep3 = {
  commodityPrincipali: [], valutePrincipali: [], energiaTipo: [],
  volumiAnnui: '', unitàMisura: '', frequenzaAcquisti: '',
  stagionalità: '', fornitoriGeo: '', trasportoIncluso: false,
};
const defaultStep4: OnboardingStep4 = {
  ricaviAnnui: '', margineOperativo: '', costiVariabiliPct: '',
  costoMatPrimePct: '', margineTarget: '', budgetHedging: '',
  liquiditàDisponibile: '', ebitda: '',
};
const defaultStep5: OnboardingStep5 = {
  esperienzaHedging: 'NESSUNA', strumentiUsati: [], problemiAttuali: '',
  obiettiviHedging: '', bancaAttuale: '', consulenteAttuale: '', episodiPassati: '',
};
const defaultStep6: OnboardingStep6 = {
  hedgeRatioMin: 50, hedgeRatioMax: 90, orizzonteMaxMesi: 12,
  strumentiConsentiti: ['FUTURES', 'PUT'], approvazioneBudget: false,
  sogliaPrezzoAlert: '', reviewFrequenza: 'TRIMESTRALE', tolleranzaRischio: 'MEDIA',
};

const defaultOnboarding: OnboardingData = {
  step1: defaultStep1, step2: defaultStep2, step3: defaultStep3,
  step4: defaultStep4, step5: defaultStep5, step6: defaultStep6,
  currentStep: 1, completedAt: null, lastSavedAt: null,
};

// ─── Store ────────────────────────────────────────────────────────────────────

interface OnboardingState {
  clientsOnboarding: Record<string, OnboardingData>;
  getOnboarding: (clientId: string) => OnboardingData;
  saveStep: (clientId: string, step: number, data: Partial<OnboardingData>) => void;
  setCurrentStep: (clientId: string, step: number) => void;
  completeOnboarding: (clientId: string) => void;
  resetOnboarding: (clientId: string) => void;
}

export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set, get) => ({
      clientsOnboarding: {},

      getOnboarding: (clientId) =>
        get().clientsOnboarding[clientId] ?? { ...defaultOnboarding },

      saveStep: (clientId, step, data) =>
        set((s) => {
          const existing = s.clientsOnboarding[clientId] ?? { ...defaultOnboarding };
          return {
            clientsOnboarding: {
              ...s.clientsOnboarding,
              [clientId]: {
                ...existing,
                ...data,
                currentStep: Math.max(existing.currentStep, step),
                lastSavedAt: new Date().toISOString(),
              },
            },
          };
        }),

      setCurrentStep: (clientId, step) =>
        set((s) => {
          const existing = s.clientsOnboarding[clientId] ?? { ...defaultOnboarding };
          return {
            clientsOnboarding: {
              ...s.clientsOnboarding,
              [clientId]: { ...existing, currentStep: step },
            },
          };
        }),

      completeOnboarding: (clientId) =>
        set((s) => {
          const existing = s.clientsOnboarding[clientId] ?? { ...defaultOnboarding };
          return {
            clientsOnboarding: {
              ...s.clientsOnboarding,
              [clientId]: {
                ...existing,
                currentStep: 6,
                completedAt: new Date().toISOString(),
              },
            },
          };
        }),

      resetOnboarding: (clientId) =>
        set((s) => ({
          clientsOnboarding: {
            ...s.clientsOnboarding,
            [clientId]: { ...defaultOnboarding },
          },
        })),
    }),
    { name: 'hedge-ai-onboarding' }
  )
);
