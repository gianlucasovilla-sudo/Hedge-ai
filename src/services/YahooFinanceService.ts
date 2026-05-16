import { DerivativeInstrument, DerivativeQuote } from '../types';

const YAHOO_API = 'https://query1.finance.yahoo.com/v7/finance/quote';

export type YahooFetchStatus = 'IDLE' | 'LOADING' | 'LIVE' | 'CORS_BLOCKED' | 'REFERENCE' | 'ERROR';

export interface YahooSeries {
  symbol: string;
  nameIt: string;
  exchange: string;
  segment: string;
  contractSize: number;
  currency: string;
  tickerCode: string;
}

export interface YahooPriceResult {
  series: YahooSeries;
  price: number;
  bid?: number;
  ask?: number;
  change?: number;
  changePct?: number;
  volume?: number;
  quality: 'LIVE' | 'REFERENCE';
}

// ─── Catalogo commodity futures Yahoo Finance ────────────────────────────────
export const YAHOO_COMMODITY_SERIES: YahooSeries[] = [
  // ── Energy ──────────────────────────────────────────────────────────────────
  { symbol: 'CL=F',  nameIt: 'Petrolio WTI',      exchange: 'NYMEX', segment: 'ENERGY',  contractSize: 1000,  currency: 'USD', tickerCode: 'CL' },
  { symbol: 'BZ=F',  nameIt: 'Petrolio Brent',     exchange: 'ICE',   segment: 'ENERGY',  contractSize: 1000,  currency: 'USD', tickerCode: 'BB' },
  { symbol: 'NG=F',  nameIt: 'Gas Naturale',       exchange: 'NYMEX', segment: 'ENERGY',  contractSize: 10000, currency: 'USD', tickerCode: 'NG' },
  { symbol: 'HO=F',  nameIt: 'Gasolio (HO)',       exchange: 'NYMEX', segment: 'ENERGY',  contractSize: 42000, currency: 'USD', tickerCode: 'HO' },
  { symbol: 'RB=F',  nameIt: 'Benzina RBOB',       exchange: 'NYMEX', segment: 'ENERGY',  contractSize: 42000, currency: 'USD', tickerCode: 'RB' },
  // ── Metals ──────────────────────────────────────────────────────────────────
  { symbol: 'GC=F',  nameIt: 'Oro',                exchange: 'COMEX', segment: 'METALS',  contractSize: 100,   currency: 'USD', tickerCode: 'GC' },
  { symbol: 'SI=F',  nameIt: 'Argento',            exchange: 'COMEX', segment: 'METALS',  contractSize: 5000,  currency: 'USD', tickerCode: 'SI' },
  { symbol: 'HG=F',  nameIt: 'Rame',               exchange: 'COMEX', segment: 'METALS',  contractSize: 25000, currency: 'USD', tickerCode: 'HG' },
  { symbol: 'PL=F',  nameIt: 'Platino',            exchange: 'NYMEX', segment: 'METALS',  contractSize: 50,    currency: 'USD', tickerCode: 'PL' },
  { symbol: 'PA=F',  nameIt: 'Palladio',           exchange: 'NYMEX', segment: 'METALS',  contractSize: 100,   currency: 'USD', tickerCode: 'PA' },
  // ── Grains / CBOT ───────────────────────────────────────────────────────────
  { symbol: 'ZC=F',  nameIt: 'Mais (CBOT)',        exchange: 'CBOT',  segment: 'GRAIN',   contractSize: 127,   currency: 'USD', tickerCode: 'ZC' },
  { symbol: 'ZW=F',  nameIt: 'Grano (CBOT)',       exchange: 'CBOT',  segment: 'GRAIN',   contractSize: 136,   currency: 'USD', tickerCode: 'ZW' },
  { symbol: 'ZO=F',  nameIt: 'Avena',              exchange: 'CBOT',  segment: 'GRAIN',   contractSize: 86,    currency: 'USD', tickerCode: 'ZO' },
  // ── Oilseeds / CBOT ─────────────────────────────────────────────────────────
  { symbol: 'ZS=F',  nameIt: 'Soia',               exchange: 'CBOT',  segment: 'OILSEED', contractSize: 136,   currency: 'USD', tickerCode: 'ZS' },
  { symbol: 'ZL=F',  nameIt: 'Olio di Soia',       exchange: 'CBOT',  segment: 'OILSEED', contractSize: 27,    currency: 'USD', tickerCode: 'ZL' },
  { symbol: 'ZM=F',  nameIt: 'Farina di Soia',     exchange: 'CBOT',  segment: 'OILSEED', contractSize: 91,    currency: 'USD', tickerCode: 'ZM' },
  // ── Softs / ICE ─────────────────────────────────────────────────────────────
  { symbol: 'KC=F',  nameIt: 'Caffè Arabica',      exchange: 'ICE',   segment: 'SOFTS',   contractSize: 17,    currency: 'USD', tickerCode: 'KC' },
  { symbol: 'CC=F',  nameIt: 'Cacao',              exchange: 'ICE',   segment: 'SOFTS',   contractSize: 10,    currency: 'USD', tickerCode: 'CC' },
  { symbol: 'CT=F',  nameIt: 'Cotone',             exchange: 'ICE',   segment: 'SOFTS',   contractSize: 23,    currency: 'USD', tickerCode: 'CT' },
  { symbol: 'SB=F',  nameIt: 'Zucchero #11',       exchange: 'ICE',   segment: 'SOFTS',   contractSize: 112,   currency: 'USD', tickerCode: 'SBY' },
  { symbol: 'OJ=F',  nameIt: "Succo d'Arancia",    exchange: 'ICE',   segment: 'SOFTS',   contractSize: 15,    currency: 'USD', tickerCode: 'OJY' },
  // ── Livestock / CME ─────────────────────────────────────────────────────────
  { symbol: 'LE=F',  nameIt: 'Bovini Vivi',        exchange: 'CME',   segment: 'SOFTS',   contractSize: 40,    currency: 'USD', tickerCode: 'LE' },
  { symbol: 'HE=F',  nameIt: 'Suini Magri',        exchange: 'CME',   segment: 'SOFTS',   contractSize: 40,    currency: 'USD', tickerCode: 'HE' },
];

