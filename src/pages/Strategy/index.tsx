import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import {
  Cpu, Plus, Upload, CheckCircle, AlertTriangle, Zap, X, Target, TrendingDown, DollarSign, BarChart3,
  CheckCircle2, XCircle, ShieldAlert,
} from 'lucide-react';
import { useStrategyStore } from '../../store/useStrategyStore';
import { useExposureStore } from '../../store/useExposureStore';
import { useClientStore } from '../../store/useClientStore';
import { StrategyRecommendation } from '../../types';
import { StrategyExecutionPlanBuilder } from '../../services/StrategyExecutionPlanBuilder';
import { MetricsChart } from '../../components/charts/MetricsChart';

const TAG_CONFIG: Record<string, { label: string; cls: string }> = {
  AI_RECOMMENDED: { label: 'AI RECOMMENDED', cls: 'badge-recommended' },
  BALANCED: { label: 'BALANCED', cls: 'badge-balanced' },
  AGGRESSIVE: { label: 'AGGRESSIVE', cls: 'badge-aggressive' },
  DEFENSIVE: { label: 'DEFENSIVE', cls: 'badge-defensive' },
};

function fmt(n: number): string {
  return n.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
}

interface StrategyCardProps {
  rec: StrategyRecommendation;
  selected: boolean;
  onSelect: () => void;
  onActivate: () => void;
}

const StrategyCard: React.FC<StrategyCardProps> = ({ rec, selected, onSelect, onActivate }) => {
  const tagCfg = TAG_CONFIG[rec.tag] ?? TAG_CONFIG.BALANCED;
  return (
    <div
      className={['strategy-card', selected ? 'selected' : '', rec.isRecommended ? 'recommended' : ''].filter(Boolean).join(' ')}
      onClick={onSelect}
    >
      <div className="strategy-card-header">
        <div className="strategy-card-title-row">
          <span className="strategy-card-name">{rec.strategyName}</span>
          <span className={`badge ${tagCfg.cls}`}>{tagCfg.label}</span>
        </div>
        <div className="strategy-card-score">
          <div className="ai-score-bar">
            <div className="ai-score-fill" style={{ width: `${rec.aiScore}%` }} />
          </div>
          <span className="ai-score-label">{rec.aiScore}/100</span>
        </div>
      </div>

      <div className="strategy-card-metrics">
        <div className="strategy-metric">
          <span className="strategy-metric-label">ROI atteso</span>
          <span className={`strategy-metric-value ${rec.expectedRoi >= 0 ? 'text-accent' : 'text-danger'}`}>
            {rec.expectedRoi >= 0 ? '+' : ''}{rec.expectedRoi.toFixed(1)}%
          </span>
        </div>
        <div className="strategy-metric">
          <span className="strategy-metric-label">Worst Case</span>
          <span className="strategy-metric-value text-warning">{rec.worstCaseRoi.toFixed(1)}%</span>
        </div>
        <div className="strategy-metric">
          <span className="strategy-metric-label">Costo Hedge</span>
          <span className="strategy-metric-value">{fmt(rec.metrics.hedgeCost)}</span>
        </div>
        <div className="strategy-metric">
          <span className="strategy-metric-label">Efficienza</span>
          <span className="strategy-metric-value text-accent">{rec.metrics.efficiencyScore}%</span>
        </div>
      </div>

      <div className="strategy-card-rationale"><ReactMarkdown>{rec.rationale.substring(0, 200)}</ReactMarkdown></div>

      {/* Mini pros/cons */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 8 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 3 }}>
            <CheckCircle2 size={10} color="var(--accent)" />
            <span style={{ fontSize: 9, color: 'var(--accent)', letterSpacing: '0.05em' }}>VANTAGGI</span>
          </div>
          {rec.explanation.advantages.slice(0, 2).map((a, i) => (
            <div key={i} style={{ fontSize: 10, color: 'var(--text-muted)', lineHeight: 1.4, paddingLeft: 2 }}>
              + {a}
            </div>
          ))}
        </div>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 3 }}>
            <XCircle size={10} color="var(--danger)" />
            <span style={{ fontSize: 9, color: 'var(--danger)', letterSpacing: '0.05em' }}>SVANTAGGI</span>
          </div>
          {rec.explanation.limitations.slice(0, 2).map((l, i) => (
            <div key={i} style={{ fontSize: 10, color: 'var(--text-muted)', lineHeight: 1.4, paddingLeft: 2 }}>
              − {l}
            </div>
          ))}
        </div>
      </div>

      <button
        className="btn btn-primary btn-sm strategy-activate-btn"
        onClick={(e) => { e.stopPropagation(); onActivate(); }}
      >
        <Zap size={13} /> {rec.isRecommended ? 'Attiva Strategia Raccomandata' : 'Attiva questa Strategia'}
      </button>
    </div>
  );
};

