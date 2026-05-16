/**
 * StrategyRecommendationService
 *
 * Orchestrates the full AI quantitative pipeline:
 *   GarchVolatilityModule → OptionPricingModule (BSM+Heston) →
 *   PortfolioOptimizationModule (Markowitz + RL) →
 *   WalkForwardValidator → StrategySelectorAI
 *
 * Produces 3 StrategyRecommendation objects ranked by AI composite score,
 * with Italian explanations from the StrategySelectorAI layer.
 *
 * ─── CONTESTO OPERATIVO ──────────────────────────────────────────────────────
 * Il cliente VENDE il prodotto fisico (es. cacao, petrolio, grano).
 * I derivati raccomandati sono SOLO copertura finanziaria — NON comportano
 * consegna fisica. Il rischio coperto è il calo dei prezzi di vendita.
 *   • Rialzo prezzi  → beneficio sul fisico (P&L positivo non hedged)
 *   • Ribasso prezzi → perdita sul fisico (P&L negativo non hedged)
 * La copertura limita la perdita nel caso di ribasso.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import {
  Exposure,
  StrategyRecommendation,
  StrategyLeg,
  ExecutionOrder,
  StrategyMetrics,
  ScenarioMetrics,
  StrategyExplanation,
} from '../types';
import { GarchVolatilityModule } from './ai/GarchVolatilityModule';
import { BSMModel, HestonModel, hestonParamsForAsset } from './ai/OptionPricingModule';
import { MarkowitzOptimizer, RLPositionSizer } from './ai/PortfolioOptimizationModule';
import { WalkForwardValidator } from './ai/WalkForwardValidator';
import {
  StrategySelectorAI,
  CandidateScore,
  AISelectionResult,
  StrategyCandidate,
} from './ai/StrategySelectorAI';
import { MlApiService, type MlPrediction } from './MlApiService';

function generateId(): string {
  return Math.random().toString(36).substring(2, 11);
}

// ─── Build Italian StrategyExplanation per tipo ───────────────────────────────

function buildExplanationIT(
  strategy: StrategyCandidate,
  score: CandidateScore,
  aiResult: AISelectionResult,
  exposure: Exposure,
): StrategyExplanation {
  const putStrike  = Math.round(exposure.spotPrice * 0.965);
  const callStrike = Math.round(exposure.spotPrice * 1.08);
  const otmStrike  = Math.round(exposure.spotPrice * 0.92);

  switch (strategy) {

    case 'LONG_HEDGE':
      return {
        definition: 'Il **Long Hedge con Futures** è l\'acquisto di contratti futures per bloccare il prezzo di acquisto di una commodity. Tipico per aziende che devono acquistare materie prime.',
        objective: 'Proteggersi da un rialzo del prezzo del sottostante, fissando il costo di acquisto a un livello definito.',
        whenToUse: 'Ideale per acquirenti di commodity in regime BULL o ad alta volatilità. Adatto per contratti a prezzo fisso con clienti e IFRS 9.',
        advantages: ['Protezione totale dal rialzo prezzi', 'Nessun premio da pagare (solo margini)', 'Prezzi trasparenti di borsa', 'Compatibile IFRS 9'],
        limitations: ['Nessuna partecipazione al ribasso dei prezzi', 'Margin call giornaliere', 'Rischio roll ad ogni scadenza', 'Basis risk se il sottostante differisce'],
        marketUp: `Copertura efficace: il guadagno sul futures compensa il maggior costo di acquisto. P&L netto ≈ prezzo bloccato. ${aiResult.garchInsight}`,
        marketDown: `Perdita sul futures, guadagno sull'acquisto fisico a prezzi più bassi. P&L netto ≈ prezzo bloccato (opportunità mancata). ${aiResult.rlInsight}`,
        marketFlat: 'P&L quasi nullo al netto dei costi di roll. Scenario neutro.',
        timeImpact: 'I costi di carry si accumulano nel tempo. Monitorare costo di roll ad ogni scadenza.',
        volatilityImpact: `Neutro sul premio, ma alta volatilità aumenta i bid-ask spread e i margini richiesti. ${aiResult.wfInsight}`,
        aiPenaltyScenarios: [`Score: ${score.compositeScore}/100`, 'Basso open interest nella scadenza target', 'Forte backwardation (costi di roll elevati)'],
      };

    case 'SHORT_HEDGE':
      return {
        definition: 'Lo **Short Hedge con Futures** è la vendita di contratti futures per bloccare il prezzo di vendita. Tipico per produttori e venditori di commodity.',
        objective: 'Proteggersi da un ribasso del prezzo di vendita, garantendo un ricavo minimo predeterminato.',
        whenToUse: 'Ideale per produttori di commodity in regime BEAR o quando si prevede un calo dei prezzi. Copertura ricavi per bilancio preventivo.',
        advantages: ['Protezione totale dal ribasso prezzi', 'Nessun premio da pagare', 'Ricavo di vendita garantito', 'Compatibile IFRS 9'],
        limitations: ['Nessuna partecipazione al rialzo', 'Margin call se i prezzi salgono', 'Rischio roll', 'Basis risk potenziale'],
        marketUp: `Perdita sul futures compensata dal maggior ricavo fisico. P&L netto ≈ prezzo bloccato (opportunità mancata). ${aiResult.rlInsight}`,
        marketDown: `Guadagno sul futures compensa il calo dei ricavi fisici. Protezione quasi perfetta. ${aiResult.garchInsight}`,
        marketFlat: 'P&L quasi nullo. Costi di roll minimali. Scenario neutro.',
        timeImpact: 'Neutro sui singoli contratti, costi di roll si accumulano nel tempo.',
        volatilityImpact: `Neutro sul costo, ma alta volatilità aumenta la probabilità di margin call. ${aiResult.wfInsight}`,
        aiPenaltyScenarios: [`Score: ${score.compositeScore}/100`, 'Basso open interest', 'Elevata backwardation (costi di roll)'],
      };

    case 'PROTECTIVE_PUT':
      return {
        definition: 'La **Protective Put** è l\'acquisto di un\'opzione put che garantisce il diritto di vendere (o compensare) allo strike price, proteggendo la posizione dal ribasso.',
        objective: 'Limitare la perdita massima al costo del premio mantenendo piena partecipazione ai rialzi.',
        whenToUse: 'Ideale in regimi di alta volatilità. Consigliata quando il budget consente il pagamento del premio e si vuole mantenere l\'upside.',
        advantages: ['Piena partecipazione al rialzo', 'Perdita massima nota', 'Nessuna margin call oltre il premio', 'Flessibile: può essere rullata'],
        limitations: ['Premio reale da pagare', 'Theta erode il valore nel tempo', 'Richiede liquidità nel mercato opzioni'],
        marketUp: `Partecipazione piena al rialzo. P&L = guadagno − premio. ${aiResult.pricingInsight}`,
        marketDown: `Protetto sotto lo strike (${putStrike} ${exposure.currency}). Perdita massima = premio. ${aiResult.garchInsight}`,
        marketFlat: 'Il premio decade (theta). Perdita = premio pagato. Rischio theta massimo a 30gg dalla scadenza.',
        timeImpact: 'Negativo — theta riduce il valore ogni giorno. Perdita ~30% negli ultimi 30gg.',
        volatilityImpact: `Positivo — vega: la vol più alta aumenta il valore della put. ${aiResult.garchInsight}`,
        aiPenaltyScenarios: [`Premio > 3% nozionale (score: ${score.quantScore}/100)`, 'Scadenza < 21 giorni', 'Basso open interest nello strike target'],
      };

    case 'COVERED_CALL':
      return {
        definition: 'La **Covered Call** è la vendita di un\'opzione call su una posizione long esistente, generando reddito dal premio incassato.',
        objective: 'Generare reddito aggiuntivo (premio) rinunciando al potenziale di rialzo sopra lo strike call.',
        whenToUse: 'Ideale in mercati piatti o leggermente rialzisti (regime SIDEWAYS/BULL moderato). Adatta quando si detiene la commodity e non si prevede un forte rialzo.',
        advantages: ['Reddito immediato da premio', 'Riduce il costo medio della posizione', 'Beneficia dal decadimento temporale (theta positivo)', 'Semplice da implementare'],
        limitations: ['Upside limitato allo strike call', 'Posizione non completamente protetta al ribasso', 'Richiede margini se non si ha il sottostante fisico'],
        marketUp: `Guadagni limitati allo strike (${callStrike} ${exposure.currency}). Premio incassato compensa parzialmente la perdita dell\'upside. ${aiResult.rlInsight}`,
        marketDown: 'Il premio incassato mitiga parzialmente la perdita. Protezione al ribasso limitata solo al valore del premio.',
        marketFlat: 'Scenario migliore: il premio decade a favore del venditore. P&L = premio incassato.',
        timeImpact: 'Positivo — theta lavora a favore del venditore della call. Massimo beneficio a scadenza.',
        volatilityImpact: `Negativo — la vol più alta aumenta il valore della call venduta (perdita potenziale). ${aiResult.pricingInsight}`,
        aiPenaltyScenarios: [`Score: ${score.compositeScore}/100`, 'Mercato fortemente rialzista (opportunità mancata)', 'Alta vol implicita (call cara, rischio esercizio)'],
      };

    case 'COLLAR':
      return {
        definition: 'Il **Collar** combina l\'acquisto di una put (floor) con la vendita di una call (cap). Il premio incassato dalla call finanzia la put.',
        objective: 'Definire un range di P&L garantito con costo netto quasi nullo, sacrificando rialzo oltre il cap.',
        whenToUse: 'Quando il budget è limitato e si vuole protezione al ribasso senza esborso iniziale significativo.',
        advantages: ['Costo netto quasi nullo', 'Floor e ceiling chiari', 'Nessun esborso iniziale', 'Riduce basis risk'],
        limitations: ['Upside limitato allo strike call', 'La call venduta richiede margine', 'Più complesso da gestire'],
        marketUp: `Guadagni limitati a ${callStrike} ${exposure.currency}. ${aiResult.rlInsight}`,
        marketDown: `Protetto sotto ${putStrike} ${exposure.currency}. La put si apprezza compensando le perdite.`,
        marketFlat: 'P&L netto quasi nullo. Entrambe le opzioni scadono senza valore. Scenario ottimale per il collar.',
        timeImpact: 'Relativamente neutro — theta put e call si compensano parzialmente.',
        volatilityImpact: `Parzialmente neutro — put lunga beneficia della vol, call corta penalizza. ${aiResult.pricingInsight}`,
        aiPenaltyScenarios: [`Score: ${score.compositeScore}/100`, 'Strike call < 5% sopra spot (rinuncia eccessiva)', 'Strike put > 8% sotto spot (protezione insufficiente)'],
      };

    case 'TAIL_HEDGE':
      return {
        definition: 'Il **Tail Hedge** usa opzioni put OTM (out-of-the-money, ~20-delta) per proteggersi da eventi estremi di mercato (code di distribuzione, cigni neri).',
        objective: 'Protezione economica da eventi rari ma catastrofici: crolli di prezzo superiori all\'8-10%.',
        whenToUse: 'Sempre utile come strato aggiuntivo in regimi di alta volatilità, prima di eventi macro (OPEC, guerre, crisi). Complementare ad altre strategie.',
        advantages: ['Costo molto basso (put OTM 15-20% più economiche)', 'Protezione da eventi estremi', 'Può essere combinato con altre strategie', 'Non limita l\'upside'],
        limitations: ['Nessuna protezione per perdite moderate', 'Il premio è perso se l\'evento estremo non si verifica', 'Richiede monitoraggio attivo degli strike OTM'],
        marketUp: `Nessuna limitazione. Il premio OTM è relativamente piccolo. ${aiResult.garchInsight}`,
        marketDown: `Protezione attivata oltre la soglia OTM (~${otmStrike} ${exposure.currency}). Payoff crescente per perdite estreme.`,
        marketFlat: 'Il premio OTM decade — perdita limitata al costo della put OTM.',
        timeImpact: 'Negativo ma contenuto — il theta è ridotto per opzioni OTM lontane dalla scadenza.',
        volatilityImpact: `Molto positivo — la vol spike (cigni neri) aumenta drasticamente il valore della put OTM. ${aiResult.garchInsight}`,
        aiPenaltyScenarios: [`Score: ${score.compositeScore}/100`, 'Strike OTM troppo lontano (rischio di non attivazione)', 'Bassa liquidità nelle opzioni OTM profonde'],
      };

    case 'BUFFER':
      return {
        definition: 'La **Buffer Strategy** è una struttura opzionale che assorbe le prime perdite fino a una soglia (buffer), riducendo anche il potenziale upside (cap).',
        objective: 'Protezione parziale al ribasso con assorbimento automatico delle prime perdite, mantenendo partecipazione moderata all\'upside.',
        whenToUse: 'In regimi di volatilità moderata quando si vuole protezione selettiva senza collar completo. Adatta per budget intermedi.',
        advantages: ['Protezione automatica delle perdite moderate', 'Mantiene parte dell\'upside', 'Costo struttura contenuto', 'Range di protezione flessibile'],
        limitations: ['Nessuna protezione oltre il buffer (perdite > 10%)', 'Upside limitato al cap (5%)', 'Struttura complessa da prezzare', 'Meno liquido di futures/opzioni vanilla'],
        marketUp: `Partecipazione limitata al cap (~5%). ${aiResult.rlInsight}`,
        marketDown: 'Prime perdite fino al buffer (10%) assorbite automaticamente. Perdite oltre il buffer trasmesse integralmente.',
        marketFlat: 'Scenario ottimale: nessuna perdita realizzata, buffer non consumato.',
        timeImpact: 'Dipende dalla struttura — il delta hedging del buffer ha costo di carry nel tempo.',
        volatilityImpact: `Costo struttura aumenta con la volatilità. ${aiResult.pricingInsight}`,
        aiPenaltyScenarios: [`Score: ${score.compositeScore}/100`, 'Volatilità > 40% (struttura molto costosa)', 'Buffer < 5% (protezione insufficiente)'],
      };

    case 'LONG_HEDGE_TAIL':
      return {
        definition: 'La combo **Long Hedge + Tail Hedge** combina futures per la copertura base (70%) con put OTM per la protezione da eventi estremi (30%).',
        objective: 'Copertura completa dal rialzo prezzi (futures) con strato aggiuntivo di protezione da spike estremi (put OTM).',
        whenToUse: 'In regimi HIGH_VOL o BULL con rischio di eventi estremi. Per posizioni di grandi dimensioni dove il tail risk è significativo.',
        advantages: ['Copertura completa dal rialzo (futures)', 'Protezione da eventi estremi (put OTM)', 'Costo tail hedge contenuto', 'Complementarità delle due strategie'],
        limitations: ['Gestione doppia posizione (futures + opzione)', 'Costo combinato più alto del solo futures', 'Margin call sui futures', 'Complessità operativa'],
        marketUp: `Copertura dal rialzo via futures. Put OTM scade senza valore. ${aiResult.garchInsight}`,
        marketDown: `Perdita sui futures compensata dal ribasso fisico. Put OTM si attiva se ribasso > soglia OTM. ${aiResult.rlInsight}`,
        marketFlat: 'Costo netto = costo put OTM + eventuali costi di roll futures.',
        timeImpact: 'Negativo sulla put OTM (theta), neutro sui futures.',
        volatilityImpact: `La put OTM beneficia della vol spike. I futures sono neutri alla volatilità. ${aiResult.garchInsight}`,
        aiPenaltyScenarios: [`Score: ${score.compositeScore}/100`, 'Alta backwardation (costi roll futures)', 'Liquidità bassa per put OTM specifica'],
      };

    case 'COLLAR_BUFFER':
    default:
      return {
        definition: 'La combo **Collar + Buffer** è una struttura ibrida che combina il collar classico (60%) con una struttura buffer (40%) per doppio strato di protezione.',
        objective: 'Protezione completa a costo contenuto: collar per il range P&L e buffer per l\'assorbimento delle perdite moderate.',
        whenToUse: 'In regime HIGH_VOL con budget limitato. Per posizioni che richiedono sia protezione range (collar) che assorbimento perdite (buffer).',
        advantages: ['Doppia protezione: range + buffer', 'Costo netto ridotto', 'Flessibilità nella struttura', 'Adatta a mercati incerti'],
        limitations: ['Struttura complessa (4 gambe potenziali)', 'Upside molto limitato', 'Richiede esperienza nella gestione', 'Costo implicito del buffer'],
        marketUp: `Upside doppiamente limitato (collar cap + buffer cap). ${aiResult.rlInsight}`,
        marketDown: 'Protezione doppia: collar floor limita le perdite, buffer assorbe le prime perdite moderate.',
        marketFlat: 'Scenario buono: collar a costo quasi nullo, buffer non consumato.',
        timeImpact: 'Complesso — dipende dal mix collar/buffer. Il theta del collar è quasi neutro, il carry del buffer è negativo.',
        volatilityImpact: `La vol alta avvantaggia la parte put del collar. ${aiResult.pricingInsight}`,
        aiPenaltyScenarios: [`Score: ${score.compositeScore}/100`, 'Struttura troppo complessa per SME', 'Bassa liquidità nelle gambe opzionali'],
      };
  }
}

// ─── Payoff scenari per strategia ────────────────────────────────────────────

type ScenarioSet = [number, number, number]; // [bull+20%, base, bear-20%]

function strategyScenarios(
  s: StrategyCandidate,
  notional: number,
  hedgeCost: number,
): ScenarioSet {
  const b = notional * 0.20;
  const n = notional;
  switch (s) {
    case 'LONG_HEDGE':
      return [-hedgeCost, -hedgeCost, -hedgeCost];          // futures: P&L ≈ 0 (bloccato)
    case 'SHORT_HEDGE':
      return [-hedgeCost, -hedgeCost, -hedgeCost];
    case 'PROTECTIVE_PUT':
      return [b - hedgeCost, -hedgeCost, -hedgeCost];       // partecipa al rialzo, floor al ribasso
    case 'COVERED_CALL':
      return [n * 0.05 - hedgeCost, hedgeCost, -b * 0.7];  // cap al rialzo, premio al flat, non protetto al ribasso
    case 'COLLAR':
      return [n * 0.06 - hedgeCost, -hedgeCost, -(n * 0.05 + hedgeCost)]; // range [-5%,+6%]
    case 'TAIL_HEDGE':
      return [b - hedgeCost, -hedgeCost, -(b * 0.4 + hedgeCost)]; // put OTM si attiva solo su crash
    case 'BUFFER':
      return [n * 0.05 - hedgeCost, -hedgeCost, -(b * 0.5 + hedgeCost)]; // buffer 10%, cap 5%
    case 'LONG_HEDGE_TAIL':
      return [-hedgeCost, -hedgeCost, -(n * 0.02 + hedgeCost)]; // futures + tail
    case 'COLLAR_BUFFER':
      return [n * 0.04 - hedgeCost, -hedgeCost, -(n * 0.04 + hedgeCost)];
    default:
      return [-hedgeCost, -hedgeCost, -hedgeCost];
  }
}

// ─── Metric profile per strategia ────────────────────────────────────────────

interface MetricProfile { dd: number; eff: number; up: number; dn: number }

function strategyMetricProfile(s: StrategyCandidate): MetricProfile {
  const profiles: Record<StrategyCandidate, MetricProfile> = {
    LONG_HEDGE:      { dd: 100, eff: 98, up:   0, dn: 100 },
    SHORT_HEDGE:     { dd: 100, eff: 98, up:   0, dn: 100 },
    PROTECTIVE_PUT:  { dd:  94, eff: 91, up:  78, dn:  94 },
    COVERED_CALL:    { dd:  20, eff: 45, up:  35, dn:  20 },
    COLLAR:          { dd:  88, eff: 87, up:  55, dn:  88 },
    TAIL_HEDGE:      { dd:  60, eff: 60, up:  90, dn:  60 },
    BUFFER:          { dd:  75, eff: 72, up:  60, dn:  75 },
    LONG_HEDGE_TAIL: { dd:  96, eff: 94, up:  10, dn:  96 },
    COLLAR_BUFFER:   { dd:  85, eff: 84, up:  45, dn:  85 },
  };
  return profiles[s] ?? { dd: 88, eff: 87, up: 55, dn: 88 };
}

// ─── Costruzione StrategyRecommendation da AI result ─────────────────────────

function buildStrategyFromAI(
  score: CandidateScore,
  aiResult: AISelectionResult,
  exposure: Exposure,
  notional: number,
  hedgeCostPct: number,
  optionPrice: number,
  rank: number,
): StrategyRecommendation {
  const isRecommended  = rank === 0;
  const hedgeCost      = notional * hedgeCostPct;
  const isFutures      = score.strategy === 'LONG_HEDGE' || score.strategy === 'SHORT_HEDGE' ||
                         score.strategy === 'LONG_HEDGE_TAIL';
  const marginEstimate = notional * (isFutures ? 0.12 : 0.08);
  const contracts      = Math.ceil(exposure.quantity / 1000);
  const putStrike      = Math.round(exposure.spotPrice * 0.965);
  const callStrike     = Math.round(exposure.spotPrice * 1.08);
  const otmStrike      = Math.round(exposure.spotPrice * 0.92);
  const sym            = exposure.commodity.substring(0, 3).toUpperCase();

  const expiry = new Date();
  expiry.setMonth(expiry.getMonth() + 3);
  const expiryStr = expiry.toISOString().split('T')[0];
  const futTicker = `${sym}F${expiryStr.replace(/-/g, '').substring(2, 6)}`;

  // ── Legs & Orders per strategia ───────────────────────────────────────────
  let strategyName: string;
  let strategyType: StrategyRecommendation['strategyType'];
  let tag:          StrategyRecommendation['tag'];
  let legs:         StrategyLeg[];
  let orders:       ExecutionOrder[];
  let maxLoss:      number;

  const tagOf = (r: number) => r === 0 ? 'AI_RECOMMENDED' : r === 1 ? 'BALANCED' : 'DEFENSIVE';
  tag = tagOf(rank);

  switch (score.strategy) {

    case 'LONG_HEDGE': {
      strategyName = 'Long Hedge Futures';
      strategyType = 'FUTURES_HEDGE';
      const leg: StrategyLeg = {
        side: 'BUY', instrument: 'FUTURE', underlying: exposure.commodity,
        ticker: futTicker, expiry: expiryStr,
        quantity: exposure.quantity, contracts,
        theoreticalPrice: exposure.spotPrice * 1.005,
        marginEstimate,
        purpose: 'Acquisto futures — blocca il prezzo di acquisto, protezione dal rialzo',
      };
      legs   = [leg];
      orders = [{ legId: generateId(), side: 'BUY', instrument: 'FUTURE', underlying: exposure.commodity,
                  ticker: futTicker, expiry: expiryStr, quantity: exposure.quantity,
                  referencePrice: leg.theoreticalPrice, marginEstimate, purpose: leg.purpose,
                  warnings: ['Margin call giornaliere se i prezzi scendono', 'Nessuna partecipazione al ribasso'] }];
      maxLoss = hedgeCost;
      break;
    }

    case 'SHORT_HEDGE': {
      strategyName = 'Short Hedge Futures';
      strategyType = 'FUTURES_HEDGE';
      const leg: StrategyLeg = {
        side: 'SELL', instrument: 'FUTURE', underlying: exposure.commodity,
        ticker: futTicker, expiry: expiryStr,
        quantity: exposure.quantity, contracts,
        theoreticalPrice: exposure.spotPrice * 1.005,
        marginEstimate,
        purpose: 'Vendita futures — blocca il prezzo di vendita, protezione dal ribasso',
      };
      legs   = [leg];
      orders = [{ legId: generateId(), side: 'SELL', instrument: 'FUTURE', underlying: exposure.commodity,
                  ticker: futTicker, expiry: expiryStr, quantity: exposure.quantity,
                  referencePrice: leg.theoreticalPrice, marginEstimate, purpose: leg.purpose,
                  warnings: ['Margin call giornaliere se i prezzi salgono', 'Nessuna partecipazione al rialzo'] }];
      maxLoss = hedgeCost;
      break;
    }

    case 'PROTECTIVE_PUT': {
      strategyName = 'Protective Put';
      strategyType = 'PROTECTIVE_PUT';
      const leg: StrategyLeg = {
        side: 'BUY', instrument: 'PUT', underlying: exposure.commodity,
        ticker: `${sym}P${putStrike}`, strike: putStrike, expiry: expiryStr,
        quantity: exposure.quantity, contracts,
        theoreticalPrice: optionPrice, marginEstimate,
        purpose: 'Put ATM — protezione al ribasso, partecipazione piena al rialzo',
      };
      legs   = [leg];
      orders = [{ legId: generateId(), side: 'BUY', instrument: 'PUT', underlying: exposure.commodity,
                  ticker: leg.ticker, strike: putStrike, expiry: expiryStr,
                  quantity: exposure.quantity, referencePrice: optionPrice, marginEstimate, purpose: leg.purpose,
                  warnings: ['Il premio è la perdita massima', 'Monitorare theta giornalmente'] }];
      maxLoss = hedgeCost;
      break;
    }

    case 'COVERED_CALL': {
      strategyName = 'Covered Call';
      strategyType = 'FUTURES_HEDGE';
      const leg: StrategyLeg = {
        side: 'SELL', instrument: 'CALL', underlying: exposure.commodity,
        ticker: `${sym}C${callStrike}`, strike: callStrike, expiry: expiryStr,
        quantity: exposure.quantity, contracts,
        theoreticalPrice: optionPrice * 0.9, marginEstimate,
        purpose: 'Call venduta — genera reddito da premio, limita upside sopra lo strike',
      };
      legs   = [leg];
      orders = [{ legId: generateId(), side: 'SELL', instrument: 'CALL', underlying: exposure.commodity,
                  ticker: leg.ticker, strike: callStrike, expiry: expiryStr,
                  quantity: exposure.quantity, referencePrice: leg.theoreticalPrice,
                  marginEstimate, purpose: leg.purpose,
                  warnings: ['La call venduta richiede margine', 'Upside limitato allo strike call', 'Posizione non completamente protetta al ribasso'] }];
      maxLoss = notional * 0.15 - hedgeCost; // non c'è protezione al ribasso
      break;
    }

    case 'COLLAR': {
      strategyName = 'Collar';
      strategyType = 'COLLAR';
      legs = [
        { side: 'BUY', instrument: 'PUT', underlying: exposure.commodity,
          ticker: `${sym}P${putStrike}`, strike: putStrike, expiry: expiryStr,
          quantity: exposure.quantity, contracts,
          theoreticalPrice: exposure.spotPrice * 0.022,
          marginEstimate: marginEstimate * 0.5,
          purpose: 'Put comprata — floor al ribasso' },
        { side: 'SELL', instrument: 'CALL', underlying: exposure.commodity,
          ticker: `${sym}C${callStrike}`, strike: callStrike, expiry: expiryStr,
          quantity: exposure.quantity, contracts,
          theoreticalPrice: exposure.spotPrice * 0.019,
          marginEstimate: marginEstimate * 0.5,
          purpose: 'Call venduta — cap al rialzo, finanzia la put' },
      ];
      orders = legs.map((leg, i) => ({
        legId: generateId(), side: leg.side, instrument: leg.instrument,
        underlying: leg.underlying, ticker: leg.ticker,
        strike: leg.strike, expiry: leg.expiry, quantity: leg.quantity,
        referencePrice: leg.theoreticalPrice, marginEstimate: leg.marginEstimate!,
        purpose: leg.purpose,
        warnings: i === 1
          ? ['La call venduta richiede margine', 'Upside limitato sopra lo strike call']
          : ['Costo netto quasi nullo'],
      }));
      maxLoss = notional * 0.05 + hedgeCost;
      break;
    }

    case 'TAIL_HEDGE': {
      strategyName = 'Tail Hedge';
      strategyType = 'PROTECTIVE_PUT';
      const leg: StrategyLeg = {
        side: 'BUY', instrument: 'PUT', underlying: exposure.commodity,
        ticker: `${sym}P${otmStrike}`, strike: otmStrike, expiry: expiryStr,
        quantity: exposure.quantity, contracts,
        theoreticalPrice: optionPrice * 0.35,
        marginEstimate: marginEstimate * 0.4,
        purpose: 'Put OTM 20-delta — protezione eventi estremi (tail risk)',
      };
      legs   = [leg];
      orders = [{ legId: generateId(), side: 'BUY', instrument: 'PUT', underlying: exposure.commodity,
                  ticker: leg.ticker, strike: otmStrike, expiry: expiryStr,
                  quantity: exposure.quantity, referencePrice: leg.theoreticalPrice,
                  marginEstimate: leg.marginEstimate!, purpose: leg.purpose,
                  warnings: ['Protezione solo per perdite > ~8%', 'Costo contenuto ma theta negativo'] }];
      maxLoss = hedgeCost * 0.35;
      break;
    }

    case 'BUFFER': {
      strategyName = 'Buffer Strategy';
      strategyType = 'COLLAR';
      legs = [
        { side: 'BUY', instrument: 'PUT', underlying: exposure.commodity,
          ticker: `${sym}P${putStrike}`, strike: putStrike, expiry: expiryStr,
          quantity: exposure.quantity, contracts,
          theoreticalPrice: exposure.spotPrice * 0.022,
          marginEstimate: marginEstimate * 0.4,
          purpose: 'Put comprata — assorbe perdite oltre il buffer' },
        { side: 'SELL', instrument: 'PUT', underlying: exposure.commodity,
          ticker: `${sym}P${Math.round(exposure.spotPrice * 0.90)}`,
          strike: Math.round(exposure.spotPrice * 0.90), expiry: expiryStr,
          quantity: exposure.quantity, contracts,
          theoreticalPrice: exposure.spotPrice * 0.008,
          marginEstimate: marginEstimate * 0.4,
          purpose: 'Put venduta — finanzia il buffer, limita la protezione oltre il 10%' },
      ];
      orders = legs.map((leg) => ({
        legId: generateId(), side: leg.side, instrument: leg.instrument,
        underlying: leg.underlying, ticker: leg.ticker,
        strike: leg.strike, expiry: leg.expiry, quantity: leg.quantity,
        referencePrice: leg.theoreticalPrice, marginEstimate: leg.marginEstimate!,
        purpose: leg.purpose,
        warnings: ['Struttura complessa — verificare pricing con broker', 'Buffer limitato al 10%'],
      }));
      maxLoss = notional * 0.10 + hedgeCost;
      break;
    }

    case 'LONG_HEDGE_TAIL': {
      strategyName = 'Long Hedge + Tail Hedge';
      strategyType = 'FUTURES_HEDGE';
      legs = [
        { side: 'BUY', instrument: 'FUTURE', underlying: exposure.commodity,
          ticker: futTicker, expiry: expiryStr,
          quantity: Math.round(exposure.quantity * 0.7), contracts: Math.round(contracts * 0.7),
          theoreticalPrice: exposure.spotPrice * 1.005,
          marginEstimate: marginEstimate * 0.7,
          purpose: 'Long futures (70%) — protezione dal rialzo' },
        { side: 'BUY', instrument: 'PUT', underlying: exposure.commodity,
          ticker: `${sym}P${otmStrike}`, strike: otmStrike, expiry: expiryStr,
          quantity: Math.round(exposure.quantity * 0.3), contracts: Math.round(contracts * 0.3),
          theoreticalPrice: optionPrice * 0.35,
          marginEstimate: marginEstimate * 0.3,
          purpose: 'Put OTM (30%) — protezione eventi estremi' },
      ];
      orders = legs.map((leg, i) => ({
        legId: generateId(), side: leg.side, instrument: leg.instrument,
        underlying: leg.underlying, ticker: leg.ticker,
        strike: leg.strike, expiry: leg.expiry, quantity: leg.quantity,
        referencePrice: leg.theoreticalPrice, marginEstimate: leg.marginEstimate!,
        purpose: leg.purpose,
        warnings: i === 0
          ? ['Margin call giornaliere sui futures', 'Gestire il roll ad ogni scadenza']
          : ['Premio OTM — costo contenuto'],
      }));
      maxLoss = hedgeCost;
      break;
    }

    case 'COLLAR_BUFFER':
    default: {
      strategyName = 'Collar + Buffer';
      strategyType = 'COLLAR';
      legs = [
        { side: 'BUY', instrument: 'PUT', underlying: exposure.commodity,
          ticker: `${sym}P${putStrike}`, strike: putStrike, expiry: expiryStr,
          quantity: exposure.quantity, contracts,
          theoreticalPrice: exposure.spotPrice * 0.022,
          marginEstimate: marginEstimate * 0.35,
          purpose: 'Put ATM — floor al ribasso (collar)' },
        { side: 'SELL', instrument: 'CALL', underlying: exposure.commodity,
          ticker: `${sym}C${callStrike}`, strike: callStrike, expiry: expiryStr,
          quantity: Math.round(exposure.quantity * 0.6), contracts: Math.round(contracts * 0.6),
          theoreticalPrice: exposure.spotPrice * 0.019,
          marginEstimate: marginEstimate * 0.35,
          purpose: 'Call venduta (60%) — finanzia la put del collar' },
        { side: 'SELL', instrument: 'PUT', underlying: exposure.commodity,
          ticker: `${sym}P${Math.round(exposure.spotPrice * 0.90)}`,
          strike: Math.round(exposure.spotPrice * 0.90), expiry: expiryStr,
          quantity: Math.round(exposure.quantity * 0.4), contracts: Math.round(contracts * 0.4),
          theoreticalPrice: exposure.spotPrice * 0.008,
          marginEstimate: marginEstimate * 0.3,
          purpose: 'Put venduta (40%) — finanzia la componente buffer' },
      ];
      orders = legs.map((leg) => ({
        legId: generateId(), side: leg.side, instrument: leg.instrument,
        underlying: leg.underlying, ticker: leg.ticker,
        strike: leg.strike, expiry: leg.expiry, quantity: leg.quantity,
        referencePrice: leg.theoreticalPrice, marginEstimate: leg.marginEstimate!,
        purpose: leg.purpose,
        warnings: ['Struttura multi-gamba — verificare con broker', 'Margini richiesti su opzioni vendute'],
      }));
      maxLoss = notional * 0.07 + hedgeCost;
      break;
    }
  }

  // ── Scenari P&L ───────────────────────────────────────────────────────────
  const bullPnl = notional * 0.20;
  const bearPnl = -notional * 0.20;
  const [hedgedBull, hedgedBase, hedgedBear] = strategyScenarios(score.strategy, notional, hedgeCost);
  // ROI = beneficio netto dell'hedge rispetto alla posizione scoperta / nozionale
  // Positivo quando il hedge salva valore (scenario ribasso protetto)
  const scenarios: ScenarioMetrics[] = [
    { scenario: 'Rialzo +20%',  pnlUnhedged: bullPnl, pnlHedged: hedgedBull, roi: ((hedgedBull - bullPnl) / notional) * 100 },
    { scenario: 'Base',         pnlUnhedged: 0,        pnlHedged: hedgedBase, roi: ((hedgedBase - 0)        / notional) * 100 },
    { scenario: 'Ribasso -20%', pnlUnhedged: bearPnl,  pnlHedged: hedgedBear, roi: ((hedgedBear - bearPnl)  / notional) * 100 },
  ];

  // ── Metrics ────────────────────────────────────────────────────────────────
  const mp = strategyMetricProfile(score.strategy);
  const metrics: StrategyMetrics = {
    efficiencyScore:       score.compositeScore,
    costOfHedgingBps:      Math.round(hedgeCostPct * 10000),
    maxDrawdownProtection: mp.dd,
    hedgeEffectiveness:    mp.eff,
    upsideRetention:       mp.up,
    downsideProtection:    mp.dn,
    hedgeCost,
    marginEstimate,
  };

  const rationale = isRecommended
    ? aiResult.rationale
    : `## ${strategyName}\n\n**Score composito: ${score.compositeScore}/100**\n\n${score.explanation}\n\n### Walk-Forward\n${aiResult.wfInsight}\n\n### Regime\n${aiResult.rlInsight}`;

  return {
    id:             generateId(),
    strategyType,
    strategyName,
    exposureId:     exposure.id,
    legs,
    metrics,
    scenarios,
    // expectedRoi = beneficio hedge nello scenario ribasso (dove la protezione è attesa)
    // worstCaseRoi = scenario rialzo (costo del premio senza beneficio protezione)
    expectedRoi:    scenarios[2].roi,
    worstCaseRoi:   scenarios[0].roi,
    maxLoss,
    confidenceScore: score.compositeScore,
    rationale,
    aiScore:        score.compositeScore,
    isRecommended,
    tag,
    explanation:    buildExplanationIT(score.strategy, score, aiResult, exposure),
    orders,
  };
}

// ─── Main service ─────────────────────────────────────────────────────────────

export class StrategyRecommendationService {
  /**
   * Versione asincrona — usa il modello ML reale se l'API è disponibile.
   * Questa è la versione da usare nei componenti React.
   */
  static async generateAsync(exposure: Exposure): Promise<StrategyRecommendation[]> {
    const notional  = exposure.quantity * exposure.spotPrice;
    const category  = exposure.category;

    // ── GARCH locale (sempre disponibile, anche senza API) ─────────────────
    const spotPrices    = GarchVolatilityModule.simulatePrices(
      exposure.spotPrice, 400, 0.25, 0.02, Date.now() % 99999,
    );
    const futuresPrices = spotPrices.map((p, i) => p * (1 + 0.005 * (i / spotPrices.length)));
    const garch         = GarchVolatilityModule.estimate(spotPrices);
    const hedgeRatioRes = GarchVolatilityModule.computeHedgeRatio(spotPrices, futuresPrices);

    // ── ML API (regime + return + vol reali dal modello addestrato) ────────
    let ml: MlPrediction | null = null;
    try {
      ml = await MlApiService.predict(
        exposure.commodity,
        exposure.spotPrice,
        garch.annualizedVol,
      );
    } catch {
      ml = null;
    }

    return StrategyRecommendationService._buildRecommendations(
      exposure, notional, category, spotPrices, garch, hedgeRatioRes, ml,
    );
  }

  /**
   * Versione sincrona — fallback stub (senza ML API).
   * Mantenuta per compatibilità con codice esistente.
   */
  static generate(exposure: Exposure): StrategyRecommendation[] {
    const notional = exposure.quantity * exposure.spotPrice;
    const category = exposure.category; // già tipizzato nella Exposure

    // ── 1. Simula serie storica prezzi (GBM + GARCH) ─────────────────────────
    const initialVol = 0.25;
    const spotPrices = GarchVolatilityModule.simulatePrices(
      exposure.spotPrice, 400, initialVol, 0.02, Date.now() % 99999,
    );
    const futuresPrices = spotPrices.map((p, i) => p * (1 + 0.005 * (i / spotPrices.length)));

    // ── 2. GARCH(1,1) ─────────────────────────────────────────────────────────
    const garch         = GarchVolatilityModule.estimate(spotPrices);
    const hedgeRatioRes = GarchVolatilityModule.computeHedgeRatio(spotPrices, futuresPrices);

    // ── 3. Prezzatura opzione put (BSM + Heston) ──────────────────────────────
    const T       = 0.25; // 3 mesi
    const K       = Math.round(exposure.spotPrice * 0.965);
    const r       = 0.035;
    const hestonP = hestonParamsForAsset(category);
    const bsmIn   = { S: exposure.spotPrice, K, T, r, sigma: garch.annualizedVol, optionType: 'PUT' as const };
    const useHeston = ['ENERGY', 'AGRICULTURE', 'METALS'].includes(category);
    const optionPut = useHeston
      ? HestonModel.price(bsmIn, hestonP, 1000, 100)
      : BSMModel.price(bsmIn);

    // ── 4. Markowitz (spot + strumento hedge) ─────────────────────────────────
    const markowitz = MarkowitzOptimizer.optimize(
      [
        { name: 'Spot',  expectedReturn: 0.04,  volatility: garch.annualizedVol, minWeight: 0, maxWeight: 1 },
        { name: 'Hedge', expectedReturn: -0.01, volatility: garch.annualizedVol * hedgeRatioRes.optimalRatio, minWeight: 0, maxWeight: 1 },
      ],
      {
        assets: ['Spot', 'Hedge'],
        matrix: [
          [1, -hedgeRatioRes.correlationSpotFutures],
          [-hedgeRatioRes.correlationSpotFutures, 1],
        ],
      },
      r,
    );

    // ── 5. Reinforcement Learning (regime detection) ──────────────────────────
    const recentReturn = spotPrices.length > 22
      ? spotPrices[spotPrices.length - 1] / spotPrices[spotPrices.length - 22] - 1
      : 0;
    const budget = exposure.hedgeRatio * 0.04; // proxy budget come % di hedgeRatio
    const rl = RLPositionSizer.computeActions(
      garch.annualizedVol,
      recentReturn,
      hedgeRatioRes.optimalRatio,
      budget,
      [exposure.commodity],
    );

    // ── 6. Walk-Forward Validation ────────────────────────────────────────────
    const hedgeCostPct = optionPut.price / Math.max(exposure.spotPrice, 1);
    const wf = WalkForwardValidator.run(
      spotPrices, hedgeRatioRes.optimalRatio, hedgeCostPct,
    );

    // ── 7. StrategySelectorAI — selezione finale ──────────────────────────────
    const aiResult = StrategySelectorAI.select(
      garch, hedgeRatioRes, optionPut, markowitz, rl, wf,
      category, budget, notional,
    );

    // ── 8. Costruisce le 3 raccomandazioni ordinate per score ─────────────────
    return StrategyRecommendationService._buildRecommendations(
      exposure, notional, category, spotPrices, garch, hedgeRatioRes, null,
    );
  }

  /** Logica condivisa tra generate() e generateAsync() */
  private static _buildRecommendations(
    exposure:     Exposure,
    notional:     number,
    category:     string,
    spotPrices:   number[],
    garch:        ReturnType<typeof GarchVolatilityModule.estimate>,
    hedgeRatioRes:ReturnType<typeof GarchVolatilityModule.computeHedgeRatio>,
    ml:           MlPrediction | null,
  ): StrategyRecommendation[] {
    const T       = 0.25;
    const K       = Math.round(exposure.spotPrice * 0.965);
    const r       = 0.035;
    const hestonP = hestonParamsForAsset(category);

    // Usa vol ML se disponibile, altrimenti GARCH locale
    const effectiveVol = ml?.garch_annualized_vol ?? garch.annualizedVol;
    const bsmIn        = { S: exposure.spotPrice, K, T, r, sigma: effectiveVol, optionType: 'PUT' as const };
    const useHeston    = ['ENERGY', 'AGRICULTURE', 'METALS'].includes(category);
    const optionPut    = useHeston
      ? HestonModel.price(bsmIn, hestonP, 1000, 100)
      : BSMModel.price(bsmIn);

    const markowitz = MarkowitzOptimizer.optimize(
      [
        { name: 'Spot',  expectedReturn: 0.04,  volatility: effectiveVol, minWeight: 0, maxWeight: 1 },
        { name: 'Hedge', expectedReturn: -0.01, volatility: effectiveVol * hedgeRatioRes.optimalRatio, minWeight: 0, maxWeight: 1 },
      ],
      {
        assets: ['Spot', 'Hedge'],
        matrix: [
          [1, -hedgeRatioRes.correlationSpotFutures],
          [-hedgeRatioRes.correlationSpotFutures, 1],
        ],
      },
      r,
    );

    const budget = exposure.hedgeRatio * 0.04;

    // ── RL: usa predizione ML reale se disponibile ─────────────────────────
    let rl: ReturnType<typeof RLPositionSizer.computeActions>;
    if (ml) {
      // Sovrascrive il regime stub con quello predetto dal modello XGBoost
      const mlReturn = ml.return_pred;
      rl = RLPositionSizer.computeActions(
        ml.garch_annualized_vol,
        mlReturn,
        hedgeRatioRes.optimalRatio,
        budget,
        [exposure.commodity],
      );
      // Sovrascrive regime e confidence con quelli ML
      (rl as any).regime          = ml.regime;
      (rl as any).regimeConfidence = ml.regime_confidence;
      (rl as any).expectedSharpe  = 1.25 + ml.hedge_score / 100;
      (rl as any).note            = `Regime ML: ${ml.regime} (conf ${(ml.regime_confidence * 100).toFixed(0)}%, fonte: ${ml.source}). ` +
                                    `Return atteso 20gg: ${(ml.return_pred * 100).toFixed(1)}%, ` +
                                    `Vol attesa: ${(ml.vol_pred * 100).toFixed(1)}% ann.`;
      if (rl.actions.length > 0) {
        rl.actions[0].rationale = `Regime ML **${ml.regime}** (confidence ${(ml.regime_confidence * 100).toFixed(0)}%). ` +
          `Return forward atteso: ${(ml.return_pred * 100).toFixed(1)}%. ` +
          `Volatilità prevista: ${(ml.vol_pred * 100).toFixed(1)}% ann. ` +
          `Hedge score: ${ml.hedge_score.toFixed(0)}/100.`;
      }
    } else {
      const recentReturn = spotPrices.length > 22
        ? spotPrices[spotPrices.length - 1] / spotPrices[spotPrices.length - 22] - 1
        : 0;
      rl = RLPositionSizer.computeActions(
        garch.annualizedVol, recentReturn, hedgeRatioRes.optimalRatio, budget, [exposure.commodity],
      );
    }

    const hedgeCostPct = optionPut.price / Math.max(exposure.spotPrice, 1);
    const wf = WalkForwardValidator.run(spotPrices, hedgeRatioRes.optimalRatio, hedgeCostPct);

    // Passa la raccomandazione ML al selettore (bonus score +25 sulla strategia ML)
    const mlStrategy = ml?.strategy_recommendation ?? null;

    const aiResult = StrategySelectorAI.select(
      garch, hedgeRatioRes, optionPut, markowitz, rl, wf, category, budget, notional,
      mlStrategy,
    );

    // Badge shortRationale con info ML v3
    if (ml?.source === 'API') {
      const macroLabel: Record<string, string> = {
        HEDGE_STRONG:  'Copertura Forte',
        HEDGE_PARTIAL: 'Copertura Parziale',
        HOLD:          'Mantieni',
      };
      const stratLabel = macroLabel[ml.strategy_recommendation] ?? ml.strategy_recommendation;
      (aiResult as any).shortRationale =
        `🤖 ML v3: ${stratLabel} · Regime ${ml.regime} (${(ml.regime_confidence * 100).toFixed(0)}%) · ` +
        `Vol ${(ml.vol_pred * 100).toFixed(0)}% ann · Hedge Score ${ml.hedge_score.toFixed(0)}/100 · ` +
        `IC 0.42 · Dir.Acc 74.5%`;
    }

    return aiResult.scores.map((score, rank) =>
      buildStrategyFromAI(score, aiResult, exposure, notional, hedgeCostPct, optionPut.price, rank),
    );
  }

  static generateForExposures(exposures: Exposure[]): StrategyRecommendation[] {
    if (exposures.length === 0) return [];
    return this.generate(exposures[0]);
  }

  static async generateForExposuresAsync(exposures: Exposure[]): Promise<StrategyRecommendation[]> {
    if (exposures.length === 0) return [];
    return this.generateAsync(exposures[0]);
  }
}
