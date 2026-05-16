/**
 * StrategyEngine
 *
 * Motore di scoring e ranking per strategie di hedging PMI.
 * Separato dal layer LLM/AI: il pricing è deterministico (BSM semplificato).
 *
 * ─── ASSUNZIONE FONDAMENTALE ─────────────────────────────────────────────────
 * Il cliente è un PRODUTTORE/VENDITORE di materie prime fisiche.
 * Vende il prodotto fisico sul mercato e usa i derivati ESCLUSIVAMENTE
 * come copertura finanziaria.
 *
 * Struttura del rischio:
 *   pnlUnhedged(d) = d * notional
 *     → se il prezzo SALE (+d), il cliente incassa di più vendendo fisico  (+P&L)
 *     → se il prezzo SCENDE (-d), il cliente incassa di meno               (-P&L)
 *
 * Le strategie di hedge compensano il ribasso con strumenti finanziari:
 *   • FUTURES SHORT  → il guadagno sul future compensa la perdita sul fisico
 *   • PROTECTIVE PUT → la put si apprezza al ribasso, limitando la perdita netta
 *   • COLLAR         → put floor + call cap, costo quasi nullo
 *
 * La copertura è SOLO FINANZIARIA: il cliente continua sempre a vendere
 * il prodotto fisico; i derivati non comportano consegna fisica.
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * Pesi scoring:
 *   protezione downside  35%
 *   costo                20%
 *   liquidità/margini    15%
 *   upside retention     15%
 *   semplicità           10%
 *   basis/liquidità      5%
 *
 * Strategie candidate:
 *   FUTURES, PROTECTIVE_PUT, COLLAR, FORWARD_SWAP, PARTIAL_HEDGE, UNHEDGED
 *
 * Input:  Exposure[]
 * Output: EngineResult
 */

import {
  Exposure,
  EngineResult,
  EngineCandidate,
  EngineStrategyType,
  EngineScores,
  EngineScenario,
  GreeksMetrics,
  VaRMetrics,
} from '../types';

// ─── Pesi scoring ─────────────────────────────────────────────────────────────

const W = {
  downside:   0.35,
  cost:       0.20,
  liquidity:  0.15,
  upside:     0.15,
  simplicity: 0.10,
  basis:      0.05,
} as const;

// ─── Volatilità storica implicita per categoria ───────────────────────────────

const VOL: Record<string, number> = {
  ENERGY:      0.35,
  METALS:      0.22,
  AGRICULTURE: 0.28,
  FX:          0.10,
  RATES:       0.08,
};

// ─── Helper functions ─────────────────────────────────────────────────────────

function clamp(v: number, lo = 0, hi = 100): number {
  return Math.max(lo, Math.min(hi, v));
}

/** CDF normale approssimata (Abramowitz & Stegun) */
function normCdf(x: number): number {
  const a = [0.319381530, -0.356563782, 1.781477937, -1.821255978, 1.330274429];
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
  let poly = 0;
  let tp = t;
  for (const c of a) { poly += c * tp; tp *= t; }
  const cdf = 1 - d * poly;
  return x >= 0 ? cdf : 1 - cdf;
}

/** PDF normale standard */
function normPdf(x: number): number {
  return Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
}

/** BSM put price per unità di prezzo spot */
function bsmPutPerUnit(S: number, K: number, T: number, sigma: number, r = 0.035): number {
  if (T <= 0 || sigma <= 0 || S <= 0) return Math.max(0, K - S);
  const d1 = (Math.log(S / K) + (r + 0.5 * sigma ** 2) * T) / (sigma * Math.sqrt(T));
  const d2 = d1 - sigma * Math.sqrt(T);
  return K * Math.exp(-r * T) * normCdf(-d2) - S * normCdf(-d1);
}

