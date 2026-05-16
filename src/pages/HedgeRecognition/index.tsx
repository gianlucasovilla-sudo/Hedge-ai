/**
 * HedgeRecognition — Scheda Analisi Commercialista
 *
 * Aggrega dati da tutti gli store esistenti e produce una scheda completa
 * per il commercialista che deve riconoscere e documentare la copertura a bilancio.
 * Basata su IFRS 9 / OIC 32.
 */

import React, { useMemo, useState, useCallback } from 'react';
import {
  Building2, TrendingDown, Shield, BookOpen, FileText,
  CheckCircle, Info, Download, BarChart2, Scale,
  DollarSign, Copy, Check, AlertCircle, Lock, Unlock,
} from 'lucide-react';
import { useHedgeRecognitionStore } from '../../store/useHedgeRecognitionStore';
import { useOnboardingStore }        from '../../store/useOnboardingStore';
import { useExposureStore }          from '../../store/useExposureStore';
import { useStrategyStore }          from '../../store/useStrategyStore';
import { useClientStore }            from '../../store/useClientStore';
import { useBalanceStore }           from '../../store/useBalanceStore';

// ─── Colour palette ──────────────────────────────────────────────────────────
const C = {
  bg:        '#0a110a',
  panel:     '#0e160e',
  border:    '#1e2a1e',
  accent:    '#a8ff00',
  accentDim: '#a8ff0022',
  muted:     '#718270',
  text:      '#e8f5e9',
  textDim:   '#9eac9e',
  warn:      '#f59e0b',
  warnDim:   '#f59e0b22',
  err:       '#ff4d6d',
  errDim:    '#ff4d6d22',
  ok:        '#22c55e',
  okDim:     '#22c55e22',
  blue:      '#60a5fa',
  blueDim:   '#60a5fa22',
};

// ─── Shared UI primitives ────────────────────────────────────────────────────

const inp: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box',
  background: '#111811', border: `1px solid ${C.border}`, borderRadius: 7,
  padding: '9px 11px', color: C.text, fontSize: 13, outline: 'none',
};
const sel: React.CSSProperties = { ...inp, cursor: 'pointer' };
const ta:  React.CSSProperties = { ...inp, resize: 'vertical', minHeight: 80, fontFamily: 'inherit' };

interface FGProps { label: string; hint?: string; children: React.ReactNode; required?: boolean; manual?: boolean }
const FG: React.FC<FGProps> = ({ label, hint, children, required, manual }) => (
  <div style={{ marginBottom: 14 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 5 }}>
      {manual ? <Unlock size={10} color={C.warn} /> : <Lock size={10} color={C.muted} />}
      <label style={{ fontSize: 11, color: manual ? C.warn : C.muted, fontWeight: 600 }}>
        {label}{required && <span style={{ color: C.err, marginLeft: 3 }}>*</span>}
      </label>
    </div>
    {children}
    {hint && <div style={{ fontSize: 10, color: '#4a5a4a', marginTop: 4 }}>{hint}</div>}
  </div>
);

const ReadField: React.FC<{ label: string; value: string; source?: string; missing?: boolean }> = ({ label, value, source, missing }) => (
  <div style={{ marginBottom: 14 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 5 }}>
      <Lock size={10} color={missing ? C.err : C.accent} />
      <span style={{ fontSize: 11, color: missing ? C.err : C.muted, fontWeight: 600 }}>{label}</span>
      {source && !missing && <span style={{ fontSize: 9, color: C.muted, background: C.accentDim, borderRadius: 3, padding: '1px 5px' }}>da {source}</span>}
      {missing && <span style={{ fontSize: 9, color: C.err, background: C.errDim, borderRadius: 3, padding: '1px 5px' }}>MANCANTE</span>}
    </div>
    <div style={{
      background: missing ? C.errDim : '#111811',
      border: `1px solid ${missing ? C.err : C.border}`,
      borderRadius: 7, padding: '9px 11px', fontSize: 13,
      color: missing ? C.err : C.text, fontStyle: missing ? 'italic' : 'normal',
    }}>
      {value || (missing ? 'Non inserito' : '—')}
    </div>
  </div>
);

interface AlertBoxProps { type: 'ok' | 'warn' | 'err' | 'info'; title: string; children?: React.ReactNode }
const AlertBox: React.FC<AlertBoxProps> = ({ type, title, children }) => {
  const map: Record<string, [string, string, React.ElementType]> = {
    ok:   [C.ok,   C.okDim,   CheckCircle],
    warn: [C.warn, C.warnDim, AlertCircle],
    err:  [C.err,  C.errDim,  AlertCircle],
    info: [C.blue, C.blueDim, Info],
  };
  const [color, bg, Icon] = map[type];
  return (
    <div style={{ background: bg, border: `1px solid ${color}`, borderRadius: 8, padding: '12px 14px', marginBottom: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: children ? 6 : 0 }}>
        <Icon size={14} color={color} />
        <span style={{ fontSize: 12, fontWeight: 700, color }}>{title}</span>
      </div>
      {children && <div style={{ fontSize: 12, color: C.textDim, lineHeight: 1.6, paddingLeft: 22 }}>{children}</div>}
    </div>
  );
};

interface SectionProps { title: string; icon: React.ElementType; children: React.ReactNode }
const Section: React.FC<SectionProps> = ({ title, icon: Icon, children }) => (
  <div style={{ marginBottom: 28 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16, paddingBottom: 10, borderBottom: `1px solid ${C.border}` }}>
      <Icon size={16} color={C.accent} />
      <span style={{ fontSize: 14, fontWeight: 700, color: C.text }}>{title}</span>
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0 24px' }}>
      {children}
    </div>
  </div>
);

const CopyBlock: React.FC<{ text: string; label?: string }> = ({ text, label }) => {
  const [copied, setCopied] = useState(false);
  const copy = () => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  return (
    <div style={{ marginBottom: 16 }}>
      {label && <div style={{ fontSize: 11, color: C.muted, fontWeight: 600, marginBottom: 6 }}>{label}</div>}
      <div style={{ position: 'relative', background: '#0d150d', border: `1px solid ${C.border}`, borderRadius: 8, padding: '12px 14px' }}>
        <button onClick={copy} style={{
          position: 'absolute', top: 8, right: 8,
          background: copied ? C.okDim : C.accentDim,
          border: `1px solid ${copied ? C.ok : C.border}`, borderRadius: 5, cursor: 'pointer',
          padding: '4px 8px', display: 'flex', alignItems: 'center', gap: 4,
        }}>
          {copied ? <Check size={10} color={C.ok} /> : <Copy size={10} color={C.accent} />}
          <span style={{ fontSize: 9, color: copied ? C.ok : C.accent }}>{copied ? 'Copiato' : 'Copia'}</span>
        </button>
        <pre style={{ margin: 0, fontSize: 12, color: C.textDim, lineHeight: 1.7, whiteSpace: 'pre-wrap', fontFamily: 'inherit', paddingRight: 60 }}>{text}</pre>
      </div>
    </div>
  );
};

// ─── Navigation tabs ─────────────────────────────────────────────────────────
const TABS = [
  { id: 'anagrafica',     label: 'Contesto Aziendale',    icon: Building2   },
  { id: 'esposizione',    label: 'Esposizione & Rischio', icon: TrendingDown },
  { id: 'strumento',      label: 'Strumento Derivato',    icon: BarChart2   },
  { id: 'classification', label: 'Hedge Accounting',      icon: Scale       },
  { id: 'designazione',   label: 'Designazione Formale',  icon: FileText    },
  { id: 'efficacia',      label: 'Test Efficacia & NI',   icon: BookOpen    },
  { id: 'fiscale',        label: 'Aspetti Fiscali',       icon: DollarSign  },
];

