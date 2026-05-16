import React, { useState } from 'react';
import { ExternalLink, Calculator } from 'lucide-react';
import { useBalanceStore } from '../../store/useBalanceStore';
import { useClientStore } from '../../store/useClientStore';

// SVG Circular Gauge component
interface CircularGaugeProps {
  percentage: number;
  size?: number;
}

const CircularGauge: React.FC<CircularGaugeProps> = ({ percentage, size = 180 }) => {
  const radius = (size - 20) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;
  const cx = size / 2;
  const cy = size / 2;

  const getColor = (pct: number) => {
    if (pct < 20) return '#4da6ff';
    if (pct < 50) return '#a8ff00';
    if (pct < 75) return '#ffb020';
    return '#ff4d6d';
  };

  const color = getColor(percentage);

  return (
    <div className="gauge-wrapper" style={{ position: 'relative', width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={cx} cy={cy} r={radius} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={12} />
        <circle
          cx={cx} cy={cy} r={radius}
          fill="none" stroke={color} strokeWidth={12}
          strokeDasharray={circumference} strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.8s ease' }}
        />
      </svg>
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      }}>
        <span style={{ fontSize: 28, fontWeight: 700, color, fontFamily: 'monospace' }}>{percentage}%</span>
        <span style={{ fontSize: 10, color: 'var(--text-secondary)', letterSpacing: '0.08em', marginTop: 2 }}>CAPACITY</span>
      </div>
    </div>
  );
};

const TIER_CONFIG = {
  LOW:       { label: 'LOW RISK',   color: '#4da6ff' },
  MEDIUM:    { label: 'MEDIUM RISK', color: '#a8ff00' },
  HIGH:      { label: 'HIGH RISK',  color: '#ff4d6d' },
  UNDEFINED: { label: 'UNDEFINED',  color: '#6b7f6b' },
};

const MARKET_QUOTES = [
  '"Risk comes from not knowing what you\'re doing." — Warren Buffett',
  '"The four most dangerous words in investing are: \'This time it\'s different.\'" — Sir John Templeton',
  '"Price is what you pay. Value is what you get." — Warren Buffett',
  '"Derivatives are financial weapons of mass destruction." — Warren Buffett',
  '"The market can remain irrational longer than you can remain solvent." — Keynes',
];

