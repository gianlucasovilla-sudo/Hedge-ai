import { create } from 'zustand';

interface MarketStore {
  isLiveData: boolean;
  setIsLiveData: (v: boolean) => void;
}

export const useMarketStore = create<MarketStore>((set) => ({
  isLiveData: false,
  setIsLiveData: (v) => set({ isLiveData: v }),
}));
