import React, { useState, useEffect, useCallback } from 'react';
import {
  Activity, TrendingUp, TrendingDown, AlertTriangle,
  Shield, DollarSign, RefreshCw, ArrowUpRight, ArrowDownRight,
  BarChart2, Zap, Circle,
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine,
} from 'recharts';
import { useClientStore }   from '../../store/useClientStore';
import { useExposureStore } from '../../store/useExposureStore';
import { useStrategyStore } from '../../store/useStrategyStore';
import { useBalanceStore }  from '../../store/useBalanceStore';
import { Exposure }         from '../../types';

// ── Helpers ────────────────────────────────────────────────────────────────────

function fmt(n: number): string {
  return n.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
}
function fmtPct(n: number): string {
  return `${n >= 0 ? '+' : ''}${n.toFixed(1)}%`;
}

// Parametric VaR (normal dist, 1-day)
function varParametric(exposure: Exposure, confidenceZ: number): number {
  // Rough daily vol by category
  const dailyVol: Record<string, number> = {
    ENERGY: 0.02, METALS: 0.015, AGRICULTURE: 0.018, DAIRY: 0.012, FX: 0.007, RATES: 0.005,
  };
  const sigma = dailyVol[exposure.category] ?? 0.015;
  const notional = exposure.spotPrice * exposure.quantity;
  return notional * sigma * confidenceZ;
}

// Simulate intraday price evolution (random walk seeded from exposure id)
function simulatePriceSeries(exposure: Exposure, points: number): { time: string; price: number; pnl: number }[] {
  const seed = exposure.id.charCodeAt(0) + exposure.id.charCodeAt(1);
  let price = exposure.spotPrice;
  const sigma = 0.003;
  const series = [];
  const now = new Date();

  for (let i = points; i >= 0; i--) {
    const t = new Date(now.getTime() - i * 5 * 60 * 1000); // 5-min intervals
    const hour = t.getHours().toString().padStart(2, '0');
    const min  = t.getMinutes().toString().padStart(2, '0');
    const rand = Math.sin(seed * i * 17.3) * 0.5 + Math.cos(seed * i * 7.1) * 0.3;
    price = price * (1 + rand * sigma);
    const pnl = (price - exposure.spotPrice) * exposure.quantity;
    series.push({ time: `${hour}:${min}`, price: parseFloat(price.toFixed(2)), pnl: parseFloat(pnl.toFixed(0)) });
  }
  return series;
}

// ── Sub-components ────────────────────────────────────────────────────────────

interface KpiCardProps {
  label: string;
  value: string;
  sub?: string;
  color?: string;
  icon: React.ReactNode;
  trend?: 'up' | 'down' | 'neutral';
}

const KpiCard: React.FC<KpiCardProps> = ({ label, value, sub, color = '#a8ff00', icon, trend }) => (
  <div style={{
    background: '#111811', border: '1px solid #1e2a1e', borderRadius: 10,
    padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 6,
  }}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <span style={{ fontSize: 11, color: '#718270', fontWeight: 500, letterSpacing: 0.5, textTransform: 'uppercase' }}>
        {label}
      </span>
      <span style={{ color }}>{icon}</span>
    </div>
    <div style={{ fontSize: 22, fontWeight: 700, color }}>
      {value}
    </div>
    {sub && (
      <div style={{ fontSize: 11, color: trend === 'up' ? '#a8ff00' : trend === 'down' ? '#ff4d6d' : '#718270' }}>
        {trend === 'up' && <ArrowUpRight size={11} style={{ display: 'inline', marginRight: 2 }} />}
        {trend === 'down' && <ArrowDownRight size={11} style={{ display: 'inline', marginRight: 2 }} />}
        {sub}
      </div>
    )}
  </div>
);

// ── Exposure monitor card ─────────────────────────────────────────────────────