/** Calcola le greche BSM per una put lunga × quantity */
function computePutGreeks(
  S: number, K: number, T: number, sigma: number, quantity: number, r = 0.035,
): GreeksMetrics {
  if (T <= 0 || sigma <= 0 || S <= 0) {
    return { delta: Math.min(0, (K - S) > 0 ? -1 : 0), gamma: 0, theta: 0, vega: 0, rho: 0 };
  }
  const d1  = (Math.log(S / K) + (r + 0.5 * sigma ** 2) * T) / (sigma * Math.sqrt(T));
  const d2  = d1 - sigma * Math.sqrt(T);
  const phi = normPdf(d1);

  // Per-unit greche (unscaled)
  const deltaUnit = normCdf(d1) - 1;                                       // Δ put lunga ∈ [-1,0]
  const gammaUnit = phi / (S * sigma * Math.sqrt(T));                      // Γ sempre positivo
  // Θ in EUR/anno per unità → dividiamo per 365 per giornaliero
  const thetaUnitDay = -(S * phi * sigma) / (2 * Math.sqrt(T)) / 365
                       - r * K * Math.exp(-r * T) * normCdf(-d2) / 365;
  const vegaUnitPct  = S * phi * Math.sqrt(T) / 100;                       // per +1% vol → per unità

  return {
    delta: deltaUnit * quantity,                 // Δ portafoglio
    gamma: gammaUnit * quantity,
    theta: thetaUnitDay * quantity,              // EUR/giorno (negativo = costo temporale)
    vega:  vegaUnitPct * quantity,               // EUR per +1% vol
    rho:   -K * T * Math.exp(-r * T) * normCdf(-d2) / 100 * quantity, // EUR per +1% tasso
  };
}

/** Calcola VaR parametrico 95%/99% sull'orizzonte indicato */
function computeVaR(
  notional: number, sigma: number, T: number,
  hedgeCost: number, downsideProtectionPct: number,
): VaRMetrics {
  const TRADING_DAYS = 252;
  const sigmaDaily = sigma / Math.sqrt(TRADING_DAYS);
  const sigmaH     = sigma * Math.sqrt(T);

  // Fattori Z
  const Z95 = 1.6449;
  const Z99 = 2.3263;

  // VaR non hedged
  const daily95  = notional * sigmaDaily * Z95;
  const daily99  = notional * sigmaDaily * Z99;
  const horiz95  = notional * sigmaH * Z95;
  const horiz99  = notional * sigmaH * Z99;

  // VaR hedged — la protezione riduce il VaR residuo
  const protFrac      = downsideProtectionPct / 100;
  const residualVol   = sigma * (1 - protFrac);
  const sigmaHedgeD   = residualVol / Math.sqrt(TRADING_DAYS);
  const hedgedD95 = notional * sigmaHedgeD * Z95 + hedgeCost;
  const hedgedD99 = notional * sigmaHedgeD * Z99 + hedgeCost;

  const varReduction = daily95 > 0
    ? clamp((1 - hedgedD95 / daily95) * 100, 0, 100)
    : 0;

  return {
    daily95, daily99,
    horizon95: horiz95, horizon99: horiz99,
    hedgedDaily95: Math.max(0, hedgedD95),
    hedgedDaily99: Math.max(0, hedgedD99),
    varReduction,
  };
}

/** Orizzonte stringa → anni */
function toYears(h: string): number {
  const m: Record<string, number> = {
    '1M': 1 / 12, '3M': 0.25, '6M': 0.5, '12M': 1.0, '24M': 2.0,
  };
  return m[h] ?? 0.5;
}

/** Formatta EUR compatto */
function fmtEur(n: number): string {
  return n.toLocaleString('it-IT', {
    style: 'currency', currency: 'EUR', maximumFractionDigits: 0,
  });
}

/** Score composito ponderato */
function composite(s: EngineScores): number {
  return (
    s.downsideScore   * W.downside   +
    s.costScore       * W.cost       +
    s.liquidityScore  * W.liquidity  +
    s.upsideScore     * W.upside     +
    s.simplicityScore * W.simplicity +
    s.basisScore      * W.basis
  );
}

// ─── Generazione scenari ──────────────────────────────────────────────────────

type PnlFn = (d: number) => number;

function buildScenarios(
  pnlHedged: PnlFn,
  pnlUnhedged: PnlFn,
): EngineScenario[] {
  const moves = [
    { label: 'Ribasso -20%', d: -0.20 },
    { label: 'Base  0%',     d:  0.00 },
    { label: 'Rialzo +20%',  d: +0.20 },
  ];
  return moves.map(({ label, d }) => {
    const u = pnlUnhedged(d);
    const h = pnlHedged(d);
    return { label, priceChange: d, pnlUnhedged: u, pnlHedged: h, savedValue: h - u };
  });
}

