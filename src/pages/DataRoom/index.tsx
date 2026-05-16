import React, { useState, useRef } from 'react';
import {
  Folder, FileText, Upload, Trash2, Download, Eye,
  CheckCircle, Clock, AlertCircle, FilePlus, Search,
  Building2, BarChart2, Shield, FileSpreadsheet, ChevronDown, ChevronRight,
} from 'lucide-react';
import { useClientStore } from '../../store/useClientStore';
import { useProfileStore } from '../../store/useProfileStore';
import { useExposureStore } from '../../store/useExposureStore';
import { useBalanceStore } from '../../store/useBalanceStore';
import { useStrategyStore } from '../../store/useStrategyStore';

// ── Types ─────────────────────────────────────────────────────────────────────

type DocStatus = 'OK' | 'MISSING' | 'EXPIRED' | 'UPLOADED';

interface Document {
  id: string;
  name: string;
  category: string;
  status: DocStatus;
  uploadedAt?: string;
  fileName?: string;
  size?: number;
  required: boolean;
}

interface DocCategory {
  id: string;
  label: string;
  icon: React.ElementType;
  color: string;
  docs: Document[];
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString('it-IT');
}

function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const STATUS_CONFIG: Record<DocStatus, { label: string; color: string; icon: React.ElementType }> = {
  OK:       { label: 'Presente',  color: '#a8ff00', icon: CheckCircle },
  UPLOADED: { label: 'Caricato',  color: '#a8ff00', icon: CheckCircle },
  MISSING:  { label: 'Mancante',  color: '#ff4d6d', icon: AlertCircle },
  EXPIRED:  { label: 'Scaduto',   color: '#ffb020', icon: Clock },
};

// ── Component ──────────────────────────────────────────────────────────────────

