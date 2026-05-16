/**
 * ScenarioSimulation — Simulazione Scenario
 * Mostra visivamente come la strategia di copertura si comporta
 * al variare del prezzo del sottostante.
 * Pensata per essere comprensibile anche a chi non è esperto di derivati.
 */

import React, { useState, useMemo } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer, ReferenceLine, ReferenceArea,
  TooltipProps,
} from 'recharts';
import {
  Shield, TrendingDown, TrendingUp, DollarSign,
  AlertCircle, Zap, Activity, Target, ArrowDown,
} from 'lucide-react';
import { useStrategyStore } from '../../store/useStrategyStore';
import { useExposureStore } from '../../store/useExposureStore';
import { useClientStore }   from '../../store/useClientStore';
import { ActiveStrategy }   from '../../types';

// ─── Palette ─────────────────────────────────────────────────────────────────
const C = {
  bg:        '#0a110a',
  panel:     '#0e160e',
  border:    '#1e2a1e',
  accent:    '#a8ff00',
  accentDim: '#a8ff0022',
  muted:     '#718270',
  text:      '#e8f5e9',
  textDim:   '#9eac9e',
  red:       '#ff4d6d',
  redDim:    '#ff4d6d22',
  ok:        '#22c55e',
  okDim:     '#22c55e22',
  warn:      '#f59e0b',
  warnDim:   '#f59e0b22',
  blue:      '#60a5fa',
  blueDim:   '#60a5fa22',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
const fmt  = (n: number) => n.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const fmtK = (n: number) => { const abs = Math.abs(n); return abs >= 1000 ? `${(n / 1000).toFixed(0)}K` : `${Math.round(n)}`; };

// ─── Payoff engine (same logic as Terminal) ───────────────────────────────────
interface ChartPoint {
  pricePct:  number;   // −50 … +50
  price:     number;
  unhedged:  number;   // P&L senza copertura (€)
  hedged:    number;   // P&L con copertura (€)
  savings:   number;   // hedged − unhedged
}

function buildPayoff(strategy: ActiveStrategy, spotPrice: number, quantity: number): ChartPoint[] {
  const putLeg    = strategy.legs.find(l => l.instrument === 'PUT'  && l.side === 'BUY');
  const callLeg   = strategy.legs.find(l => l.instrument === 'CALL' && l.side === 'SELL');
  const futureLeg = strategy.legs.find(l => l.instrument === 'FUTURE');
  const putStrike  = putLeg?.strike   ?? spotPrice * 0.965;
  const callStrike = callLeg?.strike  ?? spotPrice * 1.08;
  const hedgeCost  = strategy.hedgeCost ?? 0;

  return Array.from({ length: 41 }, (_, i) => {
    const pricePct = -50 + i * 2.5;  // −50 … +50 (step 2.5)
    const price    = spotPrice * (1 + pricePct / 100);
    const priceChange = price - spotPrice;
    const unhedged    = Math.round(priceChange * quantity);

    let hedged: number;
    const st = strategy.strategyType;

    if (st === 'PROTECTIVE_PUT') {
      const putPayoff = Math.max(0, putStrike - price) * quantity;
      hedged = Math.round(unhedged + putPayoff - hedgeCost);

    } else if (st === 'ZERO_COST_COLLAR' || st === 'COLLAR') {
      const putPayoff  = Math.max(0, putStrike - price) * quantity;
      const callPayoff = Math.max(0, price - callStrike) * quantity;
      hedged = Math.round(unhedged + putPayoff - callPayoff - hedgeCost);

    } else if (st === 'COVERED_CALL') {
      const capPayoff = callLeg ? Math.max(0, price - (callLeg.strike ?? callStrike)) * (callLeg.quantity ?? quantity) : 0;
      hedged = Math.round(unhedged - capPayoff + hedgeCost);

    } else if (st === 'FUTURES_HEDGE' || st === 'LONG_HEDGE' || st === 'SHORT_HEDGE') {
      const futPrice = futureLeg?.theoreticalPrice ?? spotPrice * 1.005;
      // SELLER logic: SHORT futures (side=SELL) gain when price falls → futDir = -1
      // P&L futures = -1 * (price - futPrice) * qty = (futPrice - price) * qty ✓
      const futDir   = futureLeg?.side === 'SELL' ? -1 : 1;
      const futurePnl = futDir * (price - futPrice) * (futureLeg?.quantity ?? quantity);
      hedged = Math.round(unhedged + futurePnl - hedgeCost);

    } else if (st === 'STACK_ROLL') {
      if (futureLeg && putLeg) {
        const futPrice  = futureLeg.theoreticalPrice ?? spotPrice * 1.005;
        const futDir    = futureLeg.side === 'SELL' ? -1 : 1;  // SELLER: short futures
        const futurePnl = futDir * (price - futPrice) * (futureLeg.quantity ?? quantity);
        const putPayoff = Math.max(0, putStrike - price) * (putLeg.quantity ?? quantity);
        hedged = Math.round(unhedged + futurePnl + putPayoff - hedgeCost);
      } else {
        hedged = Math.round(-hedgeCost);
      }

    } else if (st === 'FX_FORWARD' || st === 'IR_SWAP') {
      const lockedPnl = 0; // il forward blocca il tasso → P&L netto ≈ 0 meno il costo
      hedged = Math.round(lockedPnl - hedgeCost);

    } else if (st === 'TAIL_HEDGE') {
      const tailPut = Math.max(0, putStrike - price) * quantity;
      hedged = Math.round(unhedged + tailPut - hedgeCost);

    } else {
      hedged = Math.round(unhedged - hedgeCost);
    }

    return { pricePct, price, unhedged, hedged, savings: hedged - unhedged };
  });
}

// ─── Scenario presets ─────────────────────────────────────────────────────────
const PRESETS = [
  { label: 'Crollo −30%', pct: -30, icon: '💥', color: C.red  },
  { label: 'Calo −15%',   pct: -15, icon: '📉', color: C.warn },
  { label: 'Invariato',   pct:   0, icon: '➡️',  color: C.blue },
  { label: 'Rialzo +15%', pct:  15, icon: '📈', color: C.ok   },
  { label: 'Rialzo +30%', pct:  30, icon: '🚀', color: C.accent },
];

// ─── Custom Tooltip ───────────────────────────────────────────────────────────
const CustomTooltip = ({ active, payload }: TooltipProps<number, string>) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload as ChartPoint;
  const isLoss = d.pricePct < 0;
  return (
    <div style={{ background: '#111e11', border: `1px solid ${C.border}`, borderRadius: 10, padding: '12px 16px', minWidth: 200 }}>
      <div style={{ fontSize: 11, color: C.muted, marginBottom: 6 }}>
        Prezzo: <strong style={{ color: C.text }}>{d.pricePct > 0 ? '+' : ''}{d.pricePct.toFixed(1)}%</strong>
        {' '}(€{d.price.toFixed(2)})
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
          <span style={{ fontSize: 11, color: C.red }}>Senza copertura</span>
          <strong style={{ fontSize: 12, color: d.unhedged >= 0 ? C.ok : C.red }}>{fmt(d.unhedged)}</strong>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
          <span style={{ fontSize: 11, color: C.accent }}>Con strategia</span>
          <strong style={{ fontSize: 12, color: d.hedged >= 0 ? C.ok : C.warn }}>{fmt(d.hedged)}</strong>
        </div>
        {isLoss && (
          <div style={{ borderTop: `1px solid ${C.border}`, marginTop: 4, paddingTop: 4, display: 'flex', justifyContent: 'space-between', gap: 16 }}>
            <span style={{ fontSize: 11, color: C.ok }}>💰 Risparmio</span>
            <strong style={{ fontSize: 12, color: C.ok }}>{fmt(Math.abs(d.savings))}</strong>
          </div>
        )}
      </div>
    </div>
  );
};

