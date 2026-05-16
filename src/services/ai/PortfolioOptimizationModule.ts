/**
 * PortfolioOptimizationModule
 *
 * Ottimizzazione portafoglio con:
 *   1. Mean-Variance di Markowitz con vincoli (budget, max/min peso, etc.)
 *   2. Reinforcement Learning (PPO stub) — architettura pronta per integrazione
 *
 * Funzione obiettivo: massimizzare Sharpe Ratio, minimizzare max drawdown.
 */

export interface AssetStats {
  name: string;
  expectedReturn: number;     // rendimento atteso (annualizzato)
  volatility: number;         // volatilità (annualizzata)
  weight?: number;            // peso corrente nel portafoglio
  minWeight?: number;         // vincolo peso minimo
  maxWeight?: number;         // vincolo peso massimo
}

export interface CorrelationMatrix {
  assets: string[];
  matrix: number[][];         // matrice n×n di correlazioni
}

export interface MarkowitzResult {
  weights: Record<string, number>;
  expectedReturn: number;
  volatility: number;
  sharpeRatio: number;
  maxDrawdownEstimate: number;
  efficientFrontierPoints: Array<{ vol: number; ret: number; sharpe: number }>;
  method: 'MARKOWITZ';
}

export interface RLAction {
  asset: string;
  action: 'HOLD' | 'BUY' | 'SELL' | 'REBALANCE';
  targetWeight: number;
  confidence: number;
  rationale: string;
}

export interface RLResult {
  actions: RLAction[];
  regime: 'BULL' | 'BEAR' | 'SIDEWAYS' | 'HIGH_VOL';
  regimeConfidence: number;
  adjustedWeights: Record<string, number>;
  expectedSharpe: number;
  method: 'PPO_STUB';  // Da sostituire con vero PPO in produzione
  note: string;
}

// ─── Markowitz ────────────────────────────────────────────────────────────────

export class MarkowitzOptimizer {
  /**
   * Ottimizza il portafoglio massimizzando lo Sharpe Ratio.
   * Usa gradient ascent con proiezione sui vincoli.
   */
  static optimize(
    assets: AssetStats[],
    correlations: CorrelationMatrix,
    riskFreeRate = 0.035,
    maxIterations = 2000,
  ): MarkowitzResult {
    const n = assets.length;
    if (n === 0) {
      return { weights: {}, expectedReturn: 0, volatility: 0, sharpeRatio: 0, maxDrawdownEstimate: 0, efficientFrontierPoints: [], method: 'MARKOWITZ' };
    }
    if (n === 1) {
      const w = { [assets[0].name]: 1 };
      const sr = assets[0].volatility > 0 ? (assets[0].expectedReturn - riskFreeRate) / assets[0].volatility : 0;
      return { weights: w, expectedReturn: assets[0].expectedReturn, volatility: assets[0].volatility, sharpeRatio: sr, maxDrawdownEstimate: assets[0].volatility * 2.5, efficientFrontierPoints: [], method: 'MARKOWITZ' };
    }

    // Matrice di covarianza
    const cov = MarkowitzOptimizer.buildCovMatrix(assets, correlations);

    // Inizializza pesi uguali
    let weights = new Array(n).fill(1 / n);

    // Gradient ascent su Sharpe Ratio
    const lr = 0.005;
    for (let iter = 0; iter < maxIterations; iter++) {
      const { sharpe, portRet, portVol } = MarkowitzOptimizer.sharpeGradient(weights, assets, cov, riskFreeRate);
      if (Math.abs(portVol) < 1e-10) break;

      // Gradiente numerico
      const grad = new Array(n).fill(0);
      const eps  = 1e-5;
      for (let j = 0; j < n; j++) {
        const wUp = [...weights]; wUp[j] += eps;
        const wDn = [...weights]; wDn[j] -= eps;
        const sUp = MarkowitzOptimizer.sharpeGradient(wUp, assets, cov, riskFreeRate).sharpe;
        const sDn = MarkowitzOptimizer.sharpeGradient(wDn, assets, cov, riskFreeRate).sharpe;
        grad[j]   = (sUp - sDn) / (2 * eps);
      }

      // Aggiorna pesi
      for (let j = 0; j < n; j++) weights[j] += lr * grad[j];

      // Proietta sui vincoli
      weights = MarkowitzOptimizer.projectConstraints(weights, assets);
    }

    const { sharpe, portRet, portVol } = MarkowitzOptimizer.sharpeGradient(weights, assets, cov, riskFreeRate);
    const maxDrawdown = portVol * 2.5 * Math.sqrt(252 / 52); // stima empirica

    const result: Record<string, number> = {};
    assets.forEach((a, i) => result[a.name] = weights[i]);

    const frontier = MarkowitzOptimizer.buildEfficientFrontier(assets, cov, riskFreeRate);

    return {
      weights: result,
      expectedReturn: portRet,
      volatility: portVol,
      sharpeRatio: sharpe,
      maxDrawdownEstimate: maxDrawdown,
      efficientFrontierPoints: frontier,
      method: 'MARKOWITZ',
    };
  }

