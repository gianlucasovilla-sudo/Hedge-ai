import React, { useState } from 'react';
import {
  Bell, BellOff, Plus, Trash2, AlertTriangle, TrendingDown,
  TrendingUp, Shield, CheckCircle, Circle, Filter,
} from 'lucide-react';
import { useClientStore }   from '../../store/useClientStore';
import { useExposureStore } from '../../store/useExposureStore';
import { useBalanceStore }  from '../../store/useBalanceStore';
import { Exposure }         from '../../types';

// ── Types ─────────────────────────────────────────────────────────────────────

type AlertType    = 'PRICE_BELOW' | 'PRICE_ABOVE' | 'VAR_LIMIT' | 'PNL_LIMIT' | 'HEDGE_EXPIRY';
type AlertStatus  = 'ACTIVE' | 'TRIGGERED' | 'SNOOZED' | 'DISABLED';
type AlertSeverity= 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

interface Alert {
  id: string;
  exposureId: string;
  commodityName: string;
  type: AlertType;
  severity: AlertSeverity;
  threshold: number;
  currentValue: number;
  status: AlertStatus;
  triggeredAt?: string;
  createdAt: string;
  label: string;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function fmt(n: number): string {
  return n.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
}
function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString('it-IT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

const TYPE_CONFIG: Record<AlertType, { label: string; description: string; icon: React.ElementType }> = {
  PRICE_BELOW:  { label: 'Prezzo Sotto Soglia', description: 'Avvisa se il prezzo scende sotto il livello impostato', icon: TrendingDown },
  PRICE_ABOVE:  { label: 'Prezzo Sopra Soglia', description: 'Avvisa se il prezzo sale sopra il livello impostato',  icon: TrendingUp },
  VAR_LIMIT:    { label: 'VaR Limite',          description: 'Avvisa se il VaR supera la soglia di rischio',         icon: Shield },
  PNL_LIMIT:    { label: 'P&L Negativo',        description: 'Avvisa se il P&L scende sotto la perdita massima',    icon: AlertTriangle },
  HEDGE_EXPIRY: { label: 'Scadenza Copertura',  description: 'Avvisa quando una copertura si avvicina alla scadenza', icon: Bell },
};

const SEVERITY_CONFIG: Record<AlertSeverity, { color: string; bg: string; label: string }> = {
  LOW:      { color: '#4da6ff', bg: '#4da6ff22', label: 'Bassa' },
  MEDIUM:   { color: '#ffb020', bg: '#ffb02022', label: 'Media' },
  HIGH:     { color: '#ff6b35', bg: '#ff6b3522', label: 'Alta'  },
  CRITICAL: { color: '#ff4d6d', bg: '#ff4d6d22', label: 'Critica' },
};

const STATUS_CONFIG: Record<AlertStatus, { color: string; label: string }> = {
  ACTIVE:    { color: '#a8ff00', label: 'Attivo'   },
  TRIGGERED: { color: '#ff4d6d', label: 'Scattato' },
  SNOOZED:   { color: '#ffb020', label: 'Sospeso'  },
  DISABLED:  { color: '#4a5a4a', label: 'Disattivo'},
};

// Simulate current price from exposure id
function simulateCurrentPrice(exposure: Exposure): number {
  const seed = exposure.id.charCodeAt(0) * 13 + exposure.id.charCodeAt(1) * 7;
  const rand = Math.sin(seed * 0.1) * 0.05; // ±5% max
  return exposure.spotPrice * (1 + rand);
}

// Build default alerts for an exposure
function buildDefaultAlerts(exposure: Exposure): Alert[] {
  const now = new Date().toISOString();
  const currentPrice = simulateCurrentPrice(exposure);
  const priceChgPct = (currentPrice - exposure.spotPrice) / exposure.spotPrice;
  const alerts: Alert[] = [];

  // Price drop alert at -5%
  const lowerThreshold = exposure.spotPrice * 0.95;
  alerts.push({
    id: `${exposure.id}_price_below`,
    exposureId: exposure.id,
    commodityName: exposure.commodity,
    type: 'PRICE_BELOW',
    severity: 'HIGH',
    threshold: lowerThreshold,
    currentValue: currentPrice,
    status: currentPrice < lowerThreshold ? 'TRIGGERED' : 'ACTIVE',
    triggeredAt: currentPrice < lowerThreshold ? now : undefined,
    createdAt: exposure.createdAt,
    label: `${exposure.commodity} sotto ${lowerThreshold.toFixed(2)}`,
  });

  // Price rise alert at +8%
  const upperThreshold = exposure.spotPrice * 1.08;
  alerts.push({
    id: `${exposure.id}_price_above`,
    exposureId: exposure.id,
    commodityName: exposure.commodity,
    type: 'PRICE_ABOVE',
    severity: 'MEDIUM',
    threshold: upperThreshold,
    currentValue: currentPrice,
    status: currentPrice > upperThreshold ? 'TRIGGERED' : 'ACTIVE',
    triggeredAt: currentPrice > upperThreshold ? now : undefined,
    createdAt: exposure.createdAt,
    label: `${exposure.commodity} sopra ${upperThreshold.toFixed(2)}`,
  });

  // Hedge expiry if no strategy
  if (!exposure.linkedDerivativeId) {
    alerts.push({
      id: `${exposure.id}_hedge_expiry`,
      exposureId: exposure.id,
      commodityName: exposure.commodity,
      type: 'HEDGE_EXPIRY',
      severity: 'MEDIUM',
      threshold: 30,
      currentValue: 0,
      status: 'ACTIVE',
      createdAt: exposure.createdAt,
      label: `Nessuna copertura su ${exposure.commodity}`,
    });
  }

  // VaR limit
  const dailyVol: Record<string, number> = {
    ENERGY: 0.02, METALS: 0.015, AGRICULTURE: 0.018, DAIRY: 0.012, FX: 0.007, RATES: 0.005,
  };
  const sigma = dailyVol[exposure.category] ?? 0.015;
  const var99 = exposure.spotPrice * exposure.quantity * sigma * 2.326;
  const varThreshold = exposure.maxHedgeBudget ?? (exposure.spotPrice * exposure.quantity * 0.05);
  alerts.push({
    id: `${exposure.id}_var`,
    exposureId: exposure.id,
    commodityName: exposure.commodity,
    type: 'VAR_LIMIT',
    severity: var99 > varThreshold ? 'CRITICAL' : 'LOW',
    threshold: varThreshold,
    currentValue: var99,
    status: var99 > varThreshold ? 'TRIGGERED' : 'ACTIVE',
    triggeredAt: var99 > varThreshold ? now : undefined,
    createdAt: exposure.createdAt,
    label: `VaR 99% supera budget ${exposure.commodity}`,
  });

  return alerts;
}

// ── New Alert Form ────────────────────────────────────────────────────────────

const NewAlertForm: React.FC<{
  exposures: Exposure[];
  onAdd: (alert: Alert) => void;
  onCancel: () => void;
}> = ({ exposures, onAdd, onCancel }) => {
  const [exposureId, setExposureId] = useState(exposures[0]?.id ?? '');
  const [type, setType]             = useState<AlertType>('PRICE_BELOW');
  const [severity, setSeverity]     = useState<AlertSeverity>('MEDIUM');
  const [threshold, setThreshold]   = useState('');

  const exposure = exposures.find(e => e.id === exposureId);

  function handleSubmit() {
    if (!exposure || !threshold) return;
    const alert: Alert = {
      id: `custom_${Date.now()}`,
      exposureId,
      commodityName: exposure.commodity,
      type,
      severity,
      threshold: parseFloat(threshold),
      currentValue: simulateCurrentPrice(exposure),
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
      label: `${TYPE_CONFIG[type].label} — ${exposure.commodity}`,
    };
    onAdd(alert);
  }

  return (
    <div style={{
      background: '#0d120d', border: '1px solid #2a3a2a',
      borderRadius: 12, padding: 20, marginBottom: 20,
    }}>
      <div style={{ fontWeight: 700, color: '#e8f5e9', marginBottom: 14 }}>Nuovo Alert</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        {/* Exposure */}
        <div>
          <label style={{ fontSize: 11, color: '#718270', display: 'block', marginBottom: 5 }}>Esposizione</label>
          <select
            value={exposureId}
            onChange={e => setExposureId(e.target.value)}
            style={{
              width: '100%', background: '#111811', border: '1px solid #1e2a1e',
              borderRadius: 7, padding: '8px 10px', color: '#e8f5e9', fontSize: 13,
            }}
          >
            {exposures.map(exp => (
              <option key={exp.id} value={exp.id}>{exp.commodity}</option>
            ))}
          </select>
        </div>

        {/* Type */}
        <div>
          <label style={{ fontSize: 11, color: '#718270', display: 'block', marginBottom: 5 }}>Tipo Alert</label>
          <select
            value={type}
            onChange={e => setType(e.target.value as AlertType)}
            style={{
              width: '100%', background: '#111811', border: '1px solid #1e2a1e',
              borderRadius: 7, padding: '8px 10px', color: '#e8f5e9', fontSize: 13,
            }}
          >
            {Object.entries(TYPE_CONFIG).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
        </div>

        {/* Threshold */}
        <div>
          <label style={{ fontSize: 11, color: '#718270', display: 'block', marginBottom: 5 }}>
            Soglia {type === 'VAR_LIMIT' || type === 'PNL_LIMIT' ? '(EUR)' : `(${exposure?.currency ?? ''})`}
          </label>
          <input
            type="number"
            value={threshold}
            onChange={e => setThreshold(e.target.value)}
            placeholder={exposure ? `Spot: ${exposure.spotPrice.toFixed(2)}` : ''}
            style={{
              width: '100%', boxSizing: 'border-box',
              background: '#111811', border: '1px solid #1e2a1e',
              borderRadius: 7, padding: '8px 10px', color: '#e8f5e9', fontSize: 13,
            }}
          />
        </div>

        {/* Severity */}
        <div>
          <label style={{ fontSize: 11, color: '#718270', display: 'block', marginBottom: 5 }}>Severità</label>
          <select
            value={severity}
            onChange={e => setSeverity(e.target.value as AlertSeverity)}
            style={{
              width: '100%', background: '#111811', border: '1px solid #1e2a1e',
              borderRadius: 7, padding: '8px 10px', color: '#e8f5e9', fontSize: 13,
            }}
          >
            {Object.entries(SEVERITY_CONFIG).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
        <button
          onClick={handleSubmit}
          style={{
            background: '#a8ff00', border: 'none', borderRadius: 8,
            padding: '9px 18px', color: '#0b0e0b',
            fontWeight: 700, fontSize: 13, cursor: 'pointer',
          }}
        >
          Aggiungi Alert
        </button>
        <button
          onClick={onCancel}
          style={{
            background: '#1e2a1e', border: 'none', borderRadius: 8,
            padding: '9px 18px', color: '#718270',
            fontSize: 13, cursor: 'pointer',
          }}
        >
          Annulla
        </button>
      </div>
    </div>
  );
};

// ── Alert Card ────────────────────────────────────────────────────────────────

const AlertCard: React.FC<{
  alert: Alert;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}> = ({ alert, onToggle, onDelete }) => {
  const TypeIcon = TYPE_CONFIG[alert.type].icon;
  const sevCfg   = SEVERITY_CONFIG[alert.severity];
  const stsCfg   = STATUS_CONFIG[alert.status];

  return (
    <div style={{
      background: '#0d120d',
      border: `1px solid ${alert.status === 'TRIGGERED' ? '#ff4d6d44' : '#1e2a1e'}`,
      borderRadius: 10, padding: '14px 18px',
      display: 'flex', alignItems: 'center', gap: 14,
      opacity: alert.status === 'DISABLED' ? 0.5 : 1,
    }}>
      {/* Icon */}
      <div style={{
        width: 36, height: 36, borderRadius: 8,
        background: sevCfg.bg, display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
      }}>
        <TypeIcon size={16} color={sevCfg.color} />
      </div>

      {/* Info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: '#e8f5e9' }}>{alert.label}</span>
          <span style={{
            fontSize: 9, fontWeight: 700, color: sevCfg.color,
            background: sevCfg.bg, borderRadius: 3, padding: '1px 5px',
          }}>{sevCfg.label.toUpperCase()}</span>
        </div>
        <div style={{ fontSize: 11, color: '#718270' }}>
          Soglia: {alert.threshold.toFixed(2)} · Corrente: {alert.currentValue.toFixed(2)}
          {alert.triggeredAt && ` · Scattato: ${fmtDate(alert.triggeredAt)}`}
        </div>
      </div>

      {/* Status */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <Circle size={6} color={stsCfg.color} fill={stsCfg.color} />
        <span style={{ fontSize: 11, color: stsCfg.color, fontWeight: 600 }}>{stsCfg.label}</span>
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', gap: 6 }}>
        <button
          onClick={() => onToggle(alert.id)}
          title={alert.status === 'DISABLED' ? 'Attiva' : 'Disattiva'}
          style={{
            background: '#1e2a1e', border: 'none', borderRadius: 6,
            padding: '6px 8px', cursor: 'pointer',
            color: alert.status === 'DISABLED' ? '#a8ff00' : '#718270',
          }}
        >
          {alert.status === 'DISABLED' ? <Bell size={13} /> : <BellOff size={13} />}
        </button>
        <button
          onClick={() => onDelete(alert.id)}
          title="Elimina"
          style={{
            background: '#2a1e1e', border: 'none', borderRadius: 6,
            padding: '6px 8px', cursor: 'pointer', color: '#ff4d6d',
          }}
        >
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );
};

// ── Main ──────────────────────────────────────────────────────────────────────

export const Alerts: React.FC = () => {
  const activeClientId = useClientStore((s) => s.activeClientId);
  const exposures      = useExposureStore((s) => s.getExposures(activeClientId));

  const [customAlerts, setCustomAlerts] = useState<Alert[]>([]);
  const [showForm, setShowForm]         = useState(false);
  const [filter, setFilter]             = useState<AlertStatus | 'ALL'>('ALL');
  const [disabledIds, setDisabledIds]   = useState<Set<string>>(new Set());

  // Build all alerts from exposures + custom
  const exposureAlerts: Alert[] = exposures.flatMap(buildDefaultAlerts).map(a => ({
    ...a,
    status: disabledIds.has(a.id) ? 'DISABLED' : a.status,
  }));
  const allAlerts = [...exposureAlerts, ...customAlerts].map(a => ({
    ...a,
    status: disabledIds.has(a.id) ? ('DISABLED' as AlertStatus) : a.status,
  }));

  const triggered = allAlerts.filter(a => a.status === 'TRIGGERED');
  const active    = allAlerts.filter(a => a.status === 'ACTIVE');
  const disabled  = allAlerts.filter(a => a.status === 'DISABLED');

  const filtered = filter === 'ALL' ? allAlerts : allAlerts.filter(a => a.status === filter);

  function handleToggle(id: string) {
    setDisabledIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function handleDelete(id: string) {
    setCustomAlerts(prev => prev.filter(a => a.id !== id));
  }

  if (exposures.length === 0) {
    return (
      <div style={{ padding: 40, textAlign: 'center' }}>
        <Bell size={48} color="#1e2a1e" style={{ marginBottom: 16 }} />
        <div style={{ fontSize: 18, fontWeight: 600, color: '#718270', marginBottom: 8 }}>
          Nessun alert configurabile
        </div>
        <div style={{ fontSize: 13, color: '#4a5a4a' }}>
          Aggiungi almeno un'esposizione per generare alert automatici.
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '24px', maxWidth: 900, margin: '0 auto' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <Bell size={22} color="#a8ff00" />
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: '#e8f5e9' }}>Alert</h1>
            {triggered.length > 0 && (
              <span style={{
                background: '#ff4d6d', color: '#fff',
                fontSize: 11, fontWeight: 700, borderRadius: '50%',
                width: 20, height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>{triggered.length}</span>
            )}
          </div>
          <p style={{ margin: 0, fontSize: 12, color: '#718270' }}>
            Notifiche automatiche su prezzi, rischio e coperture.
          </p>
        </div>
        <button
          onClick={() => setShowForm(s => !s)}
          style={{
            display: 'flex', alignItems: 'center', gap: 6,
            background: '#a8ff00', border: 'none', borderRadius: 8,
            padding: '9px 16px', color: '#0b0e0b',
            fontWeight: 700, fontSize: 13, cursor: 'pointer',
          }}
        >
          <Plus size={14} /> Nuovo Alert
        </button>
      </div>

      {/* Triggered banner */}
      {triggered.length > 0 && (
        <div style={{
          background: '#ff4d6d15', border: '1px solid #ff4d6d44',
          borderRadius: 10, padding: '12px 18px', marginBottom: 20,
          display: 'flex', alignItems: 'center', gap: 10,
        }}>
          <AlertTriangle size={16} color="#ff4d6d" />
          <span style={{ fontSize: 13, color: '#ff4d6d', fontWeight: 600 }}>
            {triggered.length} alert {triggered.length === 1 ? 'scattato' : 'scattati'} — verifica le esposizioni in Monitoring
          </span>
        </div>
      )}

      {/* Stats row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 20 }}>
        {[
          { label: 'Totale',    value: allAlerts.length,  color: '#4da6ff' },
          { label: 'Scattati', value: triggered.length,  color: '#ff4d6d' },
          { label: 'Attivi',   value: active.length,     color: '#a8ff00' },
          { label: 'Inattivi', value: disabled.length,   color: '#718270' },
        ].map(({ label, value, color }) => (
          <div key={label} style={{
            background: '#111811', border: '1px solid #1e2a1e',
            borderRadius: 9, padding: '12px 16px', textAlign: 'center',
          }}>
            <div style={{ fontSize: 20, fontWeight: 700, color }}>{value}</div>
            <div style={{ fontSize: 11, color: '#718270', marginTop: 2 }}>{label}</div>
          </div>
        ))}
      </div>

      {/* New alert form */}
      {showForm && (
        <NewAlertForm
          exposures={exposures}
          onAdd={(a) => { setCustomAlerts(prev => [a, ...prev]); setShowForm(false); }}
          onCancel={() => setShowForm(false)}
        />
      )}

      {/* Filter tabs */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
        <Filter size={13} color="#718270" style={{ alignSelf: 'center', marginRight: 4 }} />
        {(['ALL', 'TRIGGERED', 'ACTIVE', 'DISABLED'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            style={{
              background: filter === f ? '#1e2a1e' : 'none',
              border: `1px solid ${filter === f ? '#2a3a2a' : 'transparent'}`,
              borderRadius: 6, padding: '5px 12px',
              color: filter === f ? '#a8ff00' : '#718270',
              fontSize: 12, cursor: 'pointer', fontWeight: filter === f ? 600 : 400,
            }}
          >
            {f === 'ALL' ? 'Tutti' : STATUS_CONFIG[f].label}
            {f !== 'ALL' && <span style={{ marginLeft: 4, opacity: 0.6 }}>({allAlerts.filter(a => a.status === f).length})</span>}
          </button>
        ))}
      </div>

      {/* Alert list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#718270', fontSize: 13 }}>
            <CheckCircle size={32} color="#1e2a1e" style={{ marginBottom: 12, display: 'block', margin: '0 auto 12px' }} />
            Nessun alert in questa categoria
          </div>
        ) : (
          filtered.map(alert => (
            <AlertCard
              key={alert.id}
              alert={alert}
              onToggle={handleToggle}
              onDelete={handleDelete}
            />
          ))
        )}
      </div>

      {/* Legend */}
      <div style={{
        marginTop: 24, background: '#0d120d', border: '1px solid #1e2a1e',
        borderRadius: 10, padding: '14px 18px',
      }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: '#718270', marginBottom: 8 }}>LEGENDA SEVERITÀ</div>
        <div style={{ display: 'flex', gap: 16 }}>
          {Object.entries(SEVERITY_CONFIG).map(([k, v]) => (
            <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: v.color }} />
              <span style={{ fontSize: 11, color: '#718270' }}>{v.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
