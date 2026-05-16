import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus, TrendingUp, Shield, DollarSign, Activity,
  AlertCircle, BarChart2, ArrowUpRight, ArrowDownRight, Cpu, ChevronDown, ChevronUp,
  Package, Layers, ArrowDown, ArrowUp, Zap, Printer,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer, ReferenceLine, ReferenceArea, TooltipProps,
} from 'recharts';
import { useStrategyStore }  from '../../store/useStrategyStore';
import { useExposureStore }  from '../../store/useExposureStore';
import { useClientStore }    from '../../store/useClientStore';
import { useProfileStore }   from '../../store/useProfileStore';
import { useBalanceStore }   from '../../store/useBalanceStore';
import { useOnboardingStore } from '../../store/useOnboardingStore';
import { computeReadiness }  from '../../services/ReadinessScore';
import { ActiveStrategy }    from '../../types';

// ── Helpers ────────────────────────────────────────────────────────────────
function fmt(n: number): string {
  return n.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
}
function fmtPct(n: number, decimals = 1): string {
  return `${n >= 0 ? '+' : ''}${n.toFixed(decimals)}%`;
}

// ── Payoff chart data ──────────────────────────────────────────────────────
interface ChartPoint {
  price: number;
  pricePct: number;   // variazione % rispetto allo spot corrente (−30 … +30)
  unhedged: number;
  hedged: number;
  savings: number;    // hedged − unhedged: positivo = l'hedge ha risparmiato denaro
}

function buildChartData(
  strategy: ActiveStrategy,
  exposure: { spotPrice: number; quantity: number },
): ChartPoint[] {
  const spotPrice = exposure.spotPrice;
  const quantity  = exposure.quantity;

  // Leggi gli strike reali dalle gambe della strategia
  const putLeg     = strategy.legs.find(l => l.instrument === 'PUT'  && l.side === 'BUY');
  const callLeg    = strategy.legs.find(l => l.instrument === 'CALL' && l.side === 'SELL');
  const putStrike  = putLeg?.strike  ?? spotPrice * 0.965;
  const callStrike = callLeg?.strike ?? spotPrice * 1.08;

  const steps = 21;
  const low   = spotPrice * 0.70;
  const high  = spotPrice * 1.30;

  return Array.from({ length: steps }, (_, i) => {
    const price       = low + (high - low) * (i / (steps - 1));
    const priceChange = price - spotPrice;
    const pricePct    = parseFloat(((priceChange / spotPrice) * 100).toFixed(1));

    // Senza copertura: P&L lineare proporzionale alla quantità fisica
    const unhedged = priceChange * quantity;

    let hedged: number;

    if (
      strategy.strategyType === 'PROTECTIVE_PUT' ||
      strategy.strategyType === 'ZERO_COST_COLLAR' ||
      strategy.strategyType === 'COLLAR'
    ) {
      // Se il prezzo scende sotto lo strike: la put paga (putStrike − price) × qty
      // Se il prezzo sale: put scade a zero, si perde solo il premio
      const putPayoff = Math.max(0, putStrike - price) * quantity;
      hedged = unhedged + putPayoff - strategy.hedgeCost;

      if (strategy.strategyType === 'ZERO_COST_COLLAR' || strategy.strategyType === 'COLLAR') {
        // Call venduta: sopra il callStrike si cede il guadagno aggiuntivo
        hedged -= Math.max(0, price - callStrike) * quantity;
      }
    } else if (strategy.strategyType === 'STACK_ROLL' || strategy.strategyType === 'FUTURES_HEDGE') {
      const futureLeg   = strategy.legs.find(l => l.instrument === 'FUTURE');
      const callSellLeg = strategy.legs.find(l => l.instrument === 'CALL' && l.side === 'SELL');
      const putBuyLeg   = strategy.legs.find(l => l.instrument === 'PUT'  && l.side === 'BUY');

      if (!futureLeg && callSellLeg) {
        // Covered Call: premi incassati, upside cappato sopra callStrike
        const capStrike = callSellLeg.strike ?? callStrike;
        const capQty    = callSellLeg.quantity ?? quantity;
        hedged = unhedged - Math.max(0, price - capStrike) * capQty + strategy.hedgeCost;
      } else if (futureLeg && putBuyLeg) {
        // Long Hedge + Tail: futures (70%) bloccano il prezzo, put OTM (30%) proteggono i crolli
        const futQty    = futureLeg.quantity  ?? quantity;
        const putQty    = putBuyLeg.quantity  ?? quantity;
        const futPrice  = futureLeg.theoreticalPrice ?? spotPrice * 1.005;
        const futDir    = futureLeg.side === 'BUY' ? -1 : 1; // buy futures per buyer (offset costo)
        const futurePnl = futDir * (price - futPrice) * futQty;
        const putPayoff = Math.max(0, putStrike - price) * putQty;
        hedged = unhedged + futurePnl + putPayoff - strategy.hedgeCost;
      } else {
        // Futures puro: il prezzo viene bloccato → P&L netto piatto meno il costo di roll
        hedged = -strategy.hedgeCost;
      }
    } else {
      hedged = unhedged - strategy.hedgeCost;
    }

    const roundedUnhedged = Math.round(unhedged);
    const roundedHedged   = Math.round(hedged);

    return {
      price,
      pricePct,
      unhedged: roundedUnhedged,
      hedged:   roundedHedged,
      savings:  roundedHedged - roundedUnhedged,
    };
  });
}

// ── Interactive Tooltip ────────────────────────────────────────────────────
interface ActivePointState {
  price: number;
  pricePct: number;
  unhedged: number;
  hedged: number;
  savings: number;
}

