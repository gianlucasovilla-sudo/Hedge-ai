/**
 * ChatAssistantService
 *
 * Assistente AI integrato nella piattaforma Hedge AI.
 * Risponde ESCLUSIVAMENTE in italiano.
 *
 * Conosce il framework quantitativo completo:
 *   GARCH(1,1) · BSM · Heston · Markowitz · RL (PPO) · Walk-Forward
 *
 * Fornisce risposte contestuali in base a:
 *   - Strategia attiva corrente
 *   - Pagina corrente della piattaforma
 *   - Esposizioni registrate
 */

import { ChatMessage, ChatContext } from '../types';

function generateId(): string {
  return Math.random().toString(36).substring(2, 11);
}

function fmt(n: number): string {
  return n.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' });
}

// ─── Risposte sul framework AI quantitativo ────────────────────────────────────

function getAIFrameworkResponse(msg: string): string | null {
  // GARCH
  if (/garch|volatil.*model|volatilità.*stim|modello.*vol/.test(msg)) {
    return (
      '## Modello GARCH(1,1)\n\n' +
      'Il **GARCH** (Generalized Autoregressive Conditional Heteroskedasticity) stima la **volatilità dinamica** del sottostante.\n\n' +
      '**Formula:**\n```\nh_t = ω + α · ε²_{t-1} + β · h_{t-1}\n```\ndove:\n' +
      '- `h_t` = varianza condizionale al tempo t\n' +
      '- `α` = coefficiente ARCH (reattività agli shock)\n' +
      '- `β` = coefficiente GARCH (persistenza della volatilità)\n' +
      '- `ω` = termine costante\n\n' +
      '**Come viene usato su Hedge AI:**\n' +
      '1. La piattaforma stima α e β tramite *quasi-maximum likelihood* su prezzi storici simulati\n' +
      '2. L\'hedge ratio ottimale è calcolato dinamicamente dalla correlazione GARCH spot-futures\n' +
      '3. La volatilità prevista alimenta il modello BSM/Heston per prezzare le opzioni\n\n' +
      '**Persistence** (α+β): più è vicino a 1, più gli shock di volatilità si smorzano lentamente. ' +
      'Un valore > 0.95 indica un regime di alta persistenza.'
    );
  }

  // BSM
  if (/bsm|black.scholes|black scholes|formula.*opzion|prezzo.*opzion|prezzatura/.test(msg)) {
    return (
      '## Modello Black-Scholes-Merton (BSM)\n\n' +
      'Il **BSM** prezza opzioni europee assumendo volatilità costante e distribuzione log-normale del sottostante.\n\n' +
      '**Formula put:**\n```\nP = K·e^(-rT)·N(-d₂) - S·N(-d₁)\nd₁ = [ln(S/K) + (r + σ²/2)·T] / (σ·√T)\nd₂ = d₁ - σ·√T\n```\n\n' +
      '**Parametri:**\n' +
      '- S = prezzo spot del sottostante\n' +
      '- K = strike price\n' +
      '- T = tempo a scadenza (in anni)\n' +
      '- r = tasso risk-free\n' +
      '- σ = volatilità implicita (fornita da GARCH)\n\n' +
      '**Limiti del BSM:** assume volatilità costante — non cattura lo *smile* di volatilità tipico delle commodity. ' +
      'Per questo Hedge AI usa anche il **modello di Heston** che ha volatilità stocastica.'
    );
  }

  // Heston
  if (/heston|vol.*stocastica|smile.*vol|volatility smile|vol.of.vol/.test(msg)) {
    return (
      '## Modello di Heston\n\n' +
      'Il **Heston** estende il BSM con **volatilità stocastica**, catturando lo *smile* di volatilità osservato nelle commodity.\n\n' +
      '**Processo:**\n```\ndS = (r-q)·S·dt + √v·S·dW₁\ndv = κ·(θ-v)·dt + σ_v·√v·dW₂\nCorr(dW₁, dW₂) = ρ\n```\ndove:\n' +
      '- `v` = varianza stocastica\n' +
      '- `κ` = velocità di mean-reversion della varianza\n' +
      '- `θ` = varianza long-run\n' +
      '- `σ_v` = vol-of-vol (volatilità della volatilità)\n' +
      '- `ρ` = correlazione spot-vol (negativa per commodity → *leverage effect*)\n\n' +
      '**Implementazione su Hedge AI:** Monte Carlo con schema Euler-Milstein, 1000 percorsi × 100 step. ' +
      'I parametri Heston sono pre-calibrati per commodity (ρ = -0.60, σ_v = 0.30) ed equity (ρ = -0.70).'
    );
  }

  // Markowitz
  if (/markowitz|frontiera.*efficiente|mean.variance|ottimizzaz.*portafogl|sharpe.*ottim/.test(msg)) {
    return (
      '## Ottimizzazione Markowitz (Mean-Variance)\n\n' +
      'L\'**ottimizzatore di Markowitz** massimizza il **Sharpe Ratio** del portafoglio soggetto a vincoli.\n\n' +
      '**Funzione obiettivo:**\n```\nmax Sharpe = (E[R_p] - r_f) / σ_p\n```\n\n' +
      '**Implementazione su Hedge AI:**\n' +
      '- Gradient ascent numerico (2000 iterazioni, lr=0.005)\n' +
      '- Matrice di covarianza da volatilità GARCH e correlazioni fornite\n' +
      '- Proiezione sui vincoli (min/max peso per asset, somma a 1)\n' +
      '- Portafoglio a 2 asset: esposizione spot + strumento di hedge\n\n' +
      'Il risultato alimenta il motore RL per il sizing dinamico della posizione.'
    );
  }

  // RL / Reinforcement Learning
  if (/reinforcement|apprendimento.*rinforzo|ppo|dqn|regime.*mercato|regime detection|rl/.test(msg)) {
    return (
      '## Reinforcement Learning (PPO stub)\n\n' +
      'Il modulo **RL** identifica il **regime di mercato** corrente e suggerisce il sizing ottimale della copertura.\n\n' +
      '**Regimi riconosciuti:**\n' +
      '- `HIGH_VOL` — volatilità annualizzata > 35%\n' +
      '- `BEAR` — rendimento mensile < -5%\n' +
      '- `BULL` — rendimento mensile > +5%\n' +
      '- `SIDEWAYS` — mercato laterale\n\n' +
      '**Policy attuale (rule-based, prima release):**\n' +
      '- HIGH_VOL → aumenta protezione con opzioni put (+15% sull\'hedge ratio)\n' +
      '- BEAR → massimizza copertura (+10%)\n' +
      '- BULL → riduci copertura per partecipare al rialzo (-25%)\n' +
      '- SIDEWAYS → ribilancia all\'hedge ratio ottimale GARCH\n\n' +
      '**Architettura target (produzione):** PPO o DQN addestrato su dati storici 3-5 anni, ' +
      'con stato [volatilità, hedge ratio, rendimento, basis futures, giorni a scadenza].'
    );
  }

  // Walk-Forward
  if (/walk.forward|walk forward|validazione.*out.of.sample|out.of.sample|finestre.*temporali|backtest/.test(msg)) {
    return (
      '## Walk-Forward Analysis\n\n' +
      'La **Walk-Forward Analysis** valida le strategie di hedging su finestre temporali scorrevoli, ' +
      'misurando la performance *out-of-sample* e riducendo l\'overfitting.\n\n' +
      '**Schema:**\n```\n|--- training (252 giorni) ---|--- test (63 giorni) ---|\n' +
      '                             |--- training ---|--- test ---|\n                                                 ...\n```\n\n' +
      '**Metriche calcolate per finestra:**\n' +
      '- Sharpe Ratio out-of-sample\n' +
      '- Max Drawdown\n' +
      '- Hit Ratio (% giorni con P&L hedged > P&L non-hedged)\n' +
      '- Riduzione varianza (%)\n\n' +
      '**Raccomandazione finale:**\n' +
      '- FORTE: Sharpe medio ≥ 1.5 e consistenza ≥ 75%\n' +
      '- MODERATA: Sharpe medio ≥ 1.0 e consistenza ≥ 60%\n' +
      '- DEBOLE: Sharpe medio ≥ 0.5\n' +
      '- NON_RACCOMANDATO: altrimenti'
    );
  }

  // VaR
  if (/\bvar\b|value.at.risk|valore.a.rischio|perdita.massima.*probabilità|rischio.*quantil/.test(msg)) {
    return (
      '## Value at Risk (VaR)\n\n' +
      'Il **VaR** misura la perdita massima attesa con una certa probabilità su un orizzonte temporale.\n\n' +
      '**Formula parametrica (normale):**\n```\nVaR(95%) = σ_daily × Z₉₅ × Notional\nZ₉₅ = 1.645 · Z₉₉ = 2.326\n```\n\n' +
      '**Su Hedge AI:**\n' +
      '- VaR giornaliero 95%: perdita massima in 1 giorno con probabilità 95%\n' +
      '- VaR 99%: soglia più conservativa per scenari estremi\n' +
      '- VaR sull\'orizzonte = VaR_daily × √T_giorni\n' +
      '- Il pannello mostra anche il **VaR hedged** — dopo la copertura il VaR si riduce in proporzione alla protezione downside\n\n' +
      '**Riduzione VaR:** L\'indicatore `Riduzione VaR con hedge` mostra quanto l\'hedge riduce l\'esposizione al rischio. Una riduzione >60% indica una copertura efficace.\n\n' +
      '**Limiti:** Il VaR parametrico assume distribuzioni normali — non cattura tail risk estremi (Black Swan). ' +
      'Per stress test usa scenari ±20% nel pannello Payoff.'
    );
  }

  // Greche
  if (/greek|greche|delta|gamma|theta|vega|rho/.test(msg)) {
    return (
      '## Le Greche delle Opzioni\n\n' +
      'Le **greche** misurano la sensibilità del prezzo dell\'opzione ai fattori di mercato:\n\n' +
      '| Greca | Definizione | Tip pratico |\n' +
      '|-------|------------|-------------|\n' +
      '| **Delta** (Δ) | Variazione del prezzo per €1 di variazione del sottostante | Put: Δ ∈ [-1, 0]; Call: Δ ∈ [0, 1] |\n' +
      '| **Gamma** (Γ) | Tasso di variazione del delta | Alto per opzioni ATM vicino a scadenza |\n' +
      '| **Theta** (Θ) | Decadimento del valore per ogni giorno che passa | Negativo per opzioni lunghe — rischio principale |\n' +
      '| **Vega** (ν) | Variazione del prezzo per 1% di aumento della volatilità implicita | Positivo per opzioni lunghe |\n' +
      '| **Rho** (ρ) | Variazione del prezzo per 1% di variazione del tasso risk-free | Impatto minore nel breve periodo |\n\n' +
      'Su Hedge AI, theta e vega sono i fattori più rilevanti per le strategie di copertura con opzioni.'
    );
  }

  // Hedge ratio
  if (/hedge.ratio|rapporto.*copertura|ratio.*ottimale|optimal.*ratio/.test(msg)) {
    return (
      '## Hedge Ratio Dinamico\n\n' +
      'L\'**hedge ratio ottimale** misura quanta esposizione coprire per minimizzare la varianza del portafoglio.\n\n' +
      '**Formula OLS:**\n```\nh* = Cov(ΔS, ΔF) / Var(ΔF)\n```\ndove ΔS = variazione spot, ΔF = variazione futures.\n\n' +
      '**Versione dinamica su Hedge AI:**\n' +
      '- Calcolato su finestre rolling di 20 giorni\n' +
      '- Aggiornato ad ogni ciclo di ottimizzazione\n' +
      '- Bounded tra 0 e 1 (non si sovracopre)\n\n' +
      '**Esempio:** hedge ratio 0.85 significa che per ogni 100€ di esposizione, ' +
      'si coprono 85€ con lo strumento di hedge. Il restante 15% è esposizione residua accettata.'
    );
  }

  return null;
}

