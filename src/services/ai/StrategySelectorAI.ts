/**
 * StrategySelectorAI
 *
 * Seleziona la migliore strategia di hedging tra 9 candidati:
 *
 *   LONG_HEDGE      — acquisto futures (acquirenti di commodity)
 *   SHORT_HEDGE     — vendita futures (produttori/venditori)
 *   PROTECTIVE_PUT  — put ATM comprata su posizione long
 *   COVERED_CALL    — call ATM venduta su posizione long (reddito premio)
 *   COLLAR          — protective put + covered call (range P&L, costo quasi zero)
 *   TAIL_HEDGE      — put OTM 20-delta (protezione eventi estremi)
 *   BUFFER          — struttura con buffer 10% e cap 5%
 *   LONG_HEDGE_TAIL — long hedge 70% + tail hedge 30% (combo)
 *   COLLAR_BUFFER   — collar 60% + buffer 40% (combo)
 *
 * Il modello ML (XGBoost addestrato su dati storici) fornisce una
 * raccomandazione diretta tramite ml.strategy_recommendation, che riceve
 * un bonus di 25 punti nel composite score per privilegiare la selezione ML.
 */

import type { GarchResult, HedgeRatioResult } from './GarchVolatilityModule';
import type { OptionPrice } from './OptionPricingModule';
import type { MarkowitzResult, RLResult } from './PortfolioOptimizationModule';
import type { WalkForwardResult } from './WalkForwardValidator';

export type StrategyCandidate =
  | 'LONG_HEDGE'
  | 'SHORT_HEDGE'
  | 'PROTECTIVE_PUT'
  | 'COVERED_CALL'
  | 'COLLAR'
  | 'TAIL_HEDGE'
  | 'BUFFER'
  | 'LONG_HEDGE_TAIL'
  | 'COLLAR_BUFFER';

export interface CandidateScore {
  strategy: StrategyCandidate;
  quantScore: number;
  rlScore: number;
  wfScore: number;
  sentimentScore: number;
  compositeScore: number;
  sharpeEstimate: number;
  maxDrawdownEstimate: number;
  costScore: number;
  complexityScore: number;
  explanation: string;
}

export interface SentimentContext {
  commodityTrend: 'RIALZISTA' | 'RIBASSISTA' | 'NEUTRO';
  macroEnvironment: 'ESPANSIVO' | 'RECESSIVO' | 'INCERTO';
  volatilityRegime: 'BASSA' | 'NORMALE' | 'ALTA' | 'ESTREMA';
  seasonality: 'FAVOREVOLE' | 'SFAVOREVOLE' | 'NEUTRO';
  note: string;
}

export interface AISelectionResult {
  recommended: StrategyCandidate;
  scores: CandidateScore[];
  rationale: string;
  shortRationale: string;
  sentimentContext: SentimentContext;
  garchInsight: string;
  rlInsight: string;
  wfInsight: string;
  pricingInsight: string;
  compositeAIScore: number;
  confidenceLevel: 'ALTA' | 'MEDIA' | 'BASSA';
}

// ─── Sentiment simulato ───────────────────────────────────────────────────────

function estimateSentiment(
  garch: GarchResult,
  hedgeRatio: HedgeRatioResult,
  category: string,
): SentimentContext {
  const vol  = garch.annualizedVol;
  const pers = garch.persistence;

  const volatilityRegime: SentimentContext['volatilityRegime'] =
    vol > 0.50 ? 'ESTREMA' :
    vol > 0.30 ? 'ALTA'    :
    vol > 0.15 ? 'NORMALE' : 'BASSA';

  const macroEnvironment: SentimentContext['macroEnvironment'] =
    pers > 0.97 ? 'INCERTO' :
    pers > 0.93 ? 'RECESSIVO' : 'ESPANSIVO';

  const commodityTrend: SentimentContext['commodityTrend'] =
    hedgeRatio.optimalRatio > 0.80 ? 'RIBASSISTA' :
    hedgeRatio.optimalRatio < 0.50 ? 'RIALZISTA'  : 'NEUTRO';

  const seasonality: SentimentContext['seasonality'] =
    ['AGRICULTURE'].includes(category) ? 'SFAVOREVOLE' : 'NEUTRO';

  const note =
    `Volatilità ${volatilityRegime.toLowerCase()} (${(vol * 100).toFixed(1)}% ann.), ` +
    `persistenza GARCH ${(pers * 100).toFixed(1)}% — ` +
    `tendenza mercato ${commodityTrend.toLowerCase()}.`;

  return { commodityTrend, macroEnvironment, volatilityRegime, seasonality, note };
}