// ─── Candidati ───────────────────────────────────────────────────────────────

function buildFutures(exp: Exposure, notional: number, T: number): EngineCandidate {
  // Assunzione: roll trimestrale a 0.3% per roll. Costi totali = 0.3% × ceil(T/0.25)
  const rolls = Math.max(1, Math.ceil(T / 0.25));
  const rollCost = notional * 0.003 * rolls;
  const costPct = rollCost / notional;
  const margin = notional * 0.12;

  const pnlH = (_d: number) => -rollCost; // futures offset spot, paga solo roll
  const pnlU = (d: number) => d * notional;

  const bearPnlH = pnlH(-0.20);
  const bearPnlU = pnlU(-0.20);
  const bullPnlH = pnlH(0.20);
  const bullPnlU = pnlU(0.20);

  const downsideProt = clamp((1 - Math.abs(bearPnlH) / Math.abs(bearPnlU)) * 100);
  const upsideRet = 0; // nessun upside

  const scores: EngineScores = {
    downsideScore:   downsideProt,
    costScore:       clamp(100 - costPct * 4000),
    liquidityScore:  clamp(100 - (margin / notional) * 400),
    upsideScore:     0,
    simplicityScore: 45, // margin calls + roll management
    basisScore:      72, // exchange-traded ma basis risk
  };

  return {
    type: 'FUTURES',
    name: 'Futures Short (Stack & Roll)',
    applicable: true,
    notional, hedgeCost: rollCost, hedgeCostPct: costPct,
    marginRequired: margin,
    downsideProtection: downsideProt,
    upsideRetention: 0,
    savedValueBear: bearPnlH - bearPnlU,
    roiHedged: (pnlH(0) / notional) * 100,
    scores,
    compositeScore: composite(scores),
    scenarios: buildScenarios(pnlH, pnlU),
    pros: [
      'Protezione al ribasso quasi totale (>95%)',
      'Basso costo iniziale (solo spread/commissioni)',
      'Adatto all\'hedge accounting IFRS 9',
      'Prezzi trasparenti da borsa, nessun rischio controparte',
    ],
    cons: [
      'Nessuna partecipazione al rialzo dei prezzi',
      'Margin call giornaliere (liquidità richiesta: ' + fmtEur(margin) + ')',
      'Costo di roll ad ogni scadenza trimestrale',
      'Complessità operativa (gestione scadenze e roll)',
    ],
    rationale:
      `Vendita di ${rolls} lotto/i futures per bloccare il prezzo corrente (${exp.spotPrice.toFixed(2)} ${exp.currency}). ` +
      `Costi di roll stimati: ${fmtEur(rollCost)} (${(costPct * 100).toFixed(2)}% del nozionale). ` +
      `Protezione quasi totale al ribasso. Svantaggio: nessun upside e margine giornaliero ${fmtEur(margin)}.`,
    shortLabel: 'Blocca prezzo · costo basso · no upside',
  };
}

