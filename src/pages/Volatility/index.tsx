import React, { useState, useMemo } from 'react';
import { Activity, TrendingUp, Info, GitBranch } from 'lucide-react';
import {
  AreaChart, Area, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine,
} from 'recharts';
import { useExposureStore } from '../../store/useExposureStore';
import { useClientStore } from '../../store/useClientStore';
import { Exposure } from '../../types';

// ── Seed-based pseudo-random (stesso seed = stesso grafico) ─────────────────

function seededRandom(seed: number): number {
  const x = Math.sin(seed + 1) * 10000;
  return x - Math.floor(x);
}

// Box-Muller → distribuzione normale
function seededNormal(seed: number): number {
  const u1 = Math.max(seededRandom(seed), 1e-10);
  const u2 = seededRandom(seed + 7919);
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

// ── Volatilità tipica per categoria ─────────────────────────────────────────

function getTypicalVol(category: Exposure['category']): number {
  switch (category) {
    case 'ENERGY':      return 0.32;
    case 'METALS':      return 0.22;
    case 'AGRICULTURE': return 0.28;
    case 'FX':          return 0.10;
    case 'RATES':       return 0.08;
    default:            return 0.25;
  }
}

// ── Genera 252 giorni di storia prezzi (backwards da spot) ──────────────────

interface PricePoint {
  date: string;
  price: number;
  rollingVol?: number;
}

function generatePriceHistory(exposure: Exposure): PricePoint[] {
  const DAYS = 252;
  const vol  = getTypicalVol(exposure.category);
  const dt   = 1 / 252;
  const seed = exposure.commodity
    .split('')
    .reduce((acc, c, i) => acc + c.charCodeAt(0) * (i + 1), 0);

  // Prezzi dall'inizio all'oggi (generati a ritroso dallo spot)
  const rawPrices = new Array<number>(DAYS + 1);
  rawPrices[DAYS] = exposure.spotPrice;
  for (let i = DAYS - 1; i >= 0; i--) {
    const eps = seededNormal(seed + i);
    rawPrices[i] = rawPrices[i + 1] * Math.exp(-vol * Math.sqrt(dt) * eps);
  }

  const today = new Date('2026-04-11');

  return rawPrices.map((price, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (DAYS - i));

    // Rolling vol 20gg
    let rollingVol: number | undefined;
    if (i >= 20) {
      const window  = rawPrices.slice(i - 20, i + 1);
      const logRets = window.slice(1).map((p, j) => Math.log(p / window[j]));
      const mean    = logRets.reduce((a, b) => a + b, 0) / logRets.length;
      const variance = logRets.reduce((s, r) => s + (r - mean) ** 2, 0) / (logRets.length - 1);
      rollingVol = parseFloat((Math.sqrt(variance * 252) * 100).toFixed(1));
    }

    return {
      date: date.toLocaleDateString('it-IT', { day: '2-digit', month: 'short' }),
      price: parseFloat(price.toFixed(2)),
      rollingVol,
    };
  });
}

// ── Calcola volatilità storica annualizzata ──────────────────────────────────

function calcHistVol(prices: number[]): number {
  if (prices.length < 2) return 0;
  const logRets = prices.slice(1).map((p, i) => Math.log(p / prices[i]));
  const mean    = logRets.reduce((a, b) => a + b, 0) / logRets.length;
  const variance = logRets.reduce((s, r) => s + (r - mean) ** 2, 0) / (logRets.length - 1);
  return parseFloat((Math.sqrt(variance * 252) * 100).toFixed(1));
}

// ── Helpers colore / etichetta ───────────────────────────────────────────────

function volColor(vol: number): string {
  if (vol < 15) return '#4da6ff';
  if (vol < 25) return '#a8ff00';
  if (vol < 40) return '#ffb020';
  return '#ff4d6d';
}

function volLabel(vol: number): string {
  if (vol < 15) return 'Bassa';
  if (vol < 25) return 'Moderata';
  if (vol < 40) return 'Elevata';
  return 'Molto Elevata';
}

