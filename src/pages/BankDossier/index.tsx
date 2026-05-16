import React, { useState, useCallback } from 'react';
import {
  FileText, Download, CheckCircle, AlertCircle, Clock,
  Building2, BarChart2, Shield, TrendingUp, ChevronRight,
  Printer, Lock, ArrowRight,
} from 'lucide-react';
import { useClientStore }      from '../../store/useClientStore';
import { useProfileStore }     from '../../store/useProfileStore';
import { useExposureStore }    from '../../store/useExposureStore';
import { useBalanceStore }     from '../../store/useBalanceStore';
import { useStrategyStore }    from '../../store/useStrategyStore';
import { useOnboardingStore }  from '../../store/useOnboardingStore';
import {
  computeReadiness,
  ReadinessDetail,
  ReadinessResult,
} from '../../services/ReadinessScore';

// ── Helpers ────────────────────────────────────────────────────────────────────

function fmt(n: number): string {
  return n.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
}
function fmtPct(n: number): string {
  return `${n.toFixed(1)}%`;
}

// ── Section card ──────────────────────────────────────────────────────────────

interface DossierSection {
  id: string;
  title: string;
  subtitle: string;
  icon: React.ElementType;
  color: string;
  status: 'COMPLETE' | 'PARTIAL' | 'MISSING';
  pages: number;
  items: string[];
}

// ── Readiness gauge ───────────────────────────────────────────────────────────