const ExposureMonitorCard: React.FC<{
  exposure: Exposure;
  hasStrategy: boolean;
}> = ({ exposure, hasStrategy }) => {
  const series = simulatePriceSeries(exposure, 24);
  const latestPrice = series[series.length - 1]?.price ?? exposure.spotPrice;
  const priceChg = ((latestPrice - exposure.spotPrice) / exposure.spotPrice) * 100;
  const pnlUnhedged = (latestPrice - exposure.spotPrice) * exposure.quantity;
  const var95 = varParametric(exposure, 1.645);
  const var99 = varParametric(exposure, 2.326);
  const isPositive = pnlUnhedged >= 0;

  const CATEGORY_COLOR: Record<string, string> = {
    ENERGY: '#ffb020', METALS: '#4da6ff', AGRICULTURE: '#a8ff00',
    DAIRY: '#c084fc', FX: '#f97316', RATES: '#22d3ee',
  };
  const catColor = CATEGORY_COLOR[exposure.category] ?? '#a8ff00';

  return (
    <div style={{
      background: '#0d120d', border: '1px solid #1e2a1e',
      borderRadius: 12, overflow: 'hidden',
    }}>
      {/* Header */}
      <div style={{
        padding: '14px 18px', borderBottom: '1px solid #1e2a1e',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: catColor }} />
          <span style={{ fontWeight: 700, color: '#e8f5e9', fontSize: 14 }}>{exposure.commodity}</span>
          <span style={{
            fontSize: 10, fontWeight: 600, color: catColor,
            background: `${catColor}22`, borderRadius: 4, padding: '2px 6px',
          }}>{exposure.category}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {hasStrategy
            ? <span style={{ fontSize: 10, color: '#a8ff00', fontWeight: 600 }}>🛡 Hedgiato</span>
            : <span style={{ fontSize: 10, color: '#ffb020', fontWeight: 600 }}>⚠ Scoperto</span>
          }
        </div>
      </div>

      {/* Body */}
      <div style={{ padding: '14px 18px' }}>
        {/* Price row */}
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 12 }}>
          <span style={{ fontSize: 24, fontWeight: 700, color: '#e8f5e9' }}>
            {latestPrice.toFixed(2)} {exposure.currency}
          </span>
          <span style={{ fontSize: 13, fontWeight: 600, color: isPositive ? '#a8ff00' : '#ff4d6d' }}>
            {isPositive ? '+' : ''}{priceChg.toFixed(2)}%
          </span>
          <span style={{ fontSize: 11, color: '#718270' }}>vs. spot ingresso</span>
        </div>

        {/* Sparkline */}
        <div style={{ height: 60, marginBottom: 12 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={series}>
              <Line
                type="monotone" dataKey="price"
                stroke={isPositive ? '#a8ff00' : '#ff4d6d'}
                dot={false} strokeWidth={1.5}
              />
              <ReferenceLine y={exposure.spotPrice} stroke="#718270" strokeDasharray="3 3" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* KPI grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {[
            { label: 'P&L corrente',   value: fmt(pnlUnhedged),         color: isPositive ? '#a8ff00' : '#ff4d6d' },
            { label: 'Notional',       value: fmt(exposure.spotPrice * exposure.quantity), color: '#4da6ff' },
            { label: 'VaR 95% (1d)',   value: fmt(-var95),              color: '#ffb020' },
            { label: 'VaR 99% (1d)',   value: fmt(-var99),              color: '#ff4d6d' },
          ].map(({ label, value, color }) => (
            <div key={label} style={{ background: '#111811', borderRadius: 8, padding: '8px 12px' }}>
              <div style={{ fontSize: 10, color: '#718270', marginBottom: 3 }}>{label}</div>
              <div style={{ fontSize: 13, fontWeight: 700, color }}>{value}</div>
            </div>
          ))}
        </div>

        {/* Horizon + qty */}
        <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
          <span style={{ fontSize: 11, color: '#718270' }}>Qty: {exposure.quantity} {exposure.unit}</span>
          <span style={{ color: '#2a3a2a' }}>·</span>
          <span style={{ fontSize: 11, color: '#718270' }}>Orizzonte: {exposure.horizon}</span>
          <span style={{ color: '#2a3a2a' }}>·</span>
          <span style={{ fontSize: 11, color: '#718270' }}>Hedge: {exposure.hedgeRatio}%</span>
        </div>
      </div>
    </div>
  );
};

// ── Main ──────────────────────────────────────────────────────────────────────

