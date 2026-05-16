import React from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { ActiveStrategy } from '../../types';

interface PayoffChartProps {
  activeStrategy: ActiveStrategy | null;
  spotPrice?: number;
}

function buildChartData(strategy: ActiveStrategy, spotPrice: number) {
  const points: { price: string; unhedged: number; hedged: number }[] = [];
  const steps = 11;
  const low = spotPrice * 0.7;
  const high = spotPrice * 1.3;

  for (let i = 0; i < steps; i++) {
    const price = low + (high - low) * (i / (steps - 1));
    const priceChange = price - spotPrice;
    // Unhedged P&L is proportional to price change
    const unhedged = priceChange * 1000;

    let hedged: number;
    if (strategy.strategyType === 'PROTECTIVE_PUT' || strategy.strategyType === 'ZERO_COST_COLLAR') {
      // Put floor at approximately 96.5% of spot
      const putStrike = spotPrice * 0.965;
      const putPayoff = Math.max(0, (putStrike - price) * 1000);
      hedged = unhedged + putPayoff - strategy.hedgeCost;
      if (strategy.strategyType === 'ZERO_COST_COLLAR') {
        // Collar: cap upside at call strike ~108% of spot
        const callStrike = spotPrice * 1.08;
        const callLoss = Math.max(0, (price - callStrike) * 1000);
        hedged = hedged - callLoss;
      }
    } else if (strategy.strategyType === 'STACK_ROLL' || strategy.strategyType === 'FUTURES_HEDGE') {
      // Futures lock — P&L is essentially flat minus cost
      hedged = -strategy.hedgeCost;
    } else {
      hedged = unhedged - strategy.hedgeCost;
    }

    points.push({
      price: price.toFixed(0),
      unhedged: Math.round(unhedged),
      hedged: Math.round(hedged),
    });
  }

  return points;
}

const formatYAxis = (value: number) =>
  value >= 1000 || value <= -1000
    ? `${(value / 1000).toFixed(0)}k`
    : value.toString();

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div style={{
      background: '#151c15',
      border: '1px solid rgba(255,255,255,0.1)',
      borderRadius: 6,
      padding: '10px 14px',
      fontSize: 12,
    }}>
      <p style={{ color: '#8a9a8a', marginBottom: 6 }}>Prezzo: <strong style={{ color: '#fff' }}>{label}</strong></p>
      {payload.map((p: any, i: number) => (
        <p key={i} style={{ color: p.color, margin: '2px 0' }}>
          {p.name}: <strong>{p.value >= 0 ? '+' : ''}{p.value.toLocaleString('it-IT')} €</strong>
        </p>
      ))}
    </div>
  );
};

export const PayoffChart: React.FC<PayoffChartProps> = ({ activeStrategy, spotPrice = 85 }) => {
  if (!activeStrategy) {
    return (
      <div style={{
        height: 220,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--text-muted)',
        gap: 8,
      }}>
        <svg width={40} height={40} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
        </svg>
        <p style={{ fontSize: 13 }}>Scegli una strategia per visualizzare la simulazione.</p>
      </div>
    );
  }

  const data = buildChartData(activeStrategy, spotPrice);

  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
        <XAxis
          dataKey="price"
          tick={{ fill: '#6b7f6b', fontSize: 11 }}
          tickLine={false}
          axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
          label={{ value: 'Prezzo', position: 'insideRight', fill: '#6b7f6b', fontSize: 11, dx: 10 }}
        />
        <YAxis
          tickFormatter={formatYAxis}
          tick={{ fill: '#6b7f6b', fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={48}
        />
        <Tooltip content={<CustomTooltip />} />
        <Legend
          wrapperStyle={{ fontSize: 12, color: '#8a9a8a', paddingTop: 8 }}
          formatter={(value) => <span style={{ color: '#8a9a8a' }}>{value}</span>}
        />
        <ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" strokeDasharray="4 4" />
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
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4, fill: '#a8ff00' }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
};
