import React, { useState, useRef } from 'react';
import { Plus, Upload, Trash2, Edit2, Archive, BookOpen, X, Info } from 'lucide-react';
import { useExposureStore } from '../../store/useExposureStore';
import { useStrategyStore } from '../../store/useStrategyStore';
import { useClientStore } from '../../store/useClientStore';
import { StrategyRecommendationService } from '../../services/StrategyRecommendationService';
import { StrategyEngine } from '../../services/StrategyEngine';
import { DerivativesRepository } from '../../services/DerivativesRepository';
import { Exposure, DerivativeInstrument } from '../../types';
import { DerivativeSelection } from '../../components/ui/DerivativeSelector';
import { StrategyEnginePanel } from '../../components/strategy/StrategyEnginePanel';

const CATEGORY_OPTIONS = [
  { value: 'ENERGY',      label: 'Energy' },
  { value: 'METALS',      label: 'Metals' },
  { value: 'AGRICULTURE', label: 'Agriculture' },
  { value: 'DAIRY',       label: 'Dairy & Latte' },
  { value: 'FX',          label: 'FX' },
  { value: 'RATES',       label: 'Rates' },
];

const CATEGORY_COLORS: Record<string, string> = {
  ENERGY:      '#ffb020',
  METALS:      '#4da6ff',
  AGRICULTURE: '#a8ff00',
  DAIRY:       '#e0f0ff',
  FX:          '#00ff88',
  RATES:       '#c084fc',
};

interface ExposureForm {
  name: string;
  commodity: string;
  category: Exposure['category'];
  quantity: string;
  unit: string;
  hedgeValue: string;
  currency: string;
  horizon: string;
  hedgeRatio: number;
  riskTolerance: 'LOW' | 'MEDIUM' | 'HIGH';
  maxHedgeBudget: string;
  linkedDerivative: DerivativeSelection | null;
  clientSellPrice: string;
}

const defaultForm: ExposureForm = {
  name:             '',
  commodity:        '',
  category:         'ENERGY',
  quantity:         '',
  unit:             'ton',
  hedgeValue:       '',
  currency:         'EUR',
  horizon:          '6M',
  hedgeRatio:       80,
  riskTolerance:    'MEDIUM',
  maxHedgeBudget:   '',
  linkedDerivative: null,
  clientSellPrice:  '',
};

function toSelection(i: DerivativeInstrument): DerivativeSelection {
  return {
    instrument: i,
    ticker: i.ticker,
    underlying: i.underlying,
    type: i.type,
    optionType: i.optionType,
    strike: i.strike,
    expiry: i.expiry,
    contractSize: i.contractSize,
    multiplier: i.multiplier,
    currency: i.currency,
    exchange: i.exchange,
    segment: i.segment,
  };
}

// ── Auto-strategy computation ─────────────────────────────────────────────────
interface AutoStrategy {
  strategyType: 'PUT_PROTECTION' | 'COLLAR' | 'SHORT_FUTURE';
  label: string;
  instrument: ReturnType<typeof DerivativesRepository.getAll>[0];
  ticker: string;
  strike?: number;
  optionCost: number;
  currency: string;
  protectionFloor?: number;
  rationale: string;
  score: number;
  collarCall?: ReturnType<typeof DerivativesRepository.getAll>[0];
  collarCallCost?: number;
}