// ─── Metric Card ──────────────────────────────────────────────────────────────
interface MetricCardProps {
  icon: React.ElementType;
  label: string;
  value: string;
  sub?: string;
  color: string;
  bg: string;
  big?: boolean;
}
const MetricCard: React.FC<MetricCardProps> = ({ icon: Icon, label, value, sub, color, bg, big }) => (
  <div style={{
    background: bg, border: `1px solid ${color}40`, borderRadius: 12, padding: big ? '20px 24px' : '16px 18px',
    display: 'flex', flexDirection: 'column', gap: 4,
  }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ width: 28, height: 28, background: `${color}22`, borderRadius: 7, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={14} color={color} />
      </div>
      <span style={{ fontSize: 11, color: C.muted, fontWeight: 600, letterSpacing: 0.3 }}>{label}</span>
    </div>
    <div style={{ fontSize: big ? 26 : 20, fontWeight: 800, color, marginTop: 4, lineHeight: 1 }}>{value}</div>
    {sub && <div style={{ fontSize: 11, color: C.textDim, marginTop: 2 }}>{sub}</div>}
  </div>
);

// ─── Main Component ───────────────────────────────────────────────────────────
export const ScenarioSimulation: React.FC = () => {
  const [scenarioPct, setScenarioPct] = useState(-20);

  const { activeStrategy, recommendations, selectedRecommendationId } = useStrategyStore();
  const { activeClientId }  = useClientStore();
  const { getExposures }    = useExposureStore();

  const exposures = getExposures(activeClientId);
  const selectedRec = recommendations.find(r => r.id === selectedRecommendationId) ?? recommendations[0] ?? null;
  const strategy = activeStrategy ?? (selectedRec ? {
    ...selectedRec,
    hedgeCost:      selectedRec.metrics.hedgeCost,
    marginEstimate: selectedRec.metrics.marginEstimate,
    confidenceScore: selectedRec.confidenceScore,
    status: 'SIMULATED' as const,
    updatedAt: new Date().toISOString(),
  } : null) as ActiveStrategy | null;

  const primaryExposure = useMemo(() => {
    const id = strategy?.exposureId;
    return id ? (exposures.find(e => e.id === id) ?? exposures[0] ?? null) : exposures[0] ?? null;
  }, [strategy, exposures]);

  const spotPrice = primaryExposure?.spotPrice ?? 100;
  const quantity  = primaryExposure?.quantity  ?? 1;
  const currency  = primaryExposure?.currency  ?? 'EUR';
  const unit      = primaryExposure?.unit      ?? '';
  const commodity = primaryExposure?.commodity ?? 'Sottostante';
  const hedgeCost = strategy?.hedgeCost ?? 0;

  // Build payoff curve
  const chartData = useMemo(() =>
    strategy ? buildPayoff(strategy, spotPrice, quantity) : [],
    [strategy, spotPrice, quantity]
  );

  // Scenario point: find closest data point to scenarioPct
  const scenarioPoint = useMemo(() => {
    if (!chartData.length) return null;
    return chartData.reduce((best, p) =>
      Math.abs(p.pricePct - scenarioPct) < Math.abs(best.pricePct - scenarioPct) ? p : best
    );
  }, [chartData, scenarioPct]);

  const scenarioPrice    = spotPrice * (1 + scenarioPct / 100);
  const lossUnhedged     = scenarioPoint?.unhedged ?? 0;
  const lossHedged       = scenarioPoint?.hedged   ?? 0;
  const mancataPerditaEur = lossHedged - lossUnhedged;
  const effectivenessAtScenario = lossUnhedged !== 0 ? Math.round((mancataPerditaEur / Math.abs(lossUnhedged)) * 100) : 0;

  // Break-even: smallest price drop where hedged > unhedged by at least hedgeCost
  const breakEvenPct = useMemo(() => {
    const point = chartData.find(p => p.pricePct < 0 && p.savings > 0);
    return point ? point.pricePct : null;
  }, [chartData]);

  // Max protection (most negative pricePct where hedged >> unhedged)
  const maxSavingsPoint = useMemo(() =>
    chartData.reduce((best, p) => p.savings > best.savings ? p : best, chartData[0] ?? { savings: 0, pricePct: 0 }),
    [chartData]
  );

  // Y-axis domain with padding
  const allVals = chartData.flatMap(p => [p.unhedged, p.hedged]);
  const yMin = Math.min(...allVals);
  const yMax = Math.max(...allVals);
  const yPad = (yMax - yMin) * 0.12;

  if (!strategy) {
    return (
      <div style={{ padding: '40px 28px', color: C.text, background: C.bg, minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <Shield size={48} color={C.muted} />
        <div style={{ fontSize: 18, fontWeight: 700, color: C.text }}>Nessuna strategia attiva</div>
        <div style={{ fontSize: 13, color: C.muted, textAlign: 'center', maxWidth: 400 }}>
          Vai alla pagina <strong style={{ color: C.accent }}>AI Strategy</strong> per attivare una strategia di copertura. La simulazione sarà disponibile non appena una strategia è configurata.
        </div>
      </div>
    );
  }

  // Plain-language summary
  const summaryColor = lossHedged < 0 ? (mancataPerditaEur > Math.abs(lossHedged) * 0.5 ? C.ok : C.warn) : C.ok;
  const summaryText = scenarioPct < 0
    ? `Se il prezzo di ${commodity} scende del ${Math.abs(scenarioPct)}%, senza copertura perderesti ${fmt(Math.abs(lossUnhedged))}. Con la strategia "${strategy.strategyName}" la perdita scende a ${fmt(Math.abs(lossHedged < 0 ? lossHedged : 0))}, risparmiando ${fmt(Math.abs(mancataPerditaEur))}.`
    : scenarioPct > 0
    ? `Se il prezzo di ${commodity} sale del ${scenarioPct}%, guadagneresti ${fmt(lossUnhedged)} senza copertura e ${fmt(lossHedged)} con la strategia. Il costo della copertura (${fmt(hedgeCost)}) riduce leggermente il guadagno in caso di rialzo.`
    : `A prezzo invariato, la strategia "${strategy.strategyName}" ha un costo di ${fmt(hedgeCost)} che rappresenta il premio assicurativo della copertura.`;

  return (
    <div style={{ padding: '24px 28px', color: C.text, background: C.bg, minHeight: '100vh' }}>

      {/* ── Header ── */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
          <Activity size={20} color={C.accent} />
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>Simulazione Scenario</h1>
          <span style={{ fontSize: 11, background: C.accentDim, color: C.accent, borderRadius: 5, padding: '3px 8px', fontWeight: 700 }}>
            {strategy.strategyName}
          </span>
        </div>
        <p style={{ margin: 0, fontSize: 13, color: C.muted }}>
          Sposta il cursore per vedere cosa succede al tuo portafoglio al variare del prezzo di <strong style={{ color: C.text }}>{commodity}</strong>
        </p>
      </div>

      {/* ── Slider ── */}
      <div style={{ background: C.panel, border: `1px solid ${C.border}`, borderRadius: 14, padding: '24px 28px', marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 16 }}>
          <div>
            <div style={{ fontSize: 11, color: C.muted, fontWeight: 600, marginBottom: 4 }}>VARIAZIONE PREZZO</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{
                fontSize: 48, fontWeight: 900, lineHeight: 1,
                color: scenarioPct < 0 ? C.red : scenarioPct > 0 ? C.ok : C.text,
              }}>
                {scenarioPct > 0 ? '+' : ''}{scenarioPct}%
              </span>
              <span style={{ fontSize: 14, color: C.muted }}>
                {scenarioPct < 0 ? <TrendingDown size={16} color={C.red} /> : scenarioPct > 0 ? <TrendingUp size={16} color={C.ok} /> : null}
              </span>
            </div>
            <div style={{ fontSize: 13, color: C.textDim, marginTop: 4 }}>
              {commodity}: <strong style={{ color: C.text }}>€{spotPrice.toFixed(2)}</strong>/{unit}
              {' '}→ <strong style={{ color: scenarioPct < 0 ? C.red : C.ok }}>€{scenarioPrice.toFixed(2)}</strong>/{unit}
            </div>
          </div>
          {/* Preset buttons */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {PRESETS.map(p => (
              <button key={p.pct} onClick={() => setScenarioPct(p.pct)} style={{
                padding: '7px 13px', borderRadius: 8, fontSize: 11, fontWeight: 700, cursor: 'pointer',
                background: scenarioPct === p.pct ? `${p.color}22` : C.panel,
                border: `1px solid ${scenarioPct === p.pct ? p.color : C.border}`,
                color: scenarioPct === p.pct ? p.color : C.muted,
              }}>
                {p.icon} {p.label}
              </button>
            ))}
          </div>
        </div>

        <input
          type="range" min={-50} max={50} step={1}
          value={scenarioPct}
          onChange={e => setScenarioPct(Number(e.target.value))}
          style={{ width: '100%', accentColor: scenarioPct < 0 ? C.red : C.accent, cursor: 'pointer', height: 6 }}
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
          <span style={{ fontSize: 10, color: C.muted }}>−50% (crollo)</span>
          <span style={{ fontSize: 10, color: C.muted }}>0%</span>
          <span style={{ fontSize: 10, color: C.muted }}>+50% (rialzo)</span>
        </div>
      </div>

      {/* ── CHART ── */}
      <div style={{ background: C.panel, border: `1px solid ${C.border}`, borderRadius: 14, padding: '24px 24px 16px', marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>Curva Payoff — P&L al variare del prezzo</div>
            <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>Ogni punto del grafico risponde alla domanda: "se il prezzo fosse X, quanto guadagnerei/perderei?"</div>
          </div>
          <div style={{ display: 'flex', gap: 16, fontSize: 11 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <div style={{ width: 24, height: 2, background: C.red, borderRadius: 1 }} />
              <span style={{ color: C.muted }}>Senza copertura</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <div style={{ width: 24, height: 3, background: C.accent, borderRadius: 2 }} />
              <span style={{ color: C.muted }}>Con {strategy.strategyName}</span>
            </div>
          </div>
        </div>

        <ResponsiveContainer width="100%" height={360}>
          <LineChart data={chartData} margin={{ top: 10, right: 20, left: 10, bottom: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1a271a" vertical={false} />

            {/* Zero line */}
            <ReferenceLine y={0} stroke={C.border} strokeWidth={1.5} strokeDasharray="4 4" />

            {/* Scenario line */}
            <ReferenceLine
              x={scenarioPoint?.pricePct}
              stroke={scenarioPct < 0 ? C.red : C.ok}
              strokeWidth={1.5}
              strokeDasharray="5 3"
              label={{ value: `${scenarioPct > 0 ? '+' : ''}${scenarioPct}%`, position: 'top', fill: scenarioPct < 0 ? C.red : C.ok, fontSize: 11, fontWeight: 700 }}
            />

            {/* Protection zone (left of break-even) */}
            {breakEvenPct && scenarioPct < 0 && (
              <ReferenceArea x1={-50} x2={breakEvenPct} fill={C.ok} fillOpacity={0.04} />
            )}

            <XAxis
              dataKey="pricePct"
              type="number"
              domain={[-50, 50]}
              tickCount={11}
              tickFormatter={(v: number) => `${v > 0 ? '+' : ''}${v}%`}
              tick={{ fill: C.muted, fontSize: 11 }}
              axisLine={{ stroke: C.border }}
              tickLine={false}
            />
            <YAxis
              domain={[yMin - yPad, yMax + yPad]}
              tickFormatter={(v: number) => `${fmtK(v)}€`}
              tick={{ fill: C.muted, fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={62}
            />
            <Tooltip content={<CustomTooltip />} />

            {/* Senza copertura */}
            <Line
              dataKey="unhedged"
              name="Senza copertura"
              stroke={C.red}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 5, fill: C.red }}
            />

            {/* Con strategia */}
            <Line
              dataKey="hedged"
              name={`Con ${strategy.strategyName}`}
              stroke={C.accent}
              strokeWidth={3}
              dot={false}
              activeDot={{ r: 6, fill: C.accent, stroke: C.bg, strokeWidth: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>

        <div style={{ fontSize: 11, color: C.muted, textAlign: 'center', marginTop: 4 }}>
          La linea verde ({strategy.strategyName}) mostra quanto meno si perde rispetto a non avere copertura (linea rossa) quando il prezzo scende.
        </div>
      </div>

      {/* ── Metrics Cards ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14, marginBottom: 24 }}>
        <MetricCard
          icon={TrendingDown} label="SENZA COPERTURA"
          value={fmt(lossUnhedged)}
          sub={lossUnhedged < 0 ? 'Perdita netta' : 'Guadagno'}
          color={lossUnhedged < 0 ? C.red : C.ok}
          bg={lossUnhedged < 0 ? C.redDim : C.okDim}
          big
        />
        <MetricCard
          icon={Shield} label="CON LA STRATEGIA"
          value={fmt(lossHedged)}
          sub={lossHedged < 0 ? 'Perdita coperta' : lossHedged === 0 ? 'Pareggio' : 'Guadagno'}
          color={lossHedged >= -hedgeCost * 1.1 ? C.ok : C.warn}
          bg={lossHedged >= -hedgeCost * 1.1 ? C.okDim : C.warnDim}
          big
        />
        <MetricCard
          icon={Zap} label="RISPARMIO (MANCATA PERDITA)"
          value={mancataPerditaEur >= 0 ? `+${fmt(mancataPerditaEur)}` : fmt(mancataPerditaEur)}
          sub={scenarioPct < 0 ? `La copertura vale il ${effectivenessAtScenario}% della perdita` : 'In rialzo la copertura ha un costo'}
          color={mancataPerditaEur > 0 ? C.ok : C.warn}
          bg={mancataPerditaEur > 0 ? C.okDim : C.warnDim}
        />
        <MetricCard
          icon={DollarSign} label="COSTO STRATEGIA"
          value={fmt(hedgeCost)}
          sub="Premio assicurativo pagato"
          color={C.blue}
          bg={C.blueDim}
        />
        {breakEvenPct !== null && (
          <MetricCard
            icon={Target} label="BREAK-EVEN COPERTURA"
            value={`${breakEvenPct}%`}
            sub="Sotto questo livello la copertura inizia a valere"
            color={C.warn}
            bg={C.warnDim}
          />
        )}
        <MetricCard
          icon={Activity} label="MAX PROTEZIONE"
          value={`${maxSavingsPoint.pricePct > 0 ? '+' : ''}${maxSavingsPoint.pricePct}%`}
          sub={`Risparmio massimo: ${fmt(maxSavingsPoint.savings)}`}
          color={C.accent}
          bg={C.accentDim}
        />
      </div>

      {/* ── Scenario Presets Comparison ── */}
      <div style={{ background: C.panel, border: `1px solid ${C.border}`, borderRadius: 14, padding: '20px 24px', marginBottom: 24 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 16 }}>
          📊 Confronto scenari — Cosa succederebbe se...
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10 }}>
          {PRESETS.map(preset => {
            const pt = chartData.find(p => Math.abs(p.pricePct - preset.pct) < 1.5) ?? chartData[0];
            const saving = pt ? pt.savings : 0;
            const isActive = Math.abs(scenarioPct - preset.pct) < 1;
            return (
              <button
                key={preset.pct}
                onClick={() => setScenarioPct(preset.pct)}
                style={{
                  background: isActive ? `${preset.color}18` : '#0d150d',
                  border: `1px solid ${isActive ? preset.color : C.border}`,
                  borderRadius: 10, padding: '14px 10px', cursor: 'pointer', textAlign: 'center',
                }}
              >
                <div style={{ fontSize: 20, marginBottom: 6 }}>{preset.icon}</div>
                <div style={{ fontSize: 11, color: preset.color, fontWeight: 700, marginBottom: 8 }}>{preset.label}</div>
                {pt && (
                  <>
                    <div style={{ fontSize: 10, color: C.muted, marginBottom: 2 }}>Senza cop.</div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: pt.unhedged < 0 ? C.red : C.ok, marginBottom: 6 }}>
                      {fmt(pt.unhedged)}
                    </div>
                    <div style={{ fontSize: 10, color: C.muted, marginBottom: 2 }}>Con cop.</div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: pt.hedged < 0 ? C.warn : C.ok, marginBottom: 6 }}>
                      {fmt(pt.hedged)}
                    </div>
                    {preset.pct < 0 && (
                      <>
                        <div style={{ height: 1, background: C.border, margin: '4px 0' }} />
                        <div style={{ fontSize: 10, color: C.ok, fontWeight: 700 }}>
                          Risparmio: {fmt(Math.abs(saving))}
                        </div>
                      </>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Plain-language summary ── */}
      <div style={{ background: `${summaryColor}12`, border: `1px solid ${summaryColor}40`, borderRadius: 14, padding: '20px 24px' }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <div style={{ width: 36, height: 36, background: `${summaryColor}22`, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 2 }}>
            {scenarioPct < 0 ? <Shield size={18} color={summaryColor} /> : <ArrowDown size={18} color={summaryColor} style={{ transform: 'rotate(180deg)' }} />}
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: summaryColor, marginBottom: 6 }}>
              📝 In parole semplici — scenario {scenarioPct > 0 ? '+' : ''}{scenarioPct}%
            </div>
            <div style={{ fontSize: 13, color: C.text, lineHeight: 1.7 }}>
              {summaryText}
            </div>
            {scenarioPct < 0 && hedgeCost > 0 && (
              <div style={{ fontSize: 12, color: C.textDim, marginTop: 8 }}>
                Pensa alla copertura come a una polizza assicurativa: costi <strong style={{ color: C.text }}>{fmt(hedgeCost)}</strong> al momento della stipula, ma se il prezzo crolla sei protetto.
              </div>
            )}
          </div>
        </div>
      </div>

    </div>
  );
};
