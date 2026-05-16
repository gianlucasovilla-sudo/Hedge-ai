export interface Exposure {
  id: string;
  name: string;
  commodity: string;
  category: 'ENERGY' | 'METALS' | 'AGRICULTURE' | 'DAIRY' | 'FX' | 'RATES';
  quantity: number;
  unit: string;
  spotPrice: number;
  currency: string;
  horizon: string;
  hedgeRatio: number;
  riskTolerance?: 'LOW' | 'MEDIUM' | 'HIGH';
  maxHedgeBudget?: number;
  linkedDerivativeId?: string;
  spotPriceTimestamp?: string;
  spotPriceSource?: string;
  createdAt: string;
}

export interface StrategyLeg {
  side: 'BUY' | 'SELL';
  instrument: 'FUTURE' | 'PUT' | 'CALL' | 'COLLAR' | 'SWAP';
  underlying: string;
  ticker?: string;
  strike?: number;
  expiry: string;
  quantity: number;
  contracts: number;
  theoreticalPrice: number;
  marginEstimate: number;
  purpose: string;
}

export interface ExecutionOrder {
  legId: string;
  side: 'BUY' | 'SELL';
  instrument: string;
  underlying: string;
  ticker?: string;
  strike?: number;
  expiry: string;
  quantity: number;
  referencePrice: number;
  marginEstimate: number;
  purpose: string;
  warnings: string[];
}

export interface StrategyMetrics {
  efficiencyScore: number;
  costOfHedgingBps: number;
  maxDrawdownProtection: number;
  hedgeEffectiveness: number;
  upsideRetention: number;
  downsideProtection: number;
  hedgeCost: number;
  marginEstimate: number;
}

export interface ScenarioMetrics {
  scenario: string;
  pnlUnhedged: number;
  pnlHedged: number;
  roi: number;
}

export type HedgeStrategyType =
  | 'LONG_HEDGE'
  | 'SHORT_HEDGE'
  | 'PROTECTIVE_PUT'
  | 'COVERED_CALL'
  | 'COLLAR'
  | 'ZERO_COST_COLLAR'
  | 'TAIL_HEDGE'
  | 'BUFFER'
  | 'LONG_HEDGE_TAIL'
  | 'COLLAR_BUFFER'
  | 'FUTURES_HEDGE'
  | 'STACK_ROLL'
  | 'IR_SWAP'
  | 'FX_FORWARD';

export interface StrategyRecommendation {
  id: string;
  strategyType: HedgeStrategyType;
  strategyName: string;
  exposureId: string;
  legs: StrategyLeg[];
  metrics: StrategyMetrics;
  scenarios: ScenarioMetrics[];
  expectedRoi: number;
  worstCaseRoi: number;
  maxLoss: number;
  confidenceScore: number;
  rationale: string;
  aiScore: number;
  isRecommended: boolean;
  tag: 'AI_RECOMMENDED' | 'BALANCED' | 'AGGRESSIVE' | 'DEFENSIVE';
  explanation: StrategyExplanation;
  orders: ExecutionOrder[];
}

export interface StrategyExplanation {
  definition: string;
  objective: string;
  whenToUse: string;
  advantages: string[];
  limitations: string[];
  marketUp: string;
  marketDown: string;
  marketFlat: string;
  timeImpact: string;
  volatilityImpact: string;
  aiPenaltyScenarios: string[];
}

export interface ActiveStrategy {
  id: string;
  strategyType: string;
  strategyName: string;
  exposureId: string;
  legs: StrategyLeg[];
  expectedRoi: number;
  worstCaseRoi: number;
  maxLoss: number;
  hedgeCost: number;
  marginEstimate: number;
  confidenceScore: number;
  rationale: string;
  updatedAt: string;
  status: 'ACTIVE' | 'SIMULATED' | 'PENDING';
  scenarios?: ScenarioMetrics[];
}

export interface DerivativeInstrument {
  id: string;
  ticker: string;
  underlying: string;
  type: 'FUTURE' | 'OPTION' | 'SWAP';
  optionType?: 'CALL' | 'PUT';
  strike?: number;
  expiry: string;
  contractSize: number;
  multiplier?: number;
  currency: string;
  exchange: string;
  segment?: string;
  isActive: boolean;
  lastUpdate: string;
}

export interface DerivativeQuote {
  instrumentId: string;
  bid?: number;
  ask?: number;
  last?: number;
  change?: number;
  changePct?: number;
  volume?: number;
  openInterest?: number;
  timestamp: string;
  dataQuality: 'REALTIME' | 'DELAYED' | 'REFERENCE' | 'MOCK';
}

export interface FavoriteDerivative {
  instrumentId: string;
  addedAt: string;
}

export interface BalanceData {
  liquidity: number;
  ebitda: number;
  revenue: number;
  maxBudget: number;
}

export interface RiskProfile {
  capacityPct: number;
  riskTier: 'LOW' | 'MEDIUM' | 'HIGH' | 'UNDEFINED';
  lvrRatio: string;
  financingScore: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface ChatContext {
  activeStrategy?: ActiveStrategy;
  currentPage: string;
  exposures: Exposure[];
}

// ─── Auth ────────────────────────────────────────────────────────────────────
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: 'executive' | 'analyst' | 'admin';
}

