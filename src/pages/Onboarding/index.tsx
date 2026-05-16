/**
 * Onboarding — Client Intake Wizard (6 step)
 *
 * Raccoglie strutturato il profilo del cliente PMI.
 * I dati vengono salvati in useOnboardingStore (persisted) e in useProfileStore
 * per uso immediato negli altri moduli (Strategy, Backtesting, BankDossier).
 *
 * Step:
 *  1. Anagrafica aziendale
 *  2. Profilo di business
 *  3. Esposizioni (commodity, valute, energia)
 *  4. Dati finanziari
 *  5. Esperienza e storia
 *  6. Policy di rischio
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2, Briefcase, BarChart2, DollarSign, BookOpen, Shield,
  Check, ChevronRight, ChevronLeft, Save, ArrowRight,
} from 'lucide-react';
import { useOnboardingStore }  from '../../store/useOnboardingStore';
import { useProfileStore }     from '../../store/useProfileStore';
import { useBalanceStore }     from '../../store/useBalanceStore';
import { useClientStore }      from '../../store/useClientStore';

// ─── Step config ──────────────────────────────────────────────────────────────
const STEPS = [
  { num: 1, label: 'Anagrafica',    icon: Building2,  desc: 'Dati aziendali di base' },
  { num: 2, label: 'Business',      icon: Briefcase,  desc: 'Modello di business e attività' },
  { num: 3, label: 'Esposizioni',   icon: BarChart2,  desc: 'Commodity, valute e volumi' },
  { num: 4, label: 'Finanza',       icon: DollarSign, desc: 'Ricavi, margini e budget' },
  { num: 5, label: 'Esperienza',    icon: BookOpen,   desc: 'Storico hedging e obiettivi' },
  { num: 6, label: 'Policy',        icon: Shield,     desc: 'Regole operative e limiti' },
];

const COMMODITY_OPTIONS = [
  'Gas Naturale', 'Petrolio WTI', 'Brent Crude', 'Gasolio',
  'Frumento / Grano', 'Mais', 'Soia', 'Colza',
  'Caffè', 'Cacao', 'Zucchero', 'Cotone',
  'Oro', 'Argento', 'Rame', 'Latte / Latticini', 'Altro',
];
const VALUTA_OPTIONS = ['USD/EUR', 'GBP/EUR', 'CHF/EUR', 'JPY/EUR', 'CNY/EUR', 'Altra'];
const ENERGIA_OPTIONS = ['Elettricità', 'Gas Naturale', 'Gasolio', 'Biomassa', 'Altra'];
const STRUMENTI_OPTIONS = ['Futures', 'Opzioni PUT', 'Opzioni CALL', 'Collar', 'Forward OTC', 'Swap', 'Nessuno'];

// ─── UI helpers ───────────────────────────────────────────────────────────────
const FormGroup: React.FC<{ label: string; hint?: string; children: React.ReactNode }> = ({ label, hint, children }) => (
  <div className="form-group">
    <label className="form-label" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {label}
      {hint && <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 400 }}>{hint}</span>}
    </label>
    {children}
  </div>
);

const CheckGroup: React.FC<{
  options: string[];
  selected: string[];
  onChange: (v: string[]) => void;
}> = ({ options, selected, onChange }) => (
  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
    {options.map((opt) => {
      const active = selected.includes(opt);
      return (
        <button key={opt}
          type="button"
          onClick={() => onChange(active ? selected.filter((s) => s !== opt) : [...selected, opt])}
          style={{
            padding: '6px 12px', borderRadius: 6, fontSize: 11, fontWeight: 600,
            border: active ? '1px solid var(--accent)' : '1px solid var(--border-default)',
            background: active ? 'rgba(168,255,0,0.12)' : 'var(--bg-surface)',
            color: active ? 'var(--accent)' : 'var(--text-muted)',
            cursor: 'pointer', transition: 'all 0.15s',
          }}>
          {active && <Check size={10} style={{ marginRight: 4, display: 'inline' }} />}{opt}
        </button>
      );
    })}
  </div>
);

// ─── Main Component ───────────────────────────────────────────────────────────
export const Onboarding: React.FC = () => {
  const navigate = useNavigate();
  const activeClientId = useClientStore((s) => s.activeClientId);
  const { getOnboarding, saveStep, completeOnboarding } = useOnboardingStore();
  const { updateClientProfile }  = useProfileStore();
  const { setBalance, computeRiskProfile } = useBalanceStore();

  const onb = getOnboarding(activeClientId);
  const [step, setStep] = useState(onb.currentStep ?? 1);
  const [saved, setSaved] = useState(false);

  // Local form state per ogni step
  const [s1, setS1] = useState({ ...onb.step1 });
  const [s2, setS2] = useState({ ...onb.step2 });
  const [s3, setS3] = useState({ ...onb.step3 });
  const [s4, setS4] = useState({ ...onb.step4 });
  const [s5, setS5] = useState({ ...onb.step5 });
  const [s6, setS6] = useState({ ...onb.step6 });

  const handleSaveStep = (targetStep: number) => {
    // Salva step corrente
    switch (step) {
      case 1:
        saveStep(activeClientId, 1, { step1: s1 });
        updateClientProfile(activeClientId, {
          ragioneSociale: s1.ragioneSociale,
          piva: s1.piva,
          settore: s1.settore,
          città: s1.città,
          paese: s1.paese,
          website: s1.website,
          referente: s1.referente,
          telefono: s1.telefono,
          emailAzienda: s1.emailAzienda,
        });
        break;
      case 2: saveStep(activeClientId, 2, { step2: s2 }); break;
      case 3: saveStep(activeClientId, 3, { step3: s3 }); break;
      case 4:
        saveStep(activeClientId, 4, { step4: s4 });
        // Sincronizza dati bilancio
        setBalance(activeClientId, {
          revenue:   parseFloat(s4.ricaviAnnui) || 0,
          ebitda:    parseFloat(s4.ebitda) || 0,
          liquidity: parseFloat(s4.liquiditàDisponibile) || 0,
          maxBudget: parseFloat(s4.budgetHedging) || 0,
        });
        computeRiskProfile(activeClientId);
        break;
      case 5: saveStep(activeClientId, 5, { step5: s5 }); break;
      case 6:
        saveStep(activeClientId, 6, { step6: s6 });
        completeOnboarding(activeClientId);
        break;
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
    if (targetStep !== step) setStep(targetStep);
  };

  const handleComplete = () => {
    handleSaveStep(6);
    navigate('/terminal');
  };

  const progress = Math.round((step / 6) * 100);
  const stepCfg  = STEPS[step - 1];
  const StepIcon = stepCfg.icon;

  return (
    <div className="page">
      {/* Header */}
      <div className="page-header" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Building2 size={22} color="var(--accent)" />
          <div>
            <h1 className="page-title">Client Intake — Onboarding</h1>
            <p className="page-subtitle">Raccolta strutturata del profilo cliente per il risk management</p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {saved && (
            <span style={{ fontSize: 11, color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: 4 }}>
              <Check size={12} /> Salvato
            </span>
          )}
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {progress}% completato
          </span>
        </div>
      </div>

      {/* Progress bar */}
      <div style={{ background: 'var(--bg-card)', borderRadius: 8, padding: '12px 20px', marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 4, marginBottom: 12 }}>
          {STEPS.map((s) => {
            const Icon = s.icon;
            const done   = s.num < step || (s.num === step && saved);
            const active = s.num === step;
            return (
              <button key={s.num}
                onClick={() => { if (s.num <= step) { handleSaveStep(s.num); } }}
                style={{
                  flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
                  padding: '8px 4px', borderRadius: 8, border: 'none', cursor: s.num <= step ? 'pointer' : 'default',
                  background: active ? 'rgba(168,255,0,0.1)' : done ? 'rgba(168,255,0,0.04)' : 'transparent',
                  transition: 'all 0.15s',
                }}>
                <div style={{
                  width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: active ? 'var(--accent)' : done ? 'rgba(168,255,0,0.3)' : 'var(--bg-surface)',
                  border: active ? 'none' : `1px solid ${done ? 'rgba(168,255,0,0.4)' : 'var(--border-default)'}`,
                }}>
                  {done && !active
                    ? <Check size={12} color="var(--accent)" />
                    : <Icon size={12} color={active ? '#000' : done ? 'var(--accent)' : 'var(--text-muted)'} />}
                </div>
                <span style={{ fontSize: 10, fontWeight: 600, color: active ? 'var(--accent)' : done ? 'var(--text-secondary)' : 'var(--text-muted)' }}>
                  {s.label}
                </span>
              </button>
            );
          })}
        </div>
        <div style={{ height: 3, background: 'var(--border-subtle)', borderRadius: 2 }}>
          <div style={{ height: '100%', width: `${progress}%`, background: 'var(--accent)', borderRadius: 2, transition: 'width 0.4s ease' }} />
        </div>
      </div>

      {/* Step content */}
      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: 12, padding: '24px', marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20, paddingBottom: 16, borderBottom: '1px solid var(--border-subtle)' }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: 'rgba(168,255,0,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <StepIcon size={18} color="var(--accent)" />
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>Step {step} — {stepCfg.label}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{stepCfg.desc}</div>
          </div>
        </div>

        {/* ── STEP 1: Anagrafica ── */}
        {step === 1 && (
          <div className="form-grid form-grid-2">
            <FormGroup label="RAGIONE SOCIALE *">
              <input className="form-input" value={s1.ragioneSociale}
                onChange={(e) => setS1({ ...s1, ragioneSociale: e.target.value })} placeholder="es. Pastificio Rossi S.r.l." />
            </FormGroup>
            <FormGroup label="PARTITA IVA">
              <input className="form-input form-input-mono" value={s1.piva}
                onChange={(e) => setS1({ ...s1, piva: e.target.value })} placeholder="IT12345678901" />
            </FormGroup>
            <FormGroup label="SETTORE *">
              <select className="form-select" value={s1.settore} onChange={(e) => setS1({ ...s1, settore: e.target.value })}>
                <option value="">— Seleziona —</option>
                {['Agroalimentare', 'Energia', 'Manifattura', 'Chimica / Petrolchimica', 'Metalli / Siderurgia',
                  'Logistica / Trasporti', 'Distribuzione', 'Ristorazione / Ho.Re.Ca.', 'Tessile', 'Altro'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </FormGroup>
            <FormGroup label="FATTURATO ANNUO (€)">
              <input className="form-input form-input-mono" type="number" value={s1.fatturato}
                onChange={(e) => setS1({ ...s1, fatturato: e.target.value })} placeholder="es. 25000000" />
            </FormGroup>
            <FormGroup label="N. DIPENDENTI">
              <select className="form-select" value={s1.numDipendenti} onChange={(e) => setS1({ ...s1, numDipendenti: e.target.value })}>
                <option value="">— Seleziona —</option>
                {['1–10', '11–50', '51–200', '201–500', '500+'].map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </FormGroup>
            <FormGroup label="CITTÀ">
              <input className="form-input" value={s1.città}
                onChange={(e) => setS1({ ...s1, città: e.target.value })} placeholder="es. Milano" />
            </FormGroup>
            <FormGroup label="REFERENTE PRINCIPALE">
              <input className="form-input" value={s1.referente}
                onChange={(e) => setS1({ ...s1, referente: e.target.value })} placeholder="Nome e Cognome" />
            </FormGroup>
            <FormGroup label="EMAIL AZIENDALE">
              <input className="form-input" type="email" value={s1.emailAzienda}
                onChange={(e) => setS1({ ...s1, emailAzienda: e.target.value })} placeholder="cfo@azienda.it" />
            </FormGroup>
            <FormGroup label="TELEFONO">
              <input className="form-input" value={s1.telefono}
                onChange={(e) => setS1({ ...s1, telefono: e.target.value })} placeholder="+39 02 123456" />
            </FormGroup>
            <FormGroup label="WEBSITE">
              <input className="form-input" value={s1.website}
                onChange={(e) => setS1({ ...s1, website: e.target.value })} placeholder="www.azienda.it" />
            </FormGroup>
          </div>
        )}

        {/* ── STEP 2: Business ── */}
        {step === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="form-grid form-grid-2">
              <FormGroup label="RUOLO NELL'AZIENDA *">
                <select className="form-select" value={s2.ruoloUtente} onChange={(e) => setS2({ ...s2, ruoloUtente: e.target.value })}>
                  <option value="">— Seleziona —</option>
                  {['CEO / Amministratore', 'CFO / Direttore Finanziario', 'Risk Manager', 'Responsabile Acquisti',
                    'Responsabile Commerciale', 'Controller', 'Consulente Esterno'].map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </FormGroup>
              <FormGroup label="MODELLO DI BUSINESS *">
                <select className="form-select" value={s2.modelBusiness}
                  onChange={(e) => setS2({ ...s2, modelBusiness: e.target.value as any })}>
                  {['PRODUTTORE', 'TRASFORMATORE', 'DISTRIBUTORE', 'COMMERCIANTE', 'ALTRO'].map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </FormGroup>
            </div>
            <FormGroup label="PRINCIPALE ATTIVITÀ PRODUTTIVA / COMMERCIALE *"
              hint="Descrivi brevemente cosa fa l'azienda e come usa le materie prime">
              <textarea className="form-input" rows={3} value={s2.principaleAttività}
                onChange={(e) => setS2({ ...s2, principaleAttività: e.target.value })}
                placeholder="es. Produciamo pasta secca: acquistiamo grano duro da fornitori italiani e la vendiamo alla GDO..." />
            </FormGroup>
            <div className="form-grid form-grid-2">
              <FormGroup label="CLIENTI PRINCIPALI" hint="GDO, Ho.Re.Ca., export, B2B...">
                <input className="form-input" value={s2.clientiTarget}
                  onChange={(e) => setS2({ ...s2, clientiTarget: e.target.value })} placeholder="es. GDO italiana (60%), export EU (40%)" />
              </FormGroup>
              <FormGroup label="FORNITORI PRINCIPALI" hint="Origine geografica principale">
                <input className="form-input" value={s2.fornitoriPrincipali}
                  onChange={(e) => setS2({ ...s2, fornitoriPrincipali: e.target.value })} placeholder="es. Consorzi italiani, import Canada" />
              </FormGroup>
            </div>
            <FormGroup label="MERCATI GEOGRAFICI DI VENDITA">
              <input className="form-input" value={s2.geografiaMercati}
                onChange={(e) => setS2({ ...s2, geografiaMercati: e.target.value })} placeholder="es. Italia 70%, Francia 15%, Germania 15%" />
            </FormGroup>
          </div>
        )}

        {/* ── STEP 3: Esposizioni ── */}
        {step === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <FormGroup label="COMMODITY RILEVANTI *" hint="Seleziona tutte le materie prime che impattano i tuoi costi o ricavi">
              <CheckGroup options={COMMODITY_OPTIONS} selected={s3.commodityPrincipali}
                onChange={(v) => setS3({ ...s3, commodityPrincipali: v })} />
            </FormGroup>
            <FormGroup label="VALUTE ESTERE" hint="Solo se acquisti o vendi in valuta diversa dall'euro">
              <CheckGroup options={VALUTA_OPTIONS} selected={s3.valutePrincipali}
                onChange={(v) => setS3({ ...s3, valutePrincipali: v })} />
            </FormGroup>
            <FormGroup label="ENERGIA" hint="Tipologie di energia che incidono sui costi">
              <CheckGroup options={ENERGIA_OPTIONS} selected={s3.energiaTipo}
                onChange={(v) => setS3({ ...s3, energiaTipo: v })} />
            </FormGroup>
            <div className="form-grid form-grid-2">
              <FormGroup label="VOLUME ANNUO ACQUISTATO / VENDUTO">
                <input className="form-input form-input-mono" value={s3.volumiAnnui}
                  onChange={(e) => setS3({ ...s3, volumiAnnui: e.target.value })} placeholder="es. 5000" />
              </FormGroup>
              <FormGroup label="UNITÀ DI MISURA">
                <select className="form-select" value={s3.unitàMisura} onChange={(e) => setS3({ ...s3, unitàMisura: e.target.value })}>
                  <option value="">— Seleziona —</option>
                  {['ton', 'kg', 'litri', 'barili', 'MWh', 'mmBtu', 'bushel', 'contratti'].map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </FormGroup>
              <FormGroup label="FREQUENZA ACQUISTI" hint="Quanto spesso acquisti la materia prima">
                <select className="form-select" value={s3.frequenzaAcquisti} onChange={(e) => setS3({ ...s3, frequenzaAcquisti: e.target.value })}>
                  <option value="">— Seleziona —</option>
                  {['Quotidiana', 'Settimanale', 'Mensile', 'Trimestrale', 'Semestrale', 'Annuale', 'Spot (non regolare)'].map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </FormGroup>
              <FormGroup label="STAGIONALITÀ" hint="C'è una stagione in cui compri/vendi di più?">
                <input className="form-input" value={s3.stagionalità}
                  onChange={(e) => setS3({ ...s3, stagionalità: e.target.value })} placeholder="es. Picco estivo giugno-agosto" />
              </FormGroup>
            </div>
            <FormGroup label="PROVENIENZA GEOGRAFICA FORNITORI">
              <input className="form-input" value={s3.fornitoriGeo}
                onChange={(e) => setS3({ ...s3, fornitoriGeo: e.target.value })} placeholder="es. Europa 60%, Nord America 40%" />
            </FormGroup>
          </div>
        )}

        {/* ── STEP 4: Finanza ── */}
        {step === 4 && (
          <div>
            <div style={{ padding: '10px 14px', background: 'rgba(77,166,255,0.06)', border: '1px solid rgba(77,166,255,0.15)', borderRadius: 8, marginBottom: 16, fontSize: 12, color: 'var(--info)' }}>
              💡 Questi dati vengono sincronizzati automaticamente con "Dati di Bilancio" e usati per calcolare il profilo di rischio e il budget di hedging sostenibile.
            </div>
            <div className="form-grid form-grid-2">
              <FormGroup label="RICAVI ANNUI (€) *">
                <input className="form-input form-input-mono" type="number" value={s4.ricaviAnnui}
                  onChange={(e) => setS4({ ...s4, ricaviAnnui: e.target.value })} placeholder="es. 25000000" />
              </FormGroup>
              <FormGroup label="EBITDA (€) *">
                <input className="form-input form-input-mono" type="number" value={s4.ebitda}
                  onChange={(e) => setS4({ ...s4, ebitda: e.target.value })} placeholder="es. 3500000" />
              </FormGroup>
              <FormGroup label="MARGINE OPERATIVO (%)">
                <input className="form-input form-input-mono" type="number" value={s4.margineOperativo}
                  onChange={(e) => setS4({ ...s4, margineOperativo: e.target.value })} placeholder="es. 12" />
              </FormGroup>
              <FormGroup label="COSTI MATERIE PRIME / RICAVI (%)" hint="Quanto pesano le materie prime sui ricavi">
                <input className="form-input form-input-mono" type="number" value={s4.costoMatPrimePct}
                  onChange={(e) => setS4({ ...s4, costoMatPrimePct: e.target.value })} placeholder="es. 55" />
              </FormGroup>
              <FormGroup label="LIQUIDITÀ DISPONIBILE (€)">
                <input className="form-input form-input-mono" type="number" value={s4.liquiditàDisponibile}
                  onChange={(e) => setS4({ ...s4, liquiditàDisponibile: e.target.value })} placeholder="es. 2000000" />
              </FormGroup>
              <FormGroup label="BUDGET MASSIMO HEDGING (€/anno) *" hint="Quanto puoi spendere in premi e margini di garanzia">
                <input className="form-input form-input-mono" type="number" value={s4.budgetHedging}
                  onChange={(e) => setS4({ ...s4, budgetHedging: e.target.value })} placeholder="es. 300000" />
              </FormGroup>
              <FormGroup label="MARGINE TARGET MIN (%)">
                <input className="form-input form-input-mono" type="number" value={s4.margineTarget}
                  onChange={(e) => setS4({ ...s4, margineTarget: e.target.value })} placeholder="es. 10" />
              </FormGroup>
              <FormGroup label="COSTI VARIABILI TOTALI (%)">
                <input className="form-input form-input-mono" type="number" value={s4.costiVariabiliPct}
                  onChange={(e) => setS4({ ...s4, costiVariabiliPct: e.target.value })} placeholder="es. 70" />
              </FormGroup>
            </div>
          </div>
        )}

        {/* ── STEP 5: Esperienza ── */}
        {step === 5 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <FormGroup label="ESPERIENZA CON L'HEDGING *">
              <div style={{ display: 'flex', gap: 8 }}>
                {(['NESSUNA', 'BASE', 'INTERMEDIA', 'AVANZATA'] as const).map((lv) => (
                  <button key={lv} type="button"
                    onClick={() => setS5({ ...s5, esperienzaHedging: lv })}
                    style={{
                      flex: 1, padding: '8px', borderRadius: 7, fontSize: 11, fontWeight: 600,
                      border: s5.esperienzaHedging === lv ? '1px solid var(--accent)' : '1px solid var(--border-default)',
                      background: s5.esperienzaHedging === lv ? 'rgba(168,255,0,0.12)' : 'var(--bg-surface)',
                      color: s5.esperienzaHedging === lv ? 'var(--accent)' : 'var(--text-muted)',
                      cursor: 'pointer',
                    }}>{lv}</button>
                ))}
              </div>
            </FormGroup>
            <FormGroup label="STRUMENTI USATI IN PASSATO">
              <CheckGroup options={STRUMENTI_OPTIONS} selected={s5.strumentiUsati}
                onChange={(v) => setS5({ ...s5, strumentiUsati: v })} />
            </FormGroup>
            <FormGroup label="PROBLEMI ATTUALI CON LA VOLATILITÀ" hint="Descrivi in modo libero le difficoltà operative">
              <textarea className="form-input" rows={3} value={s5.problemiAttuali}
                onChange={(e) => setS5({ ...s5, problemiAttuali: e.target.value })}
                placeholder="es. Il prezzo del gas è aumentato del 40% in 3 mesi e ha compresso il margine industriale..." />
            </FormGroup>
            <FormGroup label="OBIETTIVI DI HEDGING" hint="Cosa vuoi ottenere con la copertura?">
              <textarea className="form-input" rows={3} value={s5.obiettiviHedging}
                onChange={(e) => setS5({ ...s5, obiettiviHedging: e.target.value })}
                placeholder="es. Proteggere il margine operativo sopra il 10%, stabilizzare i costi per 12 mesi..." />
            </FormGroup>
            <div className="form-grid form-grid-2">
              <FormGroup label="BANCA / BROKER ATTUALE">
                <input className="form-input" value={s5.bancaAttuale}
                  onChange={(e) => setS5({ ...s5, bancaAttuale: e.target.value })} placeholder="es. UniCredit, Mediobanca..." />
              </FormGroup>
              <FormGroup label="CONSULENTE / ADVISOR ATTUALE">
                <input className="form-input" value={s5.consulenteAttuale}
                  onChange={(e) => setS5({ ...s5, consulenteAttuale: e.target.value })} placeholder="es. Studio XYZ" />
              </FormGroup>
            </div>
          </div>
        )}

        {/* ── STEP 6: Policy ── */}
        {step === 6 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', letterSpacing: '0.06em' }}>
                HEDGE RATIO TARGET (%)
              </div>
              <div className="form-grid form-grid-2">
                <FormGroup label="MINIMO">
                  <input className="form-input form-input-mono" type="number" min={0} max={100}
                    value={s6.hedgeRatioMin}
                    onChange={(e) => setS6({ ...s6, hedgeRatioMin: parseInt(e.target.value) || 0 })} />
                </FormGroup>
                <FormGroup label="MASSIMO">
                  <input className="form-input form-input-mono" type="number" min={0} max={100}
                    value={s6.hedgeRatioMax}
                    onChange={(e) => setS6({ ...s6, hedgeRatioMax: parseInt(e.target.value) || 0 })} />
                </FormGroup>
              </div>
            </div>
            <div className="form-grid form-grid-2">
              <FormGroup label="ORIZZONTE MAX DI COPERTURA (mesi)">
                <select className="form-select" value={s6.orizzonteMaxMesi}
                  onChange={(e) => setS6({ ...s6, orizzonteMaxMesi: parseInt(e.target.value) })}>
                  {[1, 3, 6, 12, 18, 24, 36].map((m) => <option key={m} value={m}>{m} mesi</option>)}
                </select>
              </FormGroup>
              <FormGroup label="FREQUENZA REVIEW">
                <select className="form-select" value={s6.reviewFrequenza}
                  onChange={(e) => setS6({ ...s6, reviewFrequenza: e.target.value as any })}>
                  {['MENSILE', 'TRIMESTRALE', 'SEMESTRALE'].map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </FormGroup>
            </div>
            <FormGroup label="STRUMENTI CONSENTITI" hint="Seleziona gli strumenti approvati dal management">
              <CheckGroup options={['Futures', 'Opzioni PUT', 'Opzioni CALL', 'Collar', 'Forward OTC', 'Swap']}
                selected={s6.strumentiConsentiti}
                onChange={(v) => setS6({ ...s6, strumentiConsentiti: v })} />
            </FormGroup>
            <FormGroup label="TOLLERANZA AL RISCHIO">
              <div style={{ display: 'flex', gap: 8 }}>
                {(['BASSA', 'MEDIA', 'ALTA'] as const).map((t) => (
                  <button key={t} type="button"
                    onClick={() => setS6({ ...s6, tolleranzaRischio: t })}
                    style={{
                      flex: 1, padding: '10px', borderRadius: 7, fontSize: 12, fontWeight: 700,
                      border: s6.tolleranzaRischio === t ? '1px solid var(--accent)' : '1px solid var(--border-default)',
                      background: s6.tolleranzaRischio === t ? 'rgba(168,255,0,0.12)' : 'var(--bg-surface)',
                      color: s6.tolleranzaRischio === t ? 'var(--accent)' : 'var(--text-muted)', cursor: 'pointer',
                    }}>{t}</button>
                ))}
              </div>
            </FormGroup>
            <FormGroup label="SOGLIA PREZZO ALERT (variazione %)" hint="Ricevi un alert quando il prezzo si muove oltre questa soglia">
              <input className="form-input form-input-mono" type="number" value={s6.sogliaPrezzoAlert}
                onChange={(e) => setS6({ ...s6, sogliaPrezzoAlert: e.target.value })} placeholder="es. 5" />
            </FormGroup>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <input type="checkbox" id="approvazione" checked={s6.approvazioneBudget}
                onChange={(e) => setS6({ ...s6, approvazioneBudget: e.target.checked })}
                style={{ width: 16, height: 16 }} />
              <label htmlFor="approvazione" style={{ fontSize: 12, color: 'var(--text-secondary)', cursor: 'pointer' }}>
                Ogni operazione di hedging richiede approvazione esplicita del CFO / CDA
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Navigation */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button
          onClick={() => { handleSaveStep(step - 1); }}
          disabled={step === 1}
          className="btn btn-secondary"
          style={{ opacity: step === 1 ? 0.4 : 1 }}>
          <ChevronLeft size={14} /> Indietro
        </button>

        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => handleSaveStep(step)} className="btn btn-secondary">
            <Save size={14} /> Salva
          </button>
          {step < 6 ? (
            <button onClick={() => handleSaveStep(step + 1)} className="btn btn-primary">
              Avanti <ChevronRight size={14} />
            </button>
          ) : (
            <button onClick={handleComplete} className="btn btn-primary" style={{ background: 'var(--accent)', color: '#000' }}>
              <Check size={14} /> Completa Onboarding <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