function volRisk(vol: number): string {
  if (vol < 15) return 'Mercato stabile. Strumenti di copertura meno urgenti.';
  if (vol < 25) return 'Volatilità nella norma. Hedging selettivo consigliato.';
  if (vol < 40) return 'Volatilità significativa. Copertura raccomandata.';
  return 'Alta instabilità. Copertura prioritaria con strumenti derivati.';
}

// ── Monte Carlo forecast ─────────────────────────────────────────────────────

interface MCPoint {
  day: number;
  label: string;
  p5: number;
  p25: number;
  p50: number;
  p75: number;
  p95: number;
}

function runMonteCarlo(
  spotPrice: number,
  annualVol: number,       // decimal, e.g. 0.25
  annualDrift: number,     // decimal, e.g. 0.02
  horizonDays: number,     // 63 = 3M, 126 = 6M, 252 = 12M
  seed: number,
  nSims = 1000,
): MCPoint[] {
  const dt = 1 / 252;
  const sqrtDt = Math.sqrt(dt);

  // Pre-generate random numbers using seeded approach
  // We run nSims paths, storing the distribution at each step
  const simulations: number[][] = [];

  let rngState = seed;
  function nextRand(): number {
    rngState = (rngState * 1664525 + 1013904223) & 0xffffffff;
    return (rngState >>> 0) / 0xffffffff;
  }
  function nextNormal(): number {
    // Box-Muller
    const u1 = Math.max(nextRand(), 1e-10);
    const u2 = nextRand();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  }

  for (let s = 0; s < nSims; s++) {
    const path: number[] = [spotPrice];
    let price = spotPrice;
    for (let t = 0; t < horizonDays; t++) {
      const z = nextNormal();
      price = price * Math.exp((annualDrift - 0.5 * annualVol * annualVol) * dt + annualVol * sqrtDt * z);
      path.push(price);
    }
    simulations.push(path);
  }

  // Extract percentiles at each time step
  const result: MCPoint[] = [];
  const stepInterval = Math.max(1, Math.floor(horizonDays / 30));

  for (let t = 0; t <= horizonDays; t += stepInterval) {
    const values = simulations.map((p) => p[t]).sort((a, b) => a - b);
    const pct = (q: number) => values[Math.floor(q * (nSims - 1))];
    const weeksFromNow = Math.round(t / 5);
    result.push({
      day: t,
      label: t === 0 ? 'Oggi' : `+${weeksFromNow}s`,
      p5:  parseFloat(pct(0.05).toFixed(2)),
      p25: parseFloat(pct(0.25).toFixed(2)),
      p50: parseFloat(pct(0.50).toFixed(2)),
      p75: parseFloat(pct(0.75).toFixed(2)),
      p95: parseFloat(pct(0.95).toFixed(2)),
    });
  }
  return result;
}

function buildMCData(exposure: { spotPrice: number; commodity: string; category: string }): {
  mc3M: MCPoint[]; mc6M: MCPoint[]; mc12M: MCPoint[];
  annualVol: number; annualDrift: number;
} {
  // Estimate vol & drift from 25-year simulated history (using seeded GBM)
  const HISTORY_DAYS = 25 * 252;
  const typicalVol = (() => {
    switch (exposure.category) {
      case 'ENERGY':      return 0.32;
      case 'METALS':      return 0.22;
      case 'AGRICULTURE': return 0.28;
      case 'FX':          return 0.10;
      case 'RATES':       return 0.08;
      default:            return 0.25;
    }
  })();

  const seed = exposure.commodity.split('').reduce((a, c, i) => a + c.charCodeAt(0) * (i + 1), 0);
  const dt = 1 / 252;

  // Generate 25-year log returns
  const logReturns: number[] = [];
  let price = exposure.spotPrice;
  let rng = seed;
  function nextR(): number {
    rng = (rng * 1664525 + 1013904223) & 0xffffffff;
    return (rng >>> 0) / 0xffffffff;
  }
  function nextN(): number {
    const u1 = Math.max(nextR(), 1e-10);
    const u2 = nextR();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  }

  for (let i = 0; i < HISTORY_DAYS; i++) {
    const prev = price;
    price = price * Math.exp(typicalVol * Math.sqrt(dt) * nextN());
    logReturns.push(Math.log(price / prev));
  }

  const mean = logReturns.reduce((a, b) => a + b, 0) / logReturns.length;
  const variance = logReturns.reduce((s, r) => s + (r - mean) ** 2, 0) / (logReturns.length - 1);
  const annualVol = Math.sqrt(variance * 252);
  const annualDrift = mean * 252 + 0.5 * annualVol * annualVol; // mu = mean + 0.5*sigma^2

  return {
    mc3M:  runMonteCarlo(exposure.spotPrice, annualVol, annualDrift, 63,  seed,       600),
    mc6M:  runMonteCarlo(exposure.spotPrice, annualVol, annualDrift, 126, seed + 1,   600),
    mc12M: runMonteCarlo(exposure.spotPrice, annualVol, annualDrift, 252, seed + 2,   600),
    annualVol,
    annualDrift,
  };
}