// ─── Risposte sulla strategia attiva ─────────────────────────────────────────

function getStrategyResponse(userMsg: string, ctx: ChatContext): string | null {
  const msg      = userMsg.toLowerCase();
  const strategy = ctx.activeStrategy;

  if (!strategy) {
    if (/strateg|hedge|copertura/.test(msg)) {
      return (
        'Non hai ancora una strategia attiva. Vai alla pagina **Strategy**, aggiungi almeno una esposizione nella ' +
        'sezione **Esposizioni**, poi clicca **Genera Raccomandazioni AI** per ricevere le 3 strategie ottimizzate.'
      );
    }
    return null;
  }

  if (/costo|cost|premium|premio/.test(msg)) {
    return (
      `La strategia attiva **${strategy.strategyName}** ha:\n` +
      `- Costo di copertura stimato: **${fmt(strategy.hedgeCost)}**\n` +
      `- Margine stimato richiesto: **${fmt(strategy.marginEstimate)}**\n` +
      `- Cost of hedging: **${strategy.confidenceScore > 75 ? 'contenuto' : 'moderato'}** rispetto al nozionale\n\n` +
      'Questi sono valori di riferimento basati sul modello BSM+Heston con i parametri correnti.'
    );
  }

  if (/roi|rendimento|return|performance/.test(msg)) {
    return (
      `## ROI Strategia: ${strategy.strategyName}\n\n` +
      `- **ROI atteso** (scenario rialzo +20%): **${strategy.expectedRoi.toFixed(1)}%**\n` +
      `- **ROI worst case** (scenario ribasso -20%): **${strategy.worstCaseRoi.toFixed(1)}%**\n` +
      `- **Perdita massima**: **${fmt(strategy.maxLoss)}**\n` +
      `- **AI Score**: **${strategy.confidenceScore}/100** (${strategy.confidenceScore >= 75 ? 'confidenza ALTA' : strategy.confidenceScore >= 60 ? 'confidenza MEDIA' : 'confidenza BASSA'})\n\n` +
      'Il ROI è stimato dal modello Walk-Forward Analysis su finestre out-of-sample, non è una garanzia di rendimento.'
    );
  }

  if (/strateg|cosa|descrivi|spiega|come funziona/.test(msg)) {
    return (
      `**${strategy.strategyName}** — Status: **${strategy.status}**\n\n` +
      `${strategy.rationale.substring(0, 400)}...\n\n` +
      `La strategia ha **${strategy.legs.length} leg(s)** operativi e un AI Score di **${strategy.confidenceScore}/100**. ` +
      'Per tutti i dettagli tecnici, grafici e ordini di esecuzione visita la pagina **Strategy**.'
    );
  }

  if (/rischio|risk|drawdown|perdita|protezione/.test(msg)) {
    return (
      `## Analisi Rischio — ${strategy.strategyName}\n\n` +
      `- **Perdita massima**: **${fmt(strategy.maxLoss)}**\n` +
      `- **ROI worst case**: **${strategy.worstCaseRoi.toFixed(1)}%**\n` +
      `- **Confidenza AI**: **${strategy.confidenceScore}/100**\n\n` +
      'La strategia è progettata per limitare l\'esposizione al ribasso mantenendo partecipazione ai movimenti favorevoli, ' +
      'come validato dalla Walk-Forward Analysis su dati out-of-sample.'
    );
  }

  if (/ordine|order|esegui|execute|leg/.test(msg)) {
    const ordDesc = strategy.legs
      .map((l) => `- **${l.side}** ${l.instrument} ${l.underlying}${l.strike ? ` @ ${l.strike}` : ''} — qty: ${l.quantity.toLocaleString()}`)
      .join('\n');
    return (
      `## Ordini di Esecuzione — ${strategy.strategyName}\n\n${ordDesc}\n\n` +
      `Margine totale stimato: **${fmt(strategy.marginEstimate)}**\n\n` +
      '⚠️ Questi sono ordini di simulazione. Verifica sempre con il tuo intermediario finanziario prima dell\'esecuzione reale.'
    );
  }

  return null;
}