export const Strategy: React.FC = () => {
  const navigate = useNavigate();
  const { recommendations, selectedRecommendationId, selectRecommendation, activateStrategy, activeStrategy } = useStrategyStore();
  const activeClientId = useClientStore((s) => s.activeClientId);
  const exposures = useExposureStore((s) => s.getExposures(activeClientId));
  const [executionModalOpen, setExecutionModalOpen] = useState(false);
  const [executingRec, setExecutingRec] = useState<StrategyRecommendation | null>(null);

  const selectedRec = recommendations.find((r) => r.id === selectedRecommendationId) ?? null;
  const recommended = recommendations.find((r) => r.isRecommended) ?? null;
  const alternatives = recommendations.filter((r) => !r.isRecommended);

  const handleActivate = (rec: StrategyRecommendation) => {
    setExecutingRec(rec);
    setExecutionModalOpen(true);
  };

  const confirmActivate = () => {
    if (executingRec) {
      activateStrategy(executingRec);
      setExecutionModalOpen(false);
    }
  };

  const executionPlan = executingRec ? StrategyExecutionPlanBuilder.build(executingRec) : null;

  return (
    <div className="page">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Cpu size={22} color="var(--accent)" />
          <div>
            <h1 className="page-title">AI Strategy Engine</h1>
            <p className="page-subtitle">Motore di raccomandazione strategica basato su AI</p>
          </div>
        </div>
        <span className="badge badge-live">Market: LIVE</span>
      </div>

      <div className="strategy-layout">
        {/* Left column */}
        <div className="strategy-left">
          {/* System awaiting input banner */}
          {exposures.length === 0 && (
            <div className="strategy-awaiting-banner">
              <AlertTriangle size={16} color="var(--warning)" />
              <span className="badge badge-warning">SYSTEM AWAITING INPUT</span>
            </div>
          )}

          {exposures.length === 0 ? (
            <div className="card strategy-empty-card">
              <div className="empty-state">
                <Cpu size={48} color="var(--text-muted)" />
                <h3 className="empty-state-title">In attesa di dati finanziari.</h3>
                <p className="empty-state-desc">
                  Il motore AI necessita di almeno una esposizione per generare raccomandazioni strategiche. Aggiungi una commodity o importa il tuo bilancio.
                </p>
                <div className="empty-state-actions">
                  <button className="btn btn-primary" onClick={() => navigate('/exposures')}>
                    <Plus size={14} /> Aggiungi Esposizione
                  </button>
                  <button className="btn btn-secondary">
                    <Upload size={14} /> Importa Bilancio
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Active strategy status */}
              {activeStrategy && (
                <div className="strategy-active-banner">
                  <CheckCircle size={14} color="var(--accent)" />
                  <span>Strategia attiva: <strong>{activeStrategy.strategyName}</strong></span>
                  <span className="badge badge-active">{activeStrategy.status}</span>
                </div>
              )}

              {/* Suggested strategy section */}
              {recommended && (
                <div className="strategy-section">
                  <div className="strategy-section-header">
                    <span className="section-title">Suggested Strategy</span>
                    <span className="section-subtitle">OPTIMAL PROTECTION PATH</span>
                  </div>
                  <StrategyCard
                    rec={recommended}
                    selected={selectedRecommendationId === recommended.id}
                    onSelect={() => selectRecommendation(recommended.id)}
                    onActivate={() => handleActivate(recommended)}
                  />
                </div>
              )}

              {/* Alternatives */}
              {alternatives.length > 0 && (
                <div className="strategy-section">
                  <div className="strategy-section-header">
                    <span className="section-title">Alternatives</span>
                    <span className="section-subtitle">ALTERNATIVE STRATEGIES</span>
                  </div>
                  <div className="strategy-alternatives-grid">
                    {alternatives.map((rec) => (
                      <StrategyCard
                        key={rec.id}
                        rec={rec}
                        selected={selectedRecommendationId === rec.id}
                        onSelect={() => selectRecommendation(rec.id)}
                        onActivate={() => handleActivate(rec)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Right panel */}
        <div className="strategy-right">
          <div className="card strategy-detail-panel">
            <div className="card-header">
              <span className="section-title">SELECTED STRATEGY</span>
              {selectedRec && <span className={`badge ${TAG_CONFIG[selectedRec.tag]?.cls ?? 'badge-alternative'}`}>{TAG_CONFIG[selectedRec.tag]?.label}</span>}
            </div>

            {!selectedRec ? (
              <div className="empty-state" style={{ padding: '32px 0' }}>
                <Target size={32} color="var(--text-muted)" />
                <p className="empty-state-title" style={{ fontSize: 13, marginTop: 12 }}>NO ACTIVE SELECTION</p>
                <p className="empty-state-desc" style={{ fontSize: 12 }}>
                  Seleziona una strategia a sinistra per visualizzare i dettagli.
                </p>
              </div>
            ) : (
              <div className="strategy-detail-content">
                <h3 className="strategy-detail-name">{selectedRec.strategyName}</h3>

                {/* Key metrics */}
                <div className="strategy-detail-metrics">
                  <div className="detail-metric">
                    <div className="detail-metric-icon">
                      <Zap size={12} color="var(--accent)" />
                    </div>
                    <div>
                      <div className="detail-metric-label">Efficiency Score</div>
                      <div className="detail-metric-value text-accent">{selectedRec.metrics.efficiencyScore}/100</div>
                    </div>
                  </div>
                  <div className="detail-metric">
                    <div className="detail-metric-icon">
                      <DollarSign size={12} color="var(--warning)" />
                    </div>
                    <div>
                      <div className="detail-metric-label">Cost of Hedging</div>
                      <div className="detail-metric-value">{selectedRec.metrics.costOfHedgingBps} bps</div>
                    </div>
                  </div>
                  <div className="detail-metric">
                    <div className="detail-metric-icon">
                      <TrendingDown size={12} color="var(--info)" />
                    </div>
                    <div>
                      <div className="detail-metric-label">Max Drawdown Protection</div>
                      <div className="detail-metric-value text-info">{selectedRec.metrics.maxDrawdownProtection}%</div>
                    </div>
                  </div>
                  <div className="detail-metric">
                    <div className="detail-metric-icon">
                      <BarChart3 size={12} color="var(--live-green)" />
                    </div>
                    <div>
                      <div className="detail-metric-label">Hedge Effectiveness</div>
                      <div className="detail-metric-value text-live">{selectedRec.metrics.hedgeEffectiveness}%</div>
                    </div>
                  </div>
                </div>

                {/* Scenarios chart */}
                <div style={{ marginTop: 12 }}>
                  <div className="detail-metric-label" style={{ marginBottom: 6 }}>SCENARI P&L</div>
                  <MetricsChart scenarios={selectedRec.scenarios} />
                </div>

                {/* Execute button */}
                <button
                  className="btn btn-primary"
                  style={{ width: '100%', marginTop: 16 }}
                  onClick={() => handleActivate(selectedRec)}
                >
                  <Zap size={14} /> Execute Strategy
                </button>

                {/* AI Tip */}
                <div className="ai-tip-card">
                  <div className="ai-tip-header">
                    <Cpu size={12} color="var(--accent)" />
                    <span>AI TIP — QUANDO USARLA</span>
                  </div>
                  <div className="ai-tip-text"><ReactMarkdown>{selectedRec.explanation.whenToUse}</ReactMarkdown></div>
                </div>

                {/* Pros / Cons full */}
                <div style={{ marginTop: 12 }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 8, letterSpacing: '0.05em' }}>
                    VANTAGGI E SVANTAGGI
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div style={{ padding: '10px 12px', background: 'rgba(168,255,0,0.04)', borderRadius: 6, border: '1px solid rgba(168,255,0,0.15)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 6 }}>
                        <CheckCircle2 size={11} color="var(--accent)" />
                        <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--accent)' }}>VANTAGGI</span>
                      </div>
                      {selectedRec.explanation.advantages.map((a, i) => (
                        <div key={i} style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4, lineHeight: 1.4 }}>
                          <span style={{ color: 'var(--accent)', marginRight: 4 }}>+</span>{a}
                        </div>
                      ))}
                    </div>
                    <div style={{ padding: '10px 12px', background: 'rgba(255,77,109,0.04)', borderRadius: 6, border: '1px solid rgba(255,77,109,0.15)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 6 }}>
                        <XCircle size={11} color="var(--danger)" />
                        <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--danger)' }}>SVANTAGGI</span>
                      </div>
                      {selectedRec.explanation.limitations.map((l, i) => (
                        <div key={i} style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4, lineHeight: 1.4 }}>
                          <span style={{ color: 'var(--danger)', marginRight: 4 }}>−</span>{l}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Scenarios */}
                <div style={{ marginTop: 12 }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 6, letterSpacing: '0.05em' }}>
                    ANALISI SCENARI DI MERCATO
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {[
                      { label: '📈 Rialzo prezzi', text: selectedRec.explanation.marketUp, color: 'var(--accent)' },
                      { label: '📉 Ribasso prezzi', text: selectedRec.explanation.marketDown, color: 'var(--danger)' },
                      { label: '➡️ Prezzi stabili', text: selectedRec.explanation.marketFlat, color: 'var(--warning)' },
                    ].map(({ label, text, color }) => (
                      <div key={label} style={{ padding: '8px 10px', background: 'rgba(255,255,255,0.03)', borderRadius: 5, borderLeft: `2px solid ${color}` }}>
                        <div style={{ fontSize: 10, fontWeight: 600, color, marginBottom: 3 }}>{label}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{text.substring(0, 120)}...</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Time & Vol impact */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 10 }}>
                  <div style={{ padding: '8px 10px', background: 'rgba(255,176,32,0.06)', borderRadius: 5, border: '1px solid rgba(255,176,32,0.2)' }}>
                    <div style={{ fontSize: 9, color: 'var(--warning)', fontWeight: 600, marginBottom: 3 }}>⏱ IMPATTO TEMPO</div>
                    <div style={{ fontSize: 10, color: 'var(--text-secondary)', lineHeight: 1.4 }}>{selectedRec.explanation.timeImpact}</div>
                  </div>
                  <div style={{ padding: '8px 10px', background: 'rgba(77,166,255,0.06)', borderRadius: 5, border: '1px solid rgba(77,166,255,0.2)' }}>
                    <div style={{ fontSize: 9, color: 'var(--info)', fontWeight: 600, marginBottom: 3 }}>📊 IMPATTO VOLATILITÀ</div>
                    <div style={{ fontSize: 10, color: 'var(--text-secondary)', lineHeight: 1.4 }}>{selectedRec.explanation.volatilityImpact.substring(0, 100)}...</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Execution Modal */}
      {executionModalOpen && executionPlan && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setExecutionModalOpen(false); }}>
          <div className="modal modal-lg">
            <div className="modal-header">
              <div>
                <h2 className="modal-title">Piano di Esecuzione</h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: 12, marginTop: 2 }}>{executionPlan.strategyName}</p>
              </div>
              <button className="btn-icon" onClick={() => setExecutionModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <div className="execution-warnings">
                {executionPlan.warnings.slice(0, 3).map((w, i) => (
                  <div key={i} className="execution-warning-item">
                    <AlertTriangle size={12} color="var(--warning)" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>

              <table className="data-table" style={{ marginTop: 16 }}>
                <thead>
                  <tr>
                    <th>SIDE</th>
                    <th>STRUMENTO</th>
                    <th>UNDERLYING</th>
                    <th>TICKER</th>
                    <th>STRIKE</th>
                    <th>SCADENZA</th>
                    <th>QTÀ</th>
                    <th>PREZZO RIF.</th>
                    <th>MARGINE</th>
                  </tr>
                </thead>
                <tbody>
                  {executionPlan.orders.map((o) => (
                    <tr key={o.legId}>
                      <td>
                        <span className={`badge ${o.side === 'BUY' ? 'badge-active' : 'badge-warning'}`}>{o.side}</span>
                      </td>
                      <td className="td-mono">{o.instrument}</td>
                      <td>{o.underlying}</td>
                      <td className="td-mono">{o.ticker ?? '—'}</td>
                      <td className="td-mono">{o.strike != null ? o.strike.toFixed(2) : '—'}</td>
                      <td className="td-mono">{o.expiry}</td>
                      <td className="td-mono">{o.quantity.toLocaleString('it-IT')}</td>
                      <td className="td-mono">{o.referencePrice.toFixed(4)}</td>
                      <td className="td-mono">{fmt(o.marginEstimate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="execution-summary">
                <div className="execution-summary-item">
                  <span>Totale Margine Stimato</span>
                  <strong className="text-warning">{fmt(executionPlan.totalMarginEstimate)}</strong>
                </div>
                <div className="execution-summary-item">
                  <span>Costo Copertura</span>
                  <strong className="text-accent">{fmt(executionPlan.totalHedgeCost)}</strong>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setExecutionModalOpen(false)}>Annulla</button>
              <button className="btn btn-primary" onClick={confirmActivate}>
                <CheckCircle size={14} /> Conferma ed Attiva
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