function buildProtectivePut(
  exp: Exposure, notional: number, T: number, sigma: number,
): EngineCandidate {
  const K = exp.spotPrice * 0.95; // put 5% OTM
  const premium = bsmPutPerUnit(exp.spotPrice, K, T, sigma);
  const totalCost = premium * exp.quantity;
  const costPct = totalCost / notional;

  const pnlH = (d: number) => {
    const spotPnl = d * notional;
    const putPayoff = Math.max(K - exp.spotPrice * (1 + d), 0) * exp.quantity;
    return spotPnl + putPayoff - totalCost;
  };
  const pnlU = (d: number) => d * notional;

  const bearPnlH = pnlH(-0.20);
  const bearPnlU = pnlU(-0.20);
  const bullPnlH = pnlH(0.20);
  const bullPnlU = pnlU(0.20);

  const downsideProt = clamp((1 - Math.abs(Math.min(bearPnlH, 0)) / Math.abs(bearPnlU)) * 100);
  const upsideRet = clamp((bullPnlH / bullPnlU) * 100);

  const scores: EngineScores = {
    downsideScore:   downsideProt,
    costScore:       clamp(100 - costPct * 2800),
    liquidityScore:  clamp(100 - (totalCost / notional) * 350), // solo premio, no margin call
    upsideScore:     upsideRet,
    simplicityScore: 75, // buy and hold, semplice
    basisScore:      80, // exchange-traded, liquido
  };

  const greeksPut = computePutGreeks(exp.spotPrice, K, T, sigma, exp.quantity);

  return {
    type: 'PROTECTIVE_PUT',
    name: 'Protective Put',
    applicable: true,
    notional, hedgeCost: totalCost, hedgeCostPct: costPct,
    marginRequired: totalCost, // solo il premio pagato
    downsideProtection: downsideProt,
    upsideRetention: upsideRet,
    savedValueBear: bearPnlH - bearPnlU,
    roiHedged: (pnlH(0) / notional) * 100,
    scores,
    compositeScore: composite(scores),
    scenarios: buildScenarios(pnlH, pnlU),
    greeks: greeksPut,
    pros: [
      `Piena partecipazione al rialzo (${upsideRet.toFixed(0)}% upside retention)`,
      'Perdita massima limitata al premio pagato — nessuna sorpresa',
      'Nessuna margin call oltre il premio iniziale',
      'Flessibile: put vendibile prima della scadenza se scenario cambia',
    ],
    cons: [
      `Premio iniziale: ${fmtEur(totalCost)} (costo certo, beneficio incerto)`,
      `Theta negativo: -${Math.abs(greeksPut.theta).toFixed(0)} €/giorno di decadimento`,
      'Efficace solo se il ribasso supera lo strike (5% OTM)',
      'Liquidità richiesta nel mercato delle opzioni su commodity',
    ],
    rationale:
      `Acquisto put strike ${K.toFixed(2)} ${exp.currency} (BSM vol ${(sigma * 100).toFixed(0)}%, T=${T.toFixed(2)}a). ` +
      `Premio: ${fmtEur(totalCost)} (${(costPct * 100).toFixed(2)}% del nozionale). ` +
      `Floor al ribasso con piena partecipazione ai rialzi. Nessun obbligo di margine aggiuntivo.`,
    shortLabel: 'Floor downside · upside intatto · costo premio',
  };
}