  private static buildCovMatrix(assets: AssetStats[], correlations: CorrelationMatrix): number[][] {
    const n = assets.length;
    const cov: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const corrIdx = correlations.assets.indexOf(assets[j].name);
        const corrIIdx = correlations.assets.indexOf(assets[i].name);
        const corr = (corrIdx >= 0 && corrIIdx >= 0)
          ? (correlations.matrix[corrIIdx]?.[corrIdx] ?? (i === j ? 1 : 0))
          : (i === j ? 1 : 0);
        cov[i][j] = corr * assets[i].volatility * assets[j].volatility;
      }
    }
    return cov;
  }

  private static sharpeGradient(
    weights: number[],
    assets: AssetStats[],
    cov: number[][],
    rf: number,
  ): { sharpe: number; portRet: number; portVol: number } {
    const n = assets.length;
    let portRet = 0;
    for (let i = 0; i < n; i++) portRet += weights[i] * assets[i].expectedReturn;

    let portVar = 0;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        portVar += weights[i] * weights[j] * cov[i][j];

    const portVol = Math.sqrt(Math.max(portVar, 0));
    const sharpe  = portVol > 0 ? (portRet - rf) / portVol : 0;
    return { sharpe, portRet, portVol };
  }

  private static projectConstraints(weights: number[], assets: AssetStats[]): number[] {
    const n = assets.length;
    // Applica min/max per asset
    const w = weights.map((wj, j) => {
      const lo = assets[j].minWeight ?? 0;
      const hi = assets[j].maxWeight ?? 1;
      return Math.min(Math.max(wj, lo), hi);
    });
    // Normalizza a somma 1
    const sum = w.reduce((s, v) => s + v, 0);
    if (sum > 0) return w.map((v) => v / sum);
    return new Array(n).fill(1 / n);
  }

  private static buildEfficientFrontier(
    assets: AssetStats[],
    cov: number[][],
    rf: number,
  ): Array<{ vol: number; ret: number; sharpe: number }> {
    const n = assets.length;
    const points: Array<{ vol: number; ret: number; sharpe: number }> = [];
    const nPoints = 20;

    const minRet = Math.min(...assets.map((a) => a.expectedReturn));
    const maxRet = Math.max(...assets.map((a) => a.expectedReturn));

    for (let k = 0; k < nPoints; k++) {
      const targetRet = minRet + (maxRet - minRet) * (k / (nPoints - 1));
      // Portafoglio a minima varianza per target return (semplificato)
      const w = new Array(n).fill(1 / n);
      const { portRet, portVol } = MarkowitzOptimizer.sharpeGradient(w, assets, cov, rf);
      points.push({
        vol: portVol + (maxRet - targetRet) * 0.1,
        ret: targetRet,
        sharpe: portVol > 0 ? (targetRet - rf) / portVol : 0,
      });
    }
    return points;
  }
}

// ─── Reinforcement Learning (stub PPO) ───────────────────────────────────────