// ─── Risposte contestuali per pagina ─────────────────────────────────────────

function getPageContextResponse(userMsg: string, ctx: ChatContext): string | null {
  const msg = userMsg.toLowerCase();

  if (ctx.currentPage === 'terminal' && /dashboard|terminal|kpi|riepilogo/.test(msg)) {
    const totalExposure = ctx.exposures.reduce((s, e) => s + e.quantity * e.spotPrice, 0);
    return (
      `Il **Terminal Dashboard** mostra ${ctx.exposures.length} esposizione/i per un totale di **${fmt(totalExposure)}**. ` +
      (ctx.activeStrategy
        ? `La strategia attiva **${ctx.activeStrategy.strategyName}** copre l\'esposizione con un costo di **${fmt(ctx.activeStrategy.hedgeCost)}** e un AI Score di **${ctx.activeStrategy.confidenceScore}/100**.`
        : 'Nessuna strategia attiva al momento — vai su **Strategy** per generarne una.')
    );
  }

  if (ctx.currentPage === 'exposures' && /esposiz|exposure|commodity|aggiungi/.test(msg)) {
    if (ctx.exposures.length === 0) {
      return (
        'Non hai ancora registrato esposizioni. Clicca **+ Aggiungi Esposizione**, inserisci commodity, quantità e prezzo spot. ' +
        'La piattaforma recupera automaticamente il prezzo di riferimento dal database MLE.'
      );
    }
    const list = ctx.exposures.slice(0, 3)
      .map((e) => `- **${e.name}**: ${e.quantity.toLocaleString()} ${e.unit} di ${e.commodity} @ ${e.spotPrice} ${e.currency}`)
      .join('\n');
    return `Hai ${ctx.exposures.length} esposizione/i registrate:\n${list}${ctx.exposures.length > 3 ? `\n...e altre ${ctx.exposures.length - 3}` : ''}`;
  }

  if (ctx.currentPage === 'strategy') {
    if (ctx.exposures.length === 0) {
      return (
        'Per generare raccomandazioni AI è necessario prima aggiungere almeno una esposizione. ' +
        'Vai alla sezione **Esposizioni** e registra la tua prima commodity.'
      );
    }
    return (
      'Il motore AI ha analizzato le esposizioni con il pipeline completo: ' +
      '**GARCH → BSM+Heston → Markowitz → RL → Walk-Forward → StrategySelectorAI**. ' +
      'La strategia con score più alto è contrassegnata **AI_RECOMMENDED**. ' +
      'Clicca su una strategia per vedere rationale completo, greche e ordini di esecuzione.'
    );
  }

  if (ctx.currentPage === 'derivatives') {
    return (
      'Stai esplorando i **Derivati IDEM / Borsa Italiana**. I dati sono di riferimento (non real-time). ' +
      'Puoi filtrare per tipo (Futures/Options), sottostante (ENI, ENEL, FTSE MIB, Gas Naturale) e scadenza. ' +
      'Aggiungi strumenti ai preferiti con la stella ★, oppure collegali a una esposizione dalla pagina **Esposizioni**.'
    );
  }

  if (ctx.currentPage === 'settings') {
    return (
      'Nella sezione **Bilancio & P&L** inserisci i parametri finanziari aziendali ' +
      '(liquidità, EBITDA, ricavi, budget massimo di copertura) per calcolare il profilo di rischio. ' +
      'Il gauge mostra la capacità di assorbimento del rischio in base all\'esposizione totale registrata.'
    );
  }

  return null;
}