function buildCollar(
  exp: Exposure, notional: number, T: number, sigma: number,
): EngineCandidate {
  const K_put  = exp.spotPrice * 0.95;
  const K_call = exp.spotPrice * 1.05;
  const putPrem  = bsmPutPerUnit(exp.spotPrice, K_put,  T, sigma);
  // put-call parity semplificata: call ≈ put + S - K*e^(-rT)
  const callPrem = putPrem + exp.spotPrice - K_call * Math.exp(-0.035 * T);
  const netCost  = Math.max(0, (putPrem - callPrem) * exp.quantity);
  const costPct  = netCost / notional;
  const margin   = notional * 0.08; // margine short call

  const pnlH = (d: number) => {
    const S_T   = exp.spotPrice * (1 + d);
    const spotPnl   = d * notional;
    const putPayoff = Math.max(K_put  - S_T, 0) * exp.quantity;
    const callLoss  = Math.max(S_T - K_call, 0) * exp.quantity;
    return spotPnl + putPayoff - callLoss - netCost;
  };
  const pnlU = (d: number) => d * notional;

  const bearPnlH = pnlH(-0.20);
  const bearPnlU = pnlU(-0.20);
  const bullPnlH = pnlH(0.20);
  const bullPnlU = pnlU(0.20);

  const downsideProt = clamp((1 - Math.abs(Math.min(bearPnlH, 0)) / Math.abs(bearPnlU)) * 100);
  const upsideRet    = clamp((bullPnlH / bullPnlU) * 100);

  const scores: EngineScores = {
    downsideScore:   downsideProt,
    costScore:       clamp(100 - costPct * 2500 - (margin / notional) * 80),
    liquidityScore:  clamp(100 - (margin / notional) * 380),
    upsideScore:     upsideRet,
    simplicityScore: 60, // due gambe, margine short call
    basisScore:      75,
  };

  // Greche del collar: Δ netta = put Δ − call Δ (call corta ha Δ negativo sul portafoglio)
  const greeksPut  = computePutGreeks(exp.spotPrice, K_put,  T, sigma, exp.quantity);
  // Call lunga (per calcolare Δ call): Δ call = N(d1)
  const d1Call = (Math.log(exp.spotPrice / K_call) + (0.035 + 0.5 * sigma ** 2) * T) / (sigma * Math.sqrt(T));
  const deltaCall = normCdf(d1Call); // long call Δ ∈ [0,1]
  const collarGreeks: GreeksMetrics = {
    // Vendita call riduce il delta netto
    delta: greeksPut.delta + deltaCall * exp.quantity * (-1),  // +put Δ -sold call Δ
    gamma: greeksPut.gamma,  // approssimazione (short call gamma si annulla parzialmente)
    theta: greeksPut.theta * 0.5, // compensazione parziale da short call
    vega:  greeksPut.vega  * 0.4, // ridotto: short call riduce esposizione vol
    rho:   greeksPut.rho ?? 0,
  };

  return {
    type: 'COLLAR',
    name: 'Zero-Cost Collar',
    applicable: true,
    notional, hedgeCost: netCost, hedgeCostPct: costPct,
    marginRequired: margin,
    downsideProtection: downsideProt,
    upsideRetention: upsideRet,
    savedValueBear: bearPnlH - bearPnlU,
    roiHedged: (pnlH(0) / notional) * 100,
    scores,
    compositeScore: composite(scores),
    scenarios: buildScenarios(pnlH, pnlU),
    greeks: collarGreeks,
    pros: [
      `Costo netto quasi zero — ${fmtEur(netCost)} vs premio standalone`,
      'Protezione al ribasso con floor definito',
      'Theta parzialmente neutralizzato dalla call corta',
      'Adatto a budget di copertura limitato',
    ],
    cons: [
      `Upside limitato oltre lo strike call (${K_call.toFixed(0)} ${exp.currency})`,
      `Short call richiede margine: ${fmtEur(margin)}`,
      'Due gambe operative: più complesso da gestire',
      'Esposizione al ribasso residua sotto lo strike put',
    ],
    rationale:
      `Collar: put floor ${K_put.toFixed(2)} + call cap ${K_call.toFixed(2)} ${exp.currency}. ` +
      `Costo netto: ${fmtEur(netCost)} (quasi zero). ` +
      `Protezione al ribasso, upside limitato al +5% sopra spot. ` +
      `Short call richiede margine ${fmtEur(margin)}.`,
    shortLabel: 'Floor+Cap · costo ~0 · upside limitato',
  };
}