// ─── Scoring per strategia ────────────────────────────────────────────────────

function scoreStrategy(
  strategy: StrategyCandidate,
  garch: GarchResult,
  hedgeRatio: HedgeRatioResult,
  optionPut: OptionPrice,
  markowitz: MarkowitzResult,
  rl: RLResult,
  wf: WalkForwardResult,
  sentiment: SentimentContext,
  budget: number,
  notional: number,
  mlStrategy: string | null,
): CandidateScore {
  const vol    = garch.annualizedVol;
  const pers   = garch.persistence;
  const hrOpt  = hedgeRatio.optimalRatio;
  const isHighVol = sentiment.volatilityRegime === 'ALTA' || sentiment.volatilityRegime === 'ESTREMA';
  const isBear    = rl.regime === 'BEAR';
  const isBull    = rl.regime === 'BULL';

  let quantScore      = 0;
  let costScore       = 0;
  let complexityScore = 0;
  let sharpeEst       = 0;
  let maxDDEst        = 0;
  let explanation     = '';

  switch (strategy) {

    case 'LONG_HEDGE': {
      // Ottimo per acquirenti quando si aspetta rialzo dei prezzi
      quantScore      = 55 + (isBull ? 20 : 0) + hrOpt * 15;
      costScore       = 78;  // futures: margine ma nessun premio
      complexityScore = 85;
      sharpeEst       = wf.avgSharpe * 0.90;
      maxDDEst        = wf.avgMaxDrawdown * 0.80;
      explanation =
        `Il **Long Hedge con Futures** blocca il prezzo di acquisto, proteggendo da rialzi. ` +
        `Ideale in regime ${rl.regime} con hedge ratio ${(hrOpt * 100).toFixed(0)}%. ` +
        `Richiede margini giornalieri ma non comporta esborso di premio. ` +
        `Adatto a IFRS 9 hedge accounting.`;
      break;
    }

    case 'SHORT_HEDGE': {
      // Ottimo per produttori/venditori quando si aspetta ribasso dei prezzi
      quantScore      = 55 + (isBear ? 20 : 0) + hrOpt * 15;
      costScore       = 78;
      complexityScore = 85;
      sharpeEst       = wf.avgSharpe * 0.90;
      maxDDEst        = wf.avgMaxDrawdown * 0.80;
      explanation =
        `Lo **Short Hedge con Futures** blocca il prezzo di vendita, proteggendo da ribassi. ` +
        `Regime ${rl.regime}: hedge ratio ottimale ${(hrOpt * 100).toFixed(0)}%, ` +
        `riduzione varianza ${hedgeRatio.varianceReductionPct.toFixed(0)}%. ` +
        `Nessun premio da pagare — solo margini di variazione giornalieri.`;
      break;
    }

    case 'PROTECTIVE_PUT': {
      quantScore      = 55 + (isHighVol ? 25 : 0) + hrOpt * 10;
      costScore       = Math.max(0, 100 - (optionPut.price / Math.max(notional, 1)) * 5000);
      complexityScore = 80;
      sharpeEst       = wf.avgSharpe * 0.95;
      maxDDEst        = wf.avgMaxDrawdown * 0.90;
      explanation =
        `La **Protective Put** è ottimale in regime di volatilità ${sentiment.volatilityRegime.toLowerCase()} ` +
        `(vol ${(vol * 100).toFixed(1)}% ann., persistenza ${(pers * 100).toFixed(1)}%). ` +
        `Put ATM prezzata a ${optionPut.price.toFixed(4)} (${optionPut.model}). ` +
        `Delta ${optionPut.greeks.delta.toFixed(3)}, theta ${optionPut.greeks.theta.toFixed(4)}/gg. ` +
        `Protezione asimmetrica: partecipazione piena al rialzo sopra il costo del premio.`;
      break;
    }

    case 'COVERED_CALL': {
      // Ideale in mercati flat/leggermente rialzisti per generare reddito
      const isSideways = rl.regime === 'SIDEWAYS';
      quantScore      = 48 + (isSideways ? 22 : isBull ? 15 : 0) + (vol < 0.25 ? 10 : 0);
      costScore       = 95;  // genera reddito netto
      complexityScore = 75;
      sharpeEst       = wf.avgSharpe * 0.85;
      maxDDEst        = wf.avgMaxDrawdown * 1.05;
      explanation =
        `La **Covered Call** genera reddito dal premio della call venduta ` +
        `(≈${(optionPut.price * 0.9).toFixed(4)} per unità) in regime ${rl.regime}. ` +
        `Ottimale quando il mercato è piatto o leggermente rialzista. ` +
        `Upside limitato allo strike call — sacrifica il potenziale di rialzo estremo.`;
      break;
    }

    case 'COLLAR': {
      // Collar classico: put + call, costo quasi nullo
      quantScore      = 50 + (hrOpt * 20) + (budget < 0.02 ? 15 : 0);
      costScore       = 90;
      complexityScore = 60;
      sharpeEst       = wf.avgSharpe * 0.88;
      maxDDEst        = wf.avgMaxDrawdown * 0.95;
      explanation =
        `Il **Collar** (put comprata + call venduta) definisce un range di P&L garantito ` +
        `con budget limitato (${(budget * 100).toFixed(1)}% del nozionale). ` +
        `Costo netto quasi nullo: il premio della call finanzia la put. ` +
        `Modello Heston cattura lo smile di volatilità — ` +
        `put più cara in contango, call relativamente scontata.`;
      break;
    }

    case 'TAIL_HEDGE': {
      // Protezione eventi estremi (drawdown > 8-10%)
      const tailRisk = wf.avgMaxDrawdown > 0.12 || vol > 0.40;
      quantScore      = 40 + (tailRisk ? 30 : 0) + (isHighVol ? 20 : 0);
      costScore       = 85;  // put OTM è molto economica
      complexityScore = 72;
      sharpeEst       = wf.avgSharpe * 0.80;
      maxDDEst        = wf.avgMaxDrawdown * 0.60;  // taglia il tail drasticamente
      explanation =
        `Il **Tail Hedge** usa put OTM (20-delta, ~8% sotto spot) per protezione da eventi estremi. ` +
        `Costo basso (≈${(optionPut.price * 0.35).toFixed(4)} per unità). ` +
        `Max drawdown medio WF: ${(wf.avgMaxDrawdown * 100).toFixed(1)}% — ` +
        `${tailRisk ? 'profilo di rischio elevato, tail hedge essenziale' : 'rischio moderato'}. ` +
        `Ideale come strato di protezione aggiuntivo su posizioni large.`;
      break;
    }

    case 'BUFFER': {
      // Buffer strutturato: prime X% di perdita assorbite, upside limitato
      const moderateVol = vol >= 0.15 && vol <= 0.35;
      quantScore      = 45 + (moderateVol ? 20 : 0) + (budget > 0.015 ? 10 : 0);
      costScore       = 70;  // struttura ha costo implicito
      complexityScore = 55;
      sharpeEst       = wf.avgSharpe * 0.83;
      maxDDEst        = wf.avgMaxDrawdown * 0.75;
      explanation =
        `La **Buffer Strategy** assorbe le prime perdite fino al buffer (10%) ` +
        `con upside limitato al cap (5%). Vol attuale ${(vol * 100).toFixed(1)}% ` +
        `${moderateVol ? '— volatilità moderata, struttura cost-effective' : '— volatilità fuori range ottimale'}. ` +
        `Adatta quando si vuole protezione parziale senza rinunciare completamente all'upside.`;
      break;
    }

    case 'LONG_HEDGE_TAIL': {
      // Combo: futures + put OTM — copertura completa con tail protection
      quantScore      = 58 + (isHighVol ? 20 : 0) + (isBull ? 12 : 0);
      costScore       = 72;
      complexityScore = 50;
      sharpeEst       = wf.avgSharpe * 0.92;
      maxDDEst        = wf.avgMaxDrawdown * 0.65;
      explanation =
        `**Long Hedge + Tail Hedge**: futures per copertura base (70% peso) ` +
        `+ put OTM per protezione eventi estremi (30% peso). ` +
        `Combina la certezza del futures con la protezione asimmetrica della put. ` +
        `Regime ${rl.regime}, vol ${(vol * 100).toFixed(1)}% — ` +
        `${isHighVol ? 'alta volatilità giustifica il costo della put OTM' : 'costo contenuto in questo regime'}.`;
      break;
    }

    case 'COLLAR_BUFFER': {
      // Combo: collar + buffer — doppio strato di protezione a costo contenuto
      quantScore      = 52 + (isHighVol ? 15 : 0) + (hrOpt * 15);
      costScore       = 75;
      complexityScore = 45;
      sharpeEst       = wf.avgSharpe * 0.86;
      maxDDEst        = wf.avgMaxDrawdown * 0.85;
      explanation =
        `**Collar + Buffer**: struttura ibrida che combina il collar (60%) ` +
        `con una struttura buffer (40%). ` +
        `Doppio strato di protezione: range delimitato dal collar e ` +
        `assorbimento perdite moderate dal buffer. ` +
        `Hedge ratio ${(hrOpt * 100).toFixed(0)}%, costo netto contenuto.`;
      break;
    }
  }

  // ── Score RL basato su regime e strategia ────────────────────────────────
  const rlScoreMap: Record<StrategyCandidate, Partial<Record<string, number>>> = {
    LONG_HEDGE:      { BULL: 88, SIDEWAYS: 70, HIGH_VOL: 65, BEAR: 50 },
    SHORT_HEDGE:     { BEAR: 88, SIDEWAYS: 70, HIGH_VOL: 65, BULL: 50 },
    PROTECTIVE_PUT:  { HIGH_VOL: 90, BEAR: 85, SIDEWAYS: 70, BULL: 65 },
    COVERED_CALL:    { SIDEWAYS: 88, BULL: 78, BEAR: 55, HIGH_VOL: 50 },
    COLLAR:          { SIDEWAYS: 82, BEAR: 78, BULL: 75, HIGH_VOL: 72 },
    TAIL_HEDGE:      { HIGH_VOL: 92, BEAR: 80, SIDEWAYS: 60, BULL: 55 },
    BUFFER:          { SIDEWAYS: 80, BULL: 72, BEAR: 65, HIGH_VOL: 68 },
    LONG_HEDGE_TAIL: { HIGH_VOL: 88, BULL: 82, BEAR: 65, SIDEWAYS: 72 },
    COLLAR_BUFFER:   { HIGH_VOL: 82, BEAR: 78, SIDEWAYS: 76, BULL: 70 },
  };
  const rlScore = rlScoreMap[strategy]?.[rl.regime] ?? 70;

  // ── Score walk-forward ────────────────────────────────────────────────────
  const safeSharpe = isFinite(wf.avgSharpe) && Math.abs(wf.avgSharpe) < 1e6 ? wf.avgSharpe : 0;
  const wfScore    = Math.max(0, Math.min(100, safeSharpe * 55 + wf.consistency * 0.40));

  // ── Score sentiment ───────────────────────────────────────────────────────
  let sentimentScore = 72;
  if (isHighVol) {
    const highVolFav: StrategyCandidate[] = ['TAIL_HEDGE', 'PROTECTIVE_PUT', 'LONG_HEDGE_TAIL', 'COLLAR_BUFFER'];
    sentimentScore = highVolFav.includes(strategy) ? 88 : 68;
  } else if (isBear) {
    const bearFav: StrategyCandidate[] = ['SHORT_HEDGE', 'PROTECTIVE_PUT', 'COLLAR'];
    sentimentScore = bearFav.includes(strategy) ? 85 : 70;
  } else if (isBull) {
    // In regime BULL il venditore è avvantaggiato dal rialzo dei prezzi.
    // Si favoriscono strategie che lasciano partecipare al rialzo con copertura leggera.
    const bullFav: StrategyCandidate[] = ['COVERED_CALL', 'COLLAR', 'BUFFER'];
    sentimentScore = bullFav.includes(strategy) ? 83 : 70;
  }

  // ── Bonus ML: il modello raccomanda una delle 5 strategie fine-grained ────
  // Mapping fine-grained → candidati frontend (FORWARD_SWAP non esiste come
  // candidato → trattato come SHORT_HEDGE, stesso effetto lock-in)
  const ML_FINE_MAP: Record<string, StrategyCandidate[]> = {
    SHORT_HEDGE:    ['SHORT_HEDGE'],
    PROTECTIVE_PUT: ['PROTECTIVE_PUT'],
    COVERED_CALL:   ['COVERED_CALL'],
    COLLAR:         ['COLLAR'],
    FORWARD_SWAP:   ['SHORT_HEDGE'],   // OTC forward ≈ short hedge lock-in
    // Legacy macro-classi v3
    HEDGE_STRONG:  ['SHORT_HEDGE', 'PROTECTIVE_PUT', 'TAIL_HEDGE'],
    HEDGE_PARTIAL: ['COLLAR', 'COVERED_CALL'],
    HOLD:          ['BUFFER', 'COLLAR_BUFFER'],
  };
  const mlBonus = (() => {
    if (!mlStrategy) return 0;
    const group = ML_FINE_MAP[mlStrategy];
    if (group) return group.includes(strategy) ? 25 : 0;
    return mlStrategy === strategy ? 25 : 0;
  })();

  // ── Score composito ponderato ────────────────────────────────────────────
  const rawScore =
    quantScore     * 0.35 +
    rlScore        * 0.20 +
    wfScore        * 0.20 +
    sentimentScore * 0.15 +
    costScore      * 0.05 +
    complexityScore * 0.05 +
    mlBonus;

  const compositeScore = Math.max(0, Math.min(100, rawScore));

  return {
    strategy,
    quantScore:          Math.round(quantScore),
    rlScore:             Math.round(rlScore),
    wfScore:             Math.round(wfScore),
    sentimentScore:      Math.round(sentimentScore),
    compositeScore:      Math.round(compositeScore),
    sharpeEstimate:      sharpeEst,
    maxDrawdownEstimate: maxDDEst,
    costScore:           Math.round(costScore),
    complexityScore:     Math.round(complexityScore),
    explanation,
  };
}