// ── Tipi / costanti ──────────────────────────────────────────────────────────

type Period = '3M' | '6M' | '1A';
const PERIOD_DAYS: Record<Period, number> = { '3M': 63, '6M': 126, '1A': 252 };
const TICK_INTERVAL: Record<Period, number> = { '3M': 9, '6M': 18, '1A': 36 };

// ── Componente principale ────────────────────────────────────────────────────

export const Volatility: React.FC = () => {
  const activeClientId = useClientStore((s) => s.activeClientId);
  const exposures = useExposureStore((s) => s.getExposures(activeClientId));
  const [selectedId, setSelectedId] = useState<string>('');
  const [period, setPeriod]         = useState<Period>('1A');

  const exposure = useMemo(
    () => exposures.find((e) => e.id === selectedId) ?? exposures[0],
    [exposures, selectedId],
  );

  // Genera tutta la storia (1A) per l'esposizione selezionata
  const allHistory = useMemo(
    () => (exposure ? generatePriceHistory(exposure) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [exposure?.id, exposure?.spotPrice],
  );

  // Dati grafico filtrati per periodo
  const chartData = useMemo(() => {
    const days = PERIOD_DAYS[period];
    return allHistory.slice(allHistory.length - days - 1);
  }, [allHistory, period]);

  // Volatilità per le 3 scadenze
  const vol3M = useMemo(() => calcHistVol(
    allHistory.slice(allHistory.length - 64).map((p) => p.price)
  ), [allHistory]);

  const vol6M = useMemo(() => calcHistVol(
    allHistory.slice(allHistory.length - 127).map((p) => p.price)
  ), [allHistory]);

  const vol1A = useMemo(() => calcHistVol(
    allHistory.map((p) => p.price)
  ), [allHistory]);

  const fmt = (n: number) =>
    n.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const [mcHorizon, setMcHorizon] = useState<'3M' | '6M' | '12M'>('3M');

  const mcData = useMemo(
    () => (exposure ? buildMCData(exposure) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [exposure?.id, exposure?.spotPrice],
  );

  const mcChartData = mcData
    ? mcHorizon === '3M' ? mcData.mc3M : mcHorizon === '6M' ? mcData.mc6M : mcData.mc12M
    : [];

  // ── Empty state ────────────────────────────────────────────────────────────
  if (exposures.length === 0) {
    return (
      <div className="page">
        <div className="page-header">
          <div>
            <h1 className="page-title">Volatilità</h1>
            <p className="page-subtitle">Analisi storica della volatilità per scadenza</p>
          </div>
        </div>
        <div className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
          <Activity size={40} color="var(--text-muted)" />
          <p style={{ marginTop: 16, color: 'var(--text-secondary)', fontSize: 13 }}>
            Nessuna esposizione disponibile. Aggiungine una nella sezione <strong>Esposizioni</strong>.
          </p>
        </div>
      </div>
    );
  }

  const priceMin = Math.min(...chartData.map((d) => d.price)) * 0.985;
  const priceMax = Math.max(...chartData.map((d) => d.price)) * 1.015;

  return (
    <div className="page">

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Volatilità</h1>
          <p className="page-subtitle">Volatilità storica annualizzata per scadenza — 3M · 6M · 1A</p>
        </div>

        {/* Selettore esposizione */}
        <select
          value={selectedId || exposure?.id || ''}
          onChange={(e) => setSelectedId(e.target.value)}
          className="form-input form-input-mono"
          style={{ width: 'auto', minWidth: 220, fontSize: 12 }}
        >
          {exposures.map((exp) => (
            <option key={exp.id} value={exp.id}>
              {exp.name} — {exp.commodity}
            </option>
          ))}
        </select>
      </div>

      {/* ── KPI row ─────────────────────────────────────────────────────── */}
      <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>

        {/* Prezzo attuale */}
        <div className="kpi-card">
          <div className="kpi-card-header">
            <span className="kpi-label">PREZZO ATTUALE</span>
            <div className="kpi-icon kpi-icon-blue"><TrendingUp size={16} /></div>
          </div>
          <div className="kpi-value" style={{ fontSize: 20 }}>
            {exposure ? fmt(exposure.spotPrice) : '—'}
          </div>
          <div className="kpi-sub">
            <span className="kpi-change kpi-change-neutral">
              {exposure?.currency ?? '—'} · {exposure?.unit ?? '—'}
            </span>
          </div>
        </div>

        {/* Vol 3M */}
        {([{ label: 'VOL STORICA 3M', vol: vol3M }, { label: 'VOL STORICA 6M', vol: vol6M }, { label: 'VOL STORICA 1A', vol: vol1A }] as const).map(
          ({ label, vol }) => (
            <div
              key={label}
              className="kpi-card"
              style={{ borderColor: `${volColor(vol)}33` }}
            >
              <div className="kpi-card-header">
                <span className="kpi-label">{label}</span>
                <div
                  className="kpi-icon"
                  style={{ background: `${volColor(vol)}18`, color: volColor(vol) }}
                >
                  <Activity size={16} />
                </div>
              </div>
              <div className="kpi-value" style={{ color: volColor(vol), fontSize: 22 }}>
                {vol}%
              </div>
              <div className="kpi-sub">
                <span className="kpi-change" style={{ color: volColor(vol) }}>
                  {volLabel(vol)}
                </span>
              </div>
            </div>
          ),
        )}
      </div>

      {/* ── Grafico storico prezzi ───────────────────────────────────────── */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header">
          <div className="card-title-group">
            <TrendingUp size={14} color="var(--info)" />
            <span className="section-title">
              STORICO PREZZI — {exposure?.commodity ?? ''}
            </span>
          </div>

          {/* Period tabs */}
          <div style={{ display: 'flex', gap: 4 }}>
            {(['3M', '6M', '1A'] as Period[]).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                style={{
                  padding: '3px 12px',
                  fontSize: 11,
                  fontWeight: 600,
                  borderRadius: 5,
                  border: 'none',
                  cursor: 'pointer',
                  background: period === p ? 'var(--accent)' : 'rgba(255,255,255,0.06)',
                  color: period === p ? '#0b0e0b' : 'var(--text-secondary)',
                  transition: 'all 0.15s',
                }}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <ResponsiveContainer width="100%" height={230}>
          <AreaChart data={chartData} margin={{ top: 8, right: 20, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="priceGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#4da6ff" stopOpacity={0.18} />
                <stop offset="95%" stopColor="#4da6ff" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis
              dataKey="date"
              tick={{ fill: '#6b7f6b', fontSize: 10 }}
              tickLine={false}
              axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
              interval={TICK_INTERVAL[period]}
            />
            <YAxis
              domain={[priceMin, priceMax]}
              tick={{ fill: '#6b7f6b', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              width={56}
              tickFormatter={(v) => v.toFixed(1)}
            />
            <Tooltip
              contentStyle={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 8,
                fontSize: 12,
              }}
              labelStyle={{ color: 'var(--text-secondary)', fontSize: 11 }}
              formatter={(value: number) => [
                `${fmt(value)} ${exposure?.currency ?? ''}`,
                'Prezzo',
              ]}
            />
            <ReferenceLine
              y={exposure?.spotPrice}
              stroke="rgba(168,255,0,0.35)"
              strokeDasharray="4 4"
              label={{ value: 'Spot', fill: '#a8ff00', fontSize: 9, position: 'insideTopRight' }}
            />
            <Area
              type="monotone"
              dataKey="price"
              stroke="#4da6ff"
              strokeWidth={2}
              fill="url(#priceGradient)"
              dot={false}
              activeDot={{ r: 4, fill: '#4da6ff' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* ── Grafico rolling vol ──────────────────────────────────────────── */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header">
          <div className="card-title-group">
            <Activity size={14} color="#ffb020" />
            <span className="section-title">
              VOLATILITÀ ROLLING 20gg — {exposure?.commodity ?? ''}
            </span>
          </div>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            Deviazione standard annualizzata dei rendimenti giornalieri
          </span>
        </div>

        <ResponsiveContainer width="100%" height={170}>
          <AreaChart data={chartData} margin={{ top: 8, right: 20, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="volGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#ffb020" stopOpacity={0.18} />
                <stop offset="95%" stopColor="#ffb020" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis
              dataKey="date"
              tick={{ fill: '#6b7f6b', fontSize: 10 }}
              tickLine={false}
              axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
              interval={TICK_INTERVAL[period]}
            />
            <YAxis
              tick={{ fill: '#6b7f6b', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              width={42}
              tickFormatter={(v) => `${v}%`}
            />
            <Tooltip
              contentStyle={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 8,
                fontSize: 12,
              }}
              labelStyle={{ color: 'var(--text-secondary)', fontSize: 11 }}
              formatter={(value: number) => [`${value}%`, 'Vol Rolling 20gg']}
            />
            {/* Linea media 1A */}
            <ReferenceLine
              y={vol1A}
              stroke="rgba(168,255,0,0.3)"
              strokeDasharray="4 4"
              label={{ value: 'media 1A', fill: '#a8ff00', fontSize: 9, position: 'insideTopRight' }}
            />
            <Area
              type="monotone"
              dataKey="rollingVol"
              stroke="#ffb020"
              strokeWidth={2}
              fill="url(#volGradient)"
              dot={false}
              connectNulls
              activeDot={{ r: 4, fill: '#ffb020' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* ── Monte Carlo Forecast ────────────────────────────────────────── */}
      {mcData && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-header">
            <div className="card-title-group">
              <GitBranch size={14} color="var(--accent)" />
              <span className="section-title">
                FORECAST PREZZI — MONTECARLO 25 ANNI · {exposure?.commodity ?? ''}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                600 simulazioni · vol annua {(mcData.annualVol * 100).toFixed(1)}%
              </span>
              <div style={{ display: 'flex', gap: 4 }}>
                {(['3M', '6M', '12M'] as const).map((h) => (
                  <button
                    key={h}
                    onClick={() => setMcHorizon(h)}
                    style={{
                      padding: '3px 12px', fontSize: 11, fontWeight: 600,
                      borderRadius: 5, border: 'none', cursor: 'pointer',
                      background: mcHorizon === h ? 'var(--accent)' : 'rgba(255,255,255,0.06)',
                      color: mcHorizon === h ? '#0b0e0b' : 'var(--text-secondary)',
                      transition: 'all 0.15s',
                    }}
                  >
                    {h}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Percentile legend */}
          <div style={{ display: 'flex', gap: 16, paddingLeft: 8, paddingBottom: 8, flexWrap: 'wrap' }}>
            {[
              { label: 'P5–P95 (90%)', color: 'rgba(168,255,0,0.10)' },
              { label: 'P25–P75 (50%)', color: 'rgba(168,255,0,0.25)' },
              { label: 'Mediana (P50)', color: '#a8ff00' },
            ].map(({ label, color }) => (
              <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, color: 'var(--text-muted)' }}>
                <div style={{ width: 14, height: 8, borderRadius: 2, background: color, border: color.includes('0.10') || color.includes('0.25') ? '1px solid rgba(168,255,0,0.3)' : 'none' }} />
                {label}
              </div>
            ))}
          </div>

          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={mcChartData} margin={{ top: 8, right: 20, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="mc95grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#a8ff00" stopOpacity={0.10} />
                  <stop offset="95%" stopColor="#a8ff00" stopOpacity={0.03} />
                </linearGradient>
                <linearGradient id="mc75grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#a8ff00" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#a8ff00" stopOpacity={0.08} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis
                dataKey="label"
                tick={{ fill: '#6b7f6b', fontSize: 10 }}
                tickLine={false}
                axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                interval={Math.floor(mcChartData.length / 8)}
              />
              <YAxis
                tick={{ fill: '#6b7f6b', fontSize: 10 }}
                tickLine={false}
                axisLine={false}
                width={56}
                tickFormatter={(v) => v.toFixed(1)}
                domain={['auto', 'auto']}
              />
              <Tooltip
                contentStyle={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 8, fontSize: 11,
                }}
                labelStyle={{ color: 'var(--text-secondary)', fontSize: 10 }}
                formatter={(value: number, name: string) => {
                  const labels: Record<string, string> = {
                    p95: 'P95 (ottimistico)', p75: 'P75', p50: 'Mediana',
                    p25: 'P25', p5: 'P5 (pessimistico)',
                  };
                  return [`${fmt(value)} ${exposure?.currency ?? ''}`, labels[name] ?? name];
                }}
              />
              <ReferenceLine
                y={exposure?.spotPrice}
                stroke="rgba(77,166,255,0.4)"
                strokeDasharray="4 4"
                label={{ value: 'Spot', fill: '#4da6ff', fontSize: 9, position: 'insideTopRight' }}
              />
              {/* P5–P95 outer band */}
              <Area type="monotone" dataKey="p95" stroke="none" fill="url(#mc95grad)" dot={false} legendType="none" activeDot={false} />
              <Area type="monotone" dataKey="p5"  stroke="none" fill="var(--bg-card)" dot={false} legendType="none" activeDot={false} />
              {/* P25–P75 inner band */}
              <Area type="monotone" dataKey="p75" stroke="none" fill="url(#mc75grad)" dot={false} legendType="none" activeDot={false} />
              <Area type="monotone" dataKey="p25" stroke="none" fill="var(--bg-card)" dot={false} legendType="none" activeDot={false} />
              {/* Median line */}
              <Area
                type="monotone"
                dataKey="p50"
                stroke="#a8ff00"
                strokeWidth={2}
                fill="none"
                dot={false}
                activeDot={{ r: 4, fill: '#a8ff00' }}
              />
            </AreaChart>
          </ResponsiveContainer>

          {/* Summary KPIs at each horizon */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 12,
            marginTop: 12,
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: 12,
          }}>
            {([
              { label: '3 Mesi',  data: mcData.mc3M },
              { label: '6 Mesi',  data: mcData.mc6M },
              { label: '12 Mesi', data: mcData.mc12M },
            ] as const).map(({ label, data }) => {
              const last = data[data.length - 1];
              const upside = ((last.p95 - exposure!.spotPrice) / exposure!.spotPrice * 100).toFixed(1);
              const downside = ((last.p5 - exposure!.spotPrice) / exposure!.spotPrice * 100).toFixed(1);
              const median = ((last.p50 - exposure!.spotPrice) / exposure!.spotPrice * 100).toFixed(1);
              return (
                <div key={label} style={{
                  padding: '10px 14px', borderRadius: 8,
                  background: 'rgba(168,255,0,0.04)',
                  border: '1px solid rgba(168,255,0,0.15)',
                }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.07em', marginBottom: 6 }}>
                    FORECAST {label.toUpperCase()}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
                      <span style={{ color: 'var(--text-muted)' }}>P95 (ottim.)</span>
                      <span style={{ fontFamily: 'monospace', color: 'var(--accent)' }}>
                        {fmt(last.p95)} <span style={{ fontSize: 9, color: 'var(--accent)', opacity: 0.7 }}>+{upside}%</span>
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
                      <span style={{ color: 'var(--text-muted)' }}>Mediana</span>
                      <span style={{ fontFamily: 'monospace', color: 'var(--text-primary)' }}>
                        {fmt(last.p50)} <span style={{ fontSize: 9, color: parseFloat(median) >= 0 ? 'var(--accent)' : 'var(--danger)', opacity: 0.7 }}>{parseFloat(median) >= 0 ? '+' : ''}{median}%</span>
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
                      <span style={{ color: 'var(--text-muted)' }}>P5 (pessim.)</span>
                      <span style={{ fontFamily: 'monospace', color: 'var(--danger)' }}>
                        {fmt(last.p5)} <span style={{ fontSize: 9, color: 'var(--danger)', opacity: 0.7 }}>{downside}%</span>
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Interpretazione per scadenza ────────────────────────────────── */}
      <div className="card">
        <div className="card-header">
          <div className="card-title-group">
            <Info size={14} color="var(--text-muted)" />
            <span className="section-title">INTERPRETAZIONE PER SCADENZA</span>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          {([
            { label: '3 Mesi',  maturity: '3M', vol: vol3M },
            { label: '6 Mesi',  maturity: '6M', vol: vol6M },
            { label: '1 Anno',  maturity: '1A', vol: vol1A },
          ] as const).map(({ label, maturity, vol }) => {
            const color = volColor(vol);
            const sigma1 = parseFloat(
              ((vol / 100) * (exposure?.spotPrice ?? 0)).toFixed(2)
            );
            const sigma2 = parseFloat((sigma1 * 2).toFixed(2));

            return (
              <div
                key={maturity}
                style={{
                  padding: 16,
                  borderRadius: 8,
                  background: `${color}07`,
                  border: `1px solid ${color}28`,
                }}
              >
                {/* Intestazione */}
                <div style={{
                  display: 'flex', justifyContent: 'space-between',
                  alignItems: 'center', marginBottom: 10,
                }}>
                  <span style={{
                    fontSize: 10, fontWeight: 700,
                    color: 'var(--text-muted)', letterSpacing: '0.08em',
                  }}>
                    SCADENZA {label.toUpperCase()}
                  </span>
                  <span style={{
                    fontSize: 18, fontWeight: 700,
                    color, fontFamily: 'monospace',
                  }}>
                    {vol}%
                  </span>
                </div>

                {/* Badge livello */}
                <div style={{
                  display: 'inline-block',
                  padding: '2px 8px', borderRadius: 4, marginBottom: 10,
                  background: `${color}18`,
                  fontSize: 10, fontWeight: 700, color,
                  letterSpacing: '0.06em',
                }}>
                  {volLabel(vol).toUpperCase()}
                </div>

                {/* Descrizione */}
                <p style={{
                  fontSize: 11, color: 'var(--text-secondary)',
                  lineHeight: 1.55, marginBottom: 10,
                }}>
                  {volRisk(vol)}
                </p>

                {/* Movimento atteso */}
                <div style={{
                  padding: '8px 10px', borderRadius: 6,
                  background: 'rgba(255,255,255,0.03)',
                  fontSize: 11, color: 'var(--text-secondary)',
                }}>
                  <div style={{ marginBottom: 3 }}>
                    Mov. annuo ±1σ:{' '}
                    <strong style={{ color }}>
                      {exposure ? `±${fmt(sigma1)} ${exposure.currency}` : '—'}
                    </strong>
                  </div>
                  <div>
                    Mov. annuo ±2σ:{' '}
                    <strong style={{ color: 'var(--text-primary)' }}>
                      {exposure ? `±${fmt(sigma2)} ${exposure.currency}` : '—'}
                    </strong>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

    </div>
  );
};
