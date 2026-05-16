/**
 * MlApiService.ts
 *
 * Client TypeScript per l'API FastAPI Hedge AI (api/app.py).
 * Chiama POST /predict/live con una serie OHLCV e riceve:
 *   - regime + probabilità (BULL/BEAR/HIGH_VOL/SIDEWAYS)
 *   - return_pred, vol_pred, hedge_score
 *   - garch_annualized_vol, persistence, half_life
 *
 * Il risultato alimenta StrategySelectorAI sostituendo lo stub PPO/RL.
 *
 * Strategia di fallback:
 *   Se l'API non è disponibile (timeout 2s) → usa i moduli TS locali (stub).
 *   Questo garantisce che il frontend funzioni anche senza il backend Python.
 */

const ML_API_BASE = import.meta.env.VITE_ML_API_URL ?? 'http://localhost:8000';
const TIMEOUT_MS  = 3000;

// ─── Tipi ─────────────────────────────────────────────────────────────────────

export interface OHLCVBar {
  date:          string;
  open:          number;
  high:          number;
  low:           number;
  close:         number;
  volume?:       number;
  open_interest?: number;
}

export interface MlPrediction {
  // Regime
  regime:            'BULL' | 'BEAR' | 'HIGH_VOL' | 'SIDEWAYS';
  regime_confidence: number;      // 0-1
  proba_BULL:        number;
  proba_BEAR:        number;
  proba_HIGH_VOL:    number;
  proba_SIDEWAYS:    number;
  // Return forward 20gg
  return_pred:       number;      // log return atteso
  return_lower:      number;
  return_upper:      number;
  // Volatilità forward 20gg (annualizzata)
  vol_pred:          number;
  // Hedge score 0-100
  hedge_score:       number;
  // GARCH
  garch_annualized_vol: number;
  garch_persistence:    number;
  garch_half_life:      number;
  // Strategia ottimale predetta
  strategy_recommendation: string;       // es. "COLLAR", "TAIL_HEDGE", ...
  strategy_confidence:     number;       // 0-1
  strategy_scores:         Record<string, number>;  // score 0-100 per ogni strategia
  // Meta
  commodity:    string;
  n_bars_used:  number;
  // Indica se il risultato viene dall'API reale o dal fallback locale
  source: 'API' | 'FALLBACK';
}

// ─── Fetch con timeout ────────────────────────────────────────────────────────

async function fetchWithTimeout(url: string, options: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// ─── Health check ─────────────────────────────────────────────────────────────

let _apiAvailable: boolean | null = null;
let _lastCheck = 0;
const RECHECK_INTERVAL = 30_000; // ricontrolla ogni 30s

export async function checkApiHealth(): Promise<boolean> {
  const now = Date.now();
  if (_apiAvailable !== null && now - _lastCheck < RECHECK_INTERVAL) {
    return _apiAvailable;
  }
  try {
    const res = await fetchWithTimeout(`${ML_API_BASE}/health`, { method: 'GET' });
    _apiAvailable = res.ok;
  } catch {
    _apiAvailable = false;
  }
  _lastCheck = Date.now();
  return _apiAvailable;
}

// ─── Genera serie OHLCV sintetica da spotPrice (GBM semplice) ────────────────
// Usata quando il frontend non ha dati storici reali — l'API ha bisogno di
// almeno 65 barre per calcolare le feature.

function generateSyntheticBars(
  spotPrice:  number,
  annualVol:  number = 0.25,
  nBars:      number = 252,
): OHLCVBar[] {
  const bars: OHLCVBar[] = [];
  const dt     = 1 / 252;
  const drift  = 0.02 * dt;
  const volDay = annualVol * Math.sqrt(dt);

  let price = spotPrice * Math.exp(-nBars * drift); // parti da un livello coerente
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - nBars);

  // LCG deterministico per riproducibilità
  let seed = Math.floor(spotPrice * 1000) % 99991;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) & 0xffffffff;
    return (seed >>> 0) / 0xffffffff;
  };
  const randn = () => {
    const u1 = Math.max(rng(), 1e-10);
    const u2 = rng();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };

  for (let i = 0; i < nBars; i++) {
    const z   = randn();
    const ret = drift - 0.5 * annualVol ** 2 * dt + volDay * z;
    price    *= Math.exp(ret);

    const range  = price * annualVol * Math.sqrt(dt) * 2;
    const high   = price + range * rng();
    const low    = Math.max(price - range * rng(), price * 0.5);
    const open   = low + (high - low) * rng();

    const d = new Date(startDate);
    d.setDate(d.getDate() + i);

    bars.push({
      date:   d.toISOString().split('T')[0],
      open:   parseFloat(open.toFixed(4)),
      high:   parseFloat(high.toFixed(4)),
      low:    parseFloat(low.toFixed(4)),
      close:  parseFloat(price.toFixed(4)),
      volume: Math.floor(10000 + rng() * 90000),
      open_interest: 0,
    });
  }

  return bars;
}

