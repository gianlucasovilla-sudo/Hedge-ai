import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { ScenarioMetrics } from '../../types';

interface MetricsChartProps {
  scenarios: ScenarioMetrics[];
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: '#151c15',
      border: '1px solid rgba(255,255,255,0.1)',
      borderRadius: 6,
      padding: '10px 14px',
      fontSize: 12,
    }}>
      <p style={{ color: '#8a9a8a', marginBottom: 6 }}>{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} style={{ color: p.color, margin: '2px 0' }}>
          {p.name}: <strong>{p.value >= 0 ? '+' : ''}{p.value.toLocaleString('it-IT')} €</strong>
        </p>
      ))}
    </div>
  );
};

export const MetricsChart: React.FC<MetricsChartProps> = ({ scenarios }) => {
  if (!scenarios.length) return null;
  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={scenarios} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
        <XAxis dataKey="scenario" tick={{ fill: '#6b7f6b', fontSize: 11 }} tickLine={false} axisLine={false} />
        <YAxis
          tickFormatter={(v) => v >= 1000 || v <= -1000 ? `${(v / 1000).toFixed(0)}k` : v}
          tick={{ fill: '#6b7f6b', fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={44}
        />
        <Tooltip content={<CustomTooltip />} />
        <Legend wrapperStyle={{ fontSize: 12, color: '#8a9a8a' }} />
        <Bar dataKey="pnlUnhedged" name="No Hedge" fill="#ff4d6d" radius={[3, 3, 0, 0]} />
        <Bar dataKey="pnlHedged" name="Hedged" fill="#a8ff00" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
};