export const Monitoring: React.FC = () => {
  const activeClientId = useClientStore((s) => s.activeClientId);
  const exposures      = useExposureStore((s) => s.getExposures(activeClientId));
  const activeStrategy = useStrategyStore((s) => s.activeStrategy);
  const balanceEntry   = useBalanceStore((s) => s.getClientBalance(activeClientId));
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => { setRefreshing(false); setLastUpdate(new Date()); }, 800);
  }, []);

  // Auto-refresh every 60s
  useEffect(() => {
    const id = setInterval(refresh, 60_000);
    return () => clearInterval(id);
  }, [refresh]);

  // ── Aggregate KPIs ────────────────────────────────────────────────────────

  const totalNotional = exposures.reduce((s, e) => s + e.spotPrice * e.quantity, 0);
  const totalVar95    = exposures.reduce((s, e) => s + varParametric(e, 1.645), 0);
  const totalVar99    = exposures.reduce((s, e) => s + varParametric(e, 2.326), 0);
  const hedgedCount   = activeStrategy ? 1 : 0;
  const unhedgedCount = Math.max(0, exposures.length - hedgedCount);

  const varPctOfEbitda = balanceEntry.balance.ebitda > 0
    ? ((totalVar99 / balanceEntry.balance.ebitda) * 100).toFixed(1)
    : null;

  // Aggregate P&L (simulated)
  const aggregatePnl = exposures.reduce((s, e) => {
    const series = simulatePriceSeries(e, 24);
    const last = series[series.length - 1]?.price ?? e.spotPrice;
    return s + (last - e.spotPrice) * e.quantity;
  }, 0);

  if (exposures.length === 0) {
    return (
      <div style={{ padding: 40, textAlign: 'center' }}>
        <Activity size={48} color="#1e2a1e" style={{ marginBottom: 16 }} />
        <div style={{ fontSize: 18, fontWeight: 600, color: '#718270', marginBottom: 8 }}>
          Nessuna esposizione da monitorare
        </div>
        <div style={{ fontSize: 13, color: '#4a5a4a' }}>
          Aggiungi almeno un'esposizione nella sezione "Esposizioni" per attivare il monitoring.
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '24px', maxWidth: 1200, margin: '0 auto' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <Activity size={22} color="#a8ff00" />
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: '#e8f5e9' }}>Monitoring</h1>
            {/* Live indicator */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: 4 }}>
              <Circle size={7} color="#a8ff00" fill="#a8ff00" style={{ animation: 'pulse 2s infinite' }} />
              <span style={{ fontSize: 10, color: '#a8ff00', fontWeight: 600 }}>LIVE</span>
            </div>
          </div>
          <p style={{ margin: 0, fontSize: 12, color: '#718270' }}>
            Aggiornato: {lastUpdate.toLocaleTimeString('it-IT')} · Prezzi simulati (integrazione market data in sviluppo)
          </p>
        </div>
        <button
          onClick={refresh}
          style={{
            display: 'flex', alignItems: 'center', gap: 6,
            background: '#1e2a1e', border: '1px solid #2a3a2a',
            borderRadius: 8, padding: '8px 14px',
            color: '#a8ff00', fontSize: 12, fontWeight: 600, cursor: 'pointer',
          }}
        >
          <RefreshCw size={13} style={{ animation: refreshing ? 'spin 0.6s linear infinite' : 'none' }} />
          Aggiorna
        </button>
      </div>

      {/* KPI row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 24 }}>
        <KpiCard
          label="P&L Aggregato"
          value={fmt(aggregatePnl)}
          sub={fmtPct((aggregatePnl / (totalNotional || 1)) * 100) + ' su notional'}
          color={aggregatePnl >= 0 ? '#a8ff00' : '#ff4d6d'}
          icon={aggregatePnl >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
          trend={aggregatePnl >= 0 ? 'up' : 'down'}
        />
        <KpiCard
          label="Notional Totale"
          value={fmt(totalNotional)}
          sub={`${exposures.length} esposizioni attive`}
          color="#4da6ff"
          icon={<DollarSign size={16} />}
        />
        <KpiCard
          label="VaR 99% (1 giorno)"
          value={fmt(-totalVar99)}
          sub={varPctOfEbitda ? `${varPctOfEbitda}% dell'EBITDA` : 'Inserire EBITDA per %'}
          color={totalVar99 > (balanceEntry.balance.ebitda * 0.05) ? '#ff4d6d' : '#ffb020'}
          icon={<Shield size={16} />}
          trend="down"
        />
        <KpiCard
          label="Copertura"
          value={`${hedgedCount}/${exposures.length}`}
          sub={unhedgedCount > 0 ? `${unhedgedCount} espos. scoperte` : 'Tutto coperto'}
          color={unhedgedCount === 0 ? '#a8ff00' : '#ffb020'}
          icon={<Zap size={16} />}
          trend={unhedgedCount === 0 ? 'up' : 'neutral'}
        />
      </div>

      {/* VaR breakdown */}
      <div style={{
        background: '#0d120d', border: '1px solid #1e2a1e',
        borderRadius: 12, padding: '18px 22px', marginBottom: 20,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <BarChart2 size={15} color="#a8ff00" />
          <span style={{ fontWeight: 600, color: '#e8f5e9', fontSize: 14 }}>Risk Summary</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
          {[
            { label: 'VaR 95% (1d)',  value: fmt(-totalVar95), color: '#ffb020', pct: varPctOfEbitda ? `${((totalVar95 / balanceEntry.balance.ebitda) * 100).toFixed(1)}% EBITDA` : null },
            { label: 'VaR 99% (1d)',  value: fmt(-totalVar99), color: '#ff4d6d', pct: varPctOfEbitda },
            { label: 'VaR 99% (10d)', value: fmt(-totalVar99 * Math.sqrt(10)), color: '#c084fc', pct: null },
          ].map(({ label, value, color, pct }) => (
            <div key={label}>
              <div style={{ fontSize: 11, color: '#718270', marginBottom: 4 }}>{label}</div>
              <div style={{ fontSize: 18, fontWeight: 700, color }}>{value}</div>
              {pct && <div style={{ fontSize: 11, color: '#718270', marginTop: 2 }}>{pct}</div>}
            </div>
          ))}
        </div>

        {/* VaR / EBITDA limit bar */}
        {balanceEntry.balance.ebitda > 0 && (
          <div style={{ marginTop: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
              <span style={{ fontSize: 11, color: '#718270' }}>VaR 99% / EBITDA (limite raccomandato: 5%)</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: parseFloat(varPctOfEbitda ?? '0') > 5 ? '#ff4d6d' : '#a8ff00' }}>
                {varPctOfEbitda}%
              </span>
            </div>
            <div style={{ height: 5, background: '#1e2a1e', borderRadius: 3, overflow: 'hidden', position: 'relative' }}>
              <div style={{
                height: '100%',
                width: `${Math.min(parseFloat(varPctOfEbitda ?? '0') * 5, 100)}%`,
                background: parseFloat(varPctOfEbitda ?? '0') > 5 ? '#ff4d6d' : '#a8ff00',
                borderRadius: 3, transition: 'width 0.3s',
              }} />
              {/* 5% mark */}
              <div style={{
                position: 'absolute', left: '25%', top: 0, bottom: 0,
                width: 1, background: '#ffb020',
              }} />
            </div>
            {parseFloat(varPctOfEbitda ?? '0') > 5 && (
              <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
                <AlertTriangle size={11} color="#ff4d6d" />
                <span style={{ fontSize: 11, color: '#ff4d6d' }}>
                  VaR supera il 5% dell'EBITDA — valuta una copertura aggiuntiva
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Exposure cards grid */}
      <div style={{ marginBottom: 12 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: '#718270' }}>
          Esposizioni ({exposures.length})
        </span>
      </div>
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
        gap: 16,
      }}>
        {exposures.map(exp => (
          <ExposureMonitorCard
            key={exp.id}
            exposure={exp}
            hasStrategy={activeStrategy?.exposureId === exp.id}
          />
        ))}
      </div>

      {/* CSS for animations */}
      <style>{`
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.3} }
        @keyframes spin  { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
      `}</style>
    </div>
  );
};
