/**
 * EuronextCommodityService
 *
 * Tenta di recuperare prezzi live da Euronext commodity markets.
 * Fonti: live.euronext.com/en/products/commodities
 *
 * In assenza di un proxy server (CORS blocca le richieste browser-side),
 * restituisce i dati di riferimento presenti nel repository con
 * dataQuality = 'REFERENCE' e un flag di errore chiaro.
 *
 * Per abilitare i prezzi live, configurare:
 *   VITE_EURONEXT_PROXY_URL=https://your-proxy.example.com/euronext
 * Il proxy deve fare il forward di:
 *   GET /quotes?products=EBM,EMA,ECO,... → risposta JSON con prezzi
 */

export type EuronextFetchStatus =
  | 'IDLE'
  | 'LOADING'
  | 'LIVE'          // prezzi live ricevuti
  | 'REFERENCE'     // fallback dati di riferimento
  | 'CORS_BLOCKED'  // fetch bloccata da CORS (nessun proxy)
  | 'ERROR';

export interface EuronextLiveQuote {
  productId: string;   // es. 'EBM'
  ticker: string;      // es. 'EBMK26'
  last?: number;
  bid?: number;
  ask?: number;
  change?: number;
  changePct?: number;
  volume?: number;
  timestamp: string;
  quality: 'LIVE' | 'DELAYED' | 'REFERENCE';
}

// ─── Catalogo prodotti Euronext commodity ─────────────────────────────────────
// Fonte: live.euronext.com/en/products/commodities/commodity-futures/list
export const EURONEXT_PRODUCT_CATALOG = [
  // MATIF (Paris)
  { productId: 'EBM', name: 'Grano Tenero',    exchange: 'MATIF', segment: 'GRAIN',     currency: 'EUR', contractSize: 50,  unit: 'EUR/t' },
  { productId: 'EMA', name: 'Mais',             exchange: 'MATIF', segment: 'GRAIN',     currency: 'EUR', contractSize: 50,  unit: 'EUR/t' },
  { productId: 'ECO', name: 'Colza',            exchange: 'MATIF', segment: 'OILSEED',   currency: 'EUR', contractSize: 50,  unit: 'EUR/t' },
  { productId: 'BBR', name: 'Orzo da Birra',   exchange: 'MATIF', segment: 'GRAIN',     currency: 'EUR', contractSize: 50,  unit: 'EUR/t' },
  { productId: 'EBW', name: 'Grano Foraggero', exchange: 'MATIF', segment: 'GRAIN',     currency: 'EUR', contractSize: 50,  unit: 'EUR/t' },
  // LIFFE (London)
  { productId: 'SB',  name: 'Zucchero Bianco', exchange: 'LIFFE', segment: 'SOFTS',     currency: 'USD', contractSize: 50,  unit: 'USD/t' },
  { productId: 'LRC', name: 'Caffè Robusta',   exchange: 'LIFFE', segment: 'SOFTS',     currency: 'USD', contractSize: 10,  unit: 'USD/t' },
  { productId: 'LCC', name: 'Cacao',           exchange: 'LIFFE', segment: 'SOFTS',     currency: 'GBP', contractSize: 10,  unit: 'GBP/t' },
  // Euronext Amsterdam
  { productId: 'PTT', name: 'Patate',          exchange: 'AMS',   segment: 'VEGETABLE', currency: 'EUR', contractSize: 25,  unit: 'EUR/100kg' },
] as const;

// ─── Prezzi di riferimento (usati solo come fallback, chiaramente labellati) ──
// Valori indicativi aggiornati aprile 2026 — NON sono prezzi di mercato reali.
const REFERENCE_PRICES: Record<string, { last: number; bid: number; ask: number }> = {
  EBM: { last: 222.50, bid: 222.25, ask: 222.75 },
  EMA: { last: 206.75, bid: 206.50, ask: 207.00 },
  ECO: { last: 481.25, bid: 481.00, ask: 481.50 },
  BBR: { last: 214.00, bid: 213.75, ask: 214.25 },
  EBW: { last: 211.50, bid: 211.25, ask: 211.75 },
  SB:  { last: 487.50, bid: 487.00, ask: 488.00 },
  LRC: { last: 3540.00, bid: 3538.00, ask: 3542.00 },
  LCC: { last: 7250.00, bid: 7245.00, ask: 7255.00 },
  PTT: { last: 14.80, bid: 14.75, ask: 14.85 },
};

