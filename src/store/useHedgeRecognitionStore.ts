/**
 * useHedgeRecognitionStore
 * Persiste i soli campi supplementari / manuali della scheda "Analisi Commercialista".
 * Tutti gli altri dati (esposizione, strategia, anagrafica) vengono letti
 * dagli store di provenienza (useOnboardingStore, useExposureStore, useStrategyStore, …).
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface HedgeRecognitionSupplementary {
  // ── Identificazione relazione di copertura ─────────────────────────────────
  dataDesignazione:      string;   // data formale di designazione del hedge
  intermediario:         string;   // controparte / banca

  // ── Principio contabile & tipo copertura ───────────────────────────────────
  principioContabile:    'IFRS9' | 'OIC32' | 'USGAAP' | '';
  tipoHedgeOverride:     'CFH' | 'FVH' | 'NIH' | '';  // override auto-rilevazione

  // ── Strumento (campi mancanti se non presenti in strategy store) ───────────
  nozionaleManuale:      string;   // se non disponibile da strategy
  scadenzaManuale:       string;   // se non disponibile da strategy
  strikePriceManuale:    string;   // se non disponibile da strategy
  valutaStrumento:       string;
  regolamento:           'FISICO' | 'CASH' | '';

  // ── Efficacia & documentazione ────────────────────────────────────────────
  fonteDatiMercato:      string;   // es. "Bloomberg", "Reuters", "Banca"
  metodoTestEfficacia:   'QUALITATIVO' | 'QUANTITATIVO' | 'ENTRAMBI' | '';
  frequenzaTest:         'MENSILE' | 'TRIMESTRALE' | 'SEMESTRALE' | '';
  noteRiskManagement:    string;   // obiettivo risk management (testo libero)
  centroCosto:           string;

  // ── Commercialista / studio ────────────────────────────────────────────────
  nomeCommercialista:    string;
  studioCommercialista:  string;
  cfCommercialista:      string;

  // ── Note aggiuntive ────────────────────────────────────────────────────────
  noteAggiuntive:        string;
}

const DEFAULT: HedgeRecognitionSupplementary = {
  dataDesignazione:      '',
  intermediario:         '',
  principioContabile:    '',
  tipoHedgeOverride:     '',
  nozionaleManuale:      '',
  scadenzaManuale:       '',
  strikePriceManuale:    '',
  valutaStrumento:       'EUR',
  regolamento:           '',
  fonteDatiMercato:      '',
  metodoTestEfficacia:   '',
  frequenzaTest:         '',
  noteRiskManagement:    '',
  centroCosto:           '',
  nomeCommercialista:    '',
  studioCommercialista:  '',
  cfCommercialista:      '',
  noteAggiuntive:        '',
};

interface HedgeRecognitionStore {
  supp: HedgeRecognitionSupplementary;
  update: (partial: Partial<HedgeRecognitionSupplementary>) => void;
  reset:  () => void;
}

export const useHedgeRecognitionStore = create<HedgeRecognitionStore>()(
  persist(
    (set) => ({
      supp: { ...DEFAULT },
      update: (partial) => set((s) => ({ supp: { ...s.supp, ...partial } })),
      reset:  () => set({ supp: { ...DEFAULT } }),
    }),
    { name: 'hedge-ai-recognition-v2' }
  )
);