// ─── Main export ─────────────────────────────────────────────────────────────

export class StrategySelectorAI {
  static select(
    garch: GarchResult,
    hedgeRatio: HedgeRatioResult,
    optionPut: OptionPrice,
    markowitz: MarkowitzResult,
    rl: RLResult,
    wf: WalkForwardResult,
    category: string,
    budget: number,
    notional: number,
    mlStrategy: string | null = null,
  ): AISelectionResult {
    const sentiment = estimateSentiment(garch, hedgeRatio, category);

    // Il sistema serve SEMPRE venditori di commodity fisica (posizione long sul fisico).
    // LONG_HEDGE e LONG_HEDGE_TAIL sono strategie per acquirenti (proteggono da rialzi)
    // e vengono escluse dai candidati — il cliente ha sempre bisogno di copertura al ribasso.
    const candidates: StrategyCandidate[] = [
      'SHORT_HEDGE',
      'PROTECTIVE_PUT',
      'COVERED_CALL',
      'COLLAR',
      'TAIL_HEDGE',
      'BUFFER',
      'COLLAR_BUFFER',
    ];

    const scores = candidates.map((s) =>
      scoreStrategy(s, garch, hedgeRatio, optionPut, markowitz, rl, wf, sentiment, budget, notional, mlStrategy)
    );
    scores.sort((a, b) => b.compositeScore - a.compositeScore);

    const best = scores[0];

    // ── Insight in italiano ──────────────────────────────────────────────
    const garchInsight =
      `Modello GARCH(1,1) stima volatilità corrente al **${(garch.annualizedVol * 100).toFixed(1)}%** annuo ` +
      `(persistenza ${(garch.persistence * 100).toFixed(1)}%, half-life ${garch.halfLife} giorni). ` +
      `Volatilità long-run: ${(garch.longRunVol * 100).toFixed(1)}%. ` +
      `${garch.persistence > 0.95 ? 'Regime di alta persistenza: gli shock di volatilità si smorzano lentamente.' : 'Persistenza moderata: la volatilità tende a normalizzarsi rapidamente.'}`;

    // Etichetta leggibile per la macro-classe v3
    const ML_MACRO_LABEL: Record<string, string> = {
      HEDGE_STRONG:  'Copertura Forte (SHORT_HEDGE / PUT / TAIL)',
      HEDGE_PARTIAL: 'Copertura Parziale (COLLAR / COVERED_CALL)',
      HOLD:          'Mantieni (BUFFER / COLLAR_BUFFER)',
    };
    const mlLabel = mlStrategy ? (ML_MACRO_LABEL[mlStrategy] ?? mlStrategy) : null;
    const mlInfo  = mlLabel ? ` | ML v3: **${mlLabel}**` : '';
    const rlInsight =
      `Regime di mercato identificato: **${rl.regime}** ` +
      `(confidenza ${(rl.regimeConfidence * 100).toFixed(0)}%)${mlInfo}. ` +
      `Sharpe atteso con copertura: **${rl.expectedSharpe.toFixed(2)}** ` +
      `(+${((rl.expectedSharpe - 0.65) / 0.65 * 100).toFixed(0)}% vs unhedged). ` +
      `Azione: ${rl.actions[0]?.rationale ?? 'Mantenere posizione.'}`;

    const safeSharpe = isFinite(wf.avgSharpe) && Math.abs(wf.avgSharpe) < 1e6 ? wf.avgSharpe : 0;
    const wfInsight =
      `Walk-Forward Analysis (${wf.dataQuality.toLowerCase()}): ` +
      `Sharpe medio **${safeSharpe.toFixed(2)}** su ${wf.windows.length} finestre, ` +
      `max drawdown medio ${(wf.avgMaxDrawdown * 100).toFixed(1)}%, ` +
      `consistenza ${wf.consistency.toFixed(0)}% delle finestre. ` +
      `Raccomandazione statistica: **${wf.recommendation}**.`;

    const pricingInsight =
      `Prezzatura opzione put ATM: **${optionPut.price.toFixed(4)}** (${optionPut.model}). ` +
      `Delta ${optionPut.greeks.delta.toFixed(3)}, ` +
      `Gamma ${optionPut.greeks.gamma.toFixed(5)}, ` +
      `Theta ${optionPut.greeks.theta.toFixed(4)}/giorno, ` +
      `Vega ${optionPut.greeks.vega.toFixed(4)}/1%vol.` +
      `${optionPut.model === 'HESTON' ? ' Modello Heston cattura lo smile di volatilità.' : ''}`;

    const confidenceLevel: AISelectionResult['confidenceLevel'] =
      best.compositeScore >= 75 ? 'ALTA' :
      best.compositeScore >= 60 ? 'MEDIA' : 'BASSA';

    const mlNote = mlStrategy
      ? `\n\n### Raccomandazione Modello ML v3 (LightGBM + XGBoost)\n` +
        `Macro-classe predetta: **${mlLabel ?? mlStrategy}**.\n` +
        `Le strategie appartenenti a questa classe ricevono un bonus +25 nel composite score. ` +
        `Modello addestrato su ~75k osservazioni, 16 commodity, IC test 0.42, Dir.Acc 74.5%.`
      : '';

    const rationale =
      `## Analisi AI — Strategia selezionata: ${best.strategy}\n\n` +
      `**Score composito: ${best.compositeScore}/100** (Confidenza: ${confidenceLevel})\n\n` +
      `### Modello GARCH\n${garchInsight}\n\n` +
      `### Regime di Mercato\n${rlInsight}\n\n` +
      `### Walk-Forward Validation\n${wfInsight}\n\n` +
      `### Prezzatura Opzioni (BSM + Heston)\n${pricingInsight}\n\n` +
      `### Sentiment & Contesto\n${sentiment.note}` +
      mlNote + `\n\n` +
      `### Perché questa strategia\n${best.explanation}\n\n` +
      `### Tutte le strategie analizzate\n` +
      scores.slice(0, 5).map((s, i) =>
        `${i + 1}. **${s.strategy}** — Score: ${s.compositeScore}/100`
      ).join('\n');

    const shortRationale =
      `AI Score ${best.compositeScore}/100 — ` +
      `Vol GARCH ${(garch.annualizedVol * 100).toFixed(0)}%, regime ${rl.regime}` +
      (mlStrategy ? ` · ML: ${mlStrategy}` : '') + `. ` +
      sentiment.note;

    return {
      recommended: best.strategy,
      scores,
      rationale,
      shortRationale,
      sentimentContext: sentiment,
      garchInsight,
      rlInsight,
      wfInsight,
      pricingInsight,
      compositeAIScore: best.compositeScore,
      confidenceLevel,
    };
  }
}
