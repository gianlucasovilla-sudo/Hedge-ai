/**
 * HedgeClassifier — motore di riconoscimento e classificazione strategia di copertura.
 *
 * Input:  HedgeRecognitionForm (7 blocchi wizard)
 * Output: HedgeClassification  (classificazione + warning + prossimi passi)
 *
 * Logica:
 *  1. Determina il lato dell'esposizione (BUYER/SELLER)
 *  2. Se copertura già presente → classifica lo strumento usato
 *  3. Se nessuna copertura → suggerisce strumento in base a obiettivo
 *  4. Calcola confidence score e completeness
 *  5. Genera warning operativi e contabili
 *  6. Valuta qualificazione hedge accounting
 */

// HedgeRecognitionForm no longer exported — keeping file for backward compat
export type HedgeRecognitionForm = Record<string, any>; // legacy stub

// ── Output type ───────────────────────────────────────────────────────────────

export type HedgeAccountingQual = 'PROBABLE' | 'POSSIBLE' | 'UNLIKELY' | 'NOT_APPLICABLE';
export type ExpositionSide      = 'BUYER' | 'SELLER' | 'UNKNOWN';

export interface HedgeClassification {
  strategyKey:    string;
  strategyLabel:  string;
  strategyDetail: string;
  expositionSide: ExpositionSide;
  riskCategory:   string;
  instrumentDetected: string | null;
  instrumentSuggested: string;
  confidence:     number;   // 0–100
  rationale:      string;
  missingData:    string[];
  operationalWarnings: string[];
  accountingWarnings:  string[];
  hedgeAccountingQual: HedgeAccountingQual;
  haQualLabel:    string;
  haQualColor:    string;
  nextSteps:      string[];
  completenessScore: number; // 0–100
  qualityBadge:   'ALTA' | 'MEDIA' | 'BASSA' | 'INSUFFICIENTE';
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function side(form: HedgeRecognitionForm): ExpositionSide {
  const t = form.tipoEsposizione;
  if (!t) return 'UNKNOWN';
  if (['COMMODITY_INPUT', 'ENERGIA', 'FREIGHT'].includes(t)) return 'BUYER';
  if (['COMMODITY_OUTPUT'].includes(t))                       return 'SELLER';
  if (t === 'FX')    return form.tipoOperazione === 'VENDITA_FUTURA' ? 'SELLER' : 'BUYER';
  if (t === 'TASSO') return form.tipoOperazione === 'FINANZIAMENTO'  ? 'BUYER'  : 'UNKNOWN';
  return 'UNKNOWN';
}

function detectExistingStrategy(form: HedgeRecognitionForm, expSide: ExpositionSide): string | null {
  if (!form.coperturaPresenteSiNo || !form.strumentoUsato) return null;
  const s = form.strumentoUsato;
  const d = form.direzionePosizione;

  if (s === 'FUTURES' || s === 'FORWARD') {
    if (d === 'SHORT') return expSide === 'SELLER'
      ? 'SHORT_HEDGE — Vendita a termine (protezione prezzo di vendita)'
      : 'SHORT_HEDGE — Attenzione: vendita a termine su posizione acquirente (verifica coerenza)';
    if (d === 'LONG') return expSide === 'BUYER'
      ? 'LONG_HEDGE — Acquisto a termine (blocco costo)'
      : 'LONG_HEDGE — Attenzione: acquisto a termine su posizione venditore (verifica coerenza)';
  }
  if (s === 'PUT') {
    return expSide === 'SELLER'
      ? 'PROTECTIVE_PUT — Put comprata: pavimento sul prezzo di vendita, upside aperto'
      : 'LONG_PUT — Put su posizione acquirente: insolito, verifica coerenza economica';
  }
  if (s === 'CALL') {
    return expSide === 'BUYER'
      ? 'LONG_CALL — Cap sul costo di acquisto, upside libero'
      : 'COVERED_CALL — Call venduta su posizione fisica: cede upside, incassa premio';
  }
  if (s === 'COLLAR')  return 'COLLAR — PUT comprata + CALL venduta: range di protezione bidirezionale';
  if (s === 'ZCC')     return 'ZERO-COST COLLAR — Collar a costo netto zero (premio call finanzia put)';
  if (s === 'SWAP') {
    if (form.tipoEsposizione === 'TASSO')  return 'INTEREST_RATE_SWAP — Fisso/variabile o variabile/fisso';
    if (form.tipoEsposizione === 'FX')     return 'CROSS-CURRENCY SWAP — Copertura tasso + cambio';
    return 'COMMODITY_SWAP — Fisso vs. prezzo di mercato sul sottostante';
  }
  if (s === 'CAP')          return 'RATE_CAP — Tetto massimo sul tasso variabile';
  if (s === 'FLOOR')        return 'RATE_FLOOR — Pavimento minimo sul tasso';
  if (s === 'ACCUMULATORE') return '⚠ ACCUMULATORE — Strumento con potenziale effetto leva e perdite illimitate';
  return `STRUMENTO CUSTOM: ${s}`;
}

function suggestStrategy(form: HedgeRecognitionForm, expSide: ExpositionSide): string {
  const obj = form.obiettivoPrincipale;
  if (!obj || expSide === 'UNKNOWN') return 'Completare esposizione e obiettivo per ottenere un suggerimento';

  if (expSide === 'BUYER') {
    if (obj === 'BLOCCA_COSTO')          return 'FUTURES_LONG o FORWARD — Acquisto a termine a prezzo fisso';
    if (obj === 'TETTO_MASSIMO')         return 'LONG_CALL — Cap sul costo: prezzo massimo definito, beneficio se prezzo scende';
    if (obj === 'MANTIENI_UPSIDE')       return 'LONG_CALL o COLLAR — Protezione con mantenimento del beneficio al ribasso';
    if (obj === 'PROTEGGI_MARGINE')      return 'COLLAR — PUT + CALL: range prezzo garantito con costo contenuto';
    if (obj === 'RIDUCI_VOL_CF')         return form.tipoEsposizione === 'TASSO' ? 'INTEREST_RATE_SWAP o CAP' : 'FUTURES o COMMODITY_SWAP';
    if (obj === 'RIDUCI_VOL_PL')         return 'FUTURES o SWAP — Massima stabilizzazione del P&L';
  }
  if (expSide === 'SELLER') {
    if (obj === 'BLOCCA_PREZZO_VENDITA') return 'FUTURES_SHORT o FORWARD — Vendita a termine a prezzo fisso';
    if (obj === 'PAVIMENTO_MINIMO')      return 'PROTECTIVE_PUT — Pavimento di protezione con upside aperto';
    if (obj === 'MANTIENI_UPSIDE')       return 'PROTECTIVE_PUT o COLLAR — Protezione downside, partecipazione al rialzo';
    if (obj === 'PROTEGGI_MARGINE')      return 'COLLAR — Banda di prezzo garantita, costo spesso nullo o ridotto';
    if (obj === 'RIDUCI_VOL_CF')         return 'FUTURES_SHORT o SWAP — Flussi di cassa stabili';
    if (obj === 'RIDUCI_VOL_PL')         return 'FUTURES_SHORT o SWAP — Neutralizzazione volatilità di conto economico';
  }
  return 'Definire obiettivo specifico per affinare il suggerimento';
}

// ── Main classifier ────────────────────────────────────────────────────────────

export function classifyHedge(form: HedgeRecognitionForm): HedgeClassification {

  const expSide = side(form);
  const instrumentDetected = detectExistingStrategy(form, expSide);
  const instrumentSuggested = form.coperturaPresenteSiNo
    ? (instrumentDetected ?? 'Strumento non classificato')
    : suggestStrategy(form, expSide);

  // ── Risk category ──
  const riskMap: Record<string, string> = {
    COMMODITY_INPUT:  'Rischio prezzo commodity (acquirente)',
    COMMODITY_OUTPUT: 'Rischio prezzo commodity (venditore)',
    FX:     'Rischio di cambio',
    TASSO:  'Rischio di tasso d\'interesse',
    ENERGIA:'Rischio prezzo energia',
    FREIGHT:'Rischio freight / logistica',
    MISTO:  'Rischio multiplo / combinato',
  };
  const riskCategory = riskMap[form.tipoEsposizione] ?? 'Non classificato';

  // ── Confidence score (0–100) ──
  let confidence = 0;
  if (form.tipoEsposizione)        confidence += 15;
  if (form.sottostante)            confidence += 10;
  if (form.quantitaEsposta)        confidence += 10;
  if (form.certezzaObbligazione)   confidence += 10;
  if (form.obiettivoPrincipale)    confidence += 10;
  if (form.coperturaPresenteSiNo && form.strumentoUsato) confidence += 25;
  if (form.direzionePosizione)     confidence += 5;
  if (form.nozionale)              confidence += 5;
  if (form.percentualeCoperta)     confidence += 5;
  if (form.finalitaContabile)      confidence += 5;
  confidence = Math.min(confidence, 100);

  // ── Strategy label ──
  const strategyLabel = instrumentDetected ?? instrumentSuggested;
  const strategyKey = form.coperturaPresenteSiNo ? 'DETECTED' : 'SUGGESTED';
  const strategyDetail = form.coperturaPresenteSiNo
    ? `Strategia rilevata dall'analisi della posizione esistente`
    : `Strategia consigliata sulla base di esposizione e obiettivo dichiarato`;

  // ── Rationale ──
  let rationale = '';
  if (expSide === 'BUYER')  rationale += `L'azienda è ACQUIRENTE di ${form.sottostante || 'sottostante'} e teme un rialzo dei prezzi. `;
  if (expSide === 'SELLER') rationale += `L'azienda è VENDITORE di ${form.sottostante || 'sottostante'} e teme un ribasso dei prezzi. `;
  if (form.coperturaPresenteSiNo) {
    rationale += `È presente uno strumento di copertura (${form.strumentoUsato || '?'}, direzione ${form.direzionePosizione || '?'}). `;
    if (form.percentualeCoperta) rationale += `Copertura sul ${form.percentualeCoperta}% della posizione. `;
  } else {
    rationale += `Nessuna copertura attiva. In base all'obiettivo dichiarato (${form.obiettivoPrincipale || '?'}), si suggerisce: ${instrumentSuggested}. `;
  }
  if (form.certezzaObbligazione) rationale += `Obbligazione: ${form.certezzaObbligazione.toLowerCase().replace(/_/g,' ')}. `;

  // ── Missing data ──
  const missingData: string[] = [];
  if (!form.tipoEsposizione)      missingData.push('Tipo di esposizione non specificato');
  if (!form.sottostante)          missingData.push('Sottostante / commodity non indicato');
  if (!form.quantitaEsposta)      missingData.push('Quantità esposta mancante');
  if (!form.certezzaObbligazione) missingData.push('Grado di certezza dell\'obbligazione non indicato');
  if (!form.obiettivoPrincipale)  missingData.push('Obiettivo di risk management non specificato');
  if (form.coperturaPresenteSiNo && !form.strumentoUsato)    missingData.push('Strumento di copertura non specificato');
  if (form.coperturaPresenteSiNo && !form.direzionePosizione) missingData.push('Direzione posizione (long/short) mancante');
  if (form.coperturaPresenteSiNo && !form.nozionale)          missingData.push('Nozionale della copertura mancante');

  // ── Operational warnings ──
  const operationalWarnings: string[] = [];
  if (form.presenzaBasisRisk)
    operationalWarnings.push('Basis risk identificato: la correlazione tra lo strumento e il sottostante fisico va documentata e monitorata.');
  if (form.strumentoUsato === 'ACCUMULATORE')
    operationalWarnings.push('ACCUMULATORE: strumento con rischio di perdita illimitata in scenari avversi. Verificare worst-case e approvazione CDA.');
  if (form.percentualeCoperta && parseFloat(form.percentualeCoperta) < 70)
    operationalWarnings.push(`Copertura bassa (${form.percentualeCoperta}%): la posizione residua scoperta espone al rischio di mercato.`);
  if (form.presenzaRoll)
    operationalWarnings.push('Presenza di roll: valutare il rischio di rollover (basis roll risk) e pianificare le scadenze.');
  if (form.certezzaObbligazione === 'STIMATA')
    operationalWarnings.push('Obbligazione stimata: rischio di over-hedging se il volume reale si discosta dal previsto.');

  // ── Accounting warnings ──
  const accountingWarnings: string[] = [];
  if (form.finalitaContabile === 'HEDGE_ACCOUNTING') {
    if (!form.documentazioneHedgeEsistente)
      accountingWarnings.push('Documentazione hedge assente: la designazione formale deve precedere o coincidere con la prima operazione.');
    if (form.certezzaObbligazione === 'STIMATA' && form.tipoHedge === 'CFH')
      accountingWarnings.push('Cash flow hedge: la forecast transaction deve essere altamente probabile (IAS 39 / IFRS 9 para. 88 / OIC 32).');
    if (!form.forecastAltamenteProbabile && form.tipoHedge === 'CFH')
      accountingWarnings.push('La forecast transaction non è classificata come altamente probabile: il CFH potrebbe non qualificarsi.');
    if (!form.tracciabilitaDocumentale)
      accountingWarnings.push('Tracciabilità documentale assente: necessaria per audit trail e test di efficacia periodici.');
    if (form.presenzaBasisRisk)
      accountingWarnings.push('Basis risk: possibile fonte di ineffectiveness. Documentare metodologia di assessment (prospettica e retrospettiva).');
    if (!form.metodoTestEfficacia)
      accountingWarnings.push('Metodo di test efficacia non definito: specificare approccio qualitativo (dollar offset / regression) o quantitativo.');
    if (form.presenzaIneffectiveness)
      accountingWarnings.push('Ineffectiveness attesa: le componenti inefficaci vanno rilevate a P&L nel periodo di riferimento.');
    if (!form.tipoHedge)
      accountingWarnings.push('Tipo di hedge non classificato: definire se Cash Flow Hedge, Fair Value Hedge o Net Investment Hedge.');
  }

  // ── Hedge accounting qualification ──
  let hedgeAccountingQual: HedgeAccountingQual = 'NOT_APPLICABLE';
  let haQualLabel = 'Non applicabile';
  let haQualColor = '#718270';

  if (form.finalitaContabile === 'HEDGE_ACCOUNTING') {
    const positives = [
      form.documentazioneHedgeEsistente,
      form.forecastAltamenteProbabile || form.certezzaObbligazione === 'CERTA',
      form.tracciabilitaDocumentale,
      !form.presenzaBasisRisk,
      !!form.metodoTestEfficacia,
      form.certezzaObbligazione !== 'STIMATA',
    ].filter(Boolean).length;

    if (positives >= 5) { hedgeAccountingQual = 'PROBABLE';  haQualLabel = 'Qualificazione probabile';  haQualColor = '#a8ff00'; }
    else if (positives >= 3) { hedgeAccountingQual = 'POSSIBLE';  haQualLabel = 'Qualificazione possibile'; haQualColor = '#ffb020'; }
    else                     { hedgeAccountingQual = 'UNLIKELY';  haQualLabel = 'Qualificazione incerta';   haQualColor = '#ff4d6d'; }
  }

  // ── Next steps ──
  const nextSteps: string[] = [];
  if (missingData.length > 0)
    nextSteps.push(`Completare i dati mancanti: ${missingData.slice(0, 2).join(', ')}.`);
  if (!form.coperturaPresenteSiNo) {
    nextSteps.push('Definire lo strumento di copertura con la banca / intermediario.');
    nextSteps.push('Approvare hedge ratio e policy aziendale prima dell\'esecuzione.');
  } else {
    nextSteps.push('Verificare mark-to-market aggiornato e margini eventuali.');
    nextSteps.push('Pianificare roll o chiusura in prossimità della scadenza.');
  }
  if (form.finalitaContabile === 'HEDGE_ACCOUNTING') {
    if (!form.documentazioneHedgeEsistente)
      nextSteps.push('Predisporre documentazione hedge di designazione prima della prossima chiusura.');
    nextSteps.push(`Impostare calendario di effectiveness testing (${form.frequenzaTest || 'trimestrale'}).`);
    nextSteps.push('Definire la fonte dei dati di mercato per la valutazione dello strumento.');
  }

  // ── Completeness score ──
  const keyFields = [
    form.ragioneSociale, form.tipoEsposizione, form.sottostante,
    form.quantitaEsposta, form.certezzaObbligazione, form.tipoOperazione,
    form.obiettivoPrincipale, form.finalitaContabile,
    form.coperturaPresenteSiNo ? form.strumentoUsato : 'ok',
  ];
  const filled = keyFields.filter(Boolean).length;
  const completenessScore = Math.round((filled / keyFields.length) * 100);

  const qualityBadge: HedgeClassification['qualityBadge'] =
    completenessScore >= 80 ? 'ALTA' :
    completenessScore >= 55 ? 'MEDIA' :
    completenessScore >= 30 ? 'BASSA' : 'INSUFFICIENTE';

  return {
    strategyKey, strategyLabel, strategyDetail,
    expositionSide: expSide, riskCategory,
    instrumentDetected, instrumentSuggested,
    confidence, rationale,
    missingData, operationalWarnings, accountingWarnings,
    hedgeAccountingQual, haQualLabel, haQualColor,
    nextSteps, completenessScore, qualityBadge,
  };
}

// ── Utility: map wizard form → Exposure fields ────────────────────────────────

export function mapFormToExposure(form: HedgeRecognitionForm) {
  const categoryMap: Record<string, string> = {
    COMMODITY_INPUT: 'AGRICULTURE', COMMODITY_OUTPUT: 'AGRICULTURE',
    ENERGIA: 'ENERGY', FX: 'FX', TASSO: 'RATES', FREIGHT: 'AGRICULTURE', MISTO: 'AGRICULTURE',
  };
  return {
    name: `${form.sottostante || 'Sottostante'} — ${form.ragioneSociale || 'Azienda'}`,
    commodity: form.sottostante || 'N/D',
    category: categoryMap[form.tipoEsposizione] ?? 'AGRICULTURE',
    quantity: parseFloat(form.quantitaEsposta) || 0,
    unit: form.unitaMisura || 'ton',
    spotPrice: form.nozionale
      ? parseFloat(form.nozionale) / Math.max(parseFloat(form.quantitaEsposta) || 1, 1)
      : 0,
    currency: form.valutaFunzionale || 'EUR',
    horizon: form.dataFine ? deriveHorizon(form.dataFine) : '6M',
    hedgeRatio: parseFloat(form.hedgeRatioDesiderato) || 50,
    riskTolerance: form.tolleranzaMismatch === 'BASSA' ? 'LOW'
      : form.tolleranzaMismatch === 'ALTA' ? 'HIGH' : 'MEDIUM',
    maxHedgeBudget: parseFloat(form.budgetRate) || 0,
  } as const;
}

function deriveHorizon(dateStr: string): string {
  const months = Math.round(
    (new Date(dateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24 * 30)
  );
  if (months <= 1)  return '1M';
  if (months <= 3)  return '3M';
  if (months <= 6)  return '6M';
  if (months <= 12) return '12M';
  return '24M';
}