// ─── Hedge type auto-detection ────────────────────────────────────────────────
function detectHedgeType(strategyType: string, expCategory: string): { code: 'CFH' | 'FVH' | 'NIH'; label: string; desc: string } {
  if (strategyType === 'IR_SWAP' && expCategory === 'RATES')
    return { code: 'FVH', label: 'Fair Value Hedge (FVH)', desc: 'Il derivato copre la variazione di fair value di un elemento a tasso fisso.' };
  if (expCategory === 'RATES')
    return { code: 'CFH', label: 'Cash Flow Hedge (CFH)', desc: 'Il derivato copre la variabilità dei flussi di cassa futuri su elemento a tasso variabile.' };
  if (expCategory === 'FX')
    return { code: 'CFH', label: 'Cash Flow Hedge (CFH)', desc: "Il derivato copre l'esposizione al rischio di cambio su transazioni future altamente probabili." };
  return { code: 'CFH', label: 'Cash Flow Hedge (CFH)', desc: 'Il derivato copre la variabilità dei flussi di cassa futuri legata al rischio prezzo commodity.' };
}

// ─── Tax guidance ─────────────────────────────────────────────────────────────
function getTaxGuidance(strategyType: string): { title: string; items: string[] } {
  if (strategyType === 'IR_SWAP') return {
    title: 'Interest Rate Swap — Trattamento Fiscale',
    items: [
      'I differenziali positivi e negativi maturati sul contratto swap sono imponibili/deducibili per competenza (art. 89 TUIR).',
      'Non rileva il fair value ai fini fiscali per le società non IAS/IFRS adopter (OIC 32).',
      'In caso di IAS adopter, i componenti di fair value in OCI (CFH) sono fiscalmente irrilevanti fino alla riclassifica a CE.',
      'Verificare la deducibilità degli oneri finanziari ai sensi dell\'art. 96 TUIR (thin cap).',
    ],
  };
  if (strategyType === 'FX_FORWARD') return {
    title: 'Forward su Cambi — Trattamento Fiscale',
    items: [
      'Il contratto forward è valutato al cambio a termine; i differenziali sono imponibili/deducibili per competenza.',
      'Le perdite su cambi sono deducibili se connesse all\'attività d\'impresa (art. 101 TUIR).',
      'In hedge accounting (CFH) la riserva OCI è temporaneamente sospesa; riclassifica al CE al realizzo.',
      'Attenzione alle disposizioni sull\'abuso del diritto (art. 10-bis Statuto del Contribuente) per strutture complesse.',
    ],
  };
  if (['LONG_HEDGE','SHORT_HEDGE','FUTURES_HEDGE','STACK_ROLL'].includes(strategyType)) return {
    title: 'Futures / Forward su Commodity — Trattamento Fiscale',
    items: [
      'I contratti futures regolati per differenziale (cash-settled) generano componenti positivi/negativi di reddito per competenza.',
      'I contratti a consegna fisica (physically settled) concorrono alla determinazione del costo/ricavo della merce.',
      'Le margin call versate non costituiscono di per sé costi fiscalmente rilevanti (rappresentano depositi cauzionali).',
      'La perdita sul derivato è deducibile se il derivato è strumento di copertura di operazioni imponibili.',
      'Verificare la qualificazione dello strumento ai fini IVA (art. 10, n. 4, D.P.R. 633/72 — esente per strumenti finanziari).',
    ],
  };
  if (['PROTECTIVE_PUT','COVERED_CALL','COLLAR','ZERO_COST_COLLAR'].includes(strategyType)) return {
    title: 'Opzioni su Commodity / Indici — Trattamento Fiscale',
    items: [
      'Il premio pagato/incassato sulle opzioni è imponibile/deducibile per competenza alla data di regolamento o scadenza.',
      'In caso di esercizio: il premio concorre alla determinazione del prezzo di acquisto/vendita del sottostante.',
      'In caso di scadenza senza esercizio: il premio è integralmente imponibile (venditore) o deducibile (acquirente).',
      'In hedge accounting: le variazioni di fair value efficaci in OCI non concorrono al reddito fino alla riclassifica.',
      'IVA: le operazioni su strumenti finanziari derivati sono esenti (art. 10 DPR 633/72).',
    ],
  };
  return {
    title: 'Trattamento Fiscale Generale dei Derivati',
    items: [
      'I componenti positivi e negativi derivanti da strumenti finanziari derivati concorrono al reddito d\'impresa per competenza.',
      'La deducibilità delle perdite è subordinata all\'inerenza con l\'attività d\'impresa.',
      'In hedge accounting OIC 32: le variazioni di fair value non rilevano fiscalmente per le società OIC adopter.',
      'Per le società IAS/IFRS adopter si applicano le disposizioni del D.Lgs. 38/2005.',
      'Si raccomanda una perizia di congruità del fair value per strumenti complessi.',
    ],
  };
}

