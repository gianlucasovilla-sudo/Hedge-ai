/**
 * OptionPricingModule
 *
 * Prezzatura di opzioni europee con:
 *   1. Black-Scholes-Merton (BSM) — base
 *   2. Heston (volatilità stocastica) — per catturare volatility smile
 *
 * Calcola anche i Greeks per entrambi i modelli.
 */

// ─── Distribuzione Normale ────────────────────────────────────────────────────

/** CDF normale standard con approssimazione polinomiale di Hart (errore < 7.5e-8) */
export function normalCDF(x: number): number {
  const a1 =  0.254829592;
  const a2 = -0.284496736;
  const a3 =  1.421413741;
  const a4 = -1.453152027;
  const a5 =  1.061405429;
  const p  =  0.3275911;
  const sign = x < 0 ? -1 : 1;
  const t = 1 / (1 + p * Math.abs(x) / Math.SQRT2);
  const poly = t * (a1 + t * (a2 + t * (a3 + t * (a4 + t * a5))));
  return 0.5 * (1 + sign * (1 - poly * Math.exp(-(x ** 2) / 2)));
}

/** PDF normale standard */
export function normalPDF(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

// ─── Tipi ─────────────────────────────────────────────────────────────────────

export type OptionType = 'CALL' | 'PUT';

export interface BSMInputs {
  S: number;       // prezzo spot
  K: number;       // strike
  T: number;       // tempo a scadenza (anni)
  r: number;       // tasso risk-free (es. 0.035 = 3.5%)
  sigma: number;   // volatilità (annualizzata, es. 0.25 = 25%)
  q?: number;      // dividend yield / cost of carry (default 0)
  optionType: OptionType;
}

export interface Greeks {
  delta: number;   // ∂V/∂S
  gamma: number;   // ∂²V/∂S²
  theta: number;   // ∂V/∂t (per giorno)
  vega: number;    // ∂V/∂σ (per punto % vol)
  rho: number;     // ∂V/∂r (per punto % rate)
}

export interface OptionPrice {
  price: number;
  greeks: Greeks;
  d1: number;
  d2: number;
  intrinsicValue: number;
  timeValue: number;
  impliedVol?: number;
  model: 'BSM' | 'HESTON';
}

export interface HestonParams {
  v0: number;      // varianza iniziale (σ₀² )
  kappa: number;   // mean-reversion speed
  theta: number;   // long-run variance
  sigma: number;   // vol-of-vol
  rho: number;     // correlazione spot-vol
}

// ─── Black-Scholes-Merton ─────────────────────────────────────────────────────

export class BSMModel {
  static price(inputs: BSMInputs): OptionPrice {
    const { S, K, T, r, sigma, optionType, q = 0 } = inputs;

    if (T <= 0) {
      const intrinsic = optionType === 'CALL' ? Math.max(S - K, 0) : Math.max(K - S, 0);
      return {
        price: intrinsic, intrinsicValue: intrinsic, timeValue: 0,
        d1: 0, d2: 0, model: 'BSM',
        greeks: { delta: optionType === 'CALL' ? (S > K ? 1 : 0) : (S < K ? -1 : 0), gamma: 0, theta: 0, vega: 0, rho: 0 },
      };
    }

    const sqrtT = Math.sqrt(T);
    const d1 = (Math.log(S / K) + (r - q + 0.5 * sigma ** 2) * T) / (sigma * sqrtT);
    const d2 = d1 - sigma * sqrtT;

    const Nd1  = normalCDF(d1);
    const Nd2  = normalCDF(d2);
    const Nnd1 = normalCDF(-d1);
    const Nnd2 = normalCDF(-d2);
    const nd1  = normalPDF(d1);

    const discS = S * Math.exp(-q * T);
    const discK = K * Math.exp(-r * T);

    let price: number;
    let delta: number;
    let rho: number;

    if (optionType === 'CALL') {
      price = discS * Nd1 - discK * Nd2;
      delta = Math.exp(-q * T) * Nd1;
      rho   = K * T * Math.exp(-r * T) * Nd2 / 100;
    } else {
      price = discK * Nnd2 - discS * Nnd1;
      delta = -Math.exp(-q * T) * Nnd1;
      rho   = -K * T * Math.exp(-r * T) * Nnd2 / 100;
    }

    const gamma = nd1 * Math.exp(-q * T) / (S * sigma * sqrtT);
    const vega  = discS * nd1 * sqrtT / 100;  // per 1% variazione vol

    // Theta per giorno (diviso 365)
    const thetaBase = -(discS * nd1 * sigma) / (2 * sqrtT);
    const thetaRate = optionType === 'CALL'
      ? thetaBase - r * discK * Nd2  + q * discS * Nd1
      : thetaBase + r * discK * Nnd2 - q * discS * Nnd1;
    const theta = thetaRate / 365;

    const intrinsicValue = Math.max(0, optionType === 'CALL' ? S - K : K - S);
    const timeValue      = Math.max(0, price - intrinsicValue);

    return { price, greeks: { delta, gamma, theta, vega, rho }, d1, d2, intrinsicValue, timeValue, model: 'BSM' };
  }

  /** Calcola la volatilità implicita con metodo di Newton-Raphson */
  static impliedVol(
    marketPrice: number,
    inputs: Omit<BSMInputs, 'sigma'>,
    maxIter = 100,
    tolerance = 1e-6,
  ): number | null {
    let sigma = 0.25; // stima iniziale
    for (let i = 0; i < maxIter; i++) {
      const result = BSMModel.price({ ...inputs, sigma });
      const diff   = result.price - marketPrice;
      if (Math.abs(diff) < tolerance) return sigma;
      const vega = result.greeks.vega * 100; // vega per unità vol
      if (Math.abs(vega) < 1e-10) break;
      sigma -= diff / vega;
      if (sigma <= 0 || sigma > 10) break;
    }
    return null;
  }

  /** Prezzo di un portafoglio di opzioni (per collar) */
  static portfolioPrice(legs: BSMInputs[]): number {
    return legs.reduce((sum, leg) => {
      const sign = leg.optionType === 'CALL' ? 1 : 1; // gestito fuori
      return sum + sign * BSMModel.price(leg).price;
    }, 0);
  }
}

// ─── Modello di Heston (Monte Carlo approssimato) ─────────────────────────────
/**
 * Il modello di Heston descrive il processo del sottostante con volatilità stocastica:
 *   dS = (r - q)·S·dt + √v·S·dW₁
 *   dv = κ·(θ - v)·dt + σ_v·√v·dW₂
 *   Corr(dW₁, dW₂) = ρ
 *
 * Usiamo simulazione Monte Carlo con schema Euler-Milstein.
 * Per produzione usare la soluzione analitica tramite trasformata di Fourier.
 */
export class HestonModel {
  /**
   * Prezza un'opzione europea con Monte Carlo Heston.
   * nPaths=1000 per velocità in browser; aumentare per maggior precisione.
   */
  static price(
    inputs: BSMInputs,
    heston: HestonParams,
    nPaths = 1000,
    nSteps = 100,
    seed = 12345,
  ): OptionPrice {
    const { S, K, T, r, q = 0, optionType } = inputs;
    const { v0, kappa, theta, sigma: sigmaV, rho } = heston;

    const dt     = T / nSteps;
    const sqrtDt = Math.sqrt(dt);
    let rngState = seed;

    const lcg = () => {
      rngState = (rngState * 1664525 + 1013904223) & 0xffffffff;
      return (rngState >>> 0) / 0xffffffff;
    };
    const randn = () => {
      const u1 = Math.max(lcg(), 1e-10);
      const u2 = lcg();
      return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    };

    let sumPayoff = 0;
    let sumPayoff2 = 0;

    for (let p = 0; p < nPaths; p++) {
      let s = S;
      let v = v0;

      for (let step = 0; step < nSteps; step++) {
        const z1 = randn();
        const z2 = randn();
        const w1 = z1;
        const w2 = rho * z1 + Math.sqrt(1 - rho ** 2) * z2;

        // Milstein scheme per la varianza (garantisce v > 0)
        const vPlus = Math.max(v, 0);
        const sqrtV = Math.sqrt(vPlus);
        v += kappa * (theta - vPlus) * dt + sigmaV * sqrtV * w2 * sqrtDt
           + 0.25 * sigmaV ** 2 * dt * (w2 ** 2 - 1);
        v  = Math.max(v, 0); // Full truncation

        s *= Math.exp((r - q - 0.5 * vPlus) * dt + sqrtV * w1 * sqrtDt);
      }

      const payoff = optionType === 'CALL' ? Math.max(s - K, 0) : Math.max(K - s, 0);
      sumPayoff  += payoff;
      sumPayoff2 += payoff ** 2;
    }

    const price = Math.exp(-r * T) * sumPayoff / nPaths;

    // Stima BSM per greeks (Heston greeks via bump-and-reprice è costoso)
    const bsmVol     = Math.sqrt(v0);
    const bsmResult  = BSMModel.price({ ...inputs, sigma: bsmVol });

    const intrinsicValue = Math.max(0, optionType === 'CALL' ? S - K : K - S);
    const timeValue      = Math.max(0, price - intrinsicValue);

    return {
      price,
      greeks: bsmResult.greeks, // approssimazione greeks con BSM-vol equivalente
      d1: bsmResult.d1,
      d2: bsmResult.d2,
      intrinsicValue,
      timeValue,
      model: 'HESTON',
    };
  }

  /**
   * Costruisce la volatility surface (smile) per diversi strike e scadenze.
   * Mostra come Heston cattura lo smile rispetto a BSM con vol piatta.
   */
  static buildVolSmile(
    S: number,
    strikes: number[],
    T: number,
    r: number,
    heston: HestonParams,
    nPaths = 800,
  ): Array<{ strike: number; hestonIV: number; bsmIV: number; delta: number }> {
    return strikes.map((K) => {
      const hestonP = HestonModel.price(
        { S, K, T, r, sigma: Math.sqrt(heston.v0), optionType: 'CALL' },
        heston,
        nPaths,
      );

      const iv = BSMModel.impliedVol(hestonP.price, { S, K, T, r, optionType: 'CALL' }) ?? Math.sqrt(heston.v0);
      const bsmResult = BSMModel.price({ S, K, T, r, sigma: Math.sqrt(heston.v0), optionType: 'CALL' });

      return {
        strike: K,
        hestonIV: iv,
        bsmIV: Math.sqrt(heston.v0),
        delta: bsmResult.greeks.delta,
      };
    });
  }
}

// ─── Parametri Heston calibrati per commodity tipiche ────────────────────────

export const HESTON_PARAMS_COMMODITY: HestonParams = {
  v0:    0.04,    // vol iniziale 20%
  kappa: 2.0,     // mean reversion speed moderato
  theta: 0.06,    // long-run variance (vol ~24%)
  sigma: 0.30,    // vol-of-vol (smile pronunciato commodity)
  rho:  -0.60,    // correlazione negativa (leverage effect)
};

export const HESTON_PARAMS_EQUITY: HestonParams = {
  v0:    0.04,
  kappa: 1.5,
  theta: 0.04,
  sigma: 0.25,
  rho:  -0.70,
};

/** Seleziona parametri Heston appropriati per categoria asset */
export function hestonParamsForAsset(category: string): HestonParams {
  switch (category) {
    case 'ENERGY':
    case 'AGRICULTURE':
    case 'METALS':      return HESTON_PARAMS_COMMODITY;
    case 'FX':          return { ...HESTON_PARAMS_EQUITY, rho: -0.20, sigma: 0.15 };
    case 'RATES':       return { ...HESTON_PARAMS_EQUITY, rho: 0.10 };
    default:            return HESTON_PARAMS_COMMODITY;
  }
}