const CustomCrosshairTooltip = ({ active, payload }: TooltipProps<number, string>) => {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload as ChartPoint;
  if (!d) return null;
  const savings = d.hedged - d.unhedged;
  return (
    <div className="payoff-tooltip">
      <div className="payoff-tooltip-price">
        Variazione prezzo: <strong style={{ color: d.pricePct < 0 ? 'var(--danger)' : d.pricePct > 0 ? 'var(--live-green)' : '#fff' }}>
          {d.pricePct > 0 ? '+' : ''}{d.pricePct.toFixed(1)}%
        </strong>
        <span style={{ color: 'var(--text-muted)', marginLeft: 6, fontSize: 11 }}>({d.price.toFixed(2)})</span>
      </div>
      {payload.map((p, i) => (
        <div key={i} className="payoff-tooltip-row" style={{ color: p.color }}>
          <span>{p.name}</span>
          <strong>
            {(p.value as number) >= 0 ? '+' : ''}
            {(p.value as number).toLocaleString('it-IT')} €
          </strong>
        </div>
      ))}
      <div className="payoff-tooltip-roi" style={{ borderTop: '1px solid rgba(255,255,255,0.08)', marginTop: 4, paddingTop: 4 }}>
        <span style={{ color: 'var(--text-muted)' }}>{savings >= 0 ? 'Risparmio hedge' : 'Costo opportunità'}:</span>
        <strong style={{ marginLeft: 4, color: savings >= 0 ? 'var(--accent)' : 'var(--danger)' }}>
          {savings >= 0 ? '+' : ''}{savings.toLocaleString('it-IT')} €
        </strong>
      </div>
    </div>
  );
};

// ── Engine Summary (mini-panel per il Terminal) ────────────────────────────
const EngineTerminalSummary: React.FC<{ onNavigate: () => void }> = ({ onNavigate }) => {
  const engineResult = useStrategyStore((s) => s.engineResult);
  const [expanded, setExpanded] = useState(false);

  if (!engineResult) return null;

  const { recommended, baseline, candidates } = engineResult;
  const bearScenRec  = recommended.scenarios.find((s) => s.label.includes('Ribasso'));
  const bearScenBase = baseline.scenarios.find((s) => s.label.includes('Ribasso'));

  const TYPE_SHORT: Record<string, string> = {
    FUTURES: 'Futures', PROTECTIVE_PUT: 'Put', COLLAR: 'Collar',
    FORWARD_SWAP: 'Forward', PARTIAL_HEDGE: 'Parziale',
  };

  return (
    <div className="card" style={{
      marginBottom: 16,
      border: '1px solid rgba(168,255,0,0.18)',
      background: 'rgba(168,255,0,0.02)',
    }}>
      {/* Header riga sintetica */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 16px', cursor: 'pointer',
      }} onClick={() => setExpanded((v) => !v)}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Cpu size={14} color="var(--accent)" />
          <span style={{ fontSize: 12, fontWeight: 600 }}>AI Strategy Engine</span>
          <span className="badge badge-recommended" style={{ fontSize: 9 }}>
            ★ {TYPE_SHORT[recommended.type] ?? recommended.name}
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
            — score {recommended.compositeScore.toFixed(0)}/100
            &nbsp;·&nbsp; protezione {recommended.downsideProtection.toFixed(0)}%
            &nbsp;·&nbsp; costo {fmt(recommended.hedgeCost)}
          </span>
          {bearScenRec && bearScenBase && (
            <span style={{ fontSize: 11, color: 'var(--live-green)' }}>
              +{fmt(bearScenRec.savedValue)} salvato vs no hedge (−20%)
            </span>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button
            className="btn btn-secondary"
            style={{ fontSize: 10, padding: '3px 8px' }}
            onClick={(e) => { e.stopPropagation(); onNavigate(); }}
          >
            Esposizioni →
          </button>
          {expanded ? <ChevronUp size={14} color="var(--text-muted)" /> : <ChevronDown size={14} color="var(--text-muted)" />}
        </div>
      </div>

      {/* Dettaglio espandibile */}
      {expanded && (
        <div style={{ padding: '0 16px 14px', borderTop: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 12, marginTop: 12 }}>
            {candidates.filter((c) => c.applicable).map((c) => (
              <div key={c.type} style={{
                padding: '8px 10px',
                border: c.type === recommended.type
                  ? '1px solid rgba(168,255,0,0.35)'
                  : '1px solid var(--border-subtle)',
                borderRadius: 6,
                background: c.type === recommended.type ? 'rgba(168,255,0,0.04)' : 'transparent',
              }}>
                <div style={{ fontSize: 11, fontWeight: c.type === recommended.type ? 600 : 400,
                  color: c.type === recommended.type ? 'var(--accent)' : 'var(--text-primary)',
                  marginBottom: 4 }}>
                  {c.type === recommended.type && '★ '}{TYPE_SHORT[c.type] ?? c.name}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-muted)' }}>
                  <span>Score</span><span style={{ color: 'var(--text-secondary)' }}>{c.compositeScore.toFixed(0)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-muted)' }}>
                  <span>Protez↓</span><span style={{ color: 'var(--info)' }}>{c.downsideProtection.toFixed(0)}%</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-muted)' }}>
                  <span>Upside↑</span><span style={{ color: 'var(--live-green)' }}>{c.upsideRetention.toFixed(0)}%</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-muted)' }}>
                  <span>Costo</span><span>{c.hedgeCost > 0 ? fmt(c.hedgeCost) : '—'}</span>
                </div>
              </div>
            ))}
          </div>
          <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 10, lineHeight: 1.5,
            borderLeft: '2px solid rgba(168,255,0,0.3)', paddingLeft: 8 }}>
            {engineResult.rankingMotivation}
          </p>
        </div>
      )}
    </div>
  );
};