// ─── Main component ───────────────────────────────────────────────────────────
export const HedgeRecognition: React.FC = () => {
  const [activeTab, setActiveTab] = useState('anagrafica');

  const { supp, update }                    = useHedgeRecognitionStore();
  const { activeClientId, clients }         = useClientStore();
  const { getOnboarding }                   = useOnboardingStore();
  const ob                                  = getOnboarding(activeClientId);
  const { getExposures }                    = useExposureStore();
  const { activeStrategy, recommendations, selectedRecommendationId } = useStrategyStore();
  const { getClientBalance }                = useBalanceStore();

  const exposures = getExposures(activeClientId);
  const { balance, riskProfile } = getClientBalance(activeClientId);

  const selectedRec = useMemo(() =>
    recommendations.find(r => r.id === selectedRecommendationId) ?? recommendations[0] ?? null,
    [recommendations, selectedRecommendationId]
  );

  const primaryExposure = useMemo(() => {
    const id = activeStrategy?.exposureId ?? selectedRec?.exposureId;
    return id ? (exposures.find(e => e.id === id) ?? exposures[0] ?? null) : exposures[0] ?? null;
  }, [activeStrategy, selectedRec, exposures]);

  const strategy: any = activeStrategy ?? (selectedRec ? {
    strategyName: selectedRec.strategyName,
    strategyType: selectedRec.strategyType,
    legs: selectedRec.legs,
    hedgeCost: selectedRec.metrics.hedgeCost,
    marginEstimate: selectedRec.metrics.marginEstimate,
    confidenceScore: selectedRec.confidenceScore,
    rationale: selectedRec.rationale,
    maxLoss: selectedRec.maxLoss,
  } : null);

  const mainLeg = strategy?.legs?.[0] ?? null;

  const hedgeTypeAuto = useMemo(() =>
    detectHedgeType(strategy?.strategyType ?? '', primaryExposure?.category ?? ''),
    [strategy, primaryExposure]
  );
  const hedgeType = supp.tipoHedgeOverride
    ? { code: supp.tipoHedgeOverride, label: supp.tipoHedgeOverride === 'CFH' ? 'Cash Flow Hedge (CFH)' : supp.tipoHedgeOverride === 'FVH' ? 'Fair Value Hedge (FVH)' : 'Net Investment Hedge (NIH)', desc: '' }
    : hedgeTypeAuto;

  const nozionale = supp.nozionaleManuale || (mainLeg ? `${mainLeg.quantity.toLocaleString('it-IT')} ${primaryExposure?.unit ?? ''}` : '');
  const scadenza  = supp.scadenzaManuale  || mainLeg?.expiry || '';
  const strike    = supp.strikePriceManuale || (mainLeg?.strike ? `${mainLeg.strike} ${primaryExposure?.currency ?? 'EUR'}` : '');

  const taxGuidance = useMemo(() => getTaxGuidance(strategy?.strategyType ?? ''), [strategy]);

  const missingCritical = [
    !ob.step1.ragioneSociale && 'Ragione sociale (Onboarding)',
    !ob.step1.piva           && 'Partita IVA (Onboarding)',
    !primaryExposure          && 'Esposizione configurata (Esposizioni)',
    !strategy                 && 'Strategia attiva (AI Strategy)',
    !supp.dataDesignazione    && 'Data di designazione',
    !supp.intermediario       && 'Intermediario / Controparte',
    !supp.principioContabile  && 'Principio contabile (IFRS 9 / OIC 32)',
    !nozionale                && 'Nozionale strumento',
    !scadenza                 && 'Scadenza strumento',
  ].filter(Boolean) as string[];

  const completeness = Math.round(((9 - missingCritical.length) / 9) * 100);

  // ── Text generators ────────────────────────────────────────────────────────
  const designationText = useMemo(() => {
    const today  = new Date().toLocaleDateString('it-IT');
    const rag    = ob.step1.ragioneSociale || '[Ragione Sociale]';
    const piva   = ob.step1.piva || '[P.IVA]';
    const sott   = primaryExposure?.commodity || '[Sottostante]';
    const qta    = primaryExposure ? `${primaryExposure.quantity.toLocaleString('it-IT')} ${primaryExposure.unit}` : '[Quantità]';
    const str    = strategy?.strategyName || '[Strumento]';
    const noz    = nozionale || '[Nozionale]';
    const scad   = scadenza  || '[Scadenza]';
    const stk    = strike    || '[Strike / Prezzo]';
    const cp     = supp.intermediario  || '[Intermediario]';
    const dd     = supp.dataDesignazione || today;
    const pc     = supp.principioContabile || 'OIC 32';
    const hr     = primaryExposure ? Math.round(primaryExposure.hedgeRatio * 100) + '%' : '[hedge ratio]';
    const rmNote = supp.noteRiskManagement || ob.step5?.obiettiviHedging || `La Società designa la presente relazione di copertura con l'obiettivo di ridurre la variabilità dei flussi di cassa futuri ascrivibile alle oscillazioni del prezzo di ${sott}, in linea con la propria politica di gestione del rischio.`;

    return `DOCUMENTAZIONE DI DESIGNAZIONE HEDGE ACCOUNTING
Redatta ai sensi di ${pc} — Tipo di copertura: ${hedgeType.code}

Entità designante:    ${rag} (P.IVA ${piva})
Data di designazione: ${dd}

─── ELEMENTO COPERTO ──────────────────────────────────────────────
Tipologia:        Transazione futura altamente probabile
Sottostante:      ${sott}
Quantità:         ${qta}
Rischio coperto:  Variazioni del prezzo di mercato del sottostante
Scadenza attesa:  ${scad}

─── STRUMENTO DI COPERTURA ────────────────────────────────────────
Strumento:        ${str}
Nozionale:        ${noz}
Scadenza:         ${scad}
Strike / Prezzo:  ${stk}
Controparte:      ${cp}
Regolamento:      ${supp.regolamento || '[Cash-settled / Fisico]'}

─── OBIETTIVO DI RISK MANAGEMENT ──────────────────────────────────
${rmNote}

─── RAPPORTO DI COPERTURA (HEDGE RATIO) ───────────────────────────
Hedge ratio designato: ${hr}
Motivazione: Il rapporto di copertura riflette le pratiche effettive di
gestione del rischio e non è influenzato da considerazioni contabili.

─── VALUTAZIONE DELL'EFFICACIA ────────────────────────────────────
Metodo:    ${supp.metodoTestEfficacia || '[Qualitativo / Quantitativo]'}
Frequenza: ${supp.frequenzaTest || '[Mensile / Trimestrale]'}
Fonti di inefficacia potenziale: basis risk, disallineamento temporale,
rischio di credito controparte.
Fonte dati di mercato: ${supp.fonteDatiMercato || '[Bloomberg / Reuters / Banca]'}

La presente documentazione è stata predisposta alla data di designazione
indicata e costituisce parte integrante del dossier di hedge accounting.`;
  }, [ob, primaryExposure, strategy, supp, nozionale, scadenza, strike, hedgeType]);

  const notaIntegrativa = useMemo(() => {
    const rag  = ob.step1.ragioneSociale || '[Ragione Sociale]';
    const str  = strategy?.strategyName  || '[Strumento]';
    const sott = primaryExposure?.commodity || '[Sottostante]';
    const noz  = nozionale || '[Nozionale]';
    const scad = scadenza  || '[Scadenza]';
    const pc   = supp.principioContabile || 'OIC 32';
    const cp   = supp.intermediario || '[intermediario]';

    return `NOTA INTEGRATIVA — STRUMENTI FINANZIARI DERIVATI
(${pc} — art. 2427-bis c.c.)

1. DESCRIZIONE DELLO STRUMENTO
La Società ${rag} detiene uno strumento finanziario derivato di tipo ${str}
avente come sottostante ${sott}, con nozionale pari a ${noz} e scadenza ${scad}.

2. FINALITÀ E CLASSIFICAZIONE
Lo strumento è designato come strumento di copertura nell'ambito di una relazione
di tipo ${hedgeType.code} — ${hedgeType.label}.
L'elemento coperto è rappresentato da flussi di cassa futuri altamente probabili
derivanti dall'attività caratteristica della Società.

3. FAIR VALUE
Il fair value dello strumento alla data di chiusura dell'esercizio è determinato
con riferimento a prezzi di mercato osservabili forniti da ${supp.fonteDatiMercato || '[fonte dati di mercato]'}.
${hedgeType.code === 'CFH'
  ? 'Le variazioni di fair value efficaci sono rilevate nella riserva da copertura (OCI).\nLe variazioni inefficaci sono rilevate a conto economico.'
  : 'Le variazioni di fair value sono rilevate a conto economico contestualmente\nalle variazioni di fair value dell\'elemento coperto.'}

4. EFFICACIA DELLA COPERTURA
La Società verifica la sussistenza dei requisiti di efficacia con frequenza
${supp.frequenzaTest || 'trimestrale'}, mediante metodo ${supp.metodoTestEfficacia || 'qualitativo e quantitativo'}.
Non si rilevano al momento fonti significative di inefficacia.

5. ANALISI DELLE SCADENZE
Il derivato presenta scadenza ${scad}. I flussi di cassa attesi dall'elemento coperto
si distribuiscono nel medesimo orizzonte temporale.

6. RISCHIO DI CREDITO DELLA CONTROPARTE
La controparte del derivato è ${cp}.
Il rischio di credito è monitorato con continuità nell'ambito delle procedure
di gestione del rischio della Società.`;
  }, [ob, primaryExposure, strategy, supp, nozionale, scadenza, hedgeType]);

  // ── PDF Export ─────────────────────────────────────────────────────────────
  const handleExport = useCallback(() => {
    const style = document.createElement('style');
    style.id = '__hpstyle';
    style.textContent = `@media print {
      body > *:not(#hedge-print-root){display:none!important}
      #hedge-print-root{display:block!important;font-family:'Helvetica Neue',Arial,sans-serif;color:#111;background:#fff;padding:30px}
      h1{font-size:20px;margin-bottom:4px} h2{font-size:14px;border-bottom:1px solid #ccc;padding-bottom:4px;margin-top:24px}
      p,li,td,th{font-size:11px;line-height:1.6} table{width:100%;border-collapse:collapse;margin-top:8px}
      th{background:#f0f0f0;text-align:left;padding:4px 8px;font-size:10px;border:1px solid #ddd}
      td{padding:4px 8px;border:1px solid #ddd;font-size:11px;vertical-align:top}
      pre{background:#f9f9f9;border:1px solid #ddd;border-radius:4px;padding:10px;font-size:10px;white-space:pre-wrap}
      .badge{background:#e8f5e9;color:#1b5e20;border-radius:3px;padding:2px 6px;font-size:9px;font-weight:bold}
    }`;
    document.head.appendChild(style);
    const pr = document.getElementById('hedge-print-root');
    if (pr) pr.style.display = 'block';
    window.print();
    setTimeout(() => { document.getElementById('__hpstyle')?.remove(); if (pr) pr.style.display = 'none'; }, 800);
  }, []);

  // ── Tab style ───────────────────────────────────────────────────────────────
  const tabSt = (id: string): React.CSSProperties => ({
    padding: '9px 14px', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 12, fontWeight: 600,
    background: activeTab === id ? C.accentDim : 'transparent',
    color: activeTab === id ? C.accent : C.muted,
    borderBottom: activeTab === id ? `2px solid ${C.accent}` : '2px solid transparent',
    display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' as const,
  });

  // ── Print-only section ──────────────────────────────────────────────────────
  const PrintRow = (label: string, value: string) =>
    value ? <tr key={label}><th style={{ width: '35%' }}>{label}</th><td>{value}</td></tr> : null;

  return (
    <div style={{ padding: '24px 28px', color: C.text, minHeight: '100vh', background: C.bg }}>

      {/* ── Print root ── */}
      <div id="hedge-print-root" style={{ display: 'none' }}>
        <h1>Scheda Analisi Commercialista — HedgeAI</h1>
        <p style={{ margin: '2px 0', fontSize: 11 }}>Data: {new Date().toLocaleDateString('it-IT', { year: 'numeric', month: 'long', day: 'numeric' })} | Completezza: {completeness}%</p>
        <h2>1. Contesto Aziendale</h2>
        <table><tbody>
          {PrintRow('Ragione Sociale', ob.step1.ragioneSociale)}
          {PrintRow('Partita IVA', ob.step1.piva)}
          {PrintRow('Settore', ob.step1.settore)}
          {PrintRow('Paese', ob.step1.paese)}
          {PrintRow('Referente', ob.step1.referente)}
          {PrintRow('Fatturato', ob.step4?.ricaviAnnui ? `€ ${Number(ob.step4.ricaviAnnui).toLocaleString('it-IT')}` : '')}
          {PrintRow('EBITDA', balance.ebitda ? `€ ${balance.ebitda.toLocaleString('it-IT')}` : '')}
          {PrintRow('Principio Contabile', supp.principioContabile)}
          {PrintRow('Commercialista', supp.nomeCommercialista)}
          {PrintRow('Studio', supp.studioCommercialista)}
        </tbody></table>
        <h2>2. Esposizione & Rischio</h2>
        {primaryExposure ? <table><tbody>
          {PrintRow('Sottostante', primaryExposure.commodity)}
          {PrintRow('Categoria', primaryExposure.category)}
          {PrintRow('Quantità', `${primaryExposure.quantity.toLocaleString('it-IT')} ${primaryExposure.unit}`)}
          {PrintRow('Valuta', primaryExposure.currency)}
          {PrintRow('Prezzo Spot', `${primaryExposure.spotPrice.toFixed(2)} ${primaryExposure.currency}`)}
          {PrintRow('Orizzonte', primaryExposure.horizon)}
          {PrintRow('Hedge Ratio', `${Math.round(primaryExposure.hedgeRatio * 100)}%`)}
        </tbody></table> : <p style={{ color: '#c00' }}>⚠ Nessuna esposizione configurata</p>}
        <h2>3. Strumento di Copertura</h2>
        {strategy ? <table><tbody>
          {PrintRow('Strategia', strategy.strategyName)}
          {PrintRow('Tipo', strategy.strategyType)}
          {PrintRow('Nozionale', nozionale)}
          {PrintRow('Scadenza', scadenza)}
          {PrintRow('Strike', strike)}
          {PrintRow('Valuta', supp.valutaStrumento)}
          {PrintRow('Regolamento', supp.regolamento)}
          {PrintRow('Intermediario', supp.intermediario)}
        </tbody></table> : <p style={{ color: '#c00' }}>⚠ Nessuna strategia attiva</p>}
        <h2>4. Tipo Copertura</h2>
        <p><span className="badge">{hedgeType.label}</span></p>
        <p style={{ fontSize: 11 }}>{hedgeType.desc}</p>
        <h2>5. Documentazione di Designazione</h2>
        <pre>{designationText}</pre>
        <h2>6. Test di Efficacia</h2>
        <table><tbody>
          {PrintRow('Metodo', supp.metodoTestEfficacia)}
          {PrintRow('Frequenza', supp.frequenzaTest)}
          {PrintRow('Fonte Dati', supp.fonteDatiMercato)}
          {PrintRow('Data Designazione', supp.dataDesignazione)}
          {PrintRow('Centro Costo', supp.centroCosto)}
        </tbody></table>
        <h2>7. Nota Integrativa (template)</h2>
        <pre>{notaIntegrativa}</pre>
        <h2>8. Aspetti Fiscali</h2>
        <p><strong>{taxGuidance.title}</strong></p>
        <ul>{taxGuidance.items.map((item, i) => <li key={i}>{item}</li>)}</ul>
        {missingCritical.length > 0 && <>
          <h2 style={{ color: '#c00' }}>⚠ Campi Critici Mancanti</h2>
          <ul>{missingCritical.map(m => <li key={m} style={{ color: '#c00' }}>{m}</li>)}</ul>
        </>}
        {supp.noteAggiuntive && <><h2>Note Aggiuntive</h2><p>{supp.noteAggiuntive}</p></>}
        <p style={{ marginTop: 40, fontSize: 9, color: '#aaa', borderTop: '1px solid #eee', paddingTop: 8 }}>
          Documento generato da HedgeAI. Non costituisce parere legale o fiscale.
        </p>
      </div>

      {/* ── Header ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: C.text }}>Analisi Commercialista</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: C.muted }}>
            Scheda di supporto per il riconoscimento della copertura a bilancio (IFRS 9 / OIC 32)
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 10, color: C.muted, marginBottom: 4 }}>Completezza dossier</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 100, height: 5, background: C.border, borderRadius: 3 }}>
                <div style={{ width: `${completeness}%`, height: '100%', borderRadius: 3, transition: 'width 0.4s',
                  background: completeness >= 80 ? C.ok : completeness >= 50 ? C.warn : C.err }} />
              </div>
              <span style={{ fontSize: 12, fontWeight: 700, color: completeness >= 80 ? C.ok : completeness >= 50 ? C.warn : C.err }}>{completeness}%</span>
            </div>
          </div>
          <button onClick={handleExport} style={{
            display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px',
            background: C.accentDim, border: `1px solid ${C.accent}`, borderRadius: 8,
            color: C.accent, fontSize: 13, fontWeight: 700, cursor: 'pointer',
          }}>
            <Download size={14} /> Esporta PDF
          </button>
        </div>
      </div>

      {missingCritical.length > 0 && (
        <AlertBox type="warn" title={`${missingCritical.length} informazioni critiche mancanti`}>
          {missingCritical.map(m => <div key={m}>• {m}</div>)}
        </AlertBox>
      )}

      {/* ── Tab nav ── */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 24, overflowX: 'auto', paddingBottom: 4, borderBottom: `1px solid ${C.border}` }}>
        {TABS.map(t => (
          <button key={t.id} style={tabSt(t.id)} onClick={() => setActiveTab(t.id)}>
            <t.icon size={13} />{t.label}
          </button>
        ))}
      </div>

      {/* ── Content ── */}
      <div style={{ maxWidth: 900 }}>

        {/* 1 — CONTESTO AZIENDALE */}
        {activeTab === 'anagrafica' && (
          <>
            <Section title="Dati Aziendali" icon={Building2}>
              <ReadField label="Ragione Sociale" value={ob.step1.ragioneSociale} source="Onboarding" missing={!ob.step1.ragioneSociale} />
              <ReadField label="Partita IVA" value={ob.step1.piva} source="Onboarding" missing={!ob.step1.piva} />
              <ReadField label="Settore" value={ob.step1.settore} source="Onboarding" />
              <ReadField label="Città / Paese" value={[ob.step1.città, ob.step1.paese].filter(Boolean).join(', ')} source="Onboarding" />
              <ReadField label="Referente" value={ob.step1.referente} source="Onboarding" />
              <ReadField label="Email" value={ob.step1.emailAzienda} source="Onboarding" />
              <ReadField label="Telefono" value={ob.step1.telefono} source="Onboarding" />
              <ReadField label="Fatturato" value={ob.step1.fatturato ? `€ ${Number(ob.step1.fatturato).toLocaleString('it-IT')}` : ''} source="Onboarding" />
              <ReadField label="EBITDA" value={balance.ebitda ? `€ ${balance.ebitda.toLocaleString('it-IT')}` : ''} source="Bilancio" />
              <ReadField label="Liquidità" value={balance.liquidity ? `€ ${balance.liquidity.toLocaleString('it-IT')}` : ''} source="Bilancio" />
              <ReadField label="Modello di Business" value={ob.step2.modelBusiness} source="Onboarding" />
              <ReadField label="Risk Tier" value={riskProfile.riskTier !== 'UNDEFINED' ? riskProfile.riskTier : ''} source="Bilancio" />
            </Section>

            <Section title="Commercialista / Studio" icon={CheckCircle}>
              <FG label="Nome Commercialista" manual>
                <input style={inp} value={supp.nomeCommercialista} onChange={e => update({ nomeCommercialista: e.target.value })} placeholder="Dott. Mario Rossi" />
              </FG>
              <FG label="Studio / Associazione" manual>
                <input style={inp} value={supp.studioCommercialista} onChange={e => update({ studioCommercialista: e.target.value })} placeholder="Studio Rossi & Associati" />
              </FG>
              <FG label="C.F. / P.IVA Studio" manual>
                <input style={inp} value={supp.cfCommercialista} onChange={e => update({ cfCommercialista: e.target.value })} placeholder="IT12345678901" />
              </FG>
              <FG label="Principio Contabile Applicato" required manual>
                <select style={sel} value={supp.principioContabile} onChange={e => update({ principioContabile: e.target.value as any })}>
                  <option value="">— Seleziona —</option>
                  <option value="OIC32">OIC 32 (Codice Civile italiano)</option>
                  <option value="IFRS9">IFRS 9 (Principi internazionali)</option>
                  <option value="USGAAP">US GAAP (ASC 815)</option>
                </select>
              </FG>
            </Section>

            {supp.principioContabile === 'OIC32' && (
              <AlertBox type="info" title="OIC 32 — Società non quotate (Codice Civile)">
                Si applica alle imprese che redigono il bilancio secondo le disposizioni del Codice Civile. La copertura è riconosciuta se esiste correlazione stretta e documentata tra elemento coperto e strumento (art. 2426, c.1, n.11-bis c.c.). Variazioni di fair value efficaci → riserva di copertura (PN); inefficaci → conto economico.
              </AlertBox>
            )}
            {supp.principioContabile === 'IFRS9' && (
              <AlertBox type="info" title="IFRS 9 — Società quotate / IAS adopter">
                IFRS 9 ha eliminato il test dell'80-125% e adottato un approccio principles-based. La designazione formale deve avvenire all'inception. L'hedge ratio deve riflettere le pratiche effettive di gestione del rischio. La documentazione deve spiegare la logica economica, non solo quella contabile.
              </AlertBox>
            )}
          </>
        )}

        {/* 2 — ESPOSIZIONE & RISCHIO */}
        {activeTab === 'esposizione' && (
          <>
            {!primaryExposure
              ? <AlertBox type="err" title="Nessuna esposizione configurata">Vai alla pagina <strong>Esposizioni</strong> per inserire i dati di esposizione.</AlertBox>
              : <>
                <Section title="Esposizione Primaria" icon={TrendingDown}>
                  <ReadField label="Sottostante / Commodity" value={primaryExposure.commodity} source="Esposizioni" />
                  <ReadField label="Categoria Rischio" value={primaryExposure.category} source="Esposizioni" />
                  <ReadField label="Quantità Esposta" value={`${primaryExposure.quantity.toLocaleString('it-IT')} ${primaryExposure.unit}`} source="Esposizioni" />
                  <ReadField label="Valuta" value={primaryExposure.currency} source="Esposizioni" />
                  <ReadField label="Prezzo Spot Riferimento" value={`${primaryExposure.spotPrice.toFixed(2)} ${primaryExposure.currency}`} source="Esposizioni" />
                  <ReadField label="Orizzonte Temporale" value={primaryExposure.horizon} source="Esposizioni" />
                  <ReadField label="Hedge Ratio" value={`${Math.round(primaryExposure.hedgeRatio * 100)}%`} source="Esposizioni" />
                  <ReadField label="Tolleranza al Rischio" value={primaryExposure.riskTolerance ?? ''} source="Esposizioni" />
                  <ReadField label="Budget Max Hedging" value={primaryExposure.maxHedgeBudget ? `€ ${primaryExposure.maxHedgeBudget.toLocaleString('it-IT')}` : ''} source="Esposizioni" />
                </Section>

                <Section title="Profilo Operativo" icon={BarChart2}>
                  <ReadField label="Commodity Principali" value={(ob.step3.commodityPrincipali ?? []).join(', ')} source="Onboarding" />
                  <ReadField label="Valute Principali" value={(ob.step3.valutePrincipali ?? []).join(', ')} source="Onboarding" />
                  <ReadField label="Volumi Annui" value={ob.step3.volumiAnnui ? `${ob.step3.volumiAnnui} ${ob.step3.unitàMisura}` : ''} source="Onboarding" />
                  <ReadField label="Frequenza Acquisti" value={ob.step3.frequenzaAcquisti} source="Onboarding" />
                  <ReadField label="Stagionalità" value={ob.step3.stagionalità} source="Onboarding" />
                  <ReadField label="Geo Fornitori" value={ob.step3.fornitoriGeo} source="Onboarding" />
                  <ReadField label="Costo Materie Prime %" value={ob.step4.costoMatPrimePct ? `${ob.step4.costoMatPrimePct}%` : ''} source="Onboarding" />
                  <ReadField label="Budget Hedging" value={ob.step4.budgetHedging ? `€ ${Number(ob.step4.budgetHedging).toLocaleString('it-IT')}` : ''} source="Onboarding" />
                  <ReadField label="Obiettivi Hedging" value={ob.step5?.obiettiviHedging ?? ''} source="Onboarding" />
                  <ReadField label="Esperienza Hedging" value={ob.step5?.esperienzaHedging ?? ''} source="Onboarding" />
                </Section>

                {exposures.length > 1 && (
                  <div style={{ marginTop: 4 }}>
                    <div style={{ fontSize: 11, color: C.muted, fontWeight: 600, marginBottom: 8 }}>Tutte le esposizioni ({exposures.length})</div>
                    <div style={{ background: C.panel, border: `1px solid ${C.border}`, borderRadius: 8, overflow: 'hidden' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead><tr style={{ background: '#111811' }}>
                          {['Sottostante','Categoria','Quantità','Spot','Orizzonte','Hedge %'].map(h => (
                            <th key={h} style={{ padding: '8px 12px', textAlign: 'left', fontSize: 10, color: C.muted, fontWeight: 600, borderBottom: `1px solid ${C.border}` }}>{h}</th>
                          ))}
                        </tr></thead>
                        <tbody>{exposures.map((e, i) => (
                          <tr key={e.id} style={{ borderBottom: i < exposures.length - 1 ? `1px solid ${C.border}` : 'none' }}>
                            <td style={{ padding: '8px 12px', fontSize: 12, color: C.text }}>{e.commodity}</td>
                            <td style={{ padding: '8px 12px', fontSize: 12, color: C.textDim }}>{e.category}</td>
                            <td style={{ padding: '8px 12px', fontSize: 12, color: C.textDim }}>{e.quantity.toLocaleString('it-IT')} {e.unit}</td>
                            <td style={{ padding: '8px 12px', fontSize: 12, color: C.textDim }}>{e.spotPrice.toFixed(2)} {e.currency}</td>
                            <td style={{ padding: '8px 12px', fontSize: 12, color: C.textDim }}>{e.horizon}</td>
                            <td style={{ padding: '8px 12px', fontSize: 12, color: C.accent }}>{Math.round(e.hedgeRatio * 100)}%</td>
                          </tr>
                        ))}</tbody>
                      </table>
                    </div>
                  </div>
                )}
              </>
            }
          </>
        )}

        {/* 3 — STRUMENTO DERIVATO */}
        {activeTab === 'strumento' && (
          <>
            {!strategy && <AlertBox type="err" title="Nessuna strategia attiva">Vai alla pagina <strong>AI Strategy</strong> per attivare una strategia di copertura.</AlertBox>}
            {strategy && (
              <Section title="Strategia Attiva" icon={Shield}>
                <ReadField label="Nome Strategia" value={strategy.strategyName} source="AI Strategy" />
                <ReadField label="Tipo Strategia" value={strategy.strategyType} source="AI Strategy" />
                <ReadField label="Confidence Score" value={strategy.confidenceScore ? `${Math.round(strategy.confidenceScore * 100)}%` : ''} source="AI Strategy" />
                <ReadField label="Hedge Cost" value={strategy.hedgeCost ? `€ ${strategy.hedgeCost.toLocaleString('it-IT', { maximumFractionDigits: 0 })}` : ''} source="AI Strategy" />
                <ReadField label="Max Loss Protetta" value={strategy.maxLoss ? `€ ${Math.abs(strategy.maxLoss).toLocaleString('it-IT', { maximumFractionDigits: 0 })}` : ''} source="AI Strategy" />
                <ReadField label="Margine Stimato" value={strategy.marginEstimate ? `€ ${strategy.marginEstimate.toLocaleString('it-IT', { maximumFractionDigits: 0 })}` : ''} source="AI Strategy" />
              </Section>
            )}

            <Section title="Dettagli Contratto" icon={FileText}>
              {mainLeg
                ? <ReadField label="Nozionale / Quantità" value={`${mainLeg.quantity.toLocaleString('it-IT')} ${primaryExposure?.unit ?? ''}`} source="AI Strategy" />
                : <FG label="Nozionale / Quantità" required manual hint="Non rilevato dalla strategia"><input style={inp} value={supp.nozionaleManuale} onChange={e => update({ nozionaleManuale: e.target.value })} placeholder="es. 1.000 tonn." /></FG>
              }
              {mainLeg
                ? <ReadField label="Scadenza" value={mainLeg.expiry} source="AI Strategy" />
                : <FG label="Scadenza Contratto" required manual><input style={inp} type="date" value={supp.scadenzaManuale} onChange={e => update({ scadenzaManuale: e.target.value })} /></FG>
              }
              {mainLeg?.strike
                ? <ReadField label="Strike / Prezzo Forward" value={`${mainLeg.strike} ${primaryExposure?.currency ?? 'EUR'}`} source="AI Strategy" />
                : <FG label="Strike / Prezzo Forward" manual><input style={inp} value={supp.strikePriceManuale} onChange={e => update({ strikePriceManuale: e.target.value })} placeholder="es. 850,00 EUR/tonn." /></FG>
              }
              <FG label="Valuta Strumento" manual>
                <input style={inp} value={supp.valutaStrumento} onChange={e => update({ valutaStrumento: e.target.value })} placeholder="EUR" />
              </FG>
              <FG label="Regolamento" manual>
                <select style={sel} value={supp.regolamento} onChange={e => update({ regolamento: e.target.value as any })}>
                  <option value="">— Seleziona —</option>
                  <option value="CASH">Cash-settled (per differenziale)</option>
                  <option value="FISICO">Physically-settled (consegna fisica)</option>
                </select>
              </FG>
              <FG label="Intermediario / Controparte" required manual>
                <input style={inp} value={supp.intermediario} onChange={e => update({ intermediario: e.target.value })} placeholder="Banca XYZ S.p.A." />
              </FG>
            </Section>

            {strategy?.legs?.length > 0 && (
              <div style={{ marginTop: 4 }}>
                <div style={{ fontSize: 11, color: C.muted, fontWeight: 600, marginBottom: 8 }}>Legs della strategia</div>
                <div style={{ background: C.panel, border: `1px solid ${C.border}`, borderRadius: 8, overflow: 'hidden' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead><tr style={{ background: '#111811' }}>
                      {['#','Strumento','Lato','Strike','Scadenza','Contratti','Scopo'].map(h => (
                        <th key={h} style={{ padding: '8px 12px', textAlign: 'left', fontSize: 10, color: C.muted, fontWeight: 600, borderBottom: `1px solid ${C.border}` }}>{h}</th>
                      ))}
                    </tr></thead>
                    <tbody>{strategy.legs.map((leg: any, i: number) => (
                      <tr key={i} style={{ borderBottom: i < strategy.legs.length - 1 ? `1px solid ${C.border}` : 'none' }}>
                        <td style={{ padding: '8px 12px', fontSize: 11, color: C.muted }}>{i + 1}</td>
                        <td style={{ padding: '8px 12px', fontSize: 12, color: C.text }}>{leg.instrument}</td>
                        <td style={{ padding: '8px 12px', fontSize: 12, color: leg.side === 'BUY' ? C.ok : C.err }}>{leg.side}</td>
                        <td style={{ padding: '8px 12px', fontSize: 12, color: C.textDim }}>{leg.strike ?? '—'}</td>
                        <td style={{ padding: '8px 12px', fontSize: 12, color: C.textDim }}>{leg.expiry}</td>
                        <td style={{ padding: '8px 12px', fontSize: 12, color: C.accent }}>{leg.contracts}</td>
                        <td style={{ padding: '8px 12px', fontSize: 11, color: C.muted }}>{leg.purpose}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              </div>
            )}
            {strategy?.rationale && (
              <div style={{ marginTop: 20 }}>
                <div style={{ fontSize: 11, color: C.muted, fontWeight: 600, marginBottom: 8 }}>Razionale AI (da includere nella documentazione di designazione)</div>
                <div style={{ background: '#0e160e', border: `1px solid ${C.border}`, borderRadius: 8, padding: '14px 16px', fontSize: 12, color: C.textDim, lineHeight: 1.7 }}>{strategy.rationale}</div>
              </div>
            )}
          </>
        )}

        {/* 4 — HEDGE ACCOUNTING */}
        {activeTab === 'classification' && (
          <>
            <Section title="Classificazione Automatica" icon={Scale}>
              <div style={{ gridColumn: '1 / -1' }}>
                <div style={{ background: C.accentDim, border: `1px solid ${C.accent}`, borderRadius: 10, padding: '16px 20px', marginBottom: 16 }}>
                  <div style={{ fontSize: 10, color: C.muted, marginBottom: 4 }}>Tipo di copertura rilevato</div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: C.accent, marginBottom: 4 }}>{hedgeType.label}</div>
                  <div style={{ fontSize: 12, color: C.textDim }}>{hedgeType.desc}</div>
                </div>
                <FG label="Override manuale tipo hedge" manual hint="Lascia vuoto per usare la rilevazione automatica">
                  <select style={sel} value={supp.tipoHedgeOverride} onChange={e => update({ tipoHedgeOverride: e.target.value as any })}>
                    <option value="">— Usa rilevazione automatica —</option>
                    <option value="CFH">Cash Flow Hedge (CFH)</option>
                    <option value="FVH">Fair Value Hedge (FVH)</option>
                    <option value="NIH">Net Investment Hedge (NIH)</option>
                  </select>
                </FG>
              </div>
            </Section>

            <Section title="Requisiti di Qualificazione" icon={CheckCircle}>
              <div style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: 8 }}>
                {[
                  { label: 'Relazione economica tra elemento coperto e strumento', ok: !!primaryExposure && !!strategy, note: "L'esposizione e il derivato reagiscono in direzioni opposte al medesimo rischio." },
                  { label: 'Documentazione formale alla data di designazione', ok: !!supp.dataDesignazione, note: 'Inserisci la data di designazione nella sezione "Designazione Formale".' },
                  { label: 'Hedge ratio designato ≤ rischio gestito effettivo', ok: !!primaryExposure?.hedgeRatio, note: `Hedge ratio attuale: ${primaryExposure ? Math.round(primaryExposure.hedgeRatio * 100) + '%' : 'N.D.'}` },
                  { label: 'Controparte / intermediario identificato', ok: !!supp.intermediario, note: 'Inserisci il nome della banca/controparte nel tab "Strumento Derivato".' },
                  { label: 'Obiettivo di risk management documentato', ok: !!(supp.noteRiskManagement || ob.step5?.obiettiviHedging), note: 'Presente in Onboarding o nella sezione "Designazione Formale".' },
                  { label: 'Forecast altamente probabile (per CFH)', ok: hedgeType.code !== 'CFH' || (!!primaryExposure && primaryExposure.quantity > 0), note: 'Per CFH è necessario dimostrare la probabilità elevata della transazione futura.' },
                  { label: 'Principio contabile selezionato', ok: !!supp.principioContabile, note: 'Seleziona IFRS 9 o OIC 32 nel tab "Contesto Aziendale".' },
                ].map(r => (
                  <div key={r.label} style={{ display: 'flex', gap: 12, padding: '10px 14px', background: r.ok ? C.okDim : C.errDim, border: `1px solid ${r.ok ? C.ok : C.err}`, borderRadius: 8 }}>
                    {r.ok ? <CheckCircle size={16} color={C.ok} style={{ flexShrink: 0, marginTop: 1 }} /> : <AlertCircle size={16} color={C.err} style={{ flexShrink: 0, marginTop: 1 }} />}
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 600, color: r.ok ? C.ok : C.err }}>{r.label}</div>
                      <div style={{ fontSize: 11, color: C.textDim, marginTop: 2 }}>{r.note}</div>
                    </div>
                  </div>
                ))}
              </div>
            </Section>

            <Section title="Trattamento Contabile" icon={BookOpen}>
              <div style={{ gridColumn: '1 / -1' }}>
                {hedgeType.code === 'CFH' && (
                  <>
                    <AlertBox type="info" title="Cash Flow Hedge — Schema contabile">
                      Variazioni fair value <strong>efficaci</strong> → Riserva di copertura (OCI / PN){'\n'}
                      Variazioni <strong>inefficaci</strong> → Conto economico{'\n'}
                      Al realizzo della transazione coperta → riclassifica da riserva a CE
                    </AlertBox>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 8 }}>
                      <div style={{ background: '#0e160e', border: `1px solid ${C.border}`, borderRadius: 8, padding: 14 }}>
                        <div style={{ fontSize: 10, color: C.muted, marginBottom: 6, fontWeight: 700 }}>SCRITTURE CONTABILI (schema)</div>
                        <pre style={{ margin: 0, fontSize: 11, color: C.textDim, whiteSpace: 'pre-wrap' }}>{`All'inception:
DR  Derivato (stato patr.)  X
  CR  Banca / Margine cauz. X

Variazione FV (efficace):
DR/CR  Derivato             X
  CR/DR  Riserva cop. (OCI) X

Al realizzo:
DR/CR  Riserva cop. (OCI)   X
  CR/DR  Costo mat. prime / Ricavi X`}</pre>
                      </div>
                      <div style={{ background: '#0e160e', border: `1px solid ${C.border}`, borderRadius: 8, padding: 14 }}>
                        <div style={{ fontSize: 10, color: C.muted, marginBottom: 6, fontWeight: 700 }}>VOCI DI BILANCIO (OIC 32)</div>
                        <pre style={{ margin: 0, fontSize: 11, color: C.textDim, whiteSpace: 'pre-wrap' }}>{`Stato Patrimoniale Attivo:
B.III.4  Strumenti fin. deriv. attivi

Stato Patrimoniale Passivo:
B.3  Riserva copertura flussi fin.
D.19 Strumenti fin. deriv. passivi

Nota Integrativa:
Art. 2427-bis: descrizione e FV
Analisi scadenze flussi di cassa
Rischio di credito controparte`}</pre>
                      </div>
                    </div>
                  </>
                )}
                {hedgeType.code === 'FVH' && (
                  <AlertBox type="info" title="Fair Value Hedge — Schema contabile">
                    Variazioni FV del derivato <strong>e</strong> dell'elemento coperto (limitatamente al rischio coperto) → entrambe a <strong>conto economico</strong>{'\n'}
                    L'effetto netto a CE rappresenta l'inefficacia della copertura.
                  </AlertBox>
                )}
              </div>
            </Section>
          </>
        )}

        {/* 5 — DESIGNAZIONE FORMALE */}
        {activeTab === 'designazione' && (
          <>
            <Section title="Campi per la Designazione" icon={FileText}>
              <FG label="Data di Designazione" required manual hint="Data inception: deve precedere o coincidere con la data di inizio della relazione di copertura">
                <input style={inp} type="date" value={supp.dataDesignazione} onChange={e => update({ dataDesignazione: e.target.value })} />
              </FG>
              <FG label="Obiettivo di Risk Management" manual hint="Descrivi specificatamente il rischio e l'obiettivo della copertura (richiesto da IFRS 9 e OIC 32)">
                <textarea style={ta} value={supp.noteRiskManagement || ob.step5?.obiettiviHedging || ''}
                  onChange={e => update({ noteRiskManagement: e.target.value })}
                  placeholder={`La Società designa la presente relazione di copertura con l'obiettivo di ridurre la variabilità dei flussi di cassa futuri ascrivibile alle oscillazioni del prezzo di [commodity]...`}
                />
              </FG>
              <FG label="Centro di Costo" manual>
                <input style={inp} value={supp.centroCosto} onChange={e => update({ centroCosto: e.target.value })} placeholder="es. CC001 — Acquisti" />
              </FG>
              <FG label="Note Aggiuntive per il Commercialista" manual>
                <textarea style={ta} value={supp.noteAggiuntive} onChange={e => update({ noteAggiuntive: e.target.value })} placeholder="Eventuali note, clausole speciali, ecc." />
              </FG>
            </Section>

            <CopyBlock text={designationText} label="Documento di Designazione Formale — copia-incolla nel tuo gestionale o word processor" />
          </>
        )}

        {/* 6 — TEST EFFICACIA & NOTA INTEGRATIVA */}
        {activeTab === 'efficacia' && (
          <>
            <Section title="Parametri Test di Efficacia" icon={BookOpen}>
              <FG label="Metodo di Test" required manual>
                <select style={sel} value={supp.metodoTestEfficacia} onChange={e => update({ metodoTestEfficacia: e.target.value as any })}>
                  <option value="">— Seleziona —</option>
                  <option value="QUALITATIVO">Qualitativo (critical terms match)</option>
                  <option value="QUANTITATIVO">Quantitativo (regressione / dollar-offset)</option>
                  <option value="ENTRAMBI">Entrambi</option>
                </select>
              </FG>
              <FG label="Frequenza Test" required manual>
                <select style={sel} value={supp.frequenzaTest} onChange={e => update({ frequenzaTest: e.target.value as any })}>
                  <option value="">— Seleziona —</option>
                  <option value="MENSILE">Mensile</option>
                  <option value="TRIMESTRALE">Trimestrale</option>
                  <option value="SEMESTRALE">Semestrale</option>
                </select>
              </FG>
              <FG label="Fonte Dati Fair Value" required manual hint="Es. Bloomberg, Reuters, ICE, quotazioni banca">
                <input style={inp} value={supp.fonteDatiMercato} onChange={e => update({ fonteDatiMercato: e.target.value })} placeholder="Bloomberg / Reuters / Banca" />
              </FG>
            </Section>

            {selectedRec?.metrics && (
              <Section title="Metriche Efficacia da AI Strategy" icon={BarChart2}>
                <ReadField label="Hedge Effectiveness" value={selectedRec.metrics.hedgeEffectiveness ? `${Math.round(selectedRec.metrics.hedgeEffectiveness * 100)}%` : ''} source="AI Strategy" />
                <ReadField label="Downside Protection" value={selectedRec.metrics.downsideProtection ? `${Math.round(selectedRec.metrics.downsideProtection * 100)}%` : ''} source="AI Strategy" />
                <ReadField label="Upside Retention" value={selectedRec.metrics.upsideRetention ? `${Math.round(selectedRec.metrics.upsideRetention * 100)}%` : ''} source="AI Strategy" />
                <ReadField label="Efficiency Score" value={selectedRec.metrics.efficiencyScore ? `${Math.round(selectedRec.metrics.efficiencyScore * 100)}%` : ''} source="AI Strategy" />
                <ReadField label="Cost of Hedging (bps)" value={selectedRec.metrics.costOfHedgingBps ? `${selectedRec.metrics.costOfHedgingBps.toFixed(1)} bps` : ''} source="AI Strategy" />
                <ReadField label="Max Drawdown Protection" value={selectedRec.metrics.maxDrawdownProtection ? `${Math.round(selectedRec.metrics.maxDrawdownProtection * 100)}%` : ''} source="AI Strategy" />
              </Section>
            )}

            {supp.metodoTestEfficacia === 'QUALITATIVO' && (
              <AlertBox type="info" title="Test qualitativo — Critical Terms Match">
                Appropriato quando i termini critici del derivato (nozionale, scadenza, sottostante, valuta) coincidono con quelli dell'elemento coperto. Si presume l'efficacia senza calcoli quantitativi periodici. Da documentare all'inception e ad ogni data di reporting.
              </AlertBox>
            )}
            {supp.metodoTestEfficacia === 'QUANTITATIVO' && (
              <AlertBox type="info" title="Test quantitativo — Metodi accettati">
                (1) Dollar-offset method: confronto variazioni FV del derivato vs elemento coperto. (2) Regression analysis: test statistico della relazione. IFRS 9 non richiede più la banda 80-125%; OIC 32 mantiene il requisito di correlazione stretta e documentata.
              </AlertBox>
            )}

            <div style={{ marginTop: 12 }}>
              <CopyBlock text={notaIntegrativa} label="Nota Integrativa — testo template (art. 2427-bis c.c.) — copia-incolla nel bilancio" />
            </div>
          </>
        )}

        {/* 7 — ASPETTI FISCALI */}
        {activeTab === 'fiscale' && (
          <>
            <div style={{ background: C.accentDim, border: `1px solid ${C.accent}`, borderRadius: 10, padding: '14px 18px', marginBottom: 20 }}>
              <div style={{ fontSize: 10, color: C.muted, marginBottom: 4 }}>Strumento rilevato</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: C.accent }}>{taxGuidance.title}</div>
            </div>

            {taxGuidance.items.map((item, i) => (
              <div key={i} style={{ display: 'flex', gap: 10, padding: '10px 14px', marginBottom: 8, background: C.panel, border: `1px solid ${C.border}`, borderRadius: 8 }}>
                <div style={{ width: 20, height: 20, background: C.accentDim, borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: C.accent }}>{i + 1}</span>
                </div>
                <span style={{ fontSize: 12, color: C.textDim, lineHeight: 1.6 }}>{item}</span>
              </div>
            ))}

            <AlertBox type="warn" title="Il presente documento non costituisce parere legale o fiscale">
              Le indicazioni hanno finalità informativa e di supporto operativo. Per l'applicazione concreta consultare un dottore commercialista o revisore legale abilitato.
            </AlertBox>

            <div style={{ marginTop: 24, padding: 20, background: C.panel, border: `1px solid ${C.border}`, borderRadius: 10 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 12 }}>Riepilogo Completezza Dossier</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                <div style={{ flex: 1, height: 8, background: C.border, borderRadius: 4 }}>
                  <div style={{ width: `${completeness}%`, height: '100%', borderRadius: 4, background: completeness >= 80 ? C.ok : completeness >= 50 ? C.warn : C.err }} />
                </div>
                <span style={{ fontSize: 18, fontWeight: 800, color: completeness >= 80 ? C.ok : completeness >= 50 ? C.warn : C.err }}>{completeness}%</span>
              </div>
              {missingCritical.length === 0
                ? <AlertBox type="ok" title="Dossier completo — pronto per l'esportazione" />
                : <AlertBox type="warn" title={`${missingCritical.length} campi critici mancanti`}>{missingCritical.map(m => <div key={m}>• {m}</div>)}</AlertBox>
              }
              <button onClick={handleExport} style={{
                width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                padding: 14, background: C.accentDim, border: `2px solid ${C.accent}`, borderRadius: 10,
                color: C.accent, fontSize: 14, fontWeight: 700, cursor: 'pointer', marginTop: 12,
              }}>
                <Download size={16} /> Esporta PDF Completo
              </button>
            </div>
          </>
        )}

      </div>
    </div>
  );
};