function computeAutoStrategy(
  underlying: string,
  clientSellPrice: number,
  riskTolerance: 'LOW' | 'MEDIUM' | 'HIGH',
): AutoStrategy | null {
  if (!underlying || !clientSellPrice || clientSellPrice <= 0) return null;
  const all = DerivativesRepository.getAll();

  // Target strike: 90-96% of clientSellPrice for PUT (protection floor)
  const strikeRatio = riskTolerance === 'LOW' ? 0.96 : riskTolerance === 'MEDIUM' ? 0.92 : 0.88;
  const targetStrike = clientSellPrice * strikeRatio;
  const today = new Date();

  // Find PUT options on same underlying with future expiry
  const puts = all.filter(
    (i) => i.underlying === underlying &&
           i.type === 'OPTION' &&
           i.optionType === 'PUT' &&
           new Date(i.expiry) > today
  );

  if (puts.length > 0) {
    // Score PUTs: prefer strike closest to targetStrike, earlier expiry
    const scored = puts.map((i) => {
      const q = DerivativesRepository.getQuote(i.id);
      const strikeDiff = i.strike !== undefined ? Math.abs(i.strike - targetStrike) / targetStrike : 1;
      const daysToExpiry = (new Date(i.expiry).getTime() - today.getTime()) / 86400000;
      const timeScore = daysToExpiry < 200 ? 1 - daysToExpiry / 400 : 0.3;
      const score = (1 - Math.min(strikeDiff, 1)) * 0.7 + timeScore * 0.3;
      return { i, q, score, cost: q?.last ?? 0 };
    });
    scored.sort((a, b) => b.score - a.score);
    const best = scored[0];

    // Try to find a matching CALL for collar (strike ~108-115% of sell price)
    const callTarget = clientSellPrice * (riskTolerance === 'LOW' ? 1.08 : riskTolerance === 'MEDIUM' ? 1.10 : 1.15);
    const calls = all.filter(
      (i) => i.underlying === underlying &&
             i.type === 'OPTION' &&
             i.optionType === 'CALL' &&
             new Date(i.expiry) > today
    );
    const bestCall = calls.map((i) => {
      const q = DerivativesRepository.getQuote(i.id);
      const diff = i.strike !== undefined ? Math.abs(i.strike - callTarget) / callTarget : 1;
      return { i, q, diff };
    }).sort((a, b) => a.diff - b.diff)[0];

    const putCost = best.cost;
    const collarCost = bestCall ? Math.max(0, putCost - (bestCall.q?.last ?? 0)) : null;

    if (riskTolerance !== 'HIGH' && bestCall && collarCost !== null && collarCost < putCost * 0.6) {
      // Collar is significantly cheaper → recommend collar
      return {
        strategyType: 'COLLAR',
        label: 'Collar (PUT + CALL venduto)',
        instrument: best.i,
        ticker: best.i.ticker,
        strike: best.i.strike,
        optionCost: collarCost,
        currency: best.i.currency,
        protectionFloor: best.i.strike,
        rationale: `BUY PUT K${best.i.strike} + SELL CALL K${bestCall.i.strike} → costo netto ${collarCost.toFixed(4)} ${best.i.currency}. Protezione sotto ${best.i.strike ?? '—'}, upside limitato sopra ${bestCall.i.strike ?? '—'}.`,
        score: best.score,
        collarCall: bestCall.i,
        collarCallCost: bestCall.q?.last,
      };
    }

    return {
      strategyType: 'PUT_PROTECTION',
      label: 'PUT Protection',
      instrument: best.i,
      ticker: best.i.ticker,
      strike: best.i.strike,
      optionCost: putCost,
      currency: best.i.currency,
      protectionFloor: best.i.strike,
      rationale: `BUY PUT K${best.i.strike ?? '—'} scad. ${best.i.expiry.slice(0, 7)} → pavimento di protezione a ${best.i.strike ?? '—'} ${best.i.currency}. Premio: ${putCost} ${best.i.currency}.`,
      score: best.score,
    };
  }

  // Fallback: short future hedge
  const futures = all.filter(
    (i) => i.underlying === underlying &&
           i.type === 'FUTURE' &&
           new Date(i.expiry) > today
  );
  if (futures.length === 0) return null;
  futures.sort((a, b) => new Date(a.expiry).getTime() - new Date(b.expiry).getTime());
  const fut = futures[0];
  const fq = DerivativesRepository.getQuote(fut.id);
  return {
    strategyType: 'SHORT_FUTURE',
    label: 'Short Future (copertura totale)',
    instrument: fut,
    ticker: fut.ticker,
    optionCost: 0,
    currency: fut.currency,
    rationale: `SHORT FUTURE ${fut.ticker} scad. ${fut.expiry.slice(0, 7)} — Prezzo lock-in: ${fq?.last ?? '—'} ${fut.currency}. Copertura completa senza costo premium.`,
    score: 0.75,
  };
}