function buildForwardSwap(
  exp: Exposure, notional: number, T: number,
): EngineCandidate {
  // Disponibile solo per ENERGY, METALS, AGRICULTURE, FX
  const applicable = ['ENERGY', 'METALS', 'AGRICULTURE', 'FX'].includes(exp.category);
  const spread = notional * 0.002; // 0.2% bid-ask OTC
  const costPct = spread / notional;

  const pnlH = (_d: number) => -spread; // prezzo bloccato, si paga solo lo spread
  const pnlU = (d: number) => d * notional;

  const bearPnlH = pnlH(-0.20);
  const bearPnlU = pnlU(-0.20);

  const scores: EngineScores = applicable
    ? {
        downsideScore:   97,
        costScore:       clamp(100 - costPct * 4000),
        liquidityScore:  85, // OTC, nessun margine giornaliero
        upsideScore:     0,
        simplicityScore: 90, // singolo contratto OTC
        basisScore:      62, // OTC su misura ma rischio controparte/basis
      }
    : { downsideScore: 0, costScore: 0, liquidityScore: 0, upsideScore: 0, simplicityScore: 0, basisScore: 0 };

  return {
    type: 'FORWARD_SWAP',
    name: 'Forward / Swap OTC',
    applicable,
    notApplicableReason: applicable
      ? undefined
      : `Categoria ${exp.category} non standard per forward OTC. Preferire futures exchange-traded.`,
    notional, hedgeCost: applicable ? spread : 0, hedgeCostPct: applicable ? costPct : 0,
    marginRequired: 0,
    downsideProtection: applicable ? 97 : 0,
    upsideRetention: 0,
    savedValueBear: applicable ? bearPnlH - bearPnlU : 0,
    roiHedged: applicable ? (pnlH(0) / notional) * 100 : 0,
    scores,
    compositeScore: applicable ? composite(scores) : 0,
    scenarios: buildScenarios(
      applicable ? pnlH : pnlU,
      pnlU,
    ),
    pros: applicable ? [
      'Nessuna margin call giornaliera — semplicità operativa massima',
      'Costo minimo (solo spread bid-ask, ~0.2%)',
      'Prezzo futuro bloccato con certezza assoluta',
      'Ideale per pianificazione dei flussi di cassa aziendali',
    ] : [],
    cons: applicable ? [
      'Nessuna partecipazione ai rialzi sopra il prezzo forward',
      'Rischio controparte OTC (banca) — richiede accordo ISDA/EMIR',
      'Meno liquidità rispetto ai futures exchange-traded',
      'Difficile uscire anticipatamente senza penali',
    ] : ['Non applicabile per questa categoria di commodity.'],
    rationale: applicable
      ? `Contratto forward OTC (banca/intermediario) per ${exp.horizon}. ` +
        `Prezzo bloccato a ${(exp.spotPrice * (1 + 0.035 * T)).toFixed(2)} ${exp.currency} (forward). ` +
        `Costo solo bid-ask: ${fmtEur(spread)} (${(costPct * 100).toFixed(2)}%). ` +
        `Nessun margine giornaliero. Richiede accordo ISDA/EMIR con la banca.`
      : `Non applicabile per categoria ${exp.category}.`,
    shortLabel: 'OTC semplice · no margine · no upside',
  };
}

function buildPartialHedge(
  exp: Exposure, notional: number, T: number,
): EngineCandidate {
  const rolls = Math.max(1, Math.ceil(T / 0.25));
  const fullRollCost = notional * 0.003 * rolls;
  const cost = fullRollCost * 0.5; // copre solo il 50%
  const costPct = cost / notional;
  const margin = notional * 0.06; // 50% del margine futures

  const pnlH = (d: number) => d * notional * 0.5 - cost;
  const pnlU = (d: number) => d * notional;

  const bearPnlH = pnlH(-0.20);
  const bearPnlU = pnlU(-0.20);
  const bullPnlH = pnlH(0.20);
  const bullPnlU = pnlU(0.20);

  const downsideProt = clamp((1 - Math.abs(Math.min(bearPnlH, 0)) / Math.abs(bearPnlU)) * 100);
  const upsideRet    = clamp((bullPnlH / bullPnlU) * 100);

  const scores: EngineScores = {
    downsideScore:   downsideProt,
    costScore:       clamp(100 - costPct * 3500),
    liquidityScore:  clamp(100 - (margin / notional) * 480),
    upsideScore:     upsideRet,
    simplicityScore: 70,
    basisScore:      70,
  };

  return {
    type: 'PARTIAL_HEDGE',
    name: 'Hedge Parziale 50%',
    applicable: true,
    notional, hedgeCost: cost, hedgeCostPct: costPct,
    marginRequired: margin,
    downsideProtection: downsideProt,
    upsideRetention: upsideRet,
    savedValueBear: bearPnlH - bearPnlU,
    roiHedged: (pnlH(0) / notional) * 100,
    scores,
    compositeScore: composite(scores),
    scenarios: buildScenarios(pnlH, pnlU),
    pros: [
      `Upside parziale mantenuto (${upsideRet.toFixed(0)}%) — partecipazione ai rialzi`,
      'Costo ridotto vs copertura completa (margine: ' + fmtEur(margin) + ')',
      'Flessibile: ratio aumentabile in caso di peggioramento scenario',
      'Strategia pragmatica per budget di hedging limitato',
    ],
    cons: [
      `Protezione parziale al ribasso (${downsideProt.toFixed(0)}%) — perdita residua possibile`,
      'Margin call su 50% della posizione futures',
      'Non adatto per contratti a prezzo fisso con clienti',
      'Richiede monitoraggio continuo per eventuale ribilanciamento',
    ],
    rationale:
      `Copertura del 50% tramite futures short. Bilancia protezione e partecipazione al rialzo. ` +
      `Costo marginale: ${fmtEur(cost)}, margine: ${fmtEur(margin)}. ` +
      `Consigliato quando l'incertezza direzionale è elevata o il budget di copertura è limitato.`,
    shortLabel: 'Equilibrio 50/50 · costo basso · upside parziale',
  };
}