export const Settings: React.FC = () => {
  const activeClientId = useClientStore((s) => s.activeClientId);
  const clients        = useClientStore((s) => s.clients);
  const { getClientBalance, setBalance, computeRiskProfile } = useBalanceStore();

  const { balance, riskProfile } = getClientBalance(activeClientId);

  const activeClient = clients.find((c) => c.id === activeClientId);

  const [localBalance, setLocalBalance] = useState({
    liquidity: balance.liquidity > 0 ? balance.liquidity.toString() : '',
    ebitda:    balance.ebitda    > 0 ? balance.ebitda.toString()    : '',
    revenue:   balance.revenue   > 0 ? balance.revenue.toString()   : '',
    maxBudget: balance.maxBudget > 0 ? balance.maxBudget.toString() : '',
  });

  // Reset form when client changes
  React.useEffect(() => {
    const { balance: b } = getClientBalance(activeClientId);
    setLocalBalance({
      liquidity: b.liquidity > 0 ? b.liquidity.toString() : '',
      ebitda:    b.ebitda    > 0 ? b.ebitda.toString()    : '',
      revenue:   b.revenue   > 0 ? b.revenue.toString()   : '',
      maxBudget: b.maxBudget > 0 ? b.maxBudget.toString() : '',
    });
  }, [activeClientId]);

  const tierCfg    = TIER_CONFIG[riskProfile.riskTier];
  const randomQuote = MARKET_QUOTES[Math.floor(Math.random() * MARKET_QUOTES.length)];

  const handleCalculate = () => {
    setBalance(activeClientId, {
      liquidity: parseFloat(localBalance.liquidity) || 0,
      ebitda:    parseFloat(localBalance.ebitda)    || 0,
      revenue:   parseFloat(localBalance.revenue)   || 0,
      maxBudget: parseFloat(localBalance.maxBudget) || 0,
    });
    computeRiskProfile(activeClientId);
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Dati di Bilancio</h1>
          <p className="page-subtitle">
            Configura il profilo di rischio
            {activeClient ? <> — <strong style={{ color: 'var(--accent)' }}>{activeClient.displayName}</strong></> : ''}
          </p>
        </div>
      </div>

      <div className="settings-bilancio-layout">
        {/* Left Form */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="card-header">
              <span className="section-title">Dati di Bilancio</span>
            </div>
            <p className="page-subtitle" style={{ marginBottom: 20 }}>
              Definisci il profilo di rischio della tua azienda.
            </p>
            <div className="form-grid form-grid-2">
              <div className="form-group">
                <label className="form-label">LIQUIDITÀ (€)</label>
                <input className="form-input form-input-mono" type="number" placeholder="es. 5000000"
                  value={localBalance.liquidity}
                  onChange={(e) => setLocalBalance({ ...localBalance, liquidity: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">EBITDA (€)</label>
                <input className="form-input form-input-mono" type="number" placeholder="es. 2000000"
                  value={localBalance.ebitda}
                  onChange={(e) => setLocalBalance({ ...localBalance, ebitda: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">REVENUE (€)</label>
                <input className="form-input form-input-mono" type="number" placeholder="es. 15000000"
                  value={localBalance.revenue}
                  onChange={(e) => setLocalBalance({ ...localBalance, revenue: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">MAX BUDGET (€)</label>
                <input className="form-input form-input-mono" type="number" placeholder="es. 300000"
                  value={localBalance.maxBudget}
                  onChange={(e) => setLocalBalance({ ...localBalance, maxBudget: e.target.value })} />
              </div>
            </div>
            <button className="btn btn-primary" onClick={handleCalculate}>
              <Calculator size={14} /> Calcola Profilo Rischio
            </button>
          </div>

          <div className="card info-box">
            <div className="info-box-header">
              <div className="info-box-icon">
                <ExternalLink size={14} color="var(--info)" />
              </div>
              <div>
                <span className="info-box-title">Integrazione Dati</span>
                <p className="info-box-desc">
                  I dati finanziari inseriti sono utilizzati localmente per calcolare il profilo di rischio.
                  Nessun dato viene trasmesso a server esterni. L'integrazione con sistemi ERP può essere
                  configurata tramite API nella sezione Enterprise.
                </p>
              </div>
            </div>
          </div>

          <div className="card" style={{ background: 'rgba(168,255,0,0.03)', border: '1px solid rgba(168,255,0,0.12)' }}>
            <div className="card-header">
              <span className="section-title">Come funziona il Profilo di Rischio?</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4 }}>
              <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>
                Il profilo di rischio misura <strong style={{ color: 'var(--text-primary)' }}>quanto la tua azienda può permettersi di spendere in hedging</strong> rispetto alla sua solidità finanziaria.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: 6, borderLeft: '3px solid var(--info)' }}>
                  <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)' }}>Capacità di spesa (%)</span>
                  <p style={{ fontSize: 11, color: 'var(--text-secondary)', margin: '2px 0 0' }}>
                    = Max Budget ÷ EBITDA × 100. Sotto il 10% = basso rischio, 10–30% = medio, oltre 30% = alto.
                  </p>
                </div>
                <div style={{ padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: 6, borderLeft: '3px solid var(--accent)' }}>
                  <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)' }}>LVR Ratio</span>
                  <p style={{ fontSize: 11, color: 'var(--text-secondary)', margin: '2px 0 0' }}>
                    = Liquidità ÷ (Fatturato × 10%). Indica le riserve liquide per i margini di garanzia.
                  </p>
                </div>
                <div style={{ padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: 6, borderLeft: '3px solid #ffb020' }}>
                  <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)' }}>Financing Score (0–100)</span>
                  <p style={{ fontSize: 11, color: 'var(--text-secondary)', margin: '2px 0 0' }}>
                    Punteggio composito che combina liquidità, EBITDA e budget disponibile.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Panel */}
        <div className="settings-right-panel">
          <div className="card" style={{ textAlign: 'center', padding: 24 }}>
            <span className="section-title" style={{ display: 'block', marginBottom: 20 }}>Financing Score</span>
            <p style={{ color: 'var(--text-secondary)', fontSize: 12, marginBottom: 20 }}>
              Capacità dell'azienda di assorbire il rischio finanziario residuo
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}>
              <CircularGauge percentage={riskProfile.capacityPct} />
            </div>
            <div className="risk-profile-stats">
              <div className="risk-stat">
                <span className="risk-stat-label">RISK TIER</span>
                <span className="risk-stat-value" style={{ color: tierCfg.color }}>{tierCfg.label}</span>
              </div>
              <div className="risk-stat">
                <span className="risk-stat-label">LVR RATIO</span>
                <span className="risk-stat-value">{riskProfile.lvrRatio}</span>
              </div>
              <div className="risk-stat">
                <span className="risk-stat-label">FINANCING SCORE</span>
                <span className="risk-stat-value text-accent">{riskProfile.financingScore}/100</span>
              </div>
            </div>
          </div>

          <div className="card market-insight-card">
            <span className="market-insight-label">MARKET INSIGHT</span>
            <blockquote className="market-insight-quote">{randomQuote}</blockquote>
          </div>
        </div>
      </div>
    </div>
  );
};