// ─── Prezzi di riferimento fallback ──────────────────────────────────────────
const REFERENCE_PRICES: Record<string, number> = {
  'CL=F': 68.35,  'BZ=F': 72.15,  'NG=F': 2.14,   'HO=F': 2.14,   'RB=F': 2.19,
  'GC=F': 3096.5, 'SI=F': 32.38,  'HG=F': 4.49,   'PL=F': 998.0,  'PA=F': 1020.0,
  'ZC=F': 453.5,  'ZW=F': 538.0,  'ZO=F': 340.0,
  'ZS=F': 1002.75,'ZL=F': 45.80,  'ZM=F': 295.0,
  'KC=F': 331.75, 'CC=F': 8480.0, 'CT=F': 68.20,  'SB=F': 19.40,  'OJ=F': 263.5,
  'LE=F': 197.5,  'HE=F': 96.5,
};

// ─── Scadenze trimestrali ────────────────────────────────────────────────────
const QUARTERLY_EXPIRIES = ['2026-06-30', '2026-09-30', '2026-12-31'];
const MONTH_CODE: Record<string, string> = {
  '01':'F','02':'G','03':'H','04':'J','05':'K','06':'M',
  '07':'N','08':'Q','09':'U','10':'V','11':'X','12':'Z',
};

function expiryCode(d: string): string {
  return `${MONTH_CODE[d.slice(5, 7)] ?? 'M'}${d.slice(2, 4)}`;
}

function roundStrike(price: number, factor: number): number {
  const raw = price * factor;
  if (raw > 100000) return Math.round(raw / 1000) * 1000;
  if (raw > 10000)  return Math.round(raw / 500) * 500;
  if (raw > 1000)   return Math.round(raw / 50) * 50;
  if (raw > 100)    return Math.round(raw / 5) * 5;
  if (raw > 10)     return Math.round(raw);
  return Math.round(raw * 100) / 100;
}