function buildUnhedged(notional: number): EngineCandidate {
  const pnlU = (d: number) => d * notional;
  const baseScores: EngineScores = {
    downsideScore: 0, costScore: 100, liquidityScore: 100,
    upsideScore: 100, simplicityScore: 100, basisScore: 50,
  };
  return {
    type: 'UNHEDGED',
    name: 'Non Hedged (Baseline)',
    applicable: true,
    notional, hedgeCost: 0, hedgeCostPct: 0,
    marginRequired: 0,
    downsideProtection: 0,
    upsideRetention: 100,
    savedValueBear: 0,
    roiHedged: 0,
    scores: baseScores,
    compositeScore: composite(baseScores),
    scenarios: buildScenarios(pnlU, pnlU),
    pros: [
      'Nessun costo di copertura',
      'Massima partecipazione ai rialzi',
      'Nessun margine da allocare',
    ],
    cons: [
      `Piena perdita al ribasso — fino a ${fmtEur(Math.abs(pnlU(-0.20)))} a -20%`,
      'Nessuna certezza sui ricavi futuri',
      'Non adatto per budget/forecast aziendali',
    ],
    rationale:
      `Nessuna copertura. Piena esposizione al rischio di mercato. ` +
      `Perdita potenziale a -20%: ${fmtEur(Math.abs(pnlU(-0.20)))}. Upside completo.`,
    shortLabel: 'Nessuna protezione · massimo upside · zero costo',
  };
}

// ─── Motivazione italiana ─────────────────────────────────────────────────────

function buildMotivation(
  best: EngineCandidate,
  baseline: EngineCandidate,
  exp: Exposure,
  sigma: number,
): string {
  const notStr = fmtEur(best.notional);
  const bearSaved = fmtEur(Math.abs(best.savedValueBear));

  let why = '';
  switch (best.type) {
    case 'FORWARD_SWAP':
      why = `Con costo minimo (${(best.hedgeCostPct * 100).toFixed(2)}% del nozionale) e nessun margine giornaliero, offre la massima semplicità operativa e protezione quasi totale (${best.downsideProtection.toFixed(0)}%).`;
      break;
    case 'PROTECTIVE_PUT':
      why = `Il premio BSM (${(best.hedgeCostPct * 100).toFixed(2)}% del nozionale, vol ${(sigma * 100).toFixed(0)}%) garantisce il floor al ribasso mantenendo ${best.upsideRetention.toFixed(0)}% dell'upside potenziale.`;
      break;
    case 'COLLAR':
      why = `Costo netto quasi nullo (${fmtEur(best.hedgeCost)}) con floor/cap ±5%: bilanciamento ottimale tra protezione e rinuncia al rialzo sopra il cap.`;
      break;
    case 'FUTURES':
      why = `Massima protezione al ribasso (${best.downsideProtection.toFixed(0)}%) con costi di roll minimi. Ideale per hedge accounting IFRS 9 o contratti a prezzo fisso con clienti.`;
      break;
    case 'PARTIAL_HEDGE':
      why = `Volatilità contenuta (${(sigma * 100).toFixed(0)}%): la copertura parziale 50% bilancia protezione e partecipazione al rialzo senza sovrappagare il hedge.`;
      break;
  }

  return (
    `**${best.name}** è la strategia ottimale per ${exp.commodity} (nozionale ${notStr}, orizzonte ${exp.horizon}). ` +
    why +
    ` Rispetto al non hedged, salva ${bearSaved} nello scenario di ribasso −20%. ` +
    `Score composito: ${best.compositeScore.toFixed(0)}/100 ` +
    `(downside ${best.scores.downsideScore.toFixed(0)}·costo ${best.scores.costScore.toFixed(0)}·liquidità ${best.scores.liquidityScore.toFixed(0)}·upside ${best.scores.upsideScore.toFixed(0)}).`
  );
}

