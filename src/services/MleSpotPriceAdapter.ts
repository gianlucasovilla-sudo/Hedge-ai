/**
 * MleSpotPriceAdapter
 *
 * Adapter per il recupero dei prezzi spot da fonti di mercato pubbliche.
 *
 * Fonti supportate / configurabili:
 *   - GME / Mercato Elettrico:  https://www.mercatoelettrico.org
 *   - Borsa Italiana / Euronext: dati di riferimento pubblici
 *
 * ⚠️  NOTA TECNICA: Le chiamate dirette dal browser a queste fonti falliscono
 *     per policy CORS. Per dati reali è necessario un backend proxy.
 *     Per abilitare il proxy, impostare VITE_SPOT_PRICE_PROXY_URL nel file .env.
 *
 * In assenza di proxy, l'adapter restituisce dati di riferimento (mock)
 * chiaramente etichettati come tali.
 */

import { SpotPriceResult } from '../types';

// ─── Proxy config ─────────────────────────────────────────────────────────────
const PROXY_BASE = (import.meta as any).env?.VITE_SPOT_PRICE_PROXY_URL as string | undefined;

// ─── Reference prices (last known, used as fallback) ─────────────────────────
const REFERENCE_PRICES: Record<string, { price: number; currency: string; source: string }> = {
  'FTSE MIB':    { price: 30190, currency: 'EUR', source: 'Euronext Milan (ref)' },
  'ENI':         { price: 15.23, currency: 'EUR', source: 'Euronext Milan (ref)' },
  'ENEL':        { price: 6.09,  currency: 'EUR', source: 'Euronext Milan (ref)' },
  'Stellantis':  { price: 21.40, currency: 'EUR', source: 'Euronext Milan (ref)' },
  'UniCredit':   { price: 26.80, currency: 'EUR', source: 'Euronext Milan (ref)' },
  'Intesa SP':   { price: 3.18,  currency: 'EUR', source: 'Euronext Milan (ref)' },
  'Natural Gas': { price: 28.50, currency: 'EUR/MWh', source: 'GME / TTF (ref)' },
  'Brent Crude': { price: 84.20, currency: 'USD/bbl', source: 'ICE (ref)' },
  'WTI Crude':   { price: 80.10, currency: 'USD/bbl', source: 'NYMEX (ref)' },
  'Gold':        { price: 2350,  currency: 'USD/oz',  source: 'COMEX (ref)' },
  'Silver':      { price: 28.40, currency: 'USD/oz',  source: 'COMEX (ref)' },
  'Wheat':       { price: 205,   currency: 'EUR/ton', source: 'Euronext Paris (ref)' },
  'Corn':        { price: 175,   currency: 'EUR/ton', source: 'Euronext Paris (ref)' },
  'EUR/USD':     { price: 1.082, currency: 'USD', source: 'ECB (ref)' },
  'EUR/GBP':     { price: 0.855, currency: 'GBP', source: 'ECB (ref)' },
};

function normalize(underlying: string): string {
  return underlying.trim();
}

export class MleSpotPriceAdapter {
  /**
   * Recupera il prezzo spot per un underlying.
   * Tenta il proxy se configurato, altrimenti usa i dati di riferimento.
   */
  static async fetchSpotPrice(underlying: string): Promise<SpotPriceResult> {
    const key = normalize(underlying);
    const timestamp = new Date().toISOString();

    // 1. Try proxy if configured
    if (PROXY_BASE) {
      try {
        const res = await fetch(`${PROXY_BASE}/spot?underlying=${encodeURIComponent(key)}`, {
          signal: AbortSignal.timeout(5000),
        });
        if (res.ok) {
          const data = await res.json();
          return {
            underlying: key,
            price: data.price,
            currency: data.currency ?? 'EUR',
            timestamp: data.timestamp ?? timestamp,
            sourceLabel: data.source ?? 'Proxy feed',
            dataQuality: data.quality ?? 'DELAYED',
          };
        }
      } catch {
        // Proxy failed — fall through to reference data
      }
    }

    // 2. Reference data fallback
    const ref = REFERENCE_PRICES[key];
    if (ref) {
      return {
        underlying: key,
        price: ref.price,
        currency: ref.currency,
        timestamp,
        sourceLabel: ref.source,
        dataQuality: 'REFERENCE',
      };
    }

    // 3. Not found
    return {
      underlying: key,
      price: null,
      currency: 'EUR',
      timestamp,
      sourceLabel: 'N/D',
      dataQuality: 'UNAVAILABLE',
      error: `Nessun dato disponibile per "${key}". Inserisci il prezzo manualmente.`,
    };
  }

  static getAvailableUnderlyings(): string[] {
    return Object.keys(REFERENCE_PRICES);
  }
}