// ─── Costruisce instruments + quotes dai prezzi Yahoo Finance ────────────────
function buildFromPrices(prices: YahooPriceResult[]): {
  instruments: DerivativeInstrument[];
  quotes: Record<string, DerivativeQuote>;
} {
  const now = new Date().toISOString();
  const instruments: DerivativeInstrument[] = [];
  const quotes: Record<string, DerivativeQuote> = {};

  for (const r of prices) {
    const { series, price, bid, ask, change, changePct, volume, quality } = r;
    const dq: DerivativeQuote['dataQuality'] = quality === 'LIVE' ? 'DELAYED' : 'REFERENCE';
    const spread = price * 0.002;

    // 3 futures trimestrali
    for (const expiry of QUARTERLY_EXPIRIES) {
      const code = expiryCode(expiry);
      const id = `YF-${series.tickerCode}-${code}`;
      const ticker = `YF${series.tickerCode}${code}`;
      instruments.push({
        id, ticker,
        underlying: series.nameIt,
        type: 'FUTURE',
        expiry,
        contractSize: series.contractSize,
        currency: series.currency,
        exchange: series.exchange,
        segment: series.segment,
        isActive: true, lastUpdate: now,
      });
      quotes[id] = {
        instrumentId: id,
        bid: bid ?? parseFloat((price - spread).toFixed(4)),
        ask: ask ?? parseFloat((price + spread).toFixed(4)),
        last: price,
        change,
        changePct,
        volume,
        timestamp: now,
        dataQuality: dq,
      };
    }

    // PUT −10% e CALL +10% sul front month
    const fc = expiryCode(QUARTERLY_EXPIRIES[0]);
    const putStrike = roundStrike(price, 0.90);
    const callStrike = roundStrike(price, 1.10);
    const putPremium = parseFloat((price * 0.035).toFixed(4));
    const callPremium = parseFloat((price * 0.025).toFixed(4));

    const putId = `YF-${series.tickerCode}-PUT-${fc}`;
    instruments.push({
      id: putId, ticker: `YF${series.tickerCode}P${fc}`,
      underlying: series.nameIt, type: 'OPTION', optionType: 'PUT', strike: putStrike,
      expiry: QUARTERLY_EXPIRIES[0], contractSize: series.contractSize,
      currency: series.currency, exchange: series.exchange, segment: series.segment,
      isActive: true, lastUpdate: now,
    });
    quotes[putId] = {
      instrumentId: putId,
      bid: parseFloat((putPremium * 0.95).toFixed(4)),
      ask: parseFloat((putPremium * 1.05).toFixed(4)),
      last: putPremium, timestamp: now, dataQuality: dq,
    };

    const callId = `YF-${series.tickerCode}-CALL-${fc}`;
    instruments.push({
      id: callId, ticker: `YF${series.tickerCode}C${fc}`,
      underlying: series.nameIt, type: 'OPTION', optionType: 'CALL', strike: callStrike,
      expiry: QUARTERLY_EXPIRIES[0], contractSize: series.contractSize,
      currency: series.currency, exchange: series.exchange, segment: series.segment,
      isActive: true, lastUpdate: now,
    });
    quotes[callId] = {
      instrumentId: callId,
      bid: parseFloat((callPremium * 0.92).toFixed(4)),
      ask: parseFloat((callPremium * 1.08).toFixed(4)),
      last: callPremium, timestamp: now, dataQuality: dq,
    };
  }

  return { instruments, quotes };
}

// ─── Service pubblico ─────────────────────────────────────────────────────────
export const YahooFinanceService = {

  getFallbackPrices(): YahooPriceResult[] {
    return YAHOO_COMMODITY_SERIES.map((series) => ({
      series,
      price: REFERENCE_PRICES[series.symbol] ?? 100,
      quality: 'REFERENCE' as const,
    }));
  },

  async fetchAllPrices(): Promise<{ results: YahooPriceResult[]; status: YahooFetchStatus }> {
    const symbols = YAHOO_COMMODITY_SERIES.map((s) => s.symbol).join(',');
    const url = `${YAHOO_API}?symbols=${encodeURIComponent(symbols)}&fields=regularMarketPrice,bid,ask,regularMarketChange,regularMarketChangePercent,regularMarketVolume,currency`;

    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(7000) });

      if (!res.ok) {
        return { results: this.getFallbackPrices(), status: 'ERROR' };
      }

      const data = await res.json() as {
        quoteResponse: {
          result: Array<{
            symbol: string;
            regularMarketPrice?: number;
            bid?: number;
            ask?: number;
            regularMarketChange?: number;
            regularMarketChangePercent?: number;
            regularMarketVolume?: number;
          }>;
          error: unknown;
        };
      };

      const rawResults = data.quoteResponse?.result ?? [];
      if (rawResults.length === 0) {
        return { results: this.getFallbackPrices(), status: 'REFERENCE' };
      }

      // Mappa symbol → dati Yahoo
      const bySymbol = new Map(rawResults.map((r) => [r.symbol, r]));

      const results: YahooPriceResult[] = YAHOO_COMMODITY_SERIES.map((series) => {
        const raw = bySymbol.get(series.symbol);
        const price = raw?.regularMarketPrice ?? REFERENCE_PRICES[series.symbol] ?? 100;
        return {
          series,
          price,
          bid: raw?.bid,
          ask: raw?.ask,
          change: raw?.regularMarketChange,
          changePct: raw?.regularMarketChangePercent,
          volume: raw?.regularMarketVolume,
          quality: raw?.regularMarketPrice != null ? 'LIVE' : 'REFERENCE',
        };
      });

      const liveCount = results.filter((r) => r.quality === 'LIVE').length;
      return { results, status: liveCount > 0 ? 'LIVE' : 'REFERENCE' };

    } catch (err: unknown) {
      // CORS o network error → fallback silenzioso
      const isCors =
        err instanceof TypeError &&
        (err.message.includes('Failed to fetch') || err.message.includes('NetworkError'));

      return {
        results: this.getFallbackPrices(),
        status: isCors ? 'CORS_BLOCKED' : 'ERROR',
      };
    }
  },

  buildInstruments(prices: YahooPriceResult[]): {
    instruments: DerivativeInstrument[];
    quotes: Record<string, DerivativeQuote>;
  } {
    return buildFromPrices(prices);
  },
};
