/**
 * Backtesting — pagina integrata con Esposizioni e Strategy Engine
 *
 * Flusso:
 *  1. Legge la primary exposure dallo store (stesso criterio di StrategyEngine.analyze)
 *  2. Mappa commodity → ticker CSV per caricare i prezzi storici reali
 *  3. Utente seleziona il periodo (presets + date pickers)
 *  4. Al click "Avvia": crea una historicalExposure con spotPrice = P₀ (CSV),
 *     lancia StrategyEngine.analyzeOne() per ottenere la strategia raccomandata
 *  5. Calcola il payoff di 3 scenari al rendimento reale osservato nel periodo:
 *       – No Hedge        (physical seller, piena esposizione)
 *       – Strategia Engine (raccomandata dal motore AI)
 *       – Long Call overlay (struttura permanente: physical + long call ATM)
 *  6. Mostra KPI cards · grafico prezzi · grafico payoff · tabella riepilogo
 *
 * Assunzione di business: il cliente è un VENDITORE fisico della commodity.
 *   pnlUnhedged(d) = d * notional   (d>0 bene, d<0 male)
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ComposedChart, AreaChart, Area, Line,
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Legend, Bar, BarChart,
} from 'recharts';
import {
  FlaskConical, ShieldCheck, DollarSign, TrendingDown, BarChart2,
  Info, Zap, AlertTriangle, ArrowRight, ChevronDown, RefreshCw,
} from 'lucide-react';

import { useExposureStore }  from '../../store/useExposureStore';
import { useClientStore }    from '../../store/useClientStore';
import { useStrategyStore }  from '../../store/useStrategyStore';
import { StrategyEngine }    from '../../services/StrategyEngine';
import { Exposure, EngineStrategyType } from '../../types';

// ─────────────────────────────────────────────────────────────────────────────
// 1. COSTANTI E MAPPING
// ─────────────────────────────────────────────────────────────────────────────

/** Volatilità annualizzata per categoria (speculare a StrategyEngine) */
const VOL_BY_CATEGORY: Record<string, number> = {
  ENERGY:      0.35,
  METALS:      0.22,
  AGRICULTURE: 0.28,
  DAIRY:       0.20, // proxy latte/foraggio
  FX:          0.10,
  RATES:       0.08,
};

interface CommodityMeta {
  ticker: string;
  label:  string;
  unit:   string;
  color:  string;
}

/** Mapping commodity name (italiano/inglese) + category → ticker CSV */
const COMMODITY_MAP: Array<{ keywords: string[]; category?: string; meta: CommodityMeta }> = [
  { keywords: ['petrolio','wti','crude','oil','cl'], meta: { ticker: 'CL', label: 'Petrolio WTI',   unit: '$/bbl',   color: '#ff8c00' } },
  { keywords: ['brent','bz'],                        meta: { ticker: 'BZ', label: 'Brent Crude',    unit: '$/bbl',   color: '#ffb020' } },
  { keywords: ['gas','naturale','ng','metano'],       meta: { ticker: 'NG', label: 'Gas Naturale',   unit: '$/mmBtu', color: '#4da6ff' } },
  { keywords: ['heating','gasolio','ho','riscaldamento'], meta: { ticker: 'HO', label: 'Heating Oil', unit: '$/gal',  color: '#e06000' } },
  { keywords: ['oro','gold','gc'],                   meta: { ticker: 'GC', label: 'Oro',             unit: '$/oz',    color: '#ffd700' } },
  { keywords: ['argento','silver','si'],             meta: { ticker: 'SI', label: 'Argento',         unit: '$/oz',    color: '#c0c0c0' } },
  { keywords: ['rame','copper','hg'],                meta: { ticker: 'HG', label: 'Rame',            unit: '$/lb',    color: '#b87333' } },
  { keywords: ['grano','frumento','wheat','zw','tenero','foraggero','orzo'], meta: { ticker: 'ZW', label: 'Frumento/Grano', unit: 'c/bu', color: '#d4a017' } },
  { keywords: ['mais','corn','zc','maize'],          meta: { ticker: 'ZC', label: 'Mais',            unit: 'c/bu',   color: '#f5c518' } },
  { keywords: ['soia','soybean','zs','colza','rapeseed'], meta: { ticker: 'ZS', label: 'Soia',       unit: 'c/bu',   color: '#6dbf67' } },
  { keywords: ['farina','meal','zm'],                meta: { ticker: 'ZM', label: 'Farina di Soia',  unit: '$/ton',   color: '#8bc34a' } },
  { keywords: ['cacao','cocoa','cc'],                meta: { ticker: 'CC', label: 'Cacao',            unit: '$/ton',   color: '#795548' } },
  { keywords: ['caffè','caffe','coffee','kc','robusta','arabica'], meta: { ticker: 'KC', label: 'Caffè', unit: 'c/lb', color: '#6d4c41' } },
  { keywords: ['cotone','cotton','ct'],              meta: { ticker: 'CT', label: 'Cotone',           unit: 'c/lb',   color: '#81d4fa' } },
  { keywords: ['zucchero','sugar','sb'],             meta: { ticker: 'SB', label: 'Zucchero',         unit: 'c/lb',   color: '#f06292' } },
  { keywords: ['latte','dairy','milk','formaggio','cheese'], category: 'DAIRY',
    meta: { ticker: 'ZS', label: 'Soia (proxy latte/foraggio)', unit: 'c/bu', color: '#6dbf67' } },
];

const DEFAULT_META: CommodityMeta = { ticker: 'CL', label: 'Commodity', unit: 'USD', color: '#a8ff00' };