const ReadinessGauge: React.FC<{ result: ReadinessResult }> = ({ result }) => {
  const radius = 70;
  const stroke = 10;
  const cx = 90;
  const cy = 90;
  const circumference = 2 * Math.PI * radius;
  const arc = (result.total / 100) * circumference;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 32 }}>
      {/* SVG Gauge */}
      <div style={{ position: 'relative', flexShrink: 0 }}>
        <svg width={180} height={180} viewBox="0 0 180 180">
          {/* Background circle */}
          <circle cx={cx} cy={cy} r={radius} fill="none" stroke="#1e2a1e" strokeWidth={stroke} />
          {/* Progress arc */}
          <circle
            cx={cx} cy={cy} r={radius} fill="none"
            stroke={result.color} strokeWidth={stroke}
            strokeDasharray={`${arc} ${circumference - arc}`}
            strokeLinecap="round"
            transform={`rotate(-90 ${cx} ${cy})`}
            style={{ transition: 'stroke-dasharray 0.8s ease' }}
          />
          {/* Center text */}
          <text x={cx} y={cy - 8} textAnchor="middle" fill={result.color} fontSize={28} fontWeight={700}>
            {result.total}
          </text>
          <text x={cx} y={cy + 14} textAnchor="middle" fill="#718270" fontSize={10}>
            / 100
          </text>
          <text x={cx} y={cy + 30} textAnchor="middle" fill={result.color} fontSize={11} fontWeight={700}>
            {result.label.toUpperCase()}
          </text>
        </svg>
      </div>

      {/* Details */}
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#e8f5e9', marginBottom: 10 }}>
          Punteggio Bank-Readiness
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {result.details.map(detail => (
            <div key={detail.label} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 80, fontSize: 10, color: '#718270', flexShrink: 0 }}>{detail.label}</div>
              <div style={{ flex: 1, height: 4, background: '#1e2a1e', borderRadius: 2, overflow: 'hidden' }}>
                <div style={{
                  height: '100%',
                  width: `${(detail.score / detail.maxScore) * 100}%`,
                  background: detail.status === 'OK' ? '#a8ff00' : detail.status === 'WARN' ? '#ffb020' : '#ff4d6d',
                  borderRadius: 2, transition: 'width 0.4s',
                }} />
              </div>
              <div style={{ fontSize: 10, color: '#718270', width: 36, textAlign: 'right', flexShrink: 0 }}>
                {detail.score}/{detail.maxScore}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ── PDF generation via print window ──────────────────────────────────────────

function buildDossierHTML(params: {
  ragioneSociale: string;
  piva: string;
  settore: string;
  referente: string;
  revenue: number;
  ebitda: number;
  liquidity: number;
  maxBudget: number;
  riskTier: string;
  exposures: { commodity: string; quantity: number; unit: string; spotPrice: number; currency: string; horizon: string; hedgeRatio: number }[];
  strategyName: string | null;
  strategyType: string | null;
  hedgeCost: number;
  confidenceScore: number;
  readinessTotal: number;
  readinessLabel: string;
  readinessDetails: { label: string; score: number; maxScore: number; status: string }[];
  missing: string[];
  generatedAt: string;
}): string {
  const {
    ragioneSociale, piva, settore, referente,
    revenue, ebitda, liquidity, maxBudget, riskTier,
    exposures, strategyName, strategyType, hedgeCost, confidenceScore,
    readinessTotal, readinessLabel, readinessDetails, missing, generatedAt,
  } = params;

  const fmtEur = (n: number) =>
    n > 0 ? n.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }) : '—';

  const statusDot = (s: string) =>
    s === 'OK' ? '🟢' : s === 'WARN' ? '🟡' : '🔴';

  const expRows = exposures.map(e => `
    <tr>
      <td>${e.commodity}</td>
      <td>${e.quantity.toLocaleString('it-IT')} ${e.unit}</td>
      <td>${e.spotPrice.toFixed(2)} ${e.currency}</td>
      <td>${fmtEur(e.spotPrice * e.quantity)}</td>
      <td>${e.horizon}</td>
      <td>${e.hedgeRatio}%</td>
    </tr>`).join('');

  const detailRows = readinessDetails.map(d => `
    <tr>
      <td>${statusDot(d.status)} ${d.label}</td>
      <td>${d.score} / ${d.maxScore}</td>
      <td>${Math.round((d.score / d.maxScore) * 100)}%</td>
    </tr>`).join('');

  return `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="UTF-8"/>
  <title>Bank Dossier — ${ragioneSociale || 'Hedge AI'}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11pt; color: #1a1a1a; background: #fff; }
    .page { padding: 36px 48px; max-width: 800px; margin: 0 auto; }
    h1 { font-size: 24pt; color: #0a2a0a; border-bottom: 3px solid #4a8c00; padding-bottom: 8px; margin-bottom: 6px; }
    h2 { font-size: 13pt; color: #0a2a0a; border-left: 4px solid #4a8c00; padding-left: 10px;
         margin: 28px 0 10px; background: #f5f9f0; padding: 6px 10px; }
    h3 { font-size: 11pt; color: #2a5a0a; margin: 14px 0 6px; }
    p  { line-height: 1.6; margin-bottom: 6px; color: #333; }
    .meta { font-size: 10pt; color: #666; margin-bottom: 24px; }
    .badge { display: inline-block; padding: 3px 10px; border-radius: 4px; font-size: 9pt; font-weight: 700; }
    .badge-green  { background: #e6ffcc; color: #2a6a00; border: 1px solid #4a8c00; }
    .badge-yellow { background: #fff8e6; color: #8a5000; border: 1px solid #ffb020; }
    .badge-red    { background: #ffe6ea; color: #8a0020; border: 1px solid #cc0030; }
    .badge-blue   { background: #e6f0ff; color: #0a3080; border: 1px solid #4a70cc; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 10px 0; }
    .kpi { background: #f5f9f0; border: 1px solid #d0e8b0; border-radius: 6px; padding: 10px 14px; }
    .kpi-label { font-size: 9pt; color: #6a8a6a; text-transform: uppercase; letter-spacing: 0.5px; }
    .kpi-value { font-size: 16pt; font-weight: 700; color: #0a2a0a; margin: 2px 0; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 10pt; }
    th { background: #0a2a0a; color: #fff; padding: 7px 10px; text-align: left; font-size: 9pt; }
    td { padding: 6px 10px; border-bottom: 1px solid #e0e8d8; }
    tr:nth-child(even) td { background: #f8faf5; }
    .score-bar { background: #e0e8d8; border-radius: 3px; height: 6px; width: 120px; display: inline-block; vertical-align: middle; overflow: hidden; margin-left: 8px; }
    .score-fill { height: 100%; background: #4a8c00; border-radius: 3px; }
    .missing { background: #fff8e6; border: 1px solid #ffb020; border-radius: 6px; padding: 10px 14px; margin: 10px 0; }
    .missing li { color: #7a5000; font-size: 10pt; margin-bottom: 3px; }
    .footer { margin-top: 40px; padding-top: 12px; border-top: 1px solid #ccc; font-size: 9pt; color: #888; text-align: center; }
    .readiness-score { text-align: center; padding: 16px; background: #f5f9f0; border: 2px solid #4a8c00; border-radius: 8px; margin: 12px 0; }
    .readiness-num { font-size: 42pt; font-weight: 900; color: #2a6a00; line-height: 1; }
    .readiness-label { font-size: 14pt; font-weight: 700; color: #2a6a00; }
    .cover { text-align: center; padding: 60px 0 40px; border-bottom: 2px solid #4a8c00; margin-bottom: 30px; }
    .cover-title { font-size: 10pt; color: #6a8a6a; text-transform: uppercase; letter-spacing: 2px; margin-bottom: 12px; }
    .cover-company { font-size: 28pt; font-weight: 900; color: #0a2a0a; margin-bottom: 6px; }
    .cover-sub { font-size: 12pt; color: #4a6a4a; }
    @media print {
      body { font-size: 10pt; }
      h2 { page-break-before: always; margin-top: 0; }
      h2:first-of-type { page-break-before: avoid; }
      .no-break { page-break-inside: avoid; }
    }
  </style>
</head>
<body>
<div class="page">

  <!-- Cover -->
  <div class="cover">
    <div class="cover-title">Hedge AI · Dossier Bancario</div>
    <div class="cover-company">${ragioneSociale || 'Azienda'}</div>
    <div class="cover-sub">${settore || 'Settore non specificato'} · ${piva ? 'P.IVA ' + piva : ''}</div>
    <p style="margin-top:16px;color:#6a8a6a;font-size:10pt;">Generato il ${generatedAt} · Documento riservato e confidenziale</p>
  </div>

  <!-- 1. Profilo Aziendale -->
  <h2>1. Profilo Aziendale</h2>
  <div class="grid2 no-break">
    <div class="kpi"><div class="kpi-label">Ragione Sociale</div><div class="kpi-value" style="font-size:12pt">${ragioneSociale || '—'}</div></div>
    <div class="kpi"><div class="kpi-label">Partita IVA</div><div class="kpi-value" style="font-size:12pt">${piva || '—'}</div></div>
    <div class="kpi"><div class="kpi-label">Settore</div><div class="kpi-value" style="font-size:12pt">${settore || '—'}</div></div>
    <div class="kpi"><div class="kpi-label">Referente</div><div class="kpi-value" style="font-size:12pt">${referente || '—'}</div></div>
  </div>

  <!-- 2. Dati Finanziari -->
  <h2>2. Dati Finanziari</h2>
  <div class="grid2 no-break">
    <div class="kpi"><div class="kpi-label">Revenue Annuo</div><div class="kpi-value">${fmtEur(revenue)}</div></div>
    <div class="kpi"><div class="kpi-label">EBITDA</div><div class="kpi-value">${fmtEur(ebitda)}</div></div>
    <div class="kpi"><div class="kpi-label">Liquidità Disponibile</div><div class="kpi-value">${fmtEur(liquidity)}</div></div>
    <div class="kpi"><div class="kpi-label">Budget Max Hedging</div><div class="kpi-value">${fmtEur(maxBudget)}</div></div>
  </div>
  <p>Risk Tier: <span class="badge ${riskTier === 'HIGH' ? 'badge-red' : riskTier === 'LOW' ? 'badge-green' : 'badge-yellow'}">${riskTier}</span></p>

  <!-- 3. Analisi Esposizioni -->
  <h2>3. Analisi Esposizioni Commodity</h2>
  ${exposures.length > 0 ? `
  <table>
    <thead><tr><th>Commodity</th><th>Quantità</th><th>Spot Price</th><th>Notional</th><th>Orizzonte</th><th>Hedge %</th></tr></thead>
    <tbody>${expRows}</tbody>
  </table>` : '<p style="color:#888">Nessuna esposizione inserita.</p>'}

  <!-- 4. Strategia di Copertura -->
  <h2>4. Strategia di Copertura</h2>
  ${strategyName ? `
  <div class="grid2 no-break">
    <div class="kpi"><div class="kpi-label">Strategia</div><div class="kpi-value" style="font-size:12pt">${strategyName}</div></div>
    <div class="kpi"><div class="kpi-label">Tipo</div><div class="kpi-value" style="font-size:11pt">${(strategyType || '').replace(/_/g, ' ')}</div></div>
    <div class="kpi"><div class="kpi-label">Costo Copertura</div><div class="kpi-value">${fmtEur(hedgeCost)}</div></div>
    <div class="kpi"><div class="kpi-label">Confidence Score</div><div class="kpi-value">${confidenceScore}/100</div></div>
  </div>` : '<p style="color:#888">Nessuna strategia attiva — generare una strategia in AI Strategy Engine.</p>'}

  <!-- 5. Bank-Readiness Score -->
  <h2>5. Bank-Readiness Assessment</h2>
  <div class="readiness-score no-break">
    <div class="readiness-num">${readinessTotal}</div>
    <div class="readiness-label">${readinessLabel}</div>
    <p style="color:#4a6a4a;margin-top:6px;font-size:10pt">Punteggio su 100 · Soglia Bank-Ready: 86</p>
  </div>
  <table>
    <thead><tr><th>Dimensione</th><th>Score</th><th>Completamento</th></tr></thead>
    <tbody>${detailRows}</tbody>
  </table>
  ${missing.length > 0 ? `
  <div class="missing">
    <p style="font-weight:700;color:#7a5000;margin-bottom:6px">⚠ Azioni per migliorare il punteggio:</p>
    <ul style="padding-left:18px">${missing.map(m => `<li>${m}</li>`).join('')}</ul>
  </div>` : ''}

  <!-- Footer -->
  <div class="footer">
    Generato da Hedge AI · ${generatedAt} · Documento riservato e confidenziale — uso esclusivo interno
  </div>
</div>
</body>
</html>`;
}

