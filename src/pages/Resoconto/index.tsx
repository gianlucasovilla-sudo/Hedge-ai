import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Printer, Plus, AlertTriangle } from 'lucide-react';
import logoImg from '../../assets/logo.png';
import ReactMarkdown from 'react-markdown';
import { useStrategyStore } from '../../store/useStrategyStore';
import { useExposureStore } from '../../store/useExposureStore';
import { useClientStore } from '../../store/useClientStore';
import { useProfileStore } from '../../store/useProfileStore';

function fmtPct(n: number): string {
  return `${n >= 0 ? '+' : ''}${n.toFixed(1)}%`;
}

function fmtDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('it-IT', {
      day: 'numeric', month: 'long', year: 'numeric',
    });
  } catch {
    return iso;
  }
}

function confidenceLabel(score: number): string {
  if (score >= 75) return 'ALTA';
  if (score >= 50) return 'MEDIA';
  return 'BASSA';
}

export const Resoconto: React.FC = () => {
  const navigate = useNavigate();

  const activeClientId   = useClientStore((s) => s.activeClientId);
  const clients          = useClientStore((s) => s.clients);
  const activeClient     = clients.find((c) => c.id === activeClientId) ?? clients[0];
  const getClientData    = useProfileStore((s) => s.getClientData);
  const clientData       = getClientData(activeClientId);
  const clientProfile    = clientData.profile;

  const exposures        = useExposureStore((s) => s.getExposures(activeClientId));
  const activeStrategy   = useStrategyStore((s) => s.activeStrategy);
  const engineResult     = useStrategyStore((s) => s.engineResult);

  const today = new Date().toLocaleDateString('it-IT', {
    day: 'numeric', month: 'long', year: 'numeric',
  });

  // Strategia label: nome + "— Commodity1 & Commodity2"
  const commodityLabel = exposures.map((e) => e.commodity).join(' & ');
  const strategiaLabel = activeStrategy
    ? `${activeStrategy.strategyName}${commodityLabel ? ` — ${commodityLabel}` : ''}`
    : '—';

  // Leg principale (BUY)
  const mainLeg = activeStrategy?.legs?.find((l) => l.side === 'BUY') ?? activeStrategy?.legs?.[0];
  const hedgeCostEur = activeStrategy
    ? Math.round(activeStrategy.hedgeCost)
    : 0;

  const score = activeStrategy?.confidenceScore ?? engineResult?.recommended?.compositeScore ?? 0;

  return (
    <div className="page">
      {/* Top bar — solo a schermo, non stampata */}
      <div className="page-header no-print" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div>
            <h1 className="page-title">Resoconto</h1>
            <p className="page-subtitle">Report PDF generato dai dati live del terminale</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={14} /> Stampa / Salva PDF
          </button>
          <button className="btn btn-secondary" onClick={() => navigate('/strategy')}>
            <Plus size={14} /> Nuova Analisi
          </button>
        </div>
      </div>

      {/* ── Documento PDF ── */}
      <div className="resco-doc">

        {/* ── Logo header ── */}
        <div className="resco-logo-row">
          <div className="resco-logo">
            <img src={logoImg} alt="Hedge AI" style={{ height: 40, width: 'auto', objectFit: 'contain' }} />
          </div>
          <div className="resco-report-label">REPORT AI — ANALISI HEDGING</div>
        </div>

        {/* ── Green divider ── */}
        <div className="resco-divider" />

        {/* ── Client info card ── */}
        <div className="resco-client-card">
          <div className="resco-client-row">
            <span className="resco-client-key">Cliente:</span>
            <span className="resco-client-val">
              {clientProfile.ragioneSociale || activeClient?.displayName || '—'}
            </span>
          </div>
          {clientProfile.piva && (
            <div className="resco-client-row">
              <span className="resco-client-key">Partita IVA:</span>
              <span className="resco-client-val">{clientProfile.piva}</span>
            </div>
          )}
          <div className="resco-client-row">
            <span className="resco-client-key">Data Report:</span>
            <span className="resco-client-val">{today}</span>
          </div>
          <div className="resco-client-row">
            <span className="resco-client-key">Strategia:</span>
            <span className="resco-client-val">{strategiaLabel}</span>
          </div>
        </div>

        {/* ── AI Analysis ── */}
        <div className="resco-ai-section">
          <h2 className="resco-ai-title">Analisi AI — Strategia Selezionata</h2>

          {!activeStrategy ? (
            <p className="resco-ai-body">
              Nessuna strategia attiva. Vai su AI Strategy Engine per selezionarne una.
            </p>
          ) : (
            <>
              {/* Rationale text */}
              <div className="resco-ai-body resco-markdown">
                <ReactMarkdown>{activeStrategy.rationale}</ReactMarkdown>
              </div>

              {/* Score / Confidenza / Modello */}
              <div className="resco-ai-meta">
                <div><span className="resco-ai-meta-key">Score composito</span> {score}/100</div>
                <div><span className="resco-ai-meta-key">Confidenza:</span> {confidenceLabel(score)}</div>
                <div><span className="resco-ai-meta-key">Modello</span> GARCH applicato alla volatilità storica</div>
              </div>
            </>
          )}
        </div>

        {/* ── Metrics boxes ── */}
        {activeStrategy && (
          <div className="resco-metrics-row">
            <div className="resco-metric-box">
              <span className="resco-metric-label">Protezione:</span>
              <span className="resco-metric-val resco-green">{activeStrategy.confidenceScore}%</span>
            </div>
            <div className="resco-metric-box">
              <span className="resco-metric-label">ROI Atteso:</span>
              <span className={`resco-metric-val ${activeStrategy.expectedRoi >= 0 ? 'resco-green' : 'resco-red'}`}>
                {fmtPct(activeStrategy.expectedRoi)}
              </span>
            </div>
            <div className="resco-metric-box">
              <span className="resco-metric-label">Worst-case:</span>
              <span className={`resco-metric-val ${activeStrategy.worstCaseRoi >= 0 ? 'resco-green' : 'resco-red'}`}>
                {fmtPct(activeStrategy.worstCaseRoi)}
              </span>
            </div>
          </div>
        )}

        {/* ── Derivativo Consigliato ── */}
        {activeStrategy && mainLeg && (
          <div className="resco-deriv-card">
            <div className="resco-deriv-title">Derivativo Consigliato</div>
            <div className="resco-deriv-body">
              {mainLeg.side} {mainLeg.instrument}
              {mainLeg.underlying ? ` — ${mainLeg.underlying}` : ''}
              {mainLeg.strike != null ? ` — Strike: ${mainLeg.strike.toFixed(2)}` : ''}
              {mainLeg.expiry ? ` — Scadenza: ${fmtDate(mainLeg.expiry)}` : ''}
              {` — Qty: ${mainLeg.quantity.toLocaleString('it-IT')}${mainLeg.ticker ? ` ${mainLeg.ticker}` : ''}`}
              {` — Costo Hedge: ${hedgeCostEur}€`}
            </div>
          </div>
        )}

        {/* ── Divider ── */}
        <div className="resco-divider" style={{ marginTop: 32, marginBottom: 16 }} />

        {/* ── Footer disclaimer ── */}
        <div className="resco-footer">
          <AlertTriangle size={13} color="var(--warning)" style={{ flexShrink: 0, marginTop: 1 }} />
          <em>
            Consiglio finanziario senza vincolo. Ci sono dei rischi nell'investire in strumenti
            finanziari. HedgeAI non è un consulente finanziario regolamentato. Questa analisi
            è generata da un sistema AI a scopo informativo.
          </em>
        </div>
      </div>
    </div>
  );
};