// ─── Risposte generali sui derivati ──────────────────────────────────────────

function getGeneralResponse(userMsg: string): string {
  const msg = userMsg.toLowerCase();

  if (/ciao|buongiorno|buonasera|salve|hello/.test(msg)) {
    return (
      'Ciao! Sono l\'assistente AI di **Hedge AI**, specializzato in strategie di copertura per PMI che vendono prodotto fisico. Posso aiutarti con:\n\n' +
      '- **Analisi rischio**: VaR, Greeks, scenari P&L, tolleranza al rischio\n' +
      '- **Framework quantitativo**: GARCH, BSM, Heston, Markowitz, RL, Walk-Forward\n' +
      '- **Strategie**: Protective Put, Zero-Cost Collar, Stack & Roll, Forward OTC, Hedge Parziale\n' +
      '- **Derivati IDEM**: futures, opzioni, greche, payoff\n' +
      '- **Piattaforma**: esposizioni, budget copertura, KPI, ordini\n\n' +
      'Cosa vorresti sapere?'
    );
  }

  if (/put|opzione put/.test(msg) && !/heston|bsm|black/.test(msg)) {
    return (
      'Un\'**opzione put** è un contratto che ti dà il diritto (ma non l\'obbligo) di vendere un asset a un prezzo ' +
      'stabilito (strike) entro una data di scadenza.\n\n' +
      '**In una strategia Protective Put:**\n' +
      '- Acquisti una put con strike ≈ 96.5% dello spot\n' +
      '- Se il prezzo scende sotto lo strike, la put ti compensa la perdita\n' +
      '- Se il prezzo sale, partecipi al rialzo (meno il costo del premio)\n\n' +
      'Il costo (premio) è calcolato dal modello **BSM+Heston** usando la volatilità stimata da **GARCH**.'
    );
  }

  if (/future|futures/.test(msg) && !/walk|stack|roll/.test(msg)) {
    return (
      'Un **futures** è un contratto derivato standardizzato che obbliga le parti a comprare/vendere un asset ' +
      'a un prezzo e data prefissati. A differenza delle opzioni, è un **obbligo bilaterale**.\n\n' +
      '**Caratteristiche IDEM:**\n' +
      '- Sottostanti: FTSE MIB, ENI, ENEL, Natural Gas, Brent\n' +
      '- Regolamento giornaliero mark-to-market (variazione margine)\n' +
      '- Scadenze: marzo, giugno, settembre, dicembre\n\n' +
      '**Nella strategia Stack & Roll:**\n' +
      'Vendi futures a breve scadenza e li rinnovi (roll) continuativamente per mantenere la copertura nel tempo.'
    );
  }

  if (/collar/.test(msg)) {
    return (
      'Il **Zero-Cost Collar** combina:\n' +
      '1. **Acquisto put** (protezione al ribasso) con strike ≈ 95% spot\n' +
      '2. **Vendita call** (rinuncia al rialzo sopra) con strike ≈ 108% spot\n\n' +
      'Il premio incassato dalla call finanzia (totalmente o parzialmente) il costo della put — ' +
      'da qui "zero-cost". Protegge al ribasso ma **limita il guadagno** al rialzo.\n\n' +
      '**Quando usarlo:** budget di copertura limitato, si accetta di rinunciare a forti rialzi.\n' +
      '**Attenzione:** la call venduta richiede margine e viene monitored daily.'
    );
  }

  if (/stack.roll|stack and roll|roll.*futures/.test(msg)) {
    return (
      'Lo **Stack & Roll Futures** è una strategia di copertura continua:\n\n' +
      '1. **Stack**: vendi futures a breve scadenza (es. 3 mesi) sull\'intera esposizione\n' +
      '2. **Roll**: prima della scadenza, chiudi i futures in scadenza e apri nuovi contratti sulla scadenza successiva\n\n' +
      '**Vantaggi:** copertura quasi totale, adatto all\'hedge accounting IFRS 9\n' +
      '**Svantaggi:** nessuna partecipazione ai rialzi, margin call giornaliere, costi di roll\n\n' +
      'L\'hedge ratio ottimale è calcolato da **GARCH** su base rolling di 20 giorni.'
    );
  }

  if (/idem|borsa italiana|euronext|mercato.*derivati/.test(msg)) {
    return (
      '**IDEM** (Italian Derivatives Market) è il mercato dei derivati di Borsa Italiana, parte di **Euronext**.\n\n' +
      '**Offre:**\n' +
      '- Futures e opzioni su indici (FTSE MIB, FTSE MIB Dividend)\n' +
      '- Single Stock Futures e Options (ENI, ENEL, Stellantis, UniCredit, ...)\n' +
      '- Futures energy (Gas Naturale, Brent)\n\n' +
      '**Clearing:** Cassa di Compensazione e Garanzia (CC&G / Euronext Clearing)\n' +
      '**Orario:** 08:00–22:30 CET\n\n' +
      'Tutti i contratti disponibili sono esplorabili nella pagina **Derivati** della piattaforma.'
    );
  }

  if (/efficien|score|punteggio ai/.test(msg)) {
    return (
      '## AI Score / Efficiency Score\n\n' +
      'L\'**AI Score** (0-100) è il punteggio composito calcolato da **StrategySelectorAI** con questi pesi:\n\n' +
      '| Componente | Peso | Descrizione |\n' +
      '|-----------|------|-------------|\n' +
      '| Score quantitativo | 35% | GARCH, hedge ratio, BSM/Heston |\n' +
      '| Score RL | 20% | Regime di mercato e policy RL |\n' +
      '| Score Walk-Forward | 20% | Sharpe out-of-sample |\n' +
      '| Score Sentiment | 15% | Trend commodity, macro, stagionalità |\n' +
      '| Score Costo | 5% | Costo copertura vs. nozionale |\n' +
      '| Score Complessità | 5% | Facilità operativa |\n\n' +
      '**Interpretazione:** ≥75 → Confidenza ALTA · 60-74 → MEDIA · <60 → BASSA'
    );
  }

  if (/ifrs|hedge.accounting|contabilit.*copertura/.test(msg)) {
    return (
      '## Hedge Accounting (IFRS 9)\n\n' +
      'L\'**IFRS 9** consente di qualificare una copertura come contabile se soddisfa criteri di efficacia (80%-125%).\n\n' +
      '**Su Hedge AI:**\n' +
      '- La strategia **Stack & Roll Futures** è la più adatta all\'hedge accounting per la sua alta efficacia\n' +
      '- L\'hedge ratio GARCH documenta l\'efficacia della copertura\n' +
      '- La Walk-Forward Analysis fornisce evidenza statistica dell\'efficacia out-of-sample\n\n' +
      'Consulta sempre il tuo revisore contabile prima di designare una copertura come IFRS 9.'
    );
  }

  if (/tolleranza.*rischio|risk.tolerance|profilo.*rischio|budget.*copertura/.test(msg)) {
    return (
      '## Tolleranza al Rischio & Budget\n\n' +
      'Nella sezione **Esposizioni**, per ogni commodity puoi impostare:\n\n' +
      '**Tolleranza al Rischio:**\n' +
      '- `BASSA` — priorità assoluta alla protezione. Il motore AI privilegia Protective Put o Futures (protezione 95-100%)\n' +
      '- `MEDIA` — equilibrio protezione/costo. Preferisce Zero-Cost Collar o Hedge Parziale\n' +
      '- `ALTA` — accetta rischio residuo, minimizza il costo. Predilige Forward OTC o Hedge Parziale 50%\n\n' +
      '**Budget Massimo Copertura:**\n' +
      'Se inserisci un budget massimo (€), l\'engine esclude automaticamente le strategie il cui costo supera il budget, ' +
      'mostrando solo le soluzioni finanziariamente sostenibili.\n\n' +
      '**Esempio pratico:** Con esposizione €500.000 e budget €10.000:\n' +
      '- Protective Put potrebbe costare €15.000 → esclusa\n' +
      '- Zero-Cost Collar €1.000 netto → inclusa ✓\n' +
      '- Futures Stack & Roll €2.000 roll cost → inclusa ✓'
    );
  }

  if (/aiuto|help|cosa puoi|funzional/.test(msg)) {
    return (
      '## Come posso aiutarti\n\n' +
      '**Framework AI:**\n' +
      '- Spiegazione GARCH, BSM, Heston, Markowitz, RL, Walk-Forward\n' +
      '- Greche delle opzioni (delta, gamma, theta, vega)\n' +
      '- Hedge ratio dinamico\n\n' +
      '**Strategie:**\n' +
      '- Analisi Protective Put, Zero-Cost Collar, Stack & Roll\n' +
      '- Costi, ROI, scenari, ordini di esecuzione\n\n' +
      '**Mercati:**\n' +
      '- Derivati IDEM, Borsa Italiana, sottostanti\n' +
      '- Hedge accounting IFRS 9\n\n' +
      '**Piattaforma:**\n' +
      '- Navigazione, esposizioni, KPI, Terminal dashboard\n\n' +
      'Fai una domanda specifica e ti rispondo con un\'analisi dettagliata!'
    );
  }

  // Fallback generico
  return (
    'Non ho una risposta specifica per questa domanda. Puoi chiedermi informazioni su:\n\n' +
    '- **Framework AI**: GARCH, BSM, Heston, Markowitz, RL, Walk-Forward\n' +
    '- **Strategie attive**: costi, ROI, ordini, greche\n' +
    '- **Derivati**: futures, opzioni, collar, swap, IDEM\n' +
    '- **Piattaforma**: navigazione, KPI, esposizioni\n\n' +
    'Prova a riformulare la domanda o visita la sezione **Contatti** per assistenza.'
  );
}

// ─── Main service ─────────────────────────────────────────────────────────────

export class ChatAssistantService {
  private messages: ChatMessage[] = [];

  async sendMessage(userContent: string, ctx: ChatContext): Promise<ChatMessage> {
    const userMsg: ChatMessage = {
      id:        generateId(),
      role:      'user',
      content:   userContent,
      timestamp: new Date().toISOString(),
    };
    this.messages.push(userMsg);

    await new Promise((r) => setTimeout(r, 300 + Math.random() * 500));

    const normalized = userContent.toLowerCase();

    const responseContent =
      getAIFrameworkResponse(normalized)       ??
      getStrategyResponse(userContent, ctx)    ??
      getPageContextResponse(userContent, ctx) ??
      getGeneralResponse(userContent);

    const assistantMsg: ChatMessage = {
      id:        generateId(),
      role:      'assistant',
      content:   responseContent,
      timestamp: new Date().toISOString(),
    };
    this.messages.push(assistantMsg);
    return assistantMsg;
  }

  getHistory(): ChatMessage[] {
    return this.messages;
  }

  clearHistory(): void {
    this.messages = [];
  }
}

export const chatService = new ChatAssistantService();