function openDossierPrintWindow(html: string): void {
  const win = window.open('', '_blank', 'width=900,height=700,scrollbars=yes');
  if (!win) { alert('Il browser ha bloccato il popup. Consenti i popup per questo sito e riprova.'); return; }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.onload = () => { win.focus(); win.print(); };
}

// ── Main ──────────────────────────────────────────────────────────────────────

export const BankDossier: React.FC = () => {
  const activeClientId = useClientStore((s) => s.activeClientId);
  const clientData     = useProfileStore((s) => s.getClientData(activeClientId));
  const exposures      = useExposureStore((s) => s.getExposures(activeClientId));
  const balanceEntry   = useBalanceStore((s) => s.getClientBalance(activeClientId));
  const activeStrategy = useStrategyStore((s) => s.activeStrategy);
  const onboarding     = useOnboardingStore((s) => s.getOnboarding(activeClientId));

  const [activeSection, setActiveSection] = useState<string | null>(null);

  // Readiness score
  const readiness: ReadinessResult = computeReadiness(
    onboarding, clientData, balanceEntry, exposures, activeStrategy,
  );

  const profile = clientData.profile;
  const balance = balanceEntry.balance;

  // ── Dossier sections ────────────────────────────────────────────────────────

  const sections: DossierSection[] = [
    {
      id: 'cover',
      title: 'Copertina & Indice',
      subtitle: 'Presentazione aziendale e sommario esecutivo',
      icon: FileText,
      color: '#4da6ff',
      status: profile.ragioneSociale ? 'COMPLETE' : 'MISSING',
      pages: 2,
      items: ['Ragione sociale e settore', 'Executive summary', 'Indice del documento'],
    },
    {
      id: 'anagrafica',
      title: 'Profilo Aziendale',
      subtitle: 'Anagrafica, struttura e modello di business',
      icon: Building2,
      color: '#a8ff00',
      status: profile.ragioneSociale && profile.piva ? 'COMPLETE' : profile.ragioneSociale ? 'PARTIAL' : 'MISSING',
      pages: 4,
      items: [
        `Ragione sociale: ${profile.ragioneSociale || '—'}`,
        `P.IVA: ${profile.piva || '—'}`,
        `Settore: ${profile.settore || '—'}`,
        `Referente: ${profile.referente || '—'}`,
        'Modello di business e mercati',
        'Struttura organizzativa',
      ],
    },
    {
      id: 'financials',
      title: 'Dati Finanziari',
      subtitle: 'Bilancio, liquidità e capacità di hedging',
      icon: BarChart2,
      color: '#ffb020',
      status: balance.revenue > 0 && balance.ebitda > 0 ? 'COMPLETE' : balance.revenue > 0 ? 'PARTIAL' : 'MISSING',
      pages: 6,
      items: [
        `Revenue: ${balance.revenue > 0 ? fmt(balance.revenue) : '—'}`,
        `EBITDA: ${balance.ebitda > 0 ? fmt(balance.ebitda) : '—'}`,
        `Liquidità: ${balance.liquidity > 0 ? fmt(balance.liquidity) : '—'}`,
        `Budget hedging: ${balance.maxBudget > 0 ? fmt(balance.maxBudget) : '—'}`,
        `Risk Tier: ${balanceEntry.riskProfile.riskTier}`,
        'Indici di copertura bancaria',
      ],
    },
    {
      id: 'exposures',
      title: 'Analisi Esposizioni',
      subtitle: 'Commodity, quantità, orizzonti e rischio',
      icon: Shield,
      color: '#c084fc',
      status: exposures.length > 0 ? (exposures.some(e => e.riskTolerance) ? 'COMPLETE' : 'PARTIAL') : 'MISSING',
      pages: exposures.length > 0 ? 4 + exposures.length : 3,
      items: [
        `${exposures.length} esposizioni censite`,
        ...exposures.slice(0, 3).map(e => `${e.commodity}: ${e.quantity} ${e.unit} @ ${e.spotPrice} ${e.currency}`),
        exposures.length > 3 ? `+${exposures.length - 3} altre...` : '',
        'VaR parametrico 95% e 99%',
        'Matrice di correlazione',
      ].filter(Boolean),
    },
    {
      id: 'strategy',
      title: 'Strategia di Copertura',
      subtitle: 'Strumenti proposti, rationale e cost-benefit',
      icon: TrendingUp,
      color: '#a8ff00',
      status: activeStrategy ? 'COMPLETE' : 'MISSING',
      pages: activeStrategy ? 8 : 0,
      items: activeStrategy
        ? [
            `Strategia: ${activeStrategy.strategyName}`,
            `Tipo: ${activeStrategy.strategyType}`,
            `Costo copertura: ${fmt(activeStrategy.hedgeCost)}`,
            `Confidence score: ${activeStrategy.confidenceScore}/100`,
            'Payoff chart e scenari',
            'Gambe operative e scadenze',
            'Rationale dell\'AI Engine',
          ]
        : ['Nessuna strategia generata — vai a AI Strategy Engine'],
    },
    {
      id: 'execution',
      title: 'Piano di Esecuzione',
      subtitle: 'Ordini, scadenze, margini e controparte bancaria',
      icon: ArrowRight,
      color: '#4da6ff',
      status: activeStrategy ? 'PARTIAL' : 'MISSING',
      pages: activeStrategy ? 4 : 0,
      items: activeStrategy
        ? [
            `Margine stimato: ${fmt(activeStrategy.marginEstimate)}`,
            `${activeStrategy.legs.length} gambe operative`,
            'Sequenza di esecuzione',
            'Checklist pre-trade',
            'Contatti desk derivati',
          ]
        : ['Richiede strategia attiva'],
    },
  ];

  const completeSections = sections.filter(s => s.status === 'COMPLETE').length;
  const totalPages       = sections.reduce((s, sec) => s + sec.pages, 0);

  const handleGenerate = useCallback(() => {
    const html = buildDossierHTML({
      ragioneSociale: profile.ragioneSociale,
      piva:           profile.piva ?? '',
      settore:        profile.settore ?? '',
      referente:      profile.referente ?? '',
      revenue:        balance.revenue,
      ebitda:         balance.ebitda,
      liquidity:      balance.liquidity,
      maxBudget:      balance.maxBudget,
      riskTier:       balanceEntry.riskProfile.riskTier,
      exposures:      exposures.map(e => ({
        commodity: e.commodity, quantity: e.quantity, unit: e.unit,
        spotPrice: e.spotPrice, currency: e.currency, horizon: e.horizon,
        hedgeRatio: e.hedgeRatio,
      })),
      strategyName:      activeStrategy?.strategyName ?? null,
      strategyType:      activeStrategy?.strategyType ?? null,
      hedgeCost:         activeStrategy?.hedgeCost ?? 0,
      confidenceScore:   activeStrategy?.confidenceScore ?? 0,
      readinessTotal:    readiness.total,
      readinessLabel:    readiness.label,
      readinessDetails:  readiness.details,
      missing:           readiness.missing,
      generatedAt:       new Date().toLocaleString('it-IT'),
    });
    openDossierPrintWindow(html);
  }, [profile, balance, balanceEntry, exposures, activeStrategy, readiness]);

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div style={{ padding: '24px', maxWidth: 1000, margin: '0 auto' }}>

      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <FileText size={22} color="#a8ff00" />
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: '#e8f5e9' }}>
            Bank-Ready Dossier
          </h1>
          {readiness.level === 'BANK_READY' && (
            <span style={{
              background: '#a8ff0033', border: '1px solid #a8ff0055',
              borderRadius: 6, padding: '3px 8px', fontSize: 11,
              fontWeight: 700, color: '#a8ff00',
            }}>
              ★ BANK READY
            </span>
          )}
        </div>
        <p style={{ margin: 0, color: '#718270', fontSize: 13 }}>
          Dossier strutturato per presentazione a istituti bancari e desk derivati.
          {profile.ragioneSociale ? ` Cliente: ${profile.ragioneSociale}.` : ''}
        </p>
      </div>

      {/* Readiness score */}
      <div style={{
        background: '#0d120d', border: `1px solid ${readiness.color}44`,
        borderRadius: 14, padding: '22px 26px', marginBottom: 24,
      }}>
        <ReadinessGauge result={readiness} />

        {/* Missing hints */}
        {readiness.missing.length > 0 && (
          <div style={{ marginTop: 16, borderTop: '1px solid #1e2a1e', paddingTop: 14 }}>
            <div style={{ fontSize: 11, color: '#718270', marginBottom: 8, fontWeight: 600 }}>
              PER MIGLIORARE IL PUNTEGGIO:
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {readiness.missing.map((m, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                  <AlertCircle size={11} color="#ffb020" style={{ marginTop: 1, flexShrink: 0 }} />
                  <span style={{ fontSize: 12, color: '#ffb020' }}>{m}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Stats row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 24 }}>
        {[
          { label: 'Sezioni Complete',  value: `${completeSections}/${sections.length}`, color: '#a8ff00' },
          { label: 'Pagine Totali',     value: `${totalPages}`,                          color: '#4da6ff' },
          { label: 'Score Readiness',   value: `${readiness.total}/100`,                 color: readiness.color },
          { label: 'Livello',           value: readiness.label,                           color: readiness.color },
        ].map(({ label, value, color }) => (
          <div key={label} style={{
            background: '#111811', border: '1px solid #1e2a1e',
            borderRadius: 10, padding: '14px 18px',
          }}>
            <div style={{ fontSize: 20, fontWeight: 700, color }}>{value}</div>
            <div style={{ fontSize: 11, color: '#718270', marginTop: 2 }}>{label}</div>
          </div>
        ))}
      </div>

      {/* Sections */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: '#718270', marginBottom: 12 }}>
          STRUTTURA DEL DOSSIER
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {sections.map((sec, idx) => {
            const Icon    = sec.icon;
            const isOpen  = activeSection === sec.id;
            const statusIcon = sec.status === 'COMPLETE'
              ? <CheckCircle size={14} color="#a8ff00" />
              : sec.status === 'PARTIAL'
                ? <Clock size={14} color="#ffb020" />
                : <AlertCircle size={14} color="#ff4d6d" />;

            return (
              <div key={sec.id} style={{
                background: '#0d120d', border: `1px solid ${isOpen ? '#2a3a2a' : '#1e2a1e'}`,
                borderRadius: 10, overflow: 'hidden',
              }}>
                <button
                  onClick={() => setActiveSection(isOpen ? null : sec.id)}
                  style={{
                    width: '100%', display: 'flex', alignItems: 'center', gap: 12,
                    padding: '14px 18px', background: 'none', border: 'none', cursor: 'pointer',
                    borderBottom: isOpen ? '1px solid #1e2a1e' : 'none',
                  }}
                >
                  <div style={{
                    width: 28, height: 28, borderRadius: 6,
                    background: `${sec.color}22`, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    flexShrink: 0,
                  }}>
                    <Icon size={14} color={sec.color} />
                  </div>
                  <div style={{ flex: 1, textAlign: 'left' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontWeight: 600, color: '#e8f5e9', fontSize: 13 }}>
                        {String(idx + 1).padStart(2, '0')}. {sec.title}
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: '#718270', marginTop: 1 }}>{sec.subtitle}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {sec.pages > 0 && (
                      <span style={{ fontSize: 10, color: '#718270' }}>{sec.pages} pag.</span>
                    )}
                    {statusIcon}
                    <ChevronRight
                      size={14} color="#718270"
                      style={{ transform: isOpen ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s' }}
                    />
                  </div>
                </button>

                {isOpen && (
                  <div style={{ padding: '12px 18px 14px' }}>
                    <ul style={{ margin: 0, padding: '0 0 0 16px', listStyle: 'disc' }}>
                      {sec.items.map((item, i) => (
                        <li key={i} style={{ fontSize: 12, color: '#718270', marginBottom: 4 }}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Generate CTA */}
      <div style={{
        background: readiness.total >= 61 ? '#0d120d' : '#0d0d0d',
        border: `1px solid ${readiness.total >= 61 ? '#a8ff0044' : '#1e2a1e'}`,
        borderRadius: 14, padding: '24px 28px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div>
          <div style={{ fontWeight: 700, color: '#e8f5e9', fontSize: 15, marginBottom: 5 }}>
            {readiness.total >= 86
              ? '🎯 Dossier Completo — Pronto per la Banca'
              : readiness.total >= 61
                ? '📋 Quasi Pronto — Completa le sezioni mancanti'
                : '⚠ Dossier Incompleto — Readiness insufficiente'}
          </div>
          <div style={{ fontSize: 12, color: '#718270' }}>
            {readiness.total >= 86
              ? `${totalPages} pagine · Tutte le sezioni complete · Pronto per presentazione bancaria`
              : `Punteggio ${readiness.total}/100 — Score minimo raccomandato: 61/100`}
          </div>
          {readiness.total >= 31 && (
            <div style={{ fontSize: 11, color: '#4a5a4a', marginTop: 4 }}>
              Si apre la finestra di stampa del browser — scegli "Salva come PDF" per scaricare
            </div>
          )}
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={handleGenerate}
            disabled={readiness.total < 31}
            style={{
              display: 'flex', alignItems: 'center', gap: 8,
              background: readiness.total >= 31 ? '#a8ff00' : '#1e2a1e',
              border: 'none', borderRadius: 8, padding: '11px 22px',
              color: readiness.total >= 31 ? '#0b0e0b' : '#4a5a4a',
              fontWeight: 700, fontSize: 13,
              cursor: readiness.total >= 31 ? 'pointer' : 'not-allowed',
            }}
          >
            {readiness.total < 31
              ? <><Lock size={13} /> Sblocca con score &gt;30</>
              : <><Printer size={14} /> Genera & Stampa PDF</>
            }
          </button>
        </div>
      </div>
    </div>
  );
};