// ─── Fetch live ────────────────────────────────────────────────────────────────

export class EuronextCommodityService {
  private static proxyUrl = (typeof import.meta !== 'undefined' && (import.meta as { env?: Record<string, string> }).env?.VITE_EURONEXT_PROXY_URL) as string | undefined;

  /**
   * Tenta il fetch live. Se il proxy non è configurato o la richiesta fallisce,
   * restituisce { quotes: [], status: 'CORS_BLOCKED' | 'ERROR' }.
   */
  static async fetchAll(): Promise<{ quotes: EuronextLiveQuote[]; status: EuronextFetchStatus }> {
    if (!EuronextCommodityService.proxyUrl) {
      return { quotes: [], status: 'CORS_BLOCKED' };
    }

    try {
      const productIds = EURONEXT_PRODUCT_CATALOG.map((p) => p.productId).join(',');
      const url = `${EuronextCommodityService.proxyUrl}/quotes?products=${productIds}`;

      const res = await fetch(url, {
        signal: AbortSignal.timeout(8000),
        headers: { Accept: 'application/json' },
      });

      if (!res.ok) {
        console.warn('[EuronextCommodityService] HTTP', res.status);
        return { quotes: [], status: 'ERROR' };
      }

      const data = await res.json() as Record<string, {
        last?: number; bid?: number; ask?: number;
        change?: number; changePct?: number; volume?: number;
      }>;

      const now = new Date().toISOString();
      const quotes: EuronextLiveQuote[] = Object.entries(data).map(([productId, q]) => ({
        productId,
        ticker: productId,
        last: q.last,
        bid: q.bid,
        ask: q.ask,
        change: q.change,
        changePct: q.changePct,
        volume: q.volume,
        timestamp: now,
        quality: 'LIVE',
      }));

      return { quotes, status: 'LIVE' };
    } catch (err) {
      const isCors = err instanceof TypeError && String(err).includes('NetworkError');
      console.warn('[EuronextCommodityService] fetch failed:', err);
      return { quotes: [], status: isCors ? 'CORS_BLOCKED' : 'ERROR' };
    }
  }

  /**
   * Restituisce quote di riferimento per tutti i prodotti commodity Euronext.
   * Chiaramente labellate come REFERENCE — non sono prezzi di mercato reali.
   */
  static getReferenceQuotes(): EuronextLiveQuote[] {
    const now = new Date().toISOString();
    return EURONEXT_PRODUCT_CATALOG.map((p) => {
      const ref = REFERENCE_PRICES[p.productId];
      return {
        productId: p.productId,
        ticker: p.productId,
        last: ref?.last,
        bid: ref?.bid,
        ask: ref?.ask,
        change: undefined,
        changePct: undefined,
        volume: undefined,
        timestamp: now,
        quality: 'REFERENCE' as const,
      };
    });
  }

  /** Label human-readable per lo status fetch */
  static statusLabel(status: EuronextFetchStatus): string {
    switch (status) {
      case 'LIVE':          return 'Prezzi live Euronext';
      case 'LOADING':       return 'Caricamento prezzi...';
      case 'REFERENCE':     return 'Dati di riferimento';
      case 'CORS_BLOCKED':  return 'Live N/D (CORS) — dati di riferimento';
      case 'ERROR':         return 'Errore fetch — dati di riferimento';
      default:              return 'Dati di riferimento';
    }
  }

  static statusColor(status: EuronextFetchStatus): string {
    switch (status) {
      case 'LIVE':    return 'var(--accent)';
      case 'LOADING': return 'var(--warning)';
      default:        return 'var(--text-muted)';
    }
  }
}