export const DataRoom: React.FC = () => {
  const activeClientId  = useClientStore((s) => s.activeClientId);
  const clientData      = useProfileStore((s) => s.getClientData(activeClientId));
  const exposures       = useExposureStore((s) => s.getExposures(activeClientId));
  const balanceEntry    = useBalanceStore((s) => s.getClientBalance(activeClientId));
  const activeStrategy  = useStrategyStore((s) => s.activeStrategy);

  const [docs, setDocs] = useState<Record<string, Document[]>>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ anagrafica: true });
  const [search, setSearch] = useState('');
  const [previewDoc, setPreviewDoc] = useState<Document | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingDocId, setPendingDocId] = useState<string | null>(null);

  // ── Build category structure ──────────────────────────────────────────────

  const categories: DocCategory[] = [
    {
      id: 'anagrafica',
      label: 'Documenti Societari',
      icon: Building2,
      color: '#4da6ff',
      docs: [
        { id: 'visura', name: 'Visura Camerale', category: 'anagrafica', status: 'MISSING', required: true },
        { id: 'statuto', name: 'Statuto Aziendale', category: 'anagrafica', status: 'MISSING', required: true },
        { id: 'delibca', name: 'Delibera CDA / Poteri di Firma', category: 'anagrafica', status: 'MISSING', required: true },
        { id: 'piva_doc', name: 'Certificato Partita IVA', category: 'anagrafica', status: clientData.profile.piva ? 'OK' : 'MISSING', required: true },
        { id: 'organigramma', name: 'Organigramma Aziendale', category: 'anagrafica', status: 'MISSING', required: false },
      ],
    },
    {
      id: 'bilanci',
      label: 'Dati Finanziari & Bilanci',
      icon: BarChart2,
      color: '#a8ff00',
      docs: [
        { id: 'bilancio_23', name: 'Bilancio 2023 (CEE)', category: 'bilanci', status: 'MISSING', required: true },
        { id: 'bilancio_22', name: 'Bilancio 2022 (CEE)', category: 'bilanci', status: 'MISSING', required: true },
        { id: 'situazione_inf', name: 'Situazione Infrannuale', category: 'bilanci', status: 'MISSING', required: false },
        { id: 'budget_plan', name: 'Piano di Budget Annuale', category: 'bilanci',
          status: balanceEntry.balance.maxBudget > 0 ? 'OK' : 'MISSING', required: true },
        { id: 'piano_cash', name: 'Piano di Cash Flow (12m)', category: 'bilanci', status: 'MISSING', required: false },
        { id: 'rating_int', name: 'Rating Bancario Interno', category: 'bilanci', status: 'MISSING', required: false },
      ],
    },
    {
      id: 'esposizioni',
      label: 'Documentazione Esposizioni',
      icon: Shield,
      color: '#ffb020',
      docs: exposures.length > 0
        ? [
            { id: 'contratti_forn', name: 'Contratti con Fornitori Commodity', category: 'esposizioni', status: 'MISSING', required: true },
            { id: 'ordini_acquisto', name: 'Ordini di Acquisto (ultimi 12m)', category: 'esposizioni', status: 'MISSING', required: false },
            { id: 'fatture_commodity', name: 'Fatture Commodity di Riferimento', category: 'esposizioni', status: 'MISSING', required: false },
            { id: 'policy_rischio', name: 'Policy di Rischio Aziendale', category: 'esposizioni',
              status: exposures.some(e => e.riskTolerance) ? 'OK' : 'MISSING', required: true },
            { id: 'analisi_exp', name: 'Analisi Esposizione (Hedge AI Export)', category: 'esposizioni',
              status: exposures.length > 0 ? 'OK' : 'MISSING', required: true },
          ]
        : [
            { id: 'contratti_forn', name: 'Contratti con Fornitori Commodity', category: 'esposizioni', status: 'MISSING', required: true },
            { id: 'policy_rischio', name: 'Policy di Rischio Aziendale', category: 'esposizioni', status: 'MISSING', required: true },
            { id: 'analisi_exp', name: 'Analisi Esposizione (Hedge AI Export)', category: 'esposizioni', status: 'MISSING', required: true },
          ],
    },
    {
      id: 'strategia',
      label: 'Documentazione Strategia',
      icon: FileSpreadsheet,
      color: '#c084fc',
      docs: [
        { id: 'strategy_doc', name: 'Strategy Report (Hedge AI)', category: 'strategia',
          status: activeStrategy ? 'OK' : 'MISSING', required: true },
        { id: 'backtesting_doc', name: 'Report Backtesting', category: 'strategia', status: 'MISSING', required: false },
        { id: 'term_sheet', name: 'Term Sheet Preliminare', category: 'strategia', status: 'MISSING', required: false },
        { id: 'prev_banca', name: 'Preventivo Bancario', category: 'strategia', status: 'MISSING', required: false },
        { id: 'isda_mra', name: 'ISDA / MRA (se disponibile)', category: 'strategia', status: 'MISSING', required: false },
      ],
    },
  ];

  // Merge uploaded state
  const mergedCategories = categories.map(cat => ({
    ...cat,
    docs: cat.docs.map(doc => {
      const uploaded = (docs[doc.id]);
      if (uploaded) return { ...doc, ...uploaded[0], status: 'UPLOADED' as DocStatus };
      return doc;
    }),
  }));

  // ── Stats ─────────────────────────────────────────────────────────────────

  const allDocs    = mergedCategories.flatMap(c => c.docs);
  const required   = allDocs.filter(d => d.required);
  const present    = allDocs.filter(d => d.status === 'OK' || d.status === 'UPLOADED');
  const reqPresent = required.filter(d => d.status === 'OK' || d.status === 'UPLOADED');
  const completionPct = required.length > 0 ? Math.round((reqPresent.length / required.length) * 100) : 0;

  // ── Upload handler ────────────────────────────────────────────────────────

  function handleUploadClick(docId: string) {
    setPendingDocId(docId);
    fileInputRef.current?.click();
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !pendingDocId) return;
    setDocs(prev => ({
      ...prev,
      [pendingDocId]: [{
        id: pendingDocId,
        name: file.name,
        category: '',
        status: 'UPLOADED',
        uploadedAt: new Date().toISOString(),
        fileName: file.name,
        size: file.size,
        required: false,
      }],
    }));
    setPendingDocId(null);
    e.target.value = '';
  }

  function handleRemove(docId: string) {
    setDocs(prev => {
      const next = { ...prev };
      delete next[docId];
      return next;
    });
  }

  function toggleCategory(id: string) {
    setExpanded(prev => ({ ...prev, [id]: !prev[id] }));
  }

  // ── Filter ────────────────────────────────────────────────────────────────

  const filteredCategories = mergedCategories.map(cat => ({
    ...cat,
    docs: cat.docs.filter(d =>
      !search || d.name.toLowerCase().includes(search.toLowerCase())
    ),
  })).filter(cat => !search || cat.docs.length > 0);

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div style={{ padding: '24px', maxWidth: 1100, margin: '0 auto' }}>

      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <Folder size={22} color="#a8ff00" />
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: '#e8f5e9' }}>
            Data Room
          </h1>
        </div>
        <p style={{ margin: 0, color: '#718270', fontSize: 13 }}>
          Raccogli e organizza i documenti necessari per il dossier bancario.
          {clientData.profile.ragioneSociale
            ? ` Cliente: ${clientData.profile.ragioneSociale}`
            : ' Completa il profilo aziendale per personalizzare la checklist.'}
        </p>
      </div>

      {/* Stats row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 24 }}>
        {[
          { label: 'Completamento',      value: `${completionPct}%`,           color: completionPct >= 80 ? '#a8ff00' : completionPct >= 50 ? '#ffb020' : '#ff4d6d' },
          { label: 'Doc. Obbligatori',   value: `${reqPresent.length}/${required.length}`, color: '#4da6ff' },
          { label: 'Caricati',           value: `${present.length}`,            color: '#a8ff00' },
          { label: 'Da Completare',      value: `${required.length - reqPresent.length}`, color: '#ff4d6d' },
        ].map(({ label, value, color }) => (
          <div key={label} style={{
            background: '#111811', border: '1px solid #1e2a1e', borderRadius: 10,
            padding: '14px 18px',
          }}>
            <div style={{ fontSize: 22, fontWeight: 700, color }}>{value}</div>
            <div style={{ fontSize: 11, color: '#718270', marginTop: 2 }}>{label}</div>
          </div>
        ))}
      </div>

      {/* Progress bar */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
          <span style={{ fontSize: 12, color: '#718270' }}>Avanzamento dossier</span>
          <span style={{ fontSize: 12, color: '#a8ff00', fontWeight: 600 }}>{completionPct}%</span>
        </div>
        <div style={{ height: 6, background: '#1e2a1e', borderRadius: 3, overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${completionPct}%`, background: '#a8ff00', borderRadius: 3, transition: 'width 0.4s ease' }} />
        </div>
      </div>

      {/* Search */}
      <div style={{ position: 'relative', marginBottom: 20 }}>
        <Search size={14} color="#718270" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Cerca documento..."
          style={{
            width: '100%', boxSizing: 'border-box',
            background: '#111811', border: '1px solid #1e2a1e', borderRadius: 8,
            padding: '9px 12px 9px 34px', color: '#e8f5e9', fontSize: 13,
            outline: 'none',
          }}
        />
      </div>

      {/* Hidden file input */}
      <input ref={fileInputRef} type="file" style={{ display: 'none' }} onChange={handleFileChange} />

      {/* Categories */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {filteredCategories.map(cat => {
          const catPresent = cat.docs.filter(d => d.status === 'OK' || d.status === 'UPLOADED').length;
          const Icon = cat.icon;
          const isOpen = expanded[cat.id] !== false;

          return (
            <div key={cat.id} style={{ background: '#0d120d', border: '1px solid #1e2a1e', borderRadius: 12 }}>
              {/* Category header */}
              <button
                onClick={() => toggleCategory(cat.id)}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                  padding: '14px 18px', background: 'none', border: 'none', cursor: 'pointer',
                  borderBottom: isOpen ? '1px solid #1e2a1e' : 'none',
                }}
              >
                <Icon size={16} color={cat.color} />
                <span style={{ flex: 1, textAlign: 'left', fontWeight: 600, color: '#e8f5e9', fontSize: 14 }}>
                  {cat.label}
                </span>
                <span style={{ fontSize: 12, color: '#718270', marginRight: 8 }}>
                  {catPresent}/{cat.docs.length} doc.
                </span>
                <div style={{
                  width: 48, height: 4, background: '#1e2a1e', borderRadius: 2, overflow: 'hidden', marginRight: 10,
                }}>
                  <div style={{
                    height: '100%',
                    width: `${cat.docs.length > 0 ? (catPresent / cat.docs.length) * 100 : 0}%`,
                    background: cat.color, borderRadius: 2,
                  }} />
                </div>
                {isOpen ? <ChevronDown size={14} color="#718270" /> : <ChevronRight size={14} color="#718270" />}
              </button>

              {/* Doc list */}
              {isOpen && (
                <div>
                  {cat.docs.map((doc, idx) => {
                    const cfg = STATUS_CONFIG[doc.status];
                    const StatusIcon = cfg.icon;
                    return (
                      <div
                        key={doc.id}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 12,
                          padding: '12px 18px',
                          borderBottom: idx < cat.docs.length - 1 ? '1px solid #111811' : 'none',
                        }}
                      >
                        <FileText size={14} color="#718270" style={{ flexShrink: 0 }} />

                        {/* Name + meta */}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ fontSize: 13, color: '#e8f5e9', fontWeight: 500 }}>
                              {doc.name}
                            </span>
                            {doc.required && (
                              <span style={{
                                fontSize: 9, fontWeight: 700, color: '#ff4d6d',
                                border: '1px solid #ff4d6d33', borderRadius: 3,
                                padding: '1px 4px', letterSpacing: 0.5,
                              }}>OBB.</span>
                            )}
                          </div>
                          {doc.fileName && (
                            <div style={{ fontSize: 11, color: '#718270', marginTop: 2 }}>
                              {doc.fileName}{doc.size ? ` · ${fmtSize(doc.size)}` : ''}
                              {doc.uploadedAt ? ` · Caricato ${fmtDate(doc.uploadedAt)}` : ''}
                            </div>
                          )}
                        </div>

                        {/* Status badge */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          <StatusIcon size={12} />
                          <span style={{ fontSize: 11, color: cfg.color, fontWeight: 600 }}>{cfg.label}</span>
                        </div>

                        {/* Actions */}
                        <div style={{ display: 'flex', gap: 6 }}>
                          {(doc.status === 'OK' || doc.status === 'UPLOADED') ? (
                            <>
                              <button
                                onClick={() => setPreviewDoc(doc)}
                                title="Visualizza"
                                style={{
                                  background: '#1e2a1e', border: 'none', borderRadius: 6,
                                  padding: '5px 8px', cursor: 'pointer', color: '#a8ff00',
                                }}
                              ><Eye size={13} /></button>
                              <button
                                onClick={() => handleRemove(doc.id)}
                                title="Rimuovi"
                                style={{
                                  background: '#2a1e1e', border: 'none', borderRadius: 6,
                                  padding: '5px 8px', cursor: 'pointer', color: '#ff4d6d',
                                }}
                              ><Trash2 size={13} /></button>
                            </>
                          ) : (
                            <button
                              onClick={() => handleUploadClick(doc.id)}
                              style={{
                                display: 'flex', alignItems: 'center', gap: 5,
                                background: '#1e2a1e', border: '1px solid #2a3a2a',
                                borderRadius: 6, padding: '5px 10px',
                                color: '#a8ff00', fontSize: 11, fontWeight: 600, cursor: 'pointer',
                              }}
                            >
                              <Upload size={11} /> Carica
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Upload all CTA */}
      <div style={{
        marginTop: 24, background: '#0d120d', border: '1px dashed #2a3a2a',
        borderRadius: 12, padding: '20px 24px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600, color: '#e8f5e9', marginBottom: 3 }}>
            Carica documento aggiuntivo
          </div>
          <div style={{ fontSize: 12, color: '#718270' }}>
            PDF, XLSX, DOC, JPG — max 20 MB per file
          </div>
        </div>
        <button
          onClick={() => { setPendingDocId('custom_' + Date.now()); fileInputRef.current?.click(); }}
          style={{
            display: 'flex', alignItems: 'center', gap: 6,
            background: '#a8ff00', border: 'none', borderRadius: 8,
            padding: '9px 16px', color: '#0b0e0b',
            fontWeight: 700, fontSize: 13, cursor: 'pointer',
          }}
        >
          <FilePlus size={14} /> Aggiungi File
        </button>
      </div>

      {/* Preview modal */}
      {previewDoc && (
        <div
          style={{
            position: 'fixed', inset: 0, background: '#000000aa',
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
          }}
          onClick={() => setPreviewDoc(null)}
        >
          <div
            style={{
              background: '#111811', border: '1px solid #1e2a1e',
              borderRadius: 14, padding: 28, minWidth: 320, maxWidth: 480,
            }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <FileText size={18} color="#a8ff00" />
                <span style={{ fontWeight: 700, color: '#e8f5e9' }}>{previewDoc.name}</span>
              </div>
              <button onClick={() => setPreviewDoc(null)} style={{ background: 'none', border: 'none', color: '#718270', cursor: 'pointer', fontSize: 18 }}>×</button>
            </div>
            <div style={{ fontSize: 13, color: '#718270', lineHeight: 1.8 }}>
              <div>Stato: <span style={{ color: STATUS_CONFIG[previewDoc.status].color }}>{STATUS_CONFIG[previewDoc.status].label}</span></div>
              {previewDoc.fileName && <div>File: {previewDoc.fileName}</div>}
              {previewDoc.size && <div>Dimensione: {fmtSize(previewDoc.size)}</div>}
              {previewDoc.uploadedAt && <div>Caricato: {fmtDate(previewDoc.uploadedAt)}</div>}
            </div>
            <div style={{ marginTop: 18, display: 'flex', gap: 8 }}>
              <button
                style={{
                  flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                  background: '#1e2a1e', border: 'none', borderRadius: 8,
                  padding: '9px 14px', color: '#a8ff00', fontSize: 12, fontWeight: 600, cursor: 'pointer',
                }}
              >
                <Download size={13} /> Scarica
              </button>
              <button
                onClick={() => setPreviewDoc(null)}
                style={{
                  flex: 1, background: '#2a1a1a', border: 'none', borderRadius: 8,
                  padding: '9px 14px', color: '#ff4d6d', fontSize: 12, fontWeight: 600, cursor: 'pointer',
                }}
              >
                Chiudi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