export const Exposures: React.FC = () => {
  const activeClientId = useClientStore((s) => s.activeClientId);
  const { getExposures, addExposure, removeExposure, updateExposure } = useExposureStore();
  const exposures = getExposures(activeClientId);
  const { setRecommendations, setEngineResult, engineResult } = useStrategyStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm]           = useState<ExposureForm>(defaultForm);
  const [formError, setFormError] = useState('');
  const [activeTab, setActiveTab] = useState<'esposizioni' | 'analisi'>('esposizioni');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-strategy derived from clientSellPrice + linkedDerivative
  const autoStrategy = React.useMemo(() => {
    const sell = parseFloat(form.clientSellPrice);
    const underlying = form.commodity || form.linkedDerivative?.underlying || '';
    if (!underlying || !sell) return null;
    return computeAutoStrategy(underlying, sell, form.riskTolerance);
  }, [form.clientSellPrice, form.commodity, form.linkedDerivative?.underlying, form.riskTolerance]);

  const runEngine = async (list: Exposure[]) => {
    // Usa il modello ML reale (con fallback automatico se API non disponibile)
    const recs = await StrategyRecommendationService.generateForExposuresAsync(list);
    setRecommendations(recs);
    const eng = StrategyEngine.analyze(list);
    setEngineResult(eng);
  };

  const handleDerivativeSelect = (sel: DerivativeSelection | null) => {
    if (!sel) {
      setForm((f) => ({ ...f, linkedDerivative: null, hedgeValue: '' }));
      return;
    }

    const catMap: Record<string, Exposure['category']> = {
      'Grano Tenero':    'AGRICULTURE',
      'Mais':            'AGRICULTURE',
      'Colza':           'AGRICULTURE',
      'Orzo da Birra':   'AGRICULTURE',
      'Grano Foraggero': 'AGRICULTURE',
      'Zucchero Bianco': 'AGRICULTURE',
      'Caffè Robusta':   'AGRICULTURE',
      'Cacao':           'AGRICULTURE',
      'Patate':          'AGRICULTURE',
      'Natural Gas':     'ENERGY',
      'Brent Crude':     'ENERGY',
      'WTI Crude':       'ENERGY',
      'Gold':            'METALS',
      'Silver':          'METALS',
    };

    setForm((f) => ({
      ...f,
      linkedDerivative: sel,
      commodity:        sel.underlying,
      currency:         sel.currency,
      ...(catMap[sel.underlying] ? { category: catMap[sel.underlying] } : {}),
    }));
  };

  const openAdd = () => {
    setForm(defaultForm);
    setEditingId(null);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (exp: Exposure) => {
    setForm({
      name:             exp.name,
      commodity:        exp.commodity,
      category:         exp.category,
      quantity:         exp.quantity.toString(),
      unit:             exp.unit,
      hedgeValue:       '',
      currency:         exp.currency,
      horizon:          exp.horizon,
      hedgeRatio:       exp.hedgeRatio,
      clientSellPrice:  exp.spotPrice.toString(),
      riskTolerance:    exp.riskTolerance ?? 'MEDIUM',
      maxHedgeBudget:   exp.maxHedgeBudget?.toString() ?? '',
      linkedDerivative: null,
    });
    setEditingId(exp.id);
    setFormError('');
    setModalOpen(true);
  };

  // ── Computed values ──────────────────────────────────────────────────────
  // Contract value per lot = clientSellPrice × contract size (long position)
  const contractValuePerLot = (() => {
    if (!form.linkedDerivative) return null;
    const sellPrice = parseFloat(form.clientSellPrice);
    const size = form.linkedDerivative.contractSize;
    if (!sellPrice || !size) return null;
    return sellPrice * size;
  })();

  // Number of lots = (hedgeValue × hedgeRatio%) / contractValuePerLot
  const computedLots = (() => {
    if (!form.linkedDerivative || contractValuePerLot === null) return null;
    const hedgeVal = parseFloat(form.hedgeValue);
    const ratio    = form.hedgeRatio / 100;
    if (!hedgeVal || contractValuePerLot === 0) return null;
    return Math.floor((hedgeVal * ratio) / contractValuePerLot);
  })();

  const handleSubmit = () => {
    if (!form.name.trim())      { setFormError('Il nome è obbligatorio.'); return; }
    if (!form.commodity.trim()) { setFormError('La commodity è obbligatoria.'); return; }
    if (form.linkedDerivative) {
      if (!form.hedgeValue || isNaN(Number(form.hedgeValue))) {
        setFormError("Inserisci il valore dell'esposizione da coprire."); return;
      }
      if (!form.clientSellPrice || isNaN(Number(form.clientSellPrice))) {
        setFormError('Inserisci il prezzo di vendita del cliente.'); return;
      }
    } else {
      if (!form.quantity || isNaN(Number(form.quantity))) { setFormError('La quantità deve essere un numero.'); return; }
      if (!form.clientSellPrice || isNaN(Number(form.clientSellPrice))) { setFormError('Il prezzo di vendita deve essere un numero.'); return; }
    }

    const finalQuantity = (form.linkedDerivative && computedLots !== null) ? computedLots : parseFloat(form.quantity);
    const finalUnit     = (form.linkedDerivative && computedLots !== null) ? 'lotti' : (form.unit.trim() || 'unit');

    const data: Omit<Exposure, 'id' | 'createdAt'> = {
      name:               form.name.trim(),
      commodity:          form.commodity.trim(),
      category:           form.category,
      quantity:           finalQuantity,
      unit:               finalUnit,
      spotPrice:          parseFloat(form.clientSellPrice),
      currency:           form.currency,
      horizon:            form.horizon,
      hedgeRatio:         form.hedgeRatio,
      riskTolerance:      form.riskTolerance,
      maxHedgeBudget:     form.maxHedgeBudget ? parseFloat(form.maxHedgeBudget) : undefined,
      linkedDerivativeId: form.linkedDerivative?.instrument.id,
    };

    let updatedExposures: Exposure[];
    if (editingId) {
      updateExposure(activeClientId, editingId, data);
      updatedExposures = exposures.map((e) => e.id === editingId ? { ...e, ...data } : e);
    } else {
      const newExp = addExposure(activeClientId, data);
      updatedExposures = [...exposures, newExp];
    }

    runEngine(updatedExposures);
    setModalOpen(false);
  };

  const handleDelete = (id: string) => {
    removeExposure(activeClientId, id);
    const remaining = exposures.filter((e) => e.id !== id);
    runEngine(remaining);
  };

  const handleCsvImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const lines = text.split('\n').filter((l) => l.trim());
      const parsed: Omit<Exposure, 'id' | 'createdAt'>[] = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.trim().replace(/"/g, ''));
        if (cols.length < 5) continue;
        const [name, commodity, category, quantity, unit, spotPrice, currency, horizon] = cols;
        parsed.push({
          name:      name || `Exposure ${i}`,
          commodity: commodity || 'Unknown',
          category:  (['ENERGY','METALS','AGRICULTURE','FX','RATES'].includes(category?.toUpperCase())
            ? category.toUpperCase() : 'ENERGY') as Exposure['category'],
          quantity:  parseFloat(quantity)  || 1000,
          unit:      unit || 'ton',
          spotPrice: parseFloat(spotPrice) || 100,
          currency:  currency || 'EUR',
          horizon:   horizon || '6M',
          hedgeRatio: 80,
        });
      }
      if (parsed.length > 0) {
        const { importExposures, getExposures: getAllExp } = useExposureStore.getState();
        const cid = useClientStore.getState().activeClientId;
        importExposures(cid, parsed);
        runEngine(getAllExp(cid));
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="page">
      {/* Header */}
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="page-title-icon"><BarChartIcon /></div>
          <div>
            <h1 className="page-title">Esposizioni</h1>
            <p className="page-subtitle">ASSET RISK ALLOCATION TERMINAL</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-secondary" onClick={() => fileInputRef.current?.click()}>
            <Upload size={14} /> Importa CSV
          </button>
          <button className="btn btn-primary" onClick={openAdd}>
            <Plus size={14} /> Aggiungi Esposizione
          </button>
        </div>
        <input ref={fileInputRef} type="file" accept=".csv" style={{ display: 'none' }} onChange={handleCsvImport} />
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 16, borderBottom: '1px solid var(--border-subtle)', paddingBottom: 0 }}>
        {([
          { id: 'esposizioni', label: 'Esposizioni' },
          { id: 'analisi',     label: 'Analisi Rischio' },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              fontSize: 12, fontWeight: 600, padding: '8px 16px',
              color: activeTab === tab.id ? 'var(--accent)' : 'var(--text-muted)',
              borderBottom: activeTab === tab.id ? '2px solid var(--accent)' : '2px solid transparent',
              marginBottom: -1,
            }}
          >
            {tab.label}
            {tab.id === 'analisi' && engineResult && (
              <span style={{ marginLeft: 6, fontSize: 9, background: 'rgba(168,255,0,0.15)', color: 'var(--accent)', padding: '1px 5px', borderRadius: 3 }}>
                AI
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab: Esposizioni — Table / Empty state */}
      {activeTab === 'esposizioni' && (<>
      {exposures.length === 0 ? (
        <div className="card" style={{ padding: 64 }}>
          <div className="empty-state">
            <Archive size={48} color="var(--text-muted)" />
            <h3 className="empty-state-title">Nessun dato registrato</h3>
            <p className="empty-state-desc">
              Non hai ancora registrato esposizioni. Aggiungi la tua prima commodity o importa un file CSV.
            </p>
            <div className="empty-state-actions">
              <button className="btn btn-primary" onClick={openAdd}><Plus size={14} /> Aggiungi Esposizione</button>
              <button className="btn btn-secondary" onClick={() => fileInputRef.current?.click()}><Upload size={14} /> Importa CSV</button>
              <button className="btn btn-ghost"><BookOpen size={14} /> Vedi Documentazione</button>
            </div>
          </div>
        </div>
      ) : (
        <div className="card">
          <table className="data-table">
            <thead>
              <tr>
                <th>NAME</th>
                <th>COMMODITY</th>
                <th>CATEGORY</th>
                <th>QUANTITY</th>
                <th>SPOT PRICE</th>
                <th>NOTIONAL</th>
                <th>HEDGE RATIO</th>
                <th>RISK TOL.</th>
                <th>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {exposures.map((exp) => (
                <tr key={exp.id}>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <span className="td-name">{exp.name}</span>
                      {exp.linkedDerivativeId && (
                        <span style={{ fontSize: 10, color: 'var(--accent)', opacity: 0.8 }}>
                          ⬡ derivato collegato
                        </span>
                      )}
                    </div>
                  </td>
                  <td><span className="td-commodity">{exp.commodity}</span></td>
                  <td>
                    <span className="badge" style={{
                      background: `${CATEGORY_COLORS[exp.category]}22`,
                      color: CATEGORY_COLORS[exp.category],
                      border: `1px solid ${CATEGORY_COLORS[exp.category]}44`,
                    }}>
                      {exp.category}
                    </span>
                  </td>
                  <td className="td-mono">{exp.quantity.toLocaleString('it-IT')} {exp.unit}</td>
                  <td className="td-mono">
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <span>{exp.spotPrice.toFixed(2)} {exp.currency}</span>
                      {exp.spotPriceSource && (
                        <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                          {exp.spotPriceSource}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="td-mono">
                    {(exp.quantity * exp.spotPrice).toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })}
                  </td>
                  <td>
                    <div className="hedge-ratio-cell">
                      <div className="hedge-ratio-bar">
                        <div className="hedge-ratio-fill" style={{ width: `${exp.hedgeRatio}%` }} />
                      </div>
                      <span className="td-mono">{exp.hedgeRatio}%</span>
                    </div>
                  </td>
                  <td>
                    {exp.riskTolerance && (
                      <span className="badge" style={{
                        background: exp.riskTolerance === 'LOW' ? 'rgba(77,166,255,0.15)' : exp.riskTolerance === 'HIGH' ? 'rgba(255,77,109,0.15)' : 'rgba(255,176,32,0.15)',
                        color: exp.riskTolerance === 'LOW' ? 'var(--info)' : exp.riskTolerance === 'HIGH' ? 'var(--danger)' : 'var(--warning)',
                        border: `1px solid ${exp.riskTolerance === 'LOW' ? 'rgba(77,166,255,0.3)' : exp.riskTolerance === 'HIGH' ? 'rgba(255,77,109,0.3)' : 'rgba(255,176,32,0.3)'}`,
                        fontSize: 10,
                      }}>
                        {exp.riskTolerance}
                      </span>
                    )}
                  </td>
                  <td>
                    <div className="td-actions">
                      <button className="btn-icon btn-icon-sm" onClick={() => openEdit(exp)} title="Modifica"><Edit2 size={13} /></button>
                      <button className="btn-icon btn-icon-sm btn-icon-danger" onClick={() => handleDelete(exp.id)} title="Elimina"><Trash2 size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      </>)} {/* end activeTab === 'esposizioni' */}

      {/* Tab: Analisi Rischio */}
      {activeTab === 'analisi' && (
        <>
          {exposures.length === 0 ? (
            <div className="card" style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
              Aggiungi almeno una esposizione per vedere l'analisi rischio.
            </div>
          ) : engineResult ? (
            <StrategyEnginePanel result={engineResult} />
          ) : (
            <div className="card" style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
              Analisi AI non ancora generata. Modifica o salva un'esposizione per avviare il motore.
            </div>
          )}
        </>
      )}

      {/* Modal */}
      {modalOpen && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setModalOpen(false); }}>
          <div className="modal modal-lg">
            <div className="modal-header">
              <h2 className="modal-title">{editingId ? 'Modifica Esposizione' : 'Nuova Esposizione'}</h2>
              <button className="btn-icon" onClick={() => setModalOpen(false)}><X size={16} /></button>
            </div>
            <div className="modal-body">

              {/* Commodity selector — long physical position, auto-links front-month future */}
              <div className="form-group">
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  COMMODITY
                  <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 400 }}>
                    — posizione fisica long, collegata automaticamente al future front-month
                  </span>
                </label>
                <select
                  className="form-select"
                  value={form.commodity}
                  onChange={(e) => {
                    const underlying = e.target.value;
                    if (!underlying) {
                      setForm((f) => ({ ...f, commodity: '', linkedDerivative: null, clientSellPrice: '', currency: 'EUR' }));
                      return;
                    }
                    const front = DerivativesRepository.getFrontMonthFuture(underlying);
                    if (front) {
                      const sel = toSelection(front);
                      const quote = DerivativesRepository.getQuote(front.id);
                      handleDerivativeSelect(sel);
                      if (quote?.last != null) setForm((f) => ({ ...f, clientSellPrice: quote.last!.toString() }));
                    } else {
                      setForm((f) => ({ ...f, commodity: underlying, linkedDerivative: null }));
                    }
                  }}
                >
                  <option value="">— Seleziona commodity —</option>
                  {DerivativesRepository.getCommodityUnderlyings().map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
                {form.linkedDerivative && (
                  <div className="autofill-info">
                    <Info size={11} />
                    <span>
                      Collegato a: <strong>{form.linkedDerivative.ticker}</strong>
                      {' · '}{form.linkedDerivative.exchange}
                      {' · '}contract size: <strong>{form.linkedDerivative.contractSize} t</strong>
                      {' · '}spot: <strong>{form.clientSellPrice} {form.currency}</strong>
                    </span>
                  </div>
                )}
              </div>

              <div className="form-section-divider">
                <span>Dati esposizione</span>
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">NOME</label>
                  <input className="form-input" value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="es. Portafoglio Energia Q2" />
                </div>
                <div className="form-group">
                  <label className="form-label">COMMODITY / UNDERLYING</label>
                  <input className="form-input" value={form.commodity}
                    onChange={(e) => setForm({ ...form, commodity: e.target.value })}
                    placeholder="es. Brent Crude Oil"
                    readOnly={!!form.linkedDerivative}
                    style={form.linkedDerivative ? { opacity: 0.6, cursor: 'not-allowed' } : {}}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">CATEGORIA</label>
                  <select className="form-select" value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as Exposure['category'] })}>
                    {CATEGORY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>

                {/* Quantità: manuale se no derivato, altrimenti valore esposizione */}
                {!form.linkedDerivative ? (
                  <div className="form-group">
                    <label className="form-label">QUANTITÀ</label>
                    <div className="input-row">
                      <input className="form-input" type="number" value={form.quantity}
                        onChange={(e) => setForm({ ...form, quantity: e.target.value })} placeholder="10000" />
                      <input className="form-input form-input-sm" value={form.unit}
                        onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="ton" />
                    </div>
                  </div>
                ) : (
                  <div className="form-group">
                    <label className="form-label">
                      VALORE ESPOSIZIONE (€)
                      <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 400, marginLeft: 6 }}>
                        — importo totale da coprire
                      </span>
                    </label>
                    <input
                      className="form-input form-input-mono"
                      type="number"
                      placeholder="es. 5000000"
                      value={form.hedgeValue}
                      onChange={(e) => setForm({ ...form, hedgeValue: e.target.value })}
                    />
                  </div>
                )}


                <div className="form-group">
                  <label className="form-label">ORIZZONTE</label>
                  <select className="form-select" value={form.horizon}
                    onChange={(e) => setForm({ ...form, horizon: e.target.value })}>
                    {['1M','3M','6M','12M','24M'].map((h) => <option key={h} value={h}>{h}</option>)}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">TOLLERANZA AL RISCHIO</label>
                  <select className="form-select" value={form.riskTolerance}
                    onChange={(e) => setForm({ ...form, riskTolerance: e.target.value as 'LOW' | 'MEDIUM' | 'HIGH' })}>
                    <option value="LOW">Bassa — massima protezione, costo secondario</option>
                    <option value="MEDIUM">Media — equilibrio protezione/costo</option>
                    <option value="HIGH">Alta — accetta rischio residuo, minimizza costo</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    PREZZO VENDITA CLIENTE
                    <span style={{ fontSize: 10, color: 'var(--accent)', fontWeight: 400 }}>
                      — prezzo a cui il cliente vende la materia fisica (long)
                    </span>
                  </label>
                  <div className="input-row">
                    <input
                      className="form-input form-input-mono"
                      type="number"
                      step="0.01"
                      placeholder="es. 222.50"
                      value={form.clientSellPrice}
                      onChange={(e) => setForm({ ...form, clientSellPrice: e.target.value })}
                    />
                    <input
                      className="form-input form-input-sm"
                      value={form.currency}
                      onChange={(e) => setForm({ ...form, currency: e.target.value })}
                      placeholder="EUR"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">
                    BUDGET MASSIMO COPERTURA (€)
                    <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 400, marginLeft: 6 }}>
                      — opzionale: filtra strategie fuori budget
                    </span>
                  </label>
                  <input
                    className="form-input form-input-mono"
                    type="number"
                    placeholder="es. 50000"
                    value={form.maxHedgeBudget}
                    onChange={(e) => setForm({ ...form, maxHedgeBudget: e.target.value })}
                  />
                </div>
              </div>

              {/* Hedge ratio */}
              <div className="form-group" style={{ marginTop: 8 }}>
                <label className="form-label">HEDGE RATIO: <strong>{form.hedgeRatio}%</strong></label>
                <input type="range" min={0} max={100} value={form.hedgeRatio}
                  onChange={(e) => setForm({ ...form, hedgeRatio: parseInt(e.target.value) })} className="form-range" />
                <div className="range-labels"><span>0%</span><span>50%</span><span>100%</span></div>
              </div>

              {/* Calcolo lotti automatico — solo quando derivato collegato */}
              {form.linkedDerivative && (
                <>
                  <div className="form-section-divider" style={{ marginTop: 8 }}>
                    <span>Calcolo Lotti Automatico</span>
                  </div>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
                    <div className="form-group" style={{ flex: 1, minWidth: 150 }}>
                      <label className="form-label">PREZZO VENDITA</label>
                      <div style={{
                        padding: '8px 12px', background: 'rgba(255,255,255,0.04)',
                        border: '1px solid var(--border)', borderRadius: 6,
                        fontFamily: 'monospace', fontSize: 13, color: 'var(--text-secondary)',
                      }}>
                        {form.clientSellPrice
                          ? `${parseFloat(form.clientSellPrice).toLocaleString('it-IT', { minimumFractionDigits: 2 })} ${form.currency}`
                          : '—'}
                      </div>
                    </div>
                    <div className="form-group" style={{ flex: 1, minWidth: 150 }}>
                      <label className="form-label">CONTRACT SIZE</label>
                      <div style={{
                        padding: '8px 12px', background: 'rgba(255,255,255,0.04)',
                        border: '1px solid var(--border)', borderRadius: 6,
                        fontFamily: 'monospace', fontSize: 13, color: 'var(--text-secondary)',
                      }}>
                        {form.linkedDerivative.contractSize} t
                      </div>
                    </div>
                    <div className="form-group" style={{ flex: 1, minWidth: 150 }}>
                      <label className="form-label">VALORE PER LOTTO (€)</label>
                      <div style={{
                        padding: '8px 12px', background: 'rgba(255,255,255,0.04)',
                        border: '1px solid var(--border)', borderRadius: 6,
                        fontFamily: 'monospace', fontSize: 13, color: 'var(--text-secondary)',
                      }}>
                        {contractValuePerLot !== null
                          ? contractValuePerLot.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
                          : '—'}
                      </div>
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">
                      N° LOTTI CALCOLATI
                      <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 400, marginLeft: 6 }}>
                        = (Valore Esposizione × Hedge Ratio%) / Valore per Lotto
                      </span>
                    </label>
                    <div style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      padding: '12px 16px',
                      background: 'rgba(168,255,0,0.06)',
                      border: `1px solid ${computedLots !== null ? 'rgba(168,255,0,0.3)' : 'var(--border)'}`,
                      borderRadius: 6,
                    }}>
                      <span style={{
                        color: computedLots !== null ? '#a8ff00' : 'var(--text-muted)',
                        fontWeight: 700, fontSize: 24, fontFamily: 'monospace',
                      }}>
                        {computedLots !== null ? computedLots.toLocaleString('it-IT') : '—'}
                      </span>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'right' }}>
                        {computedLots !== null
                          ? <>
                              lotti<br />
                              <span style={{ fontSize: 10 }}>
                                ({parseFloat(form.hedgeValue || '0').toLocaleString('it-IT')} × {form.hedgeRatio}%) / {contractValuePerLot?.toLocaleString('it-IT', { maximumFractionDigits: 0 })}
                              </span>
                            </>
                          : 'Inserisci il valore esposizione'}
                      </span>
                    </div>
                  </div>
                </>
              )}

              {/* Derivative details panel */}
              {form.linkedDerivative && (
                <div className="autofill-panel">
                  <div className="autofill-panel-title">
                    <Zap size={12} color="var(--accent)" /> Dettagli derivato collegato
                  </div>
                  <div className="autofill-grid">
                    <div><span className="af-key">Ticker</span><span className="af-val">{form.linkedDerivative.ticker}</span></div>
                    <div><span className="af-key">Tipo</span><span className="af-val">{form.linkedDerivative.type}{form.linkedDerivative.optionType ? ` ${form.linkedDerivative.optionType}` : ''}</span></div>
                    {form.linkedDerivative.strike !== undefined && (
                      <div><span className="af-key">Strike</span><span className="af-val">{form.linkedDerivative.strike}</span></div>
                    )}
                    <div><span className="af-key">Scadenza</span><span className="af-val">{form.linkedDerivative.expiry}</span></div>
                    <div><span className="af-key">Lotto</span><span className="af-val">{form.linkedDerivative.contractSize} t</span></div>
                    <div><span className="af-key">Mercato</span><span className="af-val">{form.linkedDerivative.exchange}</span></div>
                  </div>
                </div>
              )}

              {/* Auto-strategy recommendation */}
              {autoStrategy && (
                <>
                  <div className="form-section-divider" style={{ marginTop: 8 }}>
                    <span>Strategia Ottimizzata — Barchart.com</span>
                  </div>
                  <div style={{
                    padding: 14,
                    borderRadius: 8,
                    background: 'rgba(168,255,0,0.05)',
                    border: '1px solid rgba(168,255,0,0.3)',
                    marginBottom: 8,
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                      <div>
                        <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.08em' }}>
                          STRATEGIA CONSIGLIATA
                        </span>
                        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)', marginTop: 2 }}>
                          {autoStrategy.label}
                        </div>
                      </div>
                      <div style={{
                        padding: '3px 10px', borderRadius: 4, fontSize: 11, fontWeight: 700,
                        background: autoStrategy.score >= 0.7 ? 'rgba(168,255,0,0.15)' : 'rgba(255,176,32,0.15)',
                        color: autoStrategy.score >= 0.7 ? 'var(--accent)' : 'var(--warning)',
                      }}>
                        Score {Math.round(autoStrategy.score * 100)}/100
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                      <div style={{
                        padding: '5px 10px', borderRadius: 5, fontSize: 11,
                        background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-subtle)',
                      }}>
                        <span style={{ color: 'var(--text-muted)' }}>Derivato: </span>
                        <span style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--text-primary)' }}>
                          {autoStrategy.ticker}
                        </span>
                      </div>
                      {autoStrategy.strike !== undefined && (
                        <div style={{
                          padding: '5px 10px', borderRadius: 5, fontSize: 11,
                          background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-subtle)',
                        }}>
                          <span style={{ color: 'var(--text-muted)' }}>Strike: </span>
                          <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#4da6ff' }}>
                            {autoStrategy.strike} {autoStrategy.currency}
                          </span>
                        </div>
                      )}
                      {autoStrategy.optionCost > 0 && (
                        <div style={{
                          padding: '5px 10px', borderRadius: 5, fontSize: 11,
                          background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-subtle)',
                        }}>
                          <span style={{ color: 'var(--text-muted)' }}>Premio: </span>
                          <span style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--warning)' }}>
                            {autoStrategy.optionCost.toFixed(4)} {autoStrategy.currency}
                          </span>
                        </div>
                      )}
                      {autoStrategy.strategyType === 'COLLAR' && autoStrategy.collarCall && (
                        <div style={{
                          padding: '5px 10px', borderRadius: 5, fontSize: 11,
                          background: 'rgba(255,77,109,0.08)', border: '1px solid rgba(255,77,109,0.3)',
                        }}>
                          <span style={{ color: 'var(--text-muted)' }}>SELL CALL: </span>
                          <span style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--danger)' }}>
                            {autoStrategy.collarCall.ticker} K{autoStrategy.collarCall.strike}
                          </span>
                        </div>
                      )}
                    </div>

                    <p style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.55, margin: 0 }}>
                      {autoStrategy.rationale}
                    </p>
                  </div>
                </>
              )}

              {formError && <div className="form-error">{formError}</div>}
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Annulla</button>
              <button className="btn btn-primary" onClick={handleSubmit}>
                {editingId ? 'Salva Modifiche' : 'Aggiungi Esposizione'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

function Zap({ size, color, style }: { size: number; color?: string; style?: React.CSSProperties }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color ?? 'currentColor'}
      strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={style}>
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}

const BarChartIcon = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
    <rect x="3"  y="12" width="4" height="9" rx="1" fill="#a8ff00" />
    <rect x="10" y="7"  width="4" height="14" rx="1" fill="#00ff88" />
    <rect x="17" y="3"  width="4" height="18" rx="1" fill="#4da6ff" />
  </svg>
);