function resolveCommodityMeta(commodity: string, category: string): CommodityMeta {
  const haystack = commodity.toLowerCase();
  for (const entry of COMMODITY_MAP) {
    if (entry.category && entry.category !== category) continue;
    if (entry.keywords.some((kw) => haystack.includes(kw))) return entry.meta;
  }
  // Fallback per categoria
  if (category === 'ENERGY')      return COMMODITY_MAP[0].meta;
  if (category === 'METALS')      return COMMODITY_MAP[4].meta;
  if (category === 'AGRICULTURE') return COMMODITY_MAP[8].meta;
  if (category === 'DAIRY')       return COMMODITY_MAP.find((e) => e.category === 'DAIRY')!.meta;
  return DEFAULT_META;
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. BSM PRICING
// ─────────────────────────────────────────────────────────────────────────────

function normCdf(x: number): number {
  const a = [0.319381530, -0.356563782, 1.781477937, -1.821255978, 1.330274429];
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
  let poly = 0; let tp = t;
  for (const c of a) { poly += c * tp; tp *= t; }
  const cdf = 1 - d * poly;
  return x >= 0 ? cdf : 1 - cdf;
}

function bsmPut(S: number, K: number, T: number, sigma: number, r = 0.035): number {
  if (T <= 0 || sigma <= 0 || S <= 0) return Math.max(0, K - S);
  const d1 = (Math.log(S / K) + (r + 0.5 * sigma ** 2) * T) / (sigma * Math.sqrt(T));
  const d2 = d1 - sigma * Math.sqrt(T);
  return K * Math.exp(-r * T) * normCdf(-d2) - S * normCdf(-d1);
}

function bsmCall(S: number, K: number, T: number, sigma: number, r = 0.035): number {
  if (T <= 0 || sigma <= 0 || S <= 0) return Math.max(0, S - K);
  const d1 = (Math.log(S / K) + (r + 0.5 * sigma ** 2) * T) / (sigma * Math.sqrt(T));
  const d2 = d1 - sigma * Math.sqrt(T);
  return S * normCdf(d1) - K * Math.exp(-r * T) * normCdf(d2);
}

function toYears(h: string): number {
  const m: Record<string, number> = { '1M': 1/12, '3M': 0.25, '6M': 0.5, '12M': 1.0, '24M': 2.0 };
  return m[h] ?? 0.5;
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. PAYOFF ENGINE (speculare a StrategyEngine, valutabile a qualsiasi d)
// ─────────────────────────────────────────────────────────────────────────────

type PayoffFn = (d: number) => number;

interface ScenarioPayoffs {
  noHedge:    PayoffFn;
  engineHedge: PayoffFn;
  longCall:   PayoffFn;
  engineName: string;
  engineCost: number;
  longCallCost: number;
}

function buildPayoffs(
  stratType: EngineStrategyType,
  stratName: string,
  exposure: Exposure,
  historicalSpot: number,
): ScenarioPayoffs {
  const qty      = exposure.quantity;
  const notional = historicalSpot * qty;
  const sigma    = VOL_BY_CATEGORY[exposure.category] ?? 0.25;
  const T        = toYears(exposure.horizon);

  // ── No Hedge (venditore fisico) ───────────────────────────────────────────
  const noHedge: PayoffFn = (d) => d * notional;

  // ── Strategia raccomandata dall'engine ────────────────────────────────────
  let engineHedge: PayoffFn;
  let engineCost = 0;

  switch (stratType) {
    case 'FUTURES': {
      const rolls    = Math.max(1, Math.ceil(T / 0.25));
      const rollCost = notional * 0.003 * rolls;
      engineCost     = rollCost;
      engineHedge    = (_d) => -rollCost;
      break;
    }
    case 'PROTECTIVE_PUT': {
      const K        = historicalSpot * 0.95;
      const premium  = bsmPut(historicalSpot, K, T, sigma);
      const totCost  = premium * qty;
      engineCost     = totCost;
      engineHedge    = (d) => {
        const spotPnl   = d * notional;
        const putPayoff = Math.max(K - historicalSpot * (1 + d), 0) * qty;
        return spotPnl + putPayoff - totCost;
      };
      break;
    }
    case 'COLLAR': {
      const K_put   = historicalSpot * 0.95;
      const K_call  = historicalSpot * 1.05;
      const putPrem = bsmPut(historicalSpot, K_put,  T, sigma);
      const callPrem= putPrem + historicalSpot - K_call * Math.exp(-0.035 * T);
      const netCost = Math.max(0, (putPrem - callPrem) * qty);
      engineCost    = netCost;
      engineHedge   = (d) => {
        const S_T       = historicalSpot * (1 + d);
        const spotPnl   = d * notional;
        const putPayoff = Math.max(K_put - S_T, 0) * qty;
        const callLoss  = Math.max(S_T - K_call, 0) * qty;
        return spotPnl + putPayoff - callLoss - netCost;
      };
      break;
    }
    case 'FORWARD_SWAP': {
      const spread  = notional * 0.002;
      engineCost    = spread;
      engineHedge   = (_d) => -spread;
      break;
    }
    case 'PARTIAL_HEDGE': {
      const rolls   = Math.max(1, Math.ceil(T / 0.25));
      const cost    = notional * 0.003 * rolls * 0.5;
      engineCost    = cost;
      engineHedge   = (d) => d * notional * 0.5 - cost;
      break;
    }
    default:
      engineHedge = (d) => d * notional;
  }

  // ── Long Call overlay (struttura permanente venditore) ────────────────────
  // Il venditore acquista una call ATM (K = S₀) come partecipazione all'upside.
  // Se il mercato scende: perde sul fisico + paga il premio.
  // Se il mercato sale: guadagna doppio (fisico + call) ma ha pagato il premio.
  const K_call_lc     = historicalSpot;           // ATM
  const callPremUnit  = bsmCall(historicalSpot, K_call_lc, T, sigma);
  const longCallCost  = callPremUnit * qty;
  const longCall: PayoffFn = (d) => {
    const physPnl    = d * notional;
    const callPayoff = Math.max(historicalSpot * (1 + d) - K_call_lc, 0) * qty;
    return physPnl + callPayoff - longCallCost;
  };

  return { noHedge, engineHedge, longCall, engineName: stratName, engineCost, longCallCost };
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. CSV LOADER
// ─────────────────────────────────────────────────────────────────────────────

interface CsvRow { date: string; close: number }

function parseCsv(text: string): CsvRow[] {
  const lines = text.trim().split('\n');
  const hdr   = lines[0].split(',');
  const di    = hdr.indexOf('date');
  const ci    = hdr.indexOf('close');
  return lines.slice(1)
    .map((l) => { const c = l.split(','); return { date: c[di], close: parseFloat(c[ci]) }; })
    .filter((r) => !isNaN(r.close) && r.date)
    .sort((a, b) => a.date.localeCompare(b.date));
}

function findClosest(rows: CsvRow[], date: string): CsvRow | null {
  if (!rows.length) return null;
  let best = rows[0];
  for (const r of rows) {
    if (r.date <= date) best = r;
    else break;
  }
  return best;
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. PERIOD PRESETS
// ─────────────────────────────────────────────────────────────────────────────

function isoToday(): string { return new Date().toISOString().slice(0, 10); }

function isoMinus(months: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() - months);
  return d.toISOString().slice(0, 10);
}

function isoYTD(): string {
  return `${new Date().getFullYear()}-01-01`;
}

const PRESETS = [
  { label: '1M',  start: () => isoMinus(1),   end: isoToday },
  { label: '3M',  start: () => isoMinus(3),   end: isoToday },
  { label: '6M',  start: () => isoMinus(6),   end: isoToday },
  { label: '12M', start: () => isoMinus(12),  end: isoToday },
  { label: 'YTD', start: isoYTD,              end: isoToday },
  { label: '3Y',  start: () => isoMinus(36),  end: isoToday },
  { label: '5Y',  start: () => isoMinus(60),  end: isoToday },
];

// ─────────────────────────────────────────────────────────────────────────────
// 6. UI COMPONENTS
// ─────────────────────────────────────────────────────────────────────────────

function fmt(n: number, decimals = 0): string {
  return n.toLocaleString('it-IT', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function fmtEur(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? '−' : '+';
  return `${n < 0 ? sign : n > 0 ? sign : ''}${abs.toLocaleString('it-IT', { maximumFractionDigits: 0 })}`;
}

const CustomTooltip = ({ active, payload, label, unit }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-default)', borderRadius: 8, padding: '10px 14px', fontSize: 12 }}>
      <div style={{ color: 'var(--text-muted)', marginBottom: 6, fontWeight: 600 }}>{label}</div>
      {payload.map((p: any) => (
        <div key={p.dataKey} style={{ color: p.color, marginBottom: 3 }}>
          {p.name}: <strong>{typeof p.value === 'number' ? p.value.toFixed(2) : p.value}{unit ? ` ${unit}` : ''}</strong>
        </div>
      ))}
    </div>
  );
};

const KpiCard: React.FC<{
  icon: React.ReactNode; label: string; value: string;
  sub?: string; color?: string; highlight?: boolean;
}> = ({ icon, label, value, sub, color = 'var(--text-primary)', highlight }) => (
  <div style={{
    background: highlight ? 'rgba(168,255,0,0.06)' : 'var(--bg-card)',
    border: `1px solid ${highlight ? 'rgba(168,255,0,0.25)' : 'var(--border-subtle)'}`,
    borderRadius: 10, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 6,
  }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      {icon}
      <span style={{ fontSize: 10, color: 'var(--text-muted)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>{label}</span>
    </div>
    <div style={{ fontSize: 22, fontWeight: 700, color, fontVariantNumeric: 'tabular-nums', lineHeight: 1.1 }}>{value}</div>
    {sub && <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.4 }}>{sub}</div>}
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// 7. MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────

export const Backtesting: React.FC = () => {
  // ── Store ────────────────────────────────────────────────────────────────
  const activeClientId   = useClientStore((s) => s.activeClientId);
  const getExposures     = useExposureStore((s) => s.getExposures);
  const activeStrategy   = useStrategyStore((s) => s.activeStrategy);

  const exposures = useMemo(() => getExposures(activeClientId), [getExposures, activeClientId]);

  // Primary exposure: stessa logica di StrategyEngine.analyze (notional massimo)
  const primaryExposure = useMemo<Exposure | null>(() => {
    if (!exposures.length) return null;
    return exposures.reduce((a, b) =>
      a.quantity * a.spotPrice >= b.quantity * b.spotPrice ? a : b
    );
  }, [exposures]);

  // Commodity metadata (ticker, label, unit, color) dall'exposure
  const commodityMeta = useMemo<CommodityMeta>(() => {
    if (!primaryExposure) return DEFAULT_META;
    return resolveCommodityMeta(primaryExposure.commodity, primaryExposure.category);
  }, [primaryExposure]);

  // ── Period state ─────────────────────────────────────────────────────────
  const [activePreset, setActivePreset] = useState<string>('12M');
  const [startDate, setStartDate]       = useState<string>(isoMinus(12));
  const [endDate, setEndDate]           = useState<string>(isoToday());

  const applyPreset = useCallback((p: typeof PRESETS[0]) => {
    setActivePreset(p.label);
    setStartDate(p.start());
    setEndDate(p.end());
    setRan(false);
  }, []);

  // ── CSV state ────────────────────────────────────────────────────────────
  const [csvRows,   setCsvRows]   = useState<CsvRow[]>([]);
  const [csvLoading, setCsvLoading] = useState(false);
  const [csvError,  setCsvError]  = useState<string | null>(null);

  useEffect(() => {
    if (!commodityMeta.ticker) return;
    setCsvLoading(true); setCsvError(null); setRan(false);
    fetch(`/data/${commodityMeta.ticker}.csv`)
      .then((r) => { if (!r.ok) throw new Error('CSV non trovato'); return r.text(); })
      .then((t) => setCsvRows(parseCsv(t)))
      .catch((e) => setCsvError(e.message))
      .finally(() => setCsvLoading(false));
  }, [commodityMeta.ticker]);

  // ── Backtest state ───────────────────────────────────────────────────────
  const [ran,           setRan]           = useState(false);
  const [engineResult,  setEngineResult]  = useState<ReturnType<typeof StrategyEngine.analyzeOne> | null>(null);
  const [payoffs,       setPayoffs]       = useState<ScenarioPayoffs | null>(null);
  const [actualReturn,  setActualReturn]  = useState<number | null>(null);
  const [p0,            setP0]            = useState<number | null>(null);
  const [pT,            setPT]            = useState<number | null>(null);

  const canRun = !csvLoading && csvRows.length > 0 && !!primaryExposure;

  const runBacktest = useCallback(() => {
    if (!primaryExposure || !csvRows.length) return;

    const rowStart = findClosest(csvRows, startDate);
    const rowEnd   = findClosest(csvRows, endDate);
    if (!rowStart || !rowEnd || rowStart.date === rowEnd.date) return;

    const historicalSpot = rowStart.close;
    const exitPrice      = rowEnd.close;
    const d              = (exitPrice - historicalSpot) / historicalSpot;

    // Crea exposure storica con il prezzo al giorno di ingresso
    const historicalExposure: Exposure = { ...primaryExposure, spotPrice: historicalSpot };

    // Lancia lo stesso motore usato in Strategy
    const result = StrategyEngine.analyzeOne(historicalExposure);

    const pf = buildPayoffs(
      result.recommended.type,
      result.recommended.name,
      historicalExposure,
      historicalSpot,
    );

    setEngineResult(result);
    setPayoffs(pf);
    setActualReturn(d);
    setP0(historicalSpot);
    setPT(exitPrice);
    setRan(true);
  }, [primaryExposure, csvRows, startDate, endDate]);

  // ── Dati grafico prezzi (filtrati al periodo) ─────────────────────────────
  const priceChartData = useMemo(() => {
    if (!csvRows.length) return [];
    const step = Math.max(1, Math.floor(
      csvRows.filter((r) => r.date >= startDate && r.date <= endDate).length / 200
    ));
    return csvRows
      .filter((r) => r.date >= startDate && r.date <= endDate)
      .filter((_, i) => i % step === 0)
      .map((r) => ({ date: r.date.slice(0, 7), prezzo: r.close }));
  }, [csvRows, startDate, endDate]);

  // ── Dati grafico "prezzo effettivo ricevuto" (durante il periodo) ─────────
  const effectivePriceData = useMemo(() => {
    if (!ran || !payoffs || !p0 || !primaryExposure) return [];
    const qty    = primaryExposure.quantity;
    const sigma  = VOL_BY_CATEGORY[primaryExposure.category] ?? 0.25;
    const T      = toYears(primaryExposure.horizon);
    const K_put  = p0 * 0.95;
    const putPrem = bsmPut(p0, K_put, T, sigma);
    const callPrem = bsmCall(p0, p0, T, sigma);

    return priceChartData.map(({ date, prezzo }) => {
      const d = (prezzo - p0) / p0;
      // Prezzo effettivo ricevuto = P₀ + P&L_per_unità
      const noH  = prezzo;
      // Futures: sempre P₀ (meno costi roll → approssimazione visiva)
      const futEffective = p0 * (1 - 0.003);
      // Protective Put: max(K, prezzo) - premio/unità
      const putEffective = Math.max(K_put, prezzo) - putPrem;
      // Long Call: prezzo + max(prezzo - P₀, 0) - premio/unità
      const lcEffective  = prezzo + Math.max(prezzo - p0, 0) - callPrem;

      // Mostriamo solo i due scenari chiave + mercato grezzo
      return {
        date,
        'Mercato (no hedge)': parseFloat(noH.toFixed(2)),
        [`${engineResult?.recommended.type === 'PROTECTIVE_PUT' ? 'Protective Put' :
            engineResult?.recommended.type === 'FUTURES' ? 'Futures Short' :
            engineResult?.recommended.name?.slice(0,20) ?? 'Hedge'} (engine)`]:
          engineResult?.recommended.type === 'FUTURES'   ? parseFloat(futEffective.toFixed(2)) :
          engineResult?.recommended.type === 'PROTECTIVE_PUT' ? parseFloat(putEffective.toFixed(2)) :
          parseFloat((p0 + payoffs.engineHedge(d) / qty).toFixed(2)),
        'Long Call overlay': parseFloat(lcEffective.toFixed(2)),
      };
    });
  }, [ran, payoffs, p0, primaryExposure, priceChartData, engineResult]);

  // ── Metriche finali ───────────────────────────────────────────────────────
  const metrics = useMemo(() => {
    if (!ran || !payoffs || actualReturn === null || !primaryExposure) return null;
    const d  = actualReturn;
    const pnlNoHedge = payoffs.noHedge(d);
    const pnlEngine  = payoffs.engineHedge(d);
    const pnlLC      = payoffs.longCall(d);
    const saving     = pnlEngine - pnlNoHedge;
    const savingLC   = pnlLC - pnlNoHedge;
    const notional   = (p0 ?? 0) * primaryExposure.quantity;
    const hedgeEffectiveness = notional > 0
      ? ((Math.abs(pnlEngine) < Math.abs(pnlNoHedge) ? 1 - Math.abs(pnlEngine) / Math.abs(pnlNoHedge) : 0) * 100)
      : 0;
    return { pnlNoHedge, pnlEngine, pnlLC, saving, savingLC, hedgeEffectiveness, notional };
  }, [ran, payoffs, actualReturn, primaryExposure, p0]);

  // ── Dati grafico confronto P&L ────────────────────────────────────────────
  const pnlBarData = useMemo(() => {
    if (!metrics) return [];
    return [
      { name: 'Senza Hedge',    pnl: parseFloat(metrics.pnlNoHedge.toFixed(0)), color: '#ff4d6d' },
      { name: payoffs?.engineName?.slice(0,18) ?? 'Strategia Engine', pnl: parseFloat(metrics.pnlEngine.toFixed(0)), color: '#a8ff00' },
      { name: 'Long Call overlay', pnl: parseFloat(metrics.pnlLC.toFixed(0)), color: '#4da6ff' },
    ];
  }, [metrics, payoffs]);

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="page" style={{ paddingBottom: 48 }}>

      {/* ── HEADER ── */}
      <div className="page-header" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <FlaskConical size={22} color="var(--accent)" />
          <div>
            <h1 className="page-title">Backtesting Storico</h1>
            <p className="page-subtitle">
              Analisi storica: cosa avrebbe ottenuto il cliente implementando la strategia raccomandata dal motore AI
            </p>
          </div>
        </div>
        {activeStrategy && (
          <div style={{ padding: '6px 12px', borderRadius: 20, fontSize: 11, fontWeight: 600,
            background: 'rgba(168,255,0,0.1)', border: '1px solid rgba(168,255,0,0.3)',
            color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Zap size={11} /> Strategia attiva: {activeStrategy.strategyName}
          </div>
        )}
      </div>

      {/* ── NESSUNA ESPOSIZIONE ── */}
      {!primaryExposure && (
        <div style={{ background: 'rgba(255,176,32,0.07)', border: '1px solid rgba(255,176,32,0.25)',
          borderRadius: 12, padding: '24px', marginBottom: 20,
          display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <AlertTriangle size={18} color="var(--warning)" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <div style={{ fontWeight: 600, color: 'var(--warning)', marginBottom: 4 }}>
              Nessuna esposizione configurata
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              Il backtesting usa automaticamente i dati inseriti nella pagina{' '}
              <strong style={{ color: 'var(--text-primary)' }}>Esposizioni</strong>.
              Aggiungi almeno una commodity per avviare l'analisi storica.
            </div>
          </div>
        </div>
      )}

      {/* ── ESPOSIZIONE RILEVATA (auto-selected) ── */}
      {primaryExposure && (
        <div style={{ background: 'rgba(168,255,0,0.05)', border: '1px solid rgba(168,255,0,0.2)',
          borderRadius: 10, padding: '12px 16px', marginBottom: 16,
          display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: commodityMeta.color }} />
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>
              {primaryExposure.commodity}
            </span>
          </div>
          <ArrowRight size={12} color="var(--text-muted)" />
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            Proxy CSV: <strong style={{ color: commodityMeta.color }}>{commodityMeta.ticker}</strong> ({commodityMeta.label})
          </span>
          <ArrowRight size={12} color="var(--text-muted)" />
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            Qtà: <strong style={{ color: 'var(--text-primary)' }}>{primaryExposure.quantity.toLocaleString('it-IT')} {primaryExposure.unit}</strong>
          </span>
          <ArrowRight size={12} color="var(--text-muted)" />
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            Spot attuale: <strong style={{ color: 'var(--text-primary)' }}>{primaryExposure.spotPrice.toFixed(2)} {primaryExposure.currency}</strong>
          </span>
          <span style={{ fontSize: 10, color: 'var(--text-muted)', marginLeft: 'auto' }}>
            ● Commodity e nozionale letti da Esposizioni
          </span>
        </div>
      )}

      {/* ── CONTROLLI PERIODO ── */}
      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)',
        borderRadius: 12, padding: '16px 20px', marginBottom: 20 }}>
        <div style={{ fontSize: 10, color: 'var(--text-muted)', letterSpacing: '0.06em', marginBottom: 10 }}>
          PERIODO DI ANALISI
        </div>
        <div style={{ display: 'flex', gap: 16, alignItems: 'flex-end', flexWrap: 'wrap' }}>

          {/* Presets */}
          <div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 6 }}>PRESET RAPIDI</div>
            <div style={{ display: 'flex', gap: 4 }}>
              {PRESETS.map((p) => (
                <button key={p.label}
                  onClick={() => applyPreset(p)}
                  style={{
                    padding: '7px 12px', borderRadius: 6, fontSize: 11, fontWeight: 600,
                    border: activePreset === p.label ? '1px solid var(--accent)' : '1px solid var(--border-default)',
                    background: activePreset === p.label ? 'rgba(168,255,0,0.12)' : 'var(--bg-surface)',
                    color: activePreset === p.label ? 'var(--accent)' : 'var(--text-muted)',
                    cursor: 'pointer', transition: 'all 0.15s',
                  }}>
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Date pickers */}
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
            <div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 6 }}>DATA INIZIO</div>
              <input type="date" value={startDate}
                onChange={(e) => { setStartDate(e.target.value); setActivePreset('custom'); setRan(false); }}
                style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-default)',
                  borderRadius: 7, padding: '7px 10px', color: 'var(--text-primary)', fontSize: 12 }} />
            </div>
            <div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 6 }}>DATA FINE</div>
              <input type="date" value={endDate}
                onChange={(e) => { setEndDate(e.target.value); setActivePreset('custom'); setRan(false); }}
                style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-default)',
                  borderRadius: 7, padding: '7px 10px', color: 'var(--text-primary)', fontSize: 12 }} />
            </div>
          </div>

          {/* RUN */}
          <button onClick={runBacktest} disabled={!canRun}
            style={{ padding: '9px 28px', borderRadius: 8, fontWeight: 700, fontSize: 13,
              background: canRun ? 'var(--accent)' : 'rgba(168,255,0,0.2)',
              color: canRun ? '#000' : 'var(--text-muted)', border: 'none',
              cursor: canRun ? 'pointer' : 'not-allowed',
              display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap',
              marginLeft: 'auto' }}>
            <FlaskConical size={14} />
            {csvLoading ? 'Caricamento...' : 'Avvia Backtest'}
          </button>
        </div>
      </div>

      {/* Errore CSV */}
      {csvError && (
        <div style={{ background: 'rgba(255,77,109,0.08)', border: '1px solid rgba(255,77,109,0.25)',
          borderRadius: 8, padding: '10px 16px', marginBottom: 16, fontSize: 12, color: 'var(--danger)' }}>
          Errore caricamento dati storici: {csvError}
        </div>
      )}

      {/* ── GRAFICO PREZZI STORICI ── */}
      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)',
        borderRadius: 12, padding: '20px', marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
              {commodityMeta.label} — Andamento Prezzi nel Periodo
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
              {priceChartData.length} osservazioni · {startDate} → {endDate}
              {p0 && pT && ran && (
                <span style={{ marginLeft: 12, color: actualReturn! >= 0 ? 'var(--live-green)' : 'var(--danger)', fontWeight: 600 }}>
                  {actualReturn! >= 0 ? '▲' : '▼'} {(actualReturn! * 100).toFixed(2)}% nel periodo
                </span>
              )}
            </div>
          </div>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{commodityMeta.unit}</span>
        </div>
        {priceChartData.length > 0 ? (
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={priceChartData} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="priceGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor={commodityMeta.color} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={commodityMeta.color} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                     interval={Math.floor(priceChartData.length / 7)} />
              <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} width={60} />
              <Tooltip content={<CustomTooltip unit={commodityMeta.unit} />} />
              {p0 && ran && <ReferenceLine y={p0} stroke="rgba(168,255,0,0.5)" strokeDasharray="4 4"
                label={{ value: `P₀ ${p0.toFixed(1)}`, fill: 'var(--accent)', fontSize: 10, position: 'right' }} />}
              <Area type="monotone" dataKey="prezzo" name="Prezzo" stroke={commodityMeta.color}
                    strokeWidth={1.5} fill="url(#priceGrad)" dot={false} activeDot={{ r: 3 }} />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: 'var(--text-muted)' }}>
            {csvLoading ? 'Caricamento dati storici...' : primaryExposure ? 'Seleziona un periodo e avvia il backtest' : 'Aggiungi un\'esposizione per iniziare'}
          </div>
        )}
      </div>

      {/* ── SCHERMATA WAITING ── */}
      {!ran && canRun && (
        <div style={{ background: 'var(--bg-card)', border: '1px dashed rgba(168,255,0,0.25)',
          borderRadius: 12, padding: '52px 40px', textAlign: 'center' }}>
          <FlaskConical size={44} color="rgba(168,255,0,0.25)" style={{ margin: '0 auto 14px' }} />
          <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>
            Pronto per il Backtest
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', maxWidth: 500, margin: '0 auto', lineHeight: 1.7 }}>
            Il motore userà la stessa logica della pagina <strong style={{ color: 'var(--text-primary)' }}>Strategy</strong> per determinare quale strategia sarebbe stata raccomandata all'inizio del periodo selezionato, poi confronterà il risultato economico con lo scenario senza copertura.
          </div>
          <div style={{ marginTop: 16, display: 'flex', gap: 20, justifyContent: 'center', fontSize: 11, color: 'var(--text-muted)' }}>
            <span>📌 Commodity: <strong style={{ color: commodityMeta.color }}>{primaryExposure?.commodity}</strong></span>
            <span>⏱ Periodo: <strong style={{ color: 'var(--text-primary)' }}>{startDate} → {endDate}</strong></span>
            <span>📊 Motore: <strong style={{ color: 'var(--accent)' }}>StrategyEngine AI</strong></span>
          </div>
        </div>
      )}

      {/* ── RISULTATI ── */}
      {ran && metrics && engineResult && payoffs && (
        <>
          {/* Strategia raccomandata dal motore */}
          <div style={{ background: 'rgba(168,255,0,0.05)', border: '1px solid rgba(168,255,0,0.2)',
            borderRadius: 10, padding: '12px 18px', marginBottom: 20,
            display: 'flex', alignItems: 'center', gap: 12 }}>
            <Zap size={14} color="var(--accent)" />
            <div style={{ fontSize: 12 }}>
              <span style={{ color: 'var(--text-muted)' }}>Strategia raccomandata dal motore AI all'inizio del periodo: </span>
              <strong style={{ color: 'var(--accent)' }}>{payoffs.engineName}</strong>
              <span style={{ color: 'var(--text-muted)', marginLeft: 8 }}>
                · Costo: {fmtEur(payoffs.engineCost)} ({primaryExposure ? ((payoffs.engineCost / ((p0 ?? 0) * primaryExposure.quantity)) * 100).toFixed(2) : 0}% del nozionale)
              </span>
            </div>
            <div style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-muted)' }}>
              Score: <strong style={{ color: 'var(--accent)' }}>{engineResult.recommended.compositeScore.toFixed(0)}/100</strong>
            </div>
          </div>

          {/* ── KPI CARDS ── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 20 }}>
            <KpiCard
              icon={<TrendingDown size={14} color="var(--danger)" />}
              label="Risultato Senza Hedge"
              value={`${fmtEur(metrics.pnlNoHedge)}`}
              sub={`Variazione netta: ${(actualReturn! * 100).toFixed(2)}% · nozionale ${fmtEur(metrics.notional)}`}
              color={metrics.pnlNoHedge >= 0 ? 'var(--live-green)' : 'var(--danger)'}
            />
            <KpiCard
              icon={<ShieldCheck size={14} color="var(--accent)" />}
              label={`Risultato Con Hedge`}
              value={`${fmtEur(metrics.pnlEngine)}`}
              sub={`${payoffs.engineName} · costo ${fmtEur(payoffs.engineCost)}`}
              color={metrics.pnlEngine >= 0 ? 'var(--live-green)' : metrics.pnlEngine > metrics.pnlNoHedge ? 'var(--warning)' : 'var(--danger)'}
              highlight
            />
            <KpiCard
              icon={<DollarSign size={14} color="var(--live-green)" />}
              label="Saving Hedge vs No Hedge"
              value={`${metrics.saving >= 0 ? '+' : ''}${fmtEur(metrics.saving)}`}
              sub={metrics.saving >= 0
                ? `Hedge avrebbe ridotto la perdita / aumentato il margine`
                : `In questo periodo il mercato era favorevole: hedge aveva un costo netto`}
              color={metrics.saving >= 0 ? 'var(--live-green)' : 'var(--warning)'}
            />
            <KpiCard
              icon={<BarChart2 size={14} color="var(--info)" />}
              label="Efficacia dell'Hedge"
              value={`${metrics.hedgeEffectiveness.toFixed(0)}%`}
              sub={`Riduzione del downside rispetto allo scenario non hedgiato`}
              color="var(--info)"
            />
          </div>

          {/* ── GRAFICO PREZZO EFFETTIVO RICEVUTO ── */}
          {effectivePriceData.length > 0 && (
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)',
              borderRadius: 12, padding: '20px', marginBottom: 20 }}>
              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                  📈 Prezzo Effettivo Ricevuto nel Periodo
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                  Quanto avrebbe incassato il venditore fisico per unità venduta, con e senza copertura
                </div>
              </div>
              <ResponsiveContainer width="100%" height={240}>
                <ComposedChart data={effectivePriceData} margin={{ top: 4, right: 20, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                         interval={Math.floor(effectivePriceData.length / 7)} />
                  <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} width={65} />
                  <Tooltip content={<CustomTooltip unit={commodityMeta.unit} />} />
                  <Legend wrapperStyle={{ fontSize: 10, paddingTop: 10 }} />
                  {p0 && <ReferenceLine y={p0} stroke="rgba(255,255,255,0.15)" strokeDasharray="4 4" />}
                  {Object.keys(effectivePriceData[0] ?? {}).filter((k) => k !== 'date').map((key, i) => {
                    const colors = ['var(--danger)', 'var(--accent)', 'var(--info)'];
                    const widths = [1.2, 2, 1.2];
                    return (
                      <Line key={key} type="monotone" dataKey={key} name={key}
                            stroke={colors[i] ?? '#fff'} strokeWidth={widths[i] ?? 1}
                            dot={false} activeDot={{ r: 3 }} />
                    );
                  })}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* ── GRAFICO CONFRONTO P&L ── */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)',
            borderRadius: 12, padding: '20px', marginBottom: 20 }}>
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                💰 Confronto Risultato Economico nel Periodo
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                P&L complessivo del venditore fisico nei 3 scenari (in unità di prezzo × quantità)
              </div>
            </div>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={pnlBarData} margin={{ top: 4, right: 20, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
                <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} width={80} />
                <Tooltip content={<CustomTooltip />} />
                <ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" />
                <Bar dataKey="pnl" name="P&L" radius={[4, 4, 0, 0]}
                     fill="var(--accent)"
                >
                  {pnlBarData.map((entry, i) => (
                    <rect key={i} fill={entry.pnl >= 0 ? 'var(--live-green)' : 'var(--danger)'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* ── TABELLA RIEPILOGATIVA ── */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)',
            borderRadius: 12, padding: '20px', marginBottom: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 14 }}>
              📋 Riepilogo Metriche del Periodo
            </div>
            <table className="data-table" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left' }}>METRICA</th>
                  <th style={{ textAlign: 'right' }}>SENZA HEDGE</th>
                  <th style={{ textAlign: 'right', color: 'var(--accent)' }}>{payoffs.engineName.toUpperCase().slice(0, 22)}</th>
                  <th style={{ textAlign: 'right', color: 'var(--info)' }}>LONG CALL OVERLAY</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { label: 'Prezzo ingresso (P₀)', u: p0?.toFixed(2) ?? '—', e: p0?.toFixed(2) ?? '—', lc: p0?.toFixed(2) ?? '—' },
                  { label: 'Prezzo uscita (P_T)',  u: pT?.toFixed(2) ?? '—', e: pT?.toFixed(2) ?? '—', lc: pT?.toFixed(2) ?? '—' },
                  { label: 'Rendimento reale',     u: `${(actualReturn! * 100).toFixed(2)}%`, e: `${(actualReturn! * 100).toFixed(2)}%`, lc: `${(actualReturn! * 100).toFixed(2)}%` },
                  { label: 'Costo hedge',          u: '—', e: fmtEur(payoffs.engineCost), lc: fmtEur(payoffs.longCallCost) },
                  { label: 'P&L netto venditore',  u: fmtEur(metrics.pnlNoHedge), e: fmtEur(metrics.pnlEngine), lc: fmtEur(metrics.pnlLC) },
                  { label: 'Saving vs no hedge',   u: '—', e: `${metrics.saving >= 0 ? '+' : ''}${fmtEur(metrics.saving)}`, lc: `${metrics.savingLC >= 0 ? '+' : ''}${fmtEur(metrics.savingLC)}` },
                  { label: 'Protezione downside',  u: '0%', e: `${engineResult.recommended.downsideProtection.toFixed(0)}%`, lc: 'n/a (amplifica upside)' },
                  { label: 'Upside retention',     u: '100%', e: `${engineResult.recommended.upsideRetention.toFixed(0)}%`, lc: 'Amplificato (2×)' },
                ].map(({ label, u, e, lc }) => (
                  <tr key={label}>
                    <td style={{ color: 'var(--text-muted)', fontSize: 11 }}>{label}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'monospace', fontSize: 12 }}>{u}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'monospace', fontSize: 12, color: 'var(--accent)' }}>{e}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'monospace', fontSize: 12, color: 'var(--info)' }}>{lc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ── SINTESI CLIENTE ── */}
          <div style={{ background: 'linear-gradient(135deg, rgba(168,255,0,0.06) 0%, rgba(77,166,255,0.04) 100%)',
            border: '1px solid rgba(168,255,0,0.2)', borderRadius: 12, padding: '20px 24px' }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)', marginBottom: 12,
              display: 'flex', alignItems: 'center', gap: 8 }}>
              <Zap size={14} /> Lettura Risultati per il Cliente
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.9 }}>
              Nel periodo <strong style={{ color: 'var(--text-primary)' }}>{startDate} → {endDate}</strong>,{' '}
              il prezzo di <strong style={{ color: commodityMeta.color }}>{primaryExposure?.commodity}</strong> è{' '}
              {actualReturn! >= 0 ? (
                <span style={{ color: 'var(--live-green)', fontWeight: 600 }}>salito del {(actualReturn! * 100).toFixed(2)}%</span>
              ) : (
                <span style={{ color: 'var(--danger)', fontWeight: 600 }}>sceso del {Math.abs(actualReturn! * 100).toFixed(2)}%</span>
              )}{' '}
              da <strong>{p0?.toFixed(2)}</strong> a <strong>{pT?.toFixed(2)} {commodityMeta.unit}</strong>.
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 16 }}>
              {[
                {
                  icon: actualReturn! < 0 ? '🛡️' : '⚠️',
                  title: metrics.saving >= 0 ? 'L\'hedge avrebbe protetto il margine' : 'Mercato favorevole: l\'hedge aveva un costo netto',
                  body: metrics.saving >= 0
                    ? `Implementando la strategia "${payoffs.engineName}", il cliente avrebbe ottenuto un risultato migliore di ${fmtEur(metrics.saving)} rispetto al non coprirsi.`
                    : `Il mercato si è mosso a favore del venditore fisico. La copertura ha avuto un costo netto di ${fmtEur(Math.abs(metrics.saving))} — ma avrebbe protetto in caso di ribasso.`,
                  color: metrics.saving >= 0 ? 'var(--live-green)' : 'var(--warning)',
                },
                {
                  icon: '📊',
                  title: 'Long Call overlay',
                  body: `La struttura Long Call permanente avrebbe prodotto un P&L di ${fmtEur(metrics.pnlLC)} (saving vs no hedge: ${metrics.savingLC >= 0 ? '+' : ''}${fmtEur(metrics.savingLC)}). Amplifica l'upside, non protegge il downside.`,
                  color: 'var(--info)',
                },
              ].map(({ icon, title, body, color }) => (
                <div key={title} style={{ background: 'rgba(0,0,0,0.2)', borderRadius: 8, padding: '12px 14px',
                  border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color, marginBottom: 6 }}>{icon} {title}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.6 }}>{body}</div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 14, padding: '10px 14px', background: 'rgba(77,166,255,0.06)',
              borderRadius: 7, border: '1px solid rgba(77,166,255,0.15)',
              display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <Info size={12} color="var(--info)" style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                Il motore ha usato lo stesso algoritmo della pagina <strong style={{ color: 'var(--text-primary)' }}>Strategy</strong> per determinare la strategia ottimale
                (score composito {engineResult.recommended.compositeScore.toFixed(0)}/100, pesi: downside 35% · costo 20% · liquidità 15% · upside 15% · semplicità 10% · basis 5%).
                L'analisi assume il cliente come <strong style={{ color: 'var(--text-primary)' }}>venditore fisico</strong> della commodity.
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
