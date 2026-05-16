/**
 * StrategyEnginePanel
 *
 * Pannello UI che visualizza i risultati dell'EngineResult prodotto da StrategyEngine.
 * Mostra: strategia raccomandata, ranking alternative, confronto vs baseline,
 * metriche chiave e motivazione in italiano.
 *
 * Riusa classi CSS esistenti: card, badge, data-table, btn, empty-state.
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Cpu, ChevronDown, ChevronUp, TrendingDown, TrendingUp, Minus, Info, ShieldAlert, CheckCircle2, XCircle } from 'lucide-react';
import { EngineResult, EngineCandidate, GreeksMetrics } from '../../types';

// ─── Helpers locali ───────────────────────────────────────────────────────────

function fmt(n: number): string {
  return n.toLocaleString('it-IT', {
    style: 'currency', currency: 'EUR', maximumFractionDigits: 0,
  });
}

function pct(n: number, decimals = 1): string {
  return `${n >= 0 ? '+' : ''}${n.toFixed(decimals)}%`;
}

const TYPE_LABEL: Record<string, string> = {
  FUTURES:         'Futures Short',
  PROTECTIVE_PUT:  'Protective Put',
  COLLAR:          'Collar',
  FORWARD_SWAP:    'Forward OTC',
  PARTIAL_HEDGE:   'Hedge 50%',
  UNHEDGED:        'Non Hedged',
};

const SCENARIO_ICONS: Record<string, React.ReactNode> = {
  'Ribasso -20%': <TrendingDown size={12} color="var(--danger)"  />,
  'Base  0%':     <Minus        size={12} color="var(--warning)" />,
  'Rialzo +20%':  <TrendingUp   size={12} color="var(--accent)"  />,
};

// Colore score 0-100
function scoreColor(v: number): string {
  if (v >= 75) return 'var(--accent)';
  if (v >= 50) return 'var(--warning)';
  return 'var(--danger)';
}

// ─── ScoreBar ─────────────────────────────────────────────────────────────────

const ScoreBar: React.FC<{ value: number; color?: string }> = ({ value, color }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
    <div style={{
      flex: 1, height: 4, background: 'var(--border-subtle)',
      borderRadius: 2, overflow: 'hidden',
    }}>
      <div style={{
        width: `${Math.max(0, Math.min(100, value))}%`,
        height: '100%',
        background: color ?? scoreColor(value),
        borderRadius: 2,
        transition: 'width 0.4s ease',
      }} />
    </div>
    <span style={{ fontSize: 10, color: 'var(--text-secondary)', minWidth: 26, textAlign: 'right' }}>
      {value.toFixed(0)}
    </span>
  </div>
);

// ─── CandidateRow (riga della tabella ranking) ────────────────────────────────

const CandidateRow: React.FC<{
  c: EngineCandidate;
  rank: number;
  isRecommended: boolean;
  isBaseline: boolean;
}> = ({ c, rank, isRecommended, isBaseline }) => {
  const bearScenario = c.scenarios.find((s) => s.label.includes('Ribasso'));

  return (
    <tr style={isRecommended ? { background: 'rgba(168,255,0,0.04)' } : undefined}>
      <td style={{ paddingLeft: 12 }}>
        {isRecommended
          ? <span className="badge badge-recommended" style={{ fontSize: 9 }}>★ TOP</span>
          : isBaseline
            ? <span className="badge" style={{ fontSize: 9, background: 'rgba(255,255,255,0.06)', color: 'var(--text-muted)' }}>REF</span>
            : <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>#{rank}</span>
        }
      </td>
      <td>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{
            fontSize: 12,
            fontWeight: isRecommended ? 600 : 400,
            color: isRecommended ? 'var(--accent)' : c.applicable ? 'var(--text-primary)' : 'var(--text-muted)',
          }}>
            {TYPE_LABEL[c.type] ?? c.name}
          </span>
          {!c.applicable && (
            <span style={{ fontSize: 10, color: 'var(--danger)' }}>N/A</span>
          )}
        </div>
      </td>
      <td>
        <ScoreBar value={c.compositeScore} color={isRecommended ? 'var(--accent)' : undefined} />
      </td>
      <td className="td-mono" style={{ fontSize: 11 }}>
        {c.hedgeCost > 0 ? fmt(c.hedgeCost) : '—'}
      </td>
      <td className="td-mono" style={{ fontSize: 11 }}>
        {c.marginRequired > 0 ? fmt(c.marginRequired) : '—'}
      </td>
      <td className="td-mono" style={{ fontSize: 11 }}>
        <span style={{ color: c.downsideProtection >= 70 ? 'var(--accent)' : 'var(--warning)' }}>
          {c.downsideProtection.toFixed(0)}%
        </span>
      </td>
      <td className="td-mono" style={{ fontSize: 11 }}>
        <span style={{ color: c.upsideRetention >= 50 ? 'var(--accent)' : 'var(--text-secondary)' }}>
          {c.upsideRetention.toFixed(0)}%
        </span>
      </td>
      <td className="td-mono" style={{ fontSize: 11 }}>
        {bearScenario
          ? <span style={{ color: bearScenario.savedValue >= 0 ? 'var(--live-green)' : 'var(--danger)' }}>
              {fmt(bearScenario.savedValue)}
            </span>
          : '—'
        }
      </td>
    </tr>
  );
};

// ─── PayoffComparisonTable ────────────────────────────────────────────────────

const PayoffComparisonTable: React.FC<{
  recommended: EngineCandidate;
  baseline: EngineCandidate;
}> = ({ recommended, baseline }) => (
  <table className="data-table" style={{ marginTop: 12 }}>
    <thead>
      <tr>
        <th>SCENARIO</th>
        <th>NON HEDGED</th>
        <th>{TYPE_LABEL[recommended.type] ?? recommended.name}</th>
        <th>VALORE SALVATO</th>
      </tr>
    </thead>
    <tbody>
      {recommended.scenarios.map((s, i) => {
        const base = baseline.scenarios[i];
        return (
          <tr key={s.label}>
            <td>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {SCENARIO_ICONS[s.label] ?? null}
                <span style={{ fontSize: 11 }}>{s.label}</span>
              </div>
            </td>
            <td className="td-mono" style={{ fontSize: 11 }}>
              <span style={{ color: base.pnlUnhedged >= 0 ? 'var(--accent)' : 'var(--danger)' }}>
                {fmt(base.pnlUnhedged)}
              </span>
            </td>
            <td className="td-mono" style={{ fontSize: 11 }}>
              <span style={{ color: s.pnlHedged >= 0 ? 'var(--accent)' : 'var(--danger)' }}>
                {fmt(s.pnlHedged)}
              </span>
            </td>
            <td className="td-mono" style={{ fontSize: 11 }}>
              <span style={{ color: s.savedValue >= 0 ? 'var(--live-green)' : 'var(--danger)' }}>
                {s.savedValue >= 0 ? '+' : ''}{fmt(s.savedValue)}
              </span>
            </td>
          </tr>
        );
      })}
    </tbody>
  </table>
);

// ─── VaR Panel ────────────────────────────────────────────────────────────────

const VaRPanel: React.FC<{ result: EngineResult }> = ({ result }) => {
  const { var: v, notional } = result;
  return (
    <div style={{
      marginBottom: 16,
      padding: '14px 18px',
      background: 'rgba(255,77,109,0.04)',
      border: '1px solid rgba(255,77,109,0.2)',
      borderRadius: 8,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <ShieldAlert size={14} color="var(--danger)" />
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--danger)' }}>VALUE AT RISK (VaR)</span>
        <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
          · Parametrico · Nozionale {fmt(notional)}
        </span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 12 }}>
        {[
          { label: 'VaR Giorn. 95% (no hedge)',  val: fmt(v.daily95),    color: 'var(--danger)' },
          { label: 'VaR Giorn. 99% (no hedge)',  val: fmt(v.daily99),    color: 'var(--danger)' },
          { label: 'VaR Giorn. 95% (hedged)',    val: fmt(v.hedgedDaily95), color: 'var(--warning)' },
          { label: `VaR Orizzonte 95% (${result.horizon})`, val: fmt(v.horizon95), color: 'var(--danger)' },
          { label: 'Riduzione VaR con hedge',    val: `${v.varReduction.toFixed(1)}%`, color: 'var(--accent)' },
        ].map(({ label, val, color }) => (
          <div key={label} style={{ padding: '8px 10px', background: 'rgba(0,0,0,0.2)', borderRadius: 6 }}>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 3 }}>{label}</div>
            <div style={{ fontSize: 13, fontWeight: 600, color, fontFamily: 'monospace' }}>{val}</div>
          </div>
        ))}
      </div>
      <p style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 10, lineHeight: 1.5 }}>
        VaR parametrico normalità: assume distribuzione log-normale dei ritorni con σ annualizzata {(result.volatility * 100).toFixed(0)}%.
        Il VaR rappresenta la perdita massima attesa con la probabilità indicata su un giorno / orizzonte.
        Non cattura rischi di tail estremi (Black Swan). Validare con stress test scenario.
      </p>
    </div>
  );
};

// ─── Greeks Panel ─────────────────────────────────────────────────────────────

const GreeksPanel: React.FC<{ greeks: GreeksMetrics; strategyName: string }> = ({ greeks, strategyName }) => (
  <div style={{
    marginTop: 12,
    padding: '12px 16px',
    background: 'rgba(77,166,255,0.04)',
    border: '1px solid rgba(77,166,255,0.15)',
    borderRadius: 6,
  }}>
    <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--info)', marginBottom: 8 }}>
      GRECHE — {strategyName}
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
      {[
        { label: 'Δ Delta',  val: greeks.delta.toFixed(2),  hint: 'P&L per €1 mossa sottostante', color: greeks.delta < 0 ? 'var(--info)' : 'var(--accent)' },
        { label: 'Θ Theta/g', val: `${greeks.theta.toFixed(0)} €`, hint: 'Decadimento giornaliero', color: 'var(--danger)' },
        { label: 'ν Vega/%', val: `${greeks.vega.toFixed(0)} €`, hint: 'Per +1% volatilità implicita', color: 'var(--accent)' },
        { label: 'Γ Gamma',  val: greeks.gamma.toFixed(5),   hint: 'Tasso di variazione del delta', color: 'var(--warning)' },
      ].map(({ label, val, hint, color }) => (
        <div key={label} style={{ textAlign: 'center', padding: '8px 6px', background: 'rgba(0,0,0,0.2)', borderRadius: 6 }}>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 3 }}>{label}</div>
          <div style={{ fontSize: 14, fontWeight: 700, color, fontFamily: 'monospace' }}>{val}</div>
          <div style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 2 }}>{hint}</div>
        </div>
      ))}
    </div>
  </div>
);

// ─── ProsCons ─────────────────────────────────────────────────────────────────

const ProsCons: React.FC<{ pros: string[]; cons: string[] }> = ({ pros, cons }) => (
  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 6 }}>
        <CheckCircle2 size={12} color="var(--accent)" />
        <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--accent)', letterSpacing: '0.05em' }}>VANTAGGI</span>
      </div>
      {pros.map((p, i) => (
        <div key={i} style={{ display: 'flex', gap: 6, marginBottom: 4 }}>
          <span style={{ color: 'var(--accent)', fontSize: 10, marginTop: 1 }}>+</span>
          <span style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.4 }}>{p}</span>
        </div>
      ))}
    </div>
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 6 }}>
        <XCircle size={12} color="var(--danger)" />
        <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--danger)', letterSpacing: '0.05em' }}>SVANTAGGI</span>
      </div>
      {cons.map((c, i) => (
        <div key={i} style={{ display: 'flex', gap: 6, marginBottom: 4 }}>
          <span style={{ color: 'var(--danger)', fontSize: 10, marginTop: 1 }}>−</span>
          <span style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.4 }}>{c}</span>
        </div>
      ))}
    </div>
  </div>
);

// ─── Main component ───────────────────────────────────────────────────────────

interface Props {
  result: EngineResult;
}

export const StrategyEnginePanel: React.FC<Props> = ({ result }) => {
  const navigate = useNavigate();
  const [showAssumptions, setShowAssumptions] = useState(false);
  const [showScoreBreakdown, setShowScoreBreakdown] = useState(false);

  const { recommended, alternatives, baseline, candidates } = result;

  return (
    <div style={{ marginTop: 24 }}>

      {/* VaR Panel */}
      <VaRPanel result={result} />

      {/* Header sezione */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Cpu size={16} color="var(--accent)" />
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
            AI Strategy Engine
          </span>
          <span style={{ fontSize: 10, color: 'var(--text-muted)', letterSpacing: '0.05em' }}>
            ANALISI AUTOMATICA
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
            {result.weightsSummary}
          </span>
          <button className="btn btn-secondary" style={{ fontSize: 11, padding: '4px 10px' }}
            onClick={() => navigate('/strategy')}>
            Dettaglio completo →
          </button>
        </div>
      </div>

      {/* Strategia raccomandata — card in evidenza */}
      <div className="card" style={{
        border: '1px solid rgba(168,255,0,0.25)',
        background: 'rgba(168,255,0,0.03)',
        marginBottom: 16,
        padding: '16px 20px',
      }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <span className="badge badge-recommended" style={{ fontSize: 10 }}>★ RACCOMANDATA</span>
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>
                {recommended.name}
              </span>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                — {recommended.shortLabel}
              </span>
            </div>

            {/* KPI rapidi */}
            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', marginBottom: 10 }}>
              {[
                { label: 'Score', value: `${recommended.compositeScore.toFixed(0)}/100`, color: 'var(--accent)' },
                { label: 'Costo hedge', value: recommended.hedgeCost > 0 ? fmt(recommended.hedgeCost) : 'Zero', color: 'var(--warning)' },
                { label: 'Protezione↓', value: `${recommended.downsideProtection.toFixed(0)}%`, color: 'var(--info)' },
                { label: 'Upside↑', value: `${recommended.upsideRetention.toFixed(0)}%`, color: 'var(--live-green)' },
                { label: 'Valore salvato (−20%)', value: fmt(Math.abs(recommended.savedValueBear)), color: 'var(--live-green)' },
              ].map(({ label, value, color }) => (
                <div key={label}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 2 }}>{label}</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color }}>{value}</div>
                </div>
              ))}
            </div>

            {/* Motivazione */}
            <p style={{
              fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6,
              borderLeft: '2px solid rgba(168,255,0,0.3)', paddingLeft: 10,
            }}>
              {result.rankingMotivation}
            </p>
          </div>

          {/* Score breakdown toggle */}
          <div style={{ minWidth: 140 }}>
            <button
              style={{
                background: 'none', border: '1px solid var(--border-default)',
                borderRadius: 6, padding: '6px 10px', color: 'var(--text-secondary)',
                fontSize: 11, display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer',
              }}
              onClick={() => setShowScoreBreakdown((v) => !v)}
            >
              Breakdown Score
              {showScoreBreakdown ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            </button>

            {showScoreBreakdown && (
              <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 5 }}>
                {[
                  { label: 'Downside (35%)', v: recommended.scores.downsideScore },
                  { label: 'Costo (20%)',    v: recommended.scores.costScore },
                  { label: 'Liquidità (15%)',v: recommended.scores.liquidityScore },
                  { label: 'Upside (15%)',   v: recommended.scores.upsideScore },
                  { label: 'Semplicità (10%)',v: recommended.scores.simplicityScore },
                  { label: 'Basis (5%)',     v: recommended.scores.basisScore },
                ].map(({ label, v }) => (
                  <div key={label}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 2 }}>{label}</div>
                    <ScoreBar value={v} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Pros / Cons */}
        <ProsCons pros={recommended.pros} cons={recommended.cons} />

        {/* Greeks (solo per opzioni) */}
        {recommended.greeks && (
          <GreeksPanel greeks={recommended.greeks} strategyName={recommended.name} />
        )}

        {/* Confronto payoff vs baseline */}
        <PayoffComparisonTable recommended={recommended} baseline={baseline} />
      </div>

      {/* Tabella ranking tutte le strategie */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{
          padding: '12px 16px',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex', alignItems: 'center', gap: 8,
        }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', letterSpacing: '0.05em' }}>
            RANKING STRATEGIE CANDIDATE
          </span>
          <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
            nozionale {result.notional.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })}
            {' · '}vol {(result.volatility * 100).toFixed(0)}%
            {' · '}orizzonte {result.horizon}
          </span>
        </div>

        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 40 }}>#</th>
              <th>STRATEGIA</th>
              <th style={{ width: 130 }}>SCORE</th>
              <th>COSTO HEDGE</th>
              <th>MARGINE</th>
              <th>PROTEZIONE ↓</th>
              <th>UPSIDE ↑</th>
              <th>SALVATO −20%</th>
            </tr>
          </thead>
          <tbody>
            {candidates
              .filter((c) => c.applicable)
              .map((c, i) => (
                <CandidateRow
                  key={c.type}
                  c={c}
                  rank={i + 1}
                  isRecommended={c.type === recommended.type}
                  isBaseline={false}
                />
              ))}
            {/* Baseline non hedged */}
            <CandidateRow
              c={baseline}
              rank={0}
              isRecommended={false}
              isBaseline={true}
            />
            {/* Non applicabili (grigiati) */}
            {candidates
              .filter((c) => !c.applicable)
              .map((c) => (
                <CandidateRow key={c.type} c={c} rank={0} isRecommended={false} isBaseline={false} />
              ))}
          </tbody>
        </table>

        {/* Footer con rationale strategie alternative */}
        {alternatives.length > 0 && (
          <div style={{ padding: '12px 16px', borderTop: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>
              NOTE ALTERNATIVE
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {alternatives.slice(0, 2).map((alt) => (
                <div key={alt.type} style={{ display: 'flex', gap: 8 }}>
                  <span style={{
                    fontSize: 10, color: 'var(--text-muted)',
                    minWidth: 90, paddingTop: 1,
                  }}>
                    {TYPE_LABEL[alt.type]}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    {alt.rationale}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Assunzioni toggle */}
      <div style={{ marginTop: 10 }}>
        <button
          style={{
            background: 'none', border: 'none', padding: '4px 0',
            color: 'var(--text-muted)', fontSize: 11,
            display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer',
          }}
          onClick={() => setShowAssumptions((v) => !v)}
        >
          <Info size={11} />
          {showAssumptions ? 'Nascondi assunzioni' : 'Mostra assunzioni del modello'}
          {showAssumptions ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
        </button>

        {showAssumptions && (
          <div style={{
            marginTop: 6, padding: '10px 14px',
            background: 'var(--bg-surface)', borderRadius: 6,
            border: '1px solid var(--border-subtle)',
          }}>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 6 }}>
              ASSUNZIONI ESPLICITE DEL MODELLO
            </div>
            <ul style={{ paddingLeft: 16, margin: 0 }}>
              {result.assumptions.map((a, i) => (
                <li key={i} style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 3 }}>
                  {a}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};
