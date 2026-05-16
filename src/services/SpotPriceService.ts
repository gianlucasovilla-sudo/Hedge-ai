import { SpotPriceResult } from '../types';
import { MleSpotPriceAdapter } from './MleSpotPriceAdapter';

interface CacheEntry {
  result: SpotPriceResult;
  fetchedAt: number;
}

const CACHE_TTL_MS = 60_000; // 60 seconds
const cache = new Map<string, CacheEntry>();

export class SpotPriceService {
  /**
   * Recupera il prezzo spot per un underlying, con cache locale.
   */
  static async getSpotPrice(underlying: string): Promise<SpotPriceResult> {
    const key = underlying.trim().toLowerCase();
    const cached = cache.get(key);
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      return cached.result;
    }

    const result = await MleSpotPriceAdapter.fetchSpotPrice(underlying.trim());
    cache.set(key, { result, fetchedAt: Date.now() });
    return result;
  }

  /**
   * Formatta il prezzo per la visualizzazione.
   */
  static formatPrice(result: SpotPriceResult): string {
    if (result.price === null) return '—';
    return `${result.price.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} ${result.currency}`;
  }

  /**
   * Restituisce l'etichetta qualità dato.
   */
  static qualityLabel(quality: SpotPriceResult['dataQuality']): string {
    switch (quality) {
      case 'REALTIME':    return 'Live';
      case 'DELAYED':     return 'Ritardato ~15min';
      case 'REFERENCE':   return 'Riferimento';
      case 'MOCK':        return 'Dato demo';
      case 'UNAVAILABLE': return 'Non disponibile';
    }
  }

  /**
   * Colore badge per la qualità.
   */
  static qualityColor(quality: SpotPriceResult['dataQuality']): string {
    switch (quality) {
      case 'REALTIME':    return 'var(--live-green)';
      case 'DELAYED':     return 'var(--warning)';
      case 'REFERENCE':   return 'var(--info)';
      case 'MOCK':        return 'var(--text-muted)';
      case 'UNAVAILABLE': return 'var(--danger)';
    }
  }

  static clearCache(): void {
    cache.clear();
  }
}