// ─── Profile ─────────────────────────────────────────────────────────────────
export interface UserProfile {
  userId: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  avatarInitials: string;
  updatedAt: string;
}

export interface ClientProfile {
  id: string;
  ragioneSociale: string;
  piva?: string;
  settore?: string;
  indirizzo?: string;
  città?: string;
  paese?: string;
  website?: string;
  referente?: string;
  telefono?: string;
  emailAzienda?: string;
  updatedAt: string;
}

export interface ClientNotes {
  id: string;
  clientId: string;
  content: string;
  category: 'GENERALE' | 'STRATEGIA' | 'RISCHIO' | 'OPERATIVA';
  createdAt: string;
  updatedAt: string;
}

// ─── Spot Price ───────────────────────────────────────────────────────────────
export interface SpotPriceResult {
  underlying: string;
  price: number | null;
  currency: string;
  timestamp: string;
  sourceLabel: string;
  dataQuality: 'REALTIME' | 'DELAYED' | 'REFERENCE' | 'MOCK' | 'UNAVAILABLE';
  error?: string;
}

// ─── Contact ─────────────────────────────────────────────────────────────────
export interface ContactFormData {
  nome?: string;
  email: string;
  oggetto?: string;
  messaggio: string;
}

export interface ContactFormState {
  status: 'idle' | 'loading' | 'success' | 'error';
  error?: string;
}

// ─── Greeks & VaR ────────────────────────────────────────────────────────────

export interface GreeksMetrics {
  delta: number;   // Δ — sensibilità al prezzo del sottostante (−1..0 per put lunga)
  gamma: number;   // Γ — tasso di variazione del delta
  theta: number;   // Θ — decadimento giornaliero del premio (EUR/giorno)
  vega: number;    // ν — variazione del premio per +1% di volatilità implicita (EUR)
  rho?: number;    // ρ — variazione per +1% del tasso risk-free (EUR)
}

export interface VaRMetrics {
  daily95: number;   // VaR giornaliero al 95% (EUR) — posizione non hedged
  daily99: number;   // VaR giornaliero al 99% (EUR)
  horizon95: number; // VaR sull'orizzonte completo al 95% (EUR)
  horizon99: number; // VaR sull'orizzonte completo al 99% (EUR)
  hedgedDaily95: number; // VaR giornaliero al 95% dopo hedge
  hedgedDaily99: number;
  varReduction: number; // % riduzione VaR grazie all'hedge
}

// ─── Strategy Engine (motore scoring PMI) ────────────────────────────────────

export type EngineStrategyType =
  | 'FUTURES'
  | 'PROTECTIVE_PUT'
  | 'COLLAR'
  | 'FORWARD_SWAP'
  | 'PARTIAL_HEDGE'
  | 'UNHEDGED';

export interface EngineScores {
  downsideScore:   number; // 0-100 — protezione ribasso (peso 35%)
  costScore:       number; // 0-100 — costo (peso 20%)
  liquidityScore:  number; // 0-100 — liquidità/margini (peso 15%)
  upsideScore:     number; // 0-100 — upside retention (peso 15%)
  simplicityScore: number; // 0-100 — semplicità (peso 10%)
  basisScore:      number; // 0-100 — basis/liquidità strumento (peso 5%)
}

export interface EngineScenario {
  label:       string;
  priceChange: number; // -0.20, 0, +0.20
  pnlUnhedged: number; // P&L senza hedge (EUR)
  pnlHedged:   number; // P&L con hedge (EUR)
  savedValue:  number; // valore salvato rispetto al non hedged (EUR)
}

export interface EngineCandidate {
  type:               EngineStrategyType;
  name:               string;
  applicable:         boolean;
  notApplicableReason?: string;
  // Metriche finanziarie
  notional:           number;
  hedgeCost:          number;    // costo assoluto EUR
  hedgeCostPct:       number;    // % del nozionale
  marginRequired:     number;    // margine richiesto EUR
  // KPI
  downsideProtection: number;    // % protezione ribasso
  upsideRetention:    number;    // % upside mantenuto
  savedValueBear:     number;    // valore salvato scenario -20%
  roiHedged:          number;    // ROI scenario base con hedge
  // Scoring
  scores:             EngineScores;
  compositeScore:     number;    // 0-100 ponderato
  // Payoff
  scenarios:          EngineScenario[];
  // Greeks (solo per strategie con opzioni)
  greeks?:            GreeksMetrics;
  // Pro/Contro
  pros:               string[];
  cons:               string[];
  // Testo
  rationale:          string;
  shortLabel:         string;
}

export interface EngineResult {
  exposureId:        string;
  commodity:         string;
  notional:          number;
  spotPrice:         number;
  volatility:        number;  // vol annualizzata stimata
  horizon:           string;
  generatedAt:       string;
  candidates:        EngineCandidate[]; // ranked per compositeScore
  recommended:       EngineCandidate;
  alternatives:      EngineCandidate[];
  baseline:          EngineCandidate;  // UNHEDGED
  rankingMotivation: string;           // spiegazione italiana perché è la migliore
  weightsSummary:    string;           // riepilogo pesi
  assumptions:       string[];         // assunzioni esplicite
  var:               VaRMetrics;       // Value at Risk metriche
  riskTolerance?:    'LOW' | 'MEDIUM' | 'HIGH';
  maxHedgeBudget?:   number;
}