// ─── Assunzioni ───────────────────────────────────────────────────────────────

function buildAssumptions(exp: Exposure, sigma: number, T: number): string[] {
  return [
    `Volatilità annualizzata: ${(sigma * 100).toFixed(0)}% (stima storica per categoria ${exp.category})`,
    `Tasso risk-free: 3.5% annuo (EBC/BCE, approssimazione)`,
    `Strike put: 95% dello spot (5% OTM, prassi PMI)`,
    `Strike call (collar): 105% dello spot`,
    `Costo roll futures: 0.3% per roll trimestrale`,
    `Spread forward OTC: 0.2% del nozionale`,
    `Margine futures: 12% del nozionale; short call: 8%`,
    `Orizzonte: ${exp.horizon} = ${T.toFixed(2)} anni`,
    `Prezzi opzioni calcolati con BSM (senza smile di volatilità)`,
    `Scenari payoff basati su movimenti ±20% e flat`,
  ];
}

// ─── Main export ──────────────────────────────────────────────────────────────

export class StrategyEngine {
  /**
   * Analizza tutte le esposizioni e restituisce il risultato sull'esposizione
   * con nozionale più alto (candidato principale per il rischio).
   */
  static analyze(exposures: Exposure[]): EngineResult | null {
    if (exposures.length === 0) return null;
    // Esposizione con nozionale maggiore
    const primary = exposures.reduce((a, b) =>
      a.quantity * a.spotPrice >= b.quantity * b.spotPrice ? a : b,
    );
    return this.analyzeOne(primary);
  }

  static analyzeOne(exp: Exposure): EngineResult {
    const notional = exp.quantity * exp.spotPrice;
    const sigma    = VOL[exp.category] ?? 0.25;
    const T        = toYears(exp.horizon);

    // Genera tutti i candidati
    const raw: EngineCandidate[] = [
      buildFutures(exp, notional, T),
      buildProtectivePut(exp, notional, T, sigma),
      buildCollar(exp, notional, T, sigma),
      buildForwardSwap(exp, notional, T),
      buildPartialHedge(exp, notional, T),
    ];

    const baseline = buildUnhedged(notional);

    // Filtra per budget (se impostato dall'utente)
    const budget = exp.maxHedgeBudget ?? Infinity;
    const withinBudget = (c: EngineCandidate) =>
      !c.applicable || c.hedgeCost <= budget;

    // Escludi non applicabili dal ranking (ma li includi per trasparenza)
    const ranked = [...raw]
      .filter((c) => c.applicable && withinBudget(c))
      .sort((a, b) => b.compositeScore - a.compositeScore);

    // Include non applicabili e fuori budget in fondo
    const notApplicable = raw.filter((c) => !c.applicable || !withinBudget(c));
    const candidates = [...ranked, ...notApplicable];

    const recommended  = ranked[0] ?? raw.sort((a, b) => b.compositeScore - a.compositeScore)[0];
    const alternatives = ranked.slice(1);

    // Calcola VaR sull'esposizione primaria con la strategia raccomandata
    const varMetrics = computeVaR(
      notional, sigma, T,
      recommended.hedgeCost,
      recommended.downsideProtection,
    );

    return {
      exposureId:    exp.id,
      commodity:     exp.commodity,
      notional,
      spotPrice:     exp.spotPrice,
      volatility:    sigma,
      horizon:       exp.horizon,
      generatedAt:   new Date().toISOString(),
      candidates,
      recommended,
      alternatives,
      baseline,
      rankingMotivation: buildMotivation(recommended, baseline, exp, sigma),
      weightsSummary:
        'Downside 35% · Costo 20% · Liquidità 15% · Upside 15% · Semplicità 10% · Basis 5%',
      assumptions: buildAssumptions(exp, sigma, T),
      var: varMetrics,
      riskTolerance: exp.riskTolerance,
      maxHedgeBudget: exp.maxHedgeBudget,
    };
  }
}
