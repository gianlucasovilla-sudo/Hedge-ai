import { create } from 'zustand';
import { ActiveStrategy, StrategyRecommendation, EngineResult } from '../types';

interface StrategyState {
  activeStrategy: ActiveStrategy | null;
  recommendations: StrategyRecommendation[];
  selectedRecommendationId: string | null;
  isLoading: boolean;
  // Strategy Engine
  engineResult: EngineResult | null;
  setActiveStrategy: (strategy: ActiveStrategy | null) => void;
  setRecommendations: (recs: StrategyRecommendation[]) => void;
  selectRecommendation: (id: string | null) => void;
  resetToUnhedged: () => void;
  activateStrategy: (rec: StrategyRecommendation) => void;
  setEngineResult: (result: EngineResult | null) => void;
}

export const useStrategyStore = create<StrategyState>((set) => ({
  activeStrategy: null,
  recommendations: [],
  selectedRecommendationId: null,
  isLoading: false,
  engineResult: null,

  setActiveStrategy: (strategy) => set({ activeStrategy: strategy }),

  setRecommendations: (recs) => set({ recommendations: recs, selectedRecommendationId: recs[0]?.id ?? null }),

  selectRecommendation: (id) => set({ selectedRecommendationId: id }),

  resetToUnhedged: () => set({ activeStrategy: null }),

  setEngineResult: (result) => set({ engineResult: result }),

  activateStrategy: (rec) => {
    const active: ActiveStrategy = {
      id: rec.id,
      strategyType: rec.strategyType,
      strategyName: rec.strategyName,
      exposureId: rec.exposureId,
      legs: rec.legs,
      expectedRoi: rec.expectedRoi,
      worstCaseRoi: rec.worstCaseRoi,
      maxLoss: rec.maxLoss,
      hedgeCost: rec.metrics.hedgeCost,
      marginEstimate: rec.metrics.marginEstimate,
      confidenceScore: rec.confidenceScore,
      rationale: rec.rationale,
      updatedAt: new Date().toISOString(),
      status: 'ACTIVE',
      scenarios: rec.scenarios,
    };
    set({ activeStrategy: active });
  },
}));