// ─── Fallback locale (basato su regole semplici) ──────────────────────────────

function localFallback(spotPrice: number, annualVol: number): MlPrediction {
  // Stima regime dalla vol (senza ML)
  let regime: MlPrediction['regime'];
  if (annualVol > 0.40)      regime = 'HIGH_VOL';
  else if (annualVol > 0.25) regime = 'SIDEWAYS';
  else                        regime = 'BULL';

  const hedge_score =
    regime === 'HIGH_VOL' ? 80 :
    regime === 'SIDEWAYS' ? 55 : 35;

  // Fallback usa le strategie fine-grained del modello SME
  const strategy_recommendation =
    regime === 'HIGH_VOL'  ? 'PROTECTIVE_PUT' :
    regime === 'SIDEWAYS'  ? 'COVERED_CALL'   : 'COLLAR';

  return {
    regime,
    regime_confidence:    0.60,
    proba_BULL:           regime === 'BULL'     ? 0.55 : 0.15,
    proba_BEAR:           0.10,
    proba_HIGH_VOL:       regime === 'HIGH_VOL' ? 0.60 : 0.20,
    proba_SIDEWAYS:       regime === 'SIDEWAYS' ? 0.55 : 0.20,
    return_pred:          0.0,
    return_lower:         -annualVol * Math.sqrt(20 / 252),
    return_upper:          annualVol * Math.sqrt(20 / 252),
    vol_pred:             annualVol,
    hedge_score,
    garch_annualized_vol:    annualVol,
    garch_persistence:       0.94,
    garch_half_life:         12,
    strategy_recommendation,
    strategy_confidence:     0.50,
    strategy_scores:         {},
    commodity:               'UNKNOWN',
    n_bars_used:             0,
    source:                  'FALLBACK',
  };
}

// ─── Main export ─────────────────────────────────────────────────────────────

export class MlApiService {
  /**
   * Richiede una predizione all'API ML.
   *
   * @param commodity  - nome della commodity (per label nel response)
   * @param spotPrice  - prezzo spot corrente
   * @param annualVol  - volatilità annualizzata (da GARCH TS locale, usata per GBM fallback)
   * @param bars       - serie OHLCV storica reale (opzionale — se assente genera serie sintetica)
   */
  static async predict(
    commodity:  string,
    spotPrice:  number,
    annualVol:  number,
    bars?:      OHLCVBar[],
  ): Promise<MlPrediction> {
    const available = await checkApiHealth();
    if (!available) {
      console.warn('[MlApiService] API non disponibile — uso fallback locale');
      return localFallback(spotPrice, annualVol);
    }

    const payload = {
      commodity,
      bars: bars ?? generateSyntheticBars(spotPrice, annualVol, 300),
    };

    try {
      const res = await fetchWithTimeout(`${ML_API_BASE}/predict/live`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.text();
        console.error(`[MlApiService] API error ${res.status}: ${err}`);
        return localFallback(spotPrice, annualVol);
      }

      const data = await res.json();
      return { ...data, source: 'API' } as MlPrediction;

    } catch (err) {
      console.warn('[MlApiService] fetch fallito — uso fallback locale', err);
      _apiAvailable = false; // invalida cache health
      return localFallback(spotPrice, annualVol);
    }
  }
}