// ── Main Component ─────────────────────────────────────────────────────────
export const Terminal: React.FC = () => {
  const navigate = useNavigate();
  const activeStrategy = useStrategyStore((s) => s.activeStrategy);
  const activeClientId = useClientStore((s) => s.activeClientId);
  const clients        = useClientStore((s) => s.clients);
  const activeClient   = clients.find((c) => c.id === activeClientId);
  const exposures      = useExposureStore((s) => s.getExposures(activeClientId));

  const [activePoint, setActivePoint] = useState<ActivePointState | null>(null);
  const [obiettivExpanded, setObiettivoExpanded] = useState(false);

  // Notional totale = valore di mercato della posizione fisica (VENDITA commodity)
  const totalExposure = exposures.reduce((sum, e) => sum + e.quantity * e.spotPrice, 0);
  // Covered = porzione coperta dalla copertura finanziaria (derivati), in base a hedgeRatio (0-100%)
  const coveredExposure = activeStrategy
    ? exposures.reduce((sum, e) => sum + e.quantity * e.spotPrice * (e.hedgeRatio / 100), 0)
    : 0;
  const bearScenario = activeStrategy?.scenarios?.find(
    (s) => s.scenario.toLowerCase().includes('ribasso') || s.scenario.toLowerCase().includes('bear')
  );
  const netBenefit = activeStrategy
    ? bearScenario
      ? bearScenario.pnlHedged - bearScenario.pnlUnhedged
      : coveredExposure * 0.20 - activeStrategy.hedgeCost
    : 0;
  const expectedRoi = activeStrategy?.expectedRoi ?? 0;
  const worstRoi    = activeStrategy?.worstCaseRoi ?? 0;

  // ── Readiness Score ───────────────────────────────────────────────────────
  const clientData   = useProfileStore((s) => s.getClientData(activeClientId));
  const balanceEntry = useBalanceStore((s) => s.getClientBalance(activeClientId));
  const onboarding   = useOnboardingStore((s) => s.getOnboarding(activeClientId));
  const readiness    = computeReadiness(onboarding, clientData, balanceEntry, exposures, activeStrategy);

  const activeExposure = activeStrategy
    ? (exposures.find(e => e.id === activeStrategy.exposureId) ?? exposures[0])
    : exposures[0];
  const spotPrice  = activeExposure?.spotPrice ?? 85;
  const chartData  = activeStrategy && activeExposure
    ? buildChartData(activeStrategy, activeExposure)
    : [];

  // Strike reference lines (in % da spot)
  const chartPutLeg  = activeStrategy?.legs.find(l => l.instrument === 'PUT'  && l.side === 'BUY');
  const chartCallLeg = activeStrategy?.legs.find(l => l.instrument === 'CALL' && l.side === 'SELL');
  const putStrikePct  = chartPutLeg?.strike  != null ? parseFloat((((chartPutLeg.strike  - spotPrice) / spotPrice) * 100).toFixed(1)) : null;
  const callStrikePct = chartCallLeg?.strike != null ? parseFloat((((chartCallLeg.strike - spotPrice) / spotPrice) * 100).toFixed(1)) : null;

  const handleMouseMove = useCallback((data: any) => {
    if (data?.activePayload?.length) {
      const pt = data.activePayload[0].payload as ChartPoint;
      setActivePoint({ price: pt.price, pricePct: pt.pricePct, unhedged: pt.unhedged, hedged: pt.hedged, savings: pt.savings });
    }
  }, []);

  const handleMouseLeave = useCallback(() => setActivePoint(null), []);

  const reportDate = new Date().toLocaleDateString('it-IT', { day: '2-digit', month: 'long', year: 'numeric' });

  return (
    <div className="page">

      {/* ── PRINT REPORT (visible only when printing) ─────────────────────────── */}
      <div className="print-report">
        {/* Header */}
        <div className="pr-header">
          <div>
            <div className="pr-title">HEDGE AI — REPORT DI COPERTURA</div>
            <div className="pr-meta">
              {reportDate}&nbsp;·&nbsp;{activeClient?.displayName ?? 'Cliente'}&nbsp;·&nbsp;Mercato: REF
            </div>
          </div>
          <div className={`pr-status ${activeStrategy ? 'pr-status-green' : 'pr-status-red'}`}>
            {activeStrategy ? 'HEDGED' : 'UNHEDGED'}
          </div>
        </div>
        <div className="pr-divider" />

        {/* Two-column: Physical Position | Hedge Strategy */}
        <div className="pr-grid-2">
          {/* Physical Exposure */}
          <div className="pr-card pr-card-red">
            <div className="pr-card-title pr-red">POSIZIONE FISICA</div>
            {exposures.length === 0 ? (
              <div className="pr-empty">Nessuna esposizione inserita</div>
            ) : exposures.map((exp) => (
              <div key={exp.id} className="pr-rows">
                <div className="pr-row"><span>Commodity</span><strong>{exp.commodity}</strong></div>
                <div className="pr-row"><span>Quantità</span><strong>{exp.quantity.toLocaleString('it-IT')} {exp.unit}</strong></div>
                <div className="pr-row"><span>Prezzo Spot</span><strong>{exp.spotPrice.toLocaleString('it-IT', { style: 'currency', currency: exp.currency, maximumFractionDigits: 2 })}</strong></div>
                <div className="pr-row"><span>Nozionale</span><strong className="pr-red">{(exp.quantity * exp.spotPrice).toLocaleString('it-IT', { style: 'currency', currency: exp.currency, maximumFractionDigits: 0 })}</strong></div>
                <div className="pr-row"><span>Orizzonte</span><strong>{exp.horizon}</strong></div>
                <div className="pr-row"><span>Hedge Ratio</span><strong>{exp.hedgeRatio}%</strong></div>
                <div className="pr-row"><span>Settore</span><strong>{exp.category}</strong></div>
              </div>
            ))}
          </div>

          {/* Hedge Strategy */}
          <div className="pr-card pr-card-green">
            <div className="pr-card-title pr-green">STRATEGIA HEDGE — DERIVATIVO</div>
            {!activeStrategy ? (
              <div className="pr-empty">Nessuna strategia attiva</div>
            ) : (
              <div className="pr-rows">
                <div className="pr-row"><span>Strategia</span><strong>{activeStrategy.strategyName}</strong></div>
                <div className="pr-row"><span>Tipo</span><strong>{activeStrategy.strategyType.replace(/_/g, ' ')}</strong></div>
                <div className="pr-row"><span>Costo Hedge</span><strong className="pr-orange">{fmt(activeStrategy.hedgeCost)}</strong></div>
                <div className="pr-row"><span>Max Loss</span><strong className="pr-red">{fmt(activeStrategy.maxLoss)}</strong></div>
                {activeStrategy.legs && activeStrategy.legs.length > 0 && (
                  <div className="pr-legs">
                    {activeStrategy.legs.map((leg, i) => (
                      <div key={i} className="pr-leg">
                        <span className={`pr-leg-side ${leg.side === 'BUY' ? 'pr-green' : 'pr-orange'}`}>{leg.side}</span>
                        <span>{leg.instrument}</span>
                        {leg.strike != null && <span>Strike {leg.strike.toFixed(2)}</span>}
                        <span>Scad. {leg.expiry}</span>
                        <span>Qty {leg.quantity.toLocaleString('it-IT')}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* KPI strip */}
        <div className="pr-kpi-strip">
          {[
            { label: 'Esposizione Totale', value: fmt(totalExposure), cls: '' },
            { label: 'Coperta', value: fmt(coveredExposure), cls: 'pr-green' },
            { label: 'Beneficio Netto', value: fmt(netBenefit), cls: netBenefit >= 0 ? 'pr-green' : 'pr-red' },
            { label: 'ROI Atteso', value: activeStrategy ? fmtPct(expectedRoi) : '—', cls: expectedRoi >= 0 ? 'pr-green' : 'pr-red' },
            { label: 'Protezione', value: activeStrategy ? `${activeStrategy.confidenceScore}%` : '—', cls: 'pr-green' },
            { label: 'Worst-case ROI', value: activeStrategy ? fmtPct(worstRoi) : '—', cls: 'pr-red' },
          ].map(({ label, value, cls }) => (
            <div key={label} className="pr-kpi">
              <div className="pr-kpi-label">{label}</div>
              <div className={`pr-kpi-value ${cls}`}>{value}</div>
            </div>
          ))}
        </div>

        {/* Scenarios table */}
        {activeStrategy?.scenarios && activeStrategy.scenarios.length > 0 && (
          <div className="pr-section">
            <div className="pr-section-title">ANALISI SCENARI</div>
            <table className="pr-table">
              <thead>
                <tr>
                  <th>Scenario</th>
                  <th>P&amp;L No Hedge</th>
                  <th>P&amp;L Hedged</th>
                  <th>Risparmio</th>
                  <th>ROI</th>
                </tr>
              </thead>
              <tbody>
                {activeStrategy.scenarios.map((sc) => {
                  const saving = sc.pnlHedged - sc.pnlUnhedged;
                  return (
                    <tr key={sc.scenario}>
                      <td>{sc.scenario}</td>
                      <td style={{ color: sc.pnlUnhedged >= 0 ? '#a8ff00' : '#ff4d6d' }}>
                        {sc.pnlUnhedged >= 0 ? '+' : ''}{sc.pnlUnhedged.toLocaleString('it-IT')} €
                      </td>
                      <td style={{ color: sc.pnlHedged >= 0 ? '#a8ff00' : '#ff4d6d' }}>
                        {sc.pnlHedged >= 0 ? '+' : ''}{sc.pnlHedged.toLocaleString('it-IT')} €
                      </td>
                      <td style={{ color: saving >= 0 ? '#a8ff00' : '#ff4d6d' }}>
                        {saving >= 0 ? '+' : ''}{saving.toLocaleString('it-IT')} €
                      </td>
                      <td style={{ color: sc.roi >= 0 ? '#a8ff00' : '#ff4d6d' }}>
                        {fmtPct(sc.roi)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Rationale */}
        {activeStrategy && (
          <div className="pr-section">
            <div className="pr-section-title">OBIETTIVO DELLA STRATEGIA</div>
            <div className="pr-rationale">
              {activeStrategy.rationale.replace(/#{1,3}\s/g, '').substring(0, 350)}
              {activeStrategy.rationale.length > 350 ? '…' : ''}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="pr-footer">
          Generato da Hedge AI &nbsp;·&nbsp; {new Date().toLocaleString('it-IT')} &nbsp;·&nbsp; Documento riservato e confidenziale
        </div>
      </div>

      {/* Page header */}
      <div className="page-header no-print">
        <div>
          <h1 className="page-title">Terminal Dashboard</h1>
          <p className="page-subtitle">Monitor e gestione in tempo reale delle tue esposizioni finanziarie</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-secondary" onClick={() => window.print()}>
            <Printer size={14} /> Esporta Report
          </button>
          <button className="btn btn-primary" onClick={() => navigate('/exposures')}>
            <Plus size={14} /> NEW EXPOSURE
          </button>
        </div>
      </div>

      {/* ── MAIN HEDGE VIEW: Esposizione Fisica + Derivativo ── */}
      <div className="no-print" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>

        {/* LEFT: Esposizione Fisica */}
        <div className="card" style={{ border: '1px solid rgba(255,77,109,0.25)', background: 'rgba(255,77,109,0.03)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 18px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
            <Package size={16} color="#ff4d6d" />
            <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', color: '#ff4d6d' }}>POSIZIONE FISICA</span>
            <span style={{
              marginLeft: 'auto', fontSize: 9, fontWeight: 700, letterSpacing: '0.1em',
              background: 'rgba(255,77,109,0.15)', color: '#ff4d6d',
              padding: '2px 8px', borderRadius: 4, border: '1px solid rgba(255,77,109,0.3)',
            }}>VENDITORE</span>
          </div>

          {exposures.length === 0 ? (
            <div style={{ padding: '32px 18px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
              <AlertCircle size={24} style={{ marginBottom: 8 }} />
              <div>Nessuna esposizione inserita</div>
              <button className="btn btn-primary btn-sm" style={{ marginTop: 12 }} onClick={() => navigate('/exposures')}>
                <Plus size={12} /> Aggiungi Esposizione
              </button>
            </div>
          ) : (
            <div style={{ padding: '14px 18px' }}>
              {exposures.map((exp, i) => (
                <div key={exp.id} style={{
                  display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
                  paddingBottom: i < exposures.length - 1 ? 12 : 0,
                  marginBottom: i < exposures.length - 1 ? 12 : 0,
                  borderBottom: i < exposures.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <ArrowDown size={13} color="#ff4d6d" />
                      <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{exp.commodity}</span>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 2 }}>
                      Quantità: <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                        {exp.quantity.toLocaleString('it-IT')} {exp.unit}
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 2 }}>
                      Spot: <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                        {exp.spotPrice.toLocaleString('it-IT', { style: 'currency', currency: exp.currency, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      Orizzonte: <span style={{ color: 'var(--text-secondary)' }}>{exp.horizon}</span>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>Nozionale</div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: '#ff4d6d' }}>
                      {(exp.quantity * exp.spotPrice).toLocaleString('it-IT', { style: 'currency', currency: exp.currency, maximumFractionDigits: 0 })}
                    </div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 4 }}>
                      Hedge ratio: <span style={{ color: 'var(--warning)' }}>{exp.hedgeRatio}%</span>
                    </div>
                    <div style={{
                      marginTop: 6, fontSize: 9, fontWeight: 700, letterSpacing: '0.06em',
                      color: 'var(--text-muted)', background: 'rgba(255,255,255,0.04)',
                      padding: '2px 6px', borderRadius: 3, display: 'inline-block',
                    }}>{exp.category}</div>
                  </div>
                </div>
              ))}

              <div style={{
                marginTop: 12, padding: '8px 12px',
                background: 'rgba(255,77,109,0.06)', borderRadius: 6,
                border: '1px solid rgba(255,77,109,0.15)',
                fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.5,
              }}>
                <span style={{ color: '#ff4d6d', fontWeight: 600 }}>Rischio:</span> il cliente è esposto al ribasso dei prezzi. Se il mercato scende, il ricavo dalla vendita fisica si riduce.
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: Strategia — Derivativo da Piazzare */}
        <div className="card" style={{ border: '1px solid rgba(168,255,0,0.25)', background: 'rgba(168,255,0,0.02)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 18px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
            <Layers size={16} color="var(--accent)" />
            <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', color: 'var(--accent)' }}>STRATEGIA HEDGE — DERIVATIVO</span>
            {activeStrategy && (
              <span style={{
                marginLeft: 'auto', fontSize: 9, fontWeight: 700, letterSpacing: '0.1em',
                background: 'rgba(168,255,0,0.12)', color: 'var(--accent)',
                padding: '2px 8px', borderRadius: 4, border: '1px solid rgba(168,255,0,0.3)',
              }}>ATTIVA</span>
            )}
          </div>

          {!activeStrategy ? (
            <div style={{ padding: '32px 18px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
              <Shield size={24} style={{ marginBottom: 8 }} />
              <div style={{ marginBottom: 8 }}>Nessuna strategia attiva</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 12 }}>
                Vai su AI Strategy Engine per scegliere il derivativo da piazzare.
              </div>
              <button className="btn btn-primary btn-sm" onClick={() => navigate('/strategy')}>
                <Zap size={12} /> Scegli Strategia
              </button>
            </div>
          ) : (
            <div style={{ padding: '14px 18px' }}>
              {/* Strategy name + type */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 2 }}>
                    {activeStrategy.strategyName}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', letterSpacing: '0.05em' }}>
                    {activeStrategy.strategyType.replace(/_/g, ' ')}
                  </div>
                  {activeStrategy.exposureId && (() => {
                    const linkedExp = exposures.find((e) => e.id === activeStrategy.exposureId);
                    return linkedExp ? (
                      <div style={{ fontSize: 10, color: 'var(--info)', marginTop: 3 }}>
                        Copre: <span style={{ fontWeight: 600 }}>{linkedExp.name}</span>
                      </div>
                    ) : null;
                  })()}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 2 }}>Costo hedge</div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--warning)' }}>
                    {activeStrategy.hedgeCost.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })}
                  </div>
                </div>
              </div>

              {/* Legs — i derivativi da piazzare */}
              {activeStrategy.legs && activeStrategy.legs.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
                  {activeStrategy.legs.map((leg, i) => (
                    <div key={i} style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      padding: '10px 12px', borderRadius: 7,
                      background: leg.side === 'BUY' ? 'rgba(168,255,0,0.05)' : 'rgba(255,176,32,0.05)',
                      border: `1px solid ${leg.side === 'BUY' ? 'rgba(168,255,0,0.2)' : 'rgba(255,176,32,0.2)'}`,
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{
                          fontSize: 9, fontWeight: 700, padding: '2px 7px', borderRadius: 4,
                          background: leg.side === 'BUY' ? 'rgba(168,255,0,0.15)' : 'rgba(255,176,32,0.15)',
                          color: leg.side === 'BUY' ? 'var(--accent)' : 'var(--warning)',
                        }}>{leg.side}</span>
                        <div>
                          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
                            {leg.instrument}
                          </div>
                          <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{leg.underlying}</div>
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', fontSize: 11 }}>
                        {leg.strike != null && (
                          <div style={{ color: 'var(--text-secondary)', marginBottom: 1 }}>
                            Strike: <strong>{leg.strike.toFixed(2)}</strong>
                          </div>
                        )}
                        <div style={{ color: 'var(--text-muted)' }}>Scad: <span style={{ color: 'var(--text-secondary)' }}>{leg.expiry}</span></div>
                        <div style={{ color: 'var(--text-muted)' }}>Qty: <span style={{ color: 'var(--text-secondary)' }}>{leg.quantity.toLocaleString('it-IT')} {leg.ticker ?? ''}</span></div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 12, padding: '8px 0' }}>
                  Nessun leg configurato.
                </div>
              )}

              {/* Quick stats */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                {[
                  { label: 'Protezione', value: `${activeStrategy.confidenceScore}%`, color: 'var(--accent)' },
                  { label: 'ROI Atteso', value: `${activeStrategy.expectedRoi >= 0 ? '+' : ''}${activeStrategy.expectedRoi.toFixed(1)}%`, color: activeStrategy.expectedRoi >= 0 ? 'var(--accent)' : 'var(--danger)' },
                  { label: 'Worst-case', value: `${activeStrategy.worstCaseRoi.toFixed(1)}%`, color: 'var(--danger)' },
                ].map(({ label, value, color }) => (
                  <div key={label} style={{ padding: '7px 8px', background: 'rgba(255,255,255,0.03)', borderRadius: 5, textAlign: 'center' }}>
                    <div style={{ fontSize: 9, color: 'var(--text-muted)', marginBottom: 3 }}>{label}</div>
                    <div style={{ fontSize: 13, fontWeight: 700, color }}>{value}</div>
                  </div>
                ))}
              </div>

              <div style={{
                marginTop: 12, padding: '8px 12px',
                background: 'rgba(168,255,0,0.04)', borderRadius: 6,
                border: '1px solid rgba(168,255,0,0.12)',
                fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.5,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ color: 'var(--accent)', fontWeight: 600 }}>Obiettivo</span>
                  <button
                    onClick={() => setObiettivoExpanded((v) => !v)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontSize: 10, display: 'flex', alignItems: 'center', gap: 3 }}
                  >
                    {obiettivExpanded ? <><ChevronUp size={11} /> Chiudi</> : <><ChevronDown size={11} /> Leggi tutto</>}
                  </button>
                </div>
                <div style={{ fontSize: 11, lineHeight: 1.6 }} className="markdown-content">
                  {obiettivExpanded
                    ? <ReactMarkdown>{activeStrategy.rationale}</ReactMarkdown>
                    : <span>{activeStrategy.rationale.replace(/#{1,3}\s/g, '').substring(0, 130)}…</span>
                  }
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* KPI row */}
      <div className="kpi-grid no-print">
        {/* Total exposure */}
        <div className="kpi-card">
          <div className="kpi-card-header">
            <span className="kpi-label">Esposizione Totale</span>
            <div className="kpi-icon kpi-icon-blue"><TrendingUp size={16} /></div>
          </div>
          <div className="kpi-value">{fmt(totalExposure)}</div>
          <div className="kpi-sub">
            <span className="kpi-change kpi-change-neutral">{exposures.length} esposizione/i</span>
          </div>
        </div>

        {/* Covered exposure */}
        <div className="kpi-card">
          <div className="kpi-card-header">
            <span className="kpi-label">Covered Exposure</span>
            <div className="kpi-icon kpi-icon-green"><Shield size={16} /></div>
          </div>
          <div className="kpi-value">{fmt(coveredExposure)}</div>
          <div className="kpi-sub">
            {activeStrategy
              ? <span className="kpi-change kpi-change-positive">Strategia: {activeStrategy.strategyName}</span>
              : <span className="kpi-change kpi-change-neutral">Nessuna strategia attiva</span>}
          </div>
          {activeStrategy && totalExposure > 0 && (() => {
            const gap = totalExposure - coveredExposure;
            const avgHedgeRatio = exposures.length > 0
              ? exposures.reduce((s, e) => s + e.hedgeRatio, 0) / exposures.length
              : 0;
            return gap > 0 ? (
              <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 4 }}>
                ~{fmt(gap)} scoperti (hedge ratio medio {avgHedgeRatio.toFixed(0)}%)
              </div>
            ) : null;
          })()}
        </div>

        {/* Net benefit */}
        <div className="kpi-card">
          <div className="kpi-card-header">
            <span className="kpi-label">Beneficio Netto</span>
            <div className={`kpi-icon ${netBenefit >= 0 ? 'kpi-icon-green' : 'kpi-icon-red'}`}>
              <DollarSign size={16} />
            </div>
          </div>
          <div className={`kpi-value ${netBenefit >= 0 ? 'text-accent' : 'text-danger'}`}>
            {fmt(netBenefit)}
          </div>
          <div className="kpi-sub">
            {activeStrategy
              ? <span className={`kpi-change ${netBenefit >= 0 ? 'kpi-change-positive' : 'kpi-change-negative'}`}>
                  Costo hedge: {fmt(activeStrategy.hedgeCost)}
                </span>
              : <span className="kpi-change kpi-change-neutral">—</span>}
          </div>
        </div>

        {/* Expected ROI */}
        <div className="kpi-card">
          <div className="kpi-card-header">
            <span className="kpi-label">ROI Atteso</span>
            <div className={`kpi-icon ${expectedRoi >= 0 ? 'kpi-icon-green' : 'kpi-icon-red'}`}>
              {expectedRoi >= 0 ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
            </div>
          </div>
          <div className={`kpi-value ${expectedRoi >= 0 ? 'text-accent' : 'text-danger'}`}>
            {activeStrategy ? fmtPct(expectedRoi) : '—'}
          </div>
          <div className="kpi-sub">
            {activeStrategy
              ? <span className="kpi-change kpi-change-neutral">Worst-case: {fmtPct(worstRoi)}</span>
              : <span className="kpi-change kpi-change-neutral">Nessuna strategia attiva</span>}
          </div>
        </div>
      </div>

      {/* Engine Summary Panel */}
      <div className="no-print"><EngineTerminalSummary onNavigate={() => navigate('/exposures')} /></div>

      {/* ── Bank-Readiness Widget ─────────────────────────────────────────────── */}
      <div className="no-print" style={{ marginBottom: 20 }}>
        <div style={{
          background: '#0d120d', border: `1px solid ${readiness.color}44`,
          borderRadius: 12, padding: '16px 20px',
          display: 'grid', gridTemplateColumns: '1fr auto', gap: 16, alignItems: 'center',
        }}>
          {/* Left: label + progress bar + detail pills */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#718270', letterSpacing: 1 }}>
                  BANK-READINESS
                </span>
                <span style={{
                  fontSize: 11, fontWeight: 700, color: readiness.color,
                  background: `${readiness.color}22`, borderRadius: 4,
                  padding: '2px 8px',
                }}>
                  {readiness.label}
                </span>
              </div>
              <span style={{ fontSize: 20, fontWeight: 800, color: readiness.color }}>
                {readiness.total}<span style={{ fontSize: 11, fontWeight: 400, color: '#718270' }}>/100</span>
              </span>
            </div>

            {/* Progress bar */}
            <div style={{ height: 6, background: '#1e2a1e', borderRadius: 3, overflow: 'hidden', marginBottom: 10 }}>
              <div style={{
                height: '100%', width: `${readiness.total}%`,
                background: readiness.color, borderRadius: 3,
                transition: 'width 0.5s ease',
              }} />
            </div>

            {/* Detail pills */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {readiness.details.map(d => (
                <div key={d.label} style={{
                  display: 'flex', alignItems: 'center', gap: 4,
                  background: '#111811', border: '1px solid #1e2a1e',
                  borderRadius: 6, padding: '3px 8px', fontSize: 10,
                }}>
                  <span style={{
                    width: 6, height: 6, borderRadius: '50%', flexShrink: 0,
                    background: d.status === 'OK' ? '#a8ff00' : d.status === 'WARN' ? '#ffb020' : '#ff4d6d',
                  }} />
                  <span style={{ color: '#718270' }}>{d.label}</span>
                  <span style={{ color: '#e8f5e9', fontWeight: 600 }}>{d.score}/{d.maxScore}</span>
                </div>
              ))}
            </div>

            {/* Missing hint */}
            {readiness.missing.length > 0 && (
              <div style={{ marginTop: 8, fontSize: 11, color: '#ffb020' }}>
                ▶ {readiness.missing[0]}
              </div>
            )}
          </div>

          {/* Right: CTA */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 140 }}>
            <button
              onClick={() => navigate('/bank-dossier')}
              style={{
                background: readiness.total >= 86 ? '#a8ff00' : '#1e2a1e',
                border: readiness.total >= 86 ? 'none' : '1px solid #2a3a2a',
                borderRadius: 8, padding: '8px 14px',
                color: readiness.total >= 86 ? '#0b0e0b' : '#a8ff00',
                fontSize: 12, fontWeight: 700, cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              📄 Bank Dossier
            </button>
            {readiness.total < 86 && (
              <button
                onClick={() => navigate('/onboarding')}
                style={{
                  background: 'none', border: '1px solid #2a3a2a',
                  borderRadius: 8, padding: '8px 14px',
                  color: '#718270', fontSize: 12, cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                ✏ Completa Profilo
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bottom grid */}
      <div className="terminal-bottom-grid no-print">

        {/* Payoff Chart */}
        <div className="card terminal-chart-card">
          <div className="card-header">
            <div className="card-title-group">
              <Activity size={14} color="var(--accent)" />
              <span className="section-title">HEDGE VS NO HEDGE</span>
            </div>
            {activeStrategy && (
              <span className="badge badge-active">{activeStrategy.strategyName}</span>
            )}
          </div>

          {/* Interactive metrics bar */}
          {activeStrategy && activePoint && (
            <div className="chart-cursor-bar">
              <div className="ccb-item">
                <span className="ccb-label">Variazione</span>
                <span className="ccb-val" style={{ color: activePoint.pricePct < 0 ? 'var(--danger)' : activePoint.pricePct > 0 ? 'var(--live-green)' : '#fff' }}>
                  {activePoint.pricePct > 0 ? '+' : ''}{activePoint.pricePct.toFixed(1)}%
                </span>
              </div>
              <div className="ccb-sep" />
              <div className="ccb-item">
                <span className="ccb-label">Senza Copertura</span>
                <span className="ccb-val" style={{ color: activePoint.unhedged >= 0 ? 'var(--live-green)' : 'var(--danger)' }}>
                  {activePoint.unhedged >= 0 ? '+' : ''}{activePoint.unhedged.toLocaleString('it-IT')} €
                </span>
              </div>
              <div className="ccb-sep" />
              <div className="ccb-item">
                <span className="ccb-label">Con Copertura</span>
                <span className="ccb-val" style={{ color: activePoint.hedged >= 0 ? 'var(--accent)' : 'var(--danger)' }}>
                  {activePoint.hedged >= 0 ? '+' : ''}{activePoint.hedged.toLocaleString('it-IT')} €
                </span>
              </div>
              <div className="ccb-sep" />
              <div className="ccb-item">
                <span className="ccb-label">{activePoint.savings >= 0 ? 'Risparmio' : 'Costo Opp.'}</span>
                <span className="ccb-val" style={{ color: activePoint.savings >= 0 ? 'var(--accent)' : '#ffb020' }}>
                  {activePoint.savings >= 0 ? '+' : ''}{activePoint.savings.toLocaleString('it-IT')} €
                </span>
              </div>
            </div>
          )}

          {!activeStrategy ? (
            <div style={{ height: 240, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', gap: 8 }}>
              <svg width={40} height={40} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
              </svg>
              <p style={{ fontSize: 13 }}>Scegli una strategia per visualizzare la simulazione.</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <LineChart
                data={chartData}
                margin={{ top: 12, right: 20, left: 8, bottom: 0 }}
                onMouseMove={handleMouseMove}
                onMouseLeave={handleMouseLeave}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />

                <XAxis
                  dataKey="pricePct"
                  type="number"
                  domain={[-30, 30]}
                  ticks={[-30, -20, -10, 0, 10, 20, 30]}
                  tickFormatter={(v) => v === 0 ? 'Spot' : `${v > 0 ? '+' : ''}${v}%`}
                  tick={{ fill: '#6b7f6b', fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
                />
                <YAxis
                  tickFormatter={(v) => {
                    const abs = Math.abs(v);
                    if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
                    if (abs >= 1_000)     return `${(v / 1_000).toFixed(0)}k`;
                    return v.toLocaleString('it-IT', { maximumFractionDigits: 0 });
                  }}
                  tick={{ fill: '#6b7f6b', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={52}
                  label={{ value: 'P&L (€)', angle: -90, position: 'insideLeft', fill: '#4a5e4a', fontSize: 10, dx: -4 }}
                />

                <Tooltip
                  content={<CustomCrosshairTooltip />}
                  cursor={{ stroke: 'rgba(168,255,0,0.2)', strokeWidth: 1, strokeDasharray: '4 4' }}
                />
                <Legend
                  wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
                  formatter={(v) => <span style={{ color: '#8a9a8a' }}>{v}</span>}
                />

                {/* Zona di protezione (sinistra dello strike put) */}
                {putStrikePct != null && (
                  <ReferenceArea x1={-30} x2={putStrikePct} fill="rgba(168,255,0,0.04)" ifOverflow="hidden" />
                )}

                {/* Zero line */}
                <ReferenceLine y={0} stroke="rgba(255,255,255,0.15)" strokeDasharray="4 4" />

                {/* Spot corrente */}
                <ReferenceLine
                  x={0}
                  stroke="rgba(255,176,32,0.4)"
                  strokeDasharray="4 3"
                  label={{ value: 'Spot', position: 'top', fill: '#ffb020', fontSize: 10 }}
                />

                {/* Strike put */}
                {putStrikePct != null && (
                  <ReferenceLine
                    x={putStrikePct}
                    stroke="rgba(168,255,0,0.35)"
                    strokeDasharray="3 3"
                    label={{ value: 'Put', position: 'top', fill: '#a8ff00', fontSize: 10 }}
                  />
                )}

                {/* Strike call (collar) */}
                {callStrikePct != null && (
                  <ReferenceLine
                    x={callStrikePct}
                    stroke="rgba(255,176,32,0.35)"
                    strokeDasharray="3 3"
                    label={{ value: 'Cap', position: 'top', fill: '#ffb020', fontSize: 10 }}
                  />
                )}

                <Line
                  type="monotone"
                  dataKey="unhedged"
                  name="Senza Copertura"
                  stroke="#ff4d6d"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4, fill: '#ff4d6d' }}
                />
                <Line
                  type="monotone"
                  dataKey="hedged"
                  name="Con Copertura"
                  stroke="#a8ff00"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 5, fill: '#a8ff00' }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}

          {/* ROI scenario bar */}
          {activeStrategy?.scenarios && activeStrategy.scenarios.length > 0 && (
            <div className="scenario-roi-bar">
              {activeStrategy.scenarios.map((sc) => (
                <div key={sc.scenario} className="scenario-roi-item">
                  <span className="scenario-roi-label">{sc.scenario}</span>
                  <div className="scenario-roi-values">
                    <span className="scenario-roi-val" style={{ color: sc.pnlUnhedged >= 0 ? 'var(--live-green)' : 'var(--danger)' }}>
                      {sc.pnlUnhedged >= 0 ? '+' : ''}{sc.pnlUnhedged.toLocaleString('it-IT')} €
                    </span>
                    <span className="scenario-roi-sep">→</span>
                    <span className="scenario-roi-val" style={{ color: sc.pnlHedged >= 0 ? 'var(--accent)' : 'var(--danger)' }}>
                      {sc.pnlHedged >= 0 ? '+' : ''}{sc.pnlHedged.toLocaleString('it-IT')} €
                    </span>
                    <span className="scenario-roi-pct" style={{ color: sc.roi >= 0 ? 'var(--accent)' : 'var(--danger)' }}>
                      {fmtPct(sc.roi)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* System Status */}
        <div className="card terminal-status-card">
          <div className="card-header">
            <div className="card-title-group">
              <span className="section-title">SYSTEM STATUS</span>
            </div>
            <span className={`badge ${activeStrategy ? 'badge-active' : 'badge-alternative'}`}>
              {activeStrategy ? 'HEDGED' : 'UNHEDGED'}
            </span>
          </div>

          {exposures.length === 0 ? (
            <div className="empty-state" style={{ padding: '24px 0' }}>
              <AlertCircle size={32} color="var(--text-muted)" />
              <p className="empty-state-title" style={{ fontSize: 13, marginTop: 12 }}>Nessuna esposizione inserita</p>
              <p className="empty-state-desc" style={{ fontSize: 12 }}>
                Inizia aggiungendo una commodity nella sezione Esposizioni.
              </p>
              <button className="btn btn-primary btn-sm" style={{ marginTop: 12 }} onClick={() => navigate('/exposures')}>
                <Plus size={12} /> Aggiungi Esposizione
              </button>
            </div>
          ) : (
            <div className="system-status-list">
              {exposures.map((exp) => (
                <div key={exp.id} className="system-status-item">
                  <div className="status-dot-inline" />
                  <div className="system-status-item-info">
                    <span className="system-status-name">{exp.name}</span>
                    <span className="system-status-meta">{exp.commodity} · {exp.quantity.toLocaleString()} {exp.unit}</span>
                  </div>
                  <span className="system-status-value">{fmt(exp.quantity * exp.spotPrice)}</span>
                </div>
              ))}

              {activeStrategy && (
                <div className="system-status-strategy">
                  <div className="system-status-strategy-header">
                    <Shield size={12} color="var(--accent)" />
                    <span>Strategia Attiva</span>
                  </div>
                  <div className="system-status-strategy-name">{activeStrategy.strategyName}</div>
                  <div className="system-status-strategy-details">
                    <span>Confidence: <strong>{activeStrategy.confidenceScore}%</strong></span>
                    <span>ROI: <strong className={expectedRoi >= 0 ? 'text-accent' : 'text-danger'}>{fmtPct(expectedRoi)}</strong></span>
                  </div>
                  <div className="system-status-strategy-details">
                    <span>Worst-case: <strong className="text-danger">{fmtPct(worstRoi)}</strong></span>
                    <span>Status: <strong className="text-accent">{activeStrategy.status}</strong></span>
                  </div>
                </div>
              )}

              {/* Quick ROI summary card */}
              {activeStrategy && (
                <div className="roi-summary-card">
                  <div className="roi-summary-title">
                    <BarChart2 size={12} color="var(--accent)" />
                    ROI Operazione
                  </div>
                  <div className="roi-summary-grid">
                    <div className="roi-summary-item">
                      <span className="roi-sum-label">Atteso</span>
                      <span className="roi-sum-val text-accent">{fmtPct(expectedRoi)}</span>
                    </div>
                    <div className="roi-summary-item">
                      <span className="roi-sum-label">Worst-case</span>
                      <span className="roi-sum-val text-danger">{fmtPct(worstRoi)}</span>
                    </div>
                    <div className="roi-summary-item">
                      <span className="roi-sum-label">Costo hedge</span>
                      <span className="roi-sum-val">{fmt(activeStrategy.hedgeCost)}</span>
                    </div>
                    <div className="roi-summary-item">
                      <span className="roi-sum-label">Max loss</span>
                      <span className="roi-sum-val text-danger">{fmt(activeStrategy.maxLoss)}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