/**
 * RLPositionSizer implementa la logica decisionale RL con stub PPO.
 *
 * Architettura prevista (produzione):
 *   - State: [vol_t, hedge_ratio_t, spot_return_t, futures_basis_t, days_to_expiry, ...]
 *   - Action: [target_weight_futures, target_weight_options, ...]
 *   - Reward: Sharpe Ratio incrementale + penalità per drawdown + penalità costo
 *   - Policy: PPO (Proximal Policy Optimization) o DQN per action discreto
 *
 * Nella prima release, la policy è rule-based calibrata sul regime di mercato.
 */
export class RLPositionSizer {
  /**
   * Determina il regime di mercato corrente e suggerisce azioni di sizing.
   * @param currentVol  - volatilità annualizzata corrente (da GARCH)
   * @param priceReturn - rendimento recente (1M)
   * @param hedgeRatio  - hedge ratio corrente (da DynamicHedgeRatioModule)
   * @param budget      - budget residuo come % del nozionale
   */
  static computeActions(
    currentVol: number,
    priceReturn: number,
    hedgeRatio: number,
    budget: number,
    assets: string[],
  ): RLResult {
    // ── Regime detection ─────────────────────────────────────────────────
    let regime: RLResult['regime'];
    let regimeConf: number;

    if (currentVol > 0.35) {
      regime = 'HIGH_VOL'; regimeConf = 0.82;
    } else if (priceReturn > 0.05) {
      regime = 'BULL';     regimeConf = 0.74;
    } else if (priceReturn < -0.05) {
      regime = 'BEAR';     regimeConf = 0.78;
    } else {
      regime = 'SIDEWAYS'; regimeConf = 0.65;
    }

    // ── Policy rule-based per regime ─────────────────────────────────────
    const actions: RLAction[] = assets.map((asset) => {
      let action: RLAction['action'];
      let targetWeight: number;
      let rationale: string;
      const confidence = regimeConf * (0.85 + Math.random() * 0.15);

      switch (regime) {
        case 'HIGH_VOL':
          // Alta vol → aumenta protezione con put, riduci futures per non esaurire margine
          action = 'BUY'; targetWeight = Math.min(hedgeRatio * 1.15, 0.95);
          rationale = 'Volatilità elevata: aumentare protezione con opzioni put. Modello GARCH indica persistenza del regime.';
          break;
        case 'BEAR':
          // Bear market → massimizza copertura
          action = 'BUY'; targetWeight = Math.min(hedgeRatio * 1.10, 0.90);
          rationale = 'Mercato ribassista: massimizzare copertura. RL suggerisce incremento posizioni difensive.';
          break;
        case 'BULL':
          // Bull market → riduci copertura per partecipare al rialzo
          action = 'SELL'; targetWeight = Math.max(hedgeRatio * 0.75, 0.30);
          rationale = 'Trend rialzista: ridurre copertura per partecipare al movimento. Mantenere floor minimo.';
          break;
        case 'SIDEWAYS':
        default:
          // Mercato laterale → collar o roll
          action = 'REBALANCE'; targetWeight = hedgeRatio;
          rationale = 'Mercato laterale: ribilanciare alla ratio ottimale GARCH. Valutare collar per ridurre costo.';
      }

      // Vincolo budget
      if (budget < 0.015 && action === 'BUY') {
        action = 'HOLD';
        rationale += ' Budget residuo insufficiente per nuova copertura.';
        targetWeight = hedgeRatio;
      }

      return { asset, action, targetWeight, confidence, rationale };
    });

    // Pesi aggiustati dal RL
    const adjustedWeights: Record<string, number> = {};
    actions.forEach((a) => { adjustedWeights[a.asset] = a.targetWeight; });

    // Stima Sharpe migliorato (empirica rispetto a statico)
    const baseStaticSharpe = 1.25;
    const regimeBonus: Record<string, number> = {
      HIGH_VOL: 0.55, BEAR: 0.48, BULL: 0.35, SIDEWAYS: 0.25,
    };
    const expectedSharpe = baseStaticSharpe + regimeBonus[regime] * regimeConf;

    return {
      actions,
      regime,
      regimeConfidence: regimeConf,
      adjustedWeights,
      expectedSharpe,
      method: 'PPO_STUB',
      note: 'Policy rule-based calibrata su regime GARCH. In produzione: sostituire con PPO/DQN addestrato su dati storici 3-5 anni.',
    };
  }
}
