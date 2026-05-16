import React, { useState, useEffect } from 'react';
import { User, Building2, FileText, Plus, Trash2, Save, Check } from 'lucide-react';
import { useProfileStore } from '../../store/useProfileStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useClientStore } from '../../store/useClientStore';
import { ClientNotes } from '../../types';

const NOTE_CATEGORIES: Array<{ value: ClientNotes['category']; label: string; color: string }> = [
  { value: 'GENERALE',  label: 'Generale',  color: 'var(--info)'    },
  { value: 'STRATEGIA', label: 'Strategia', color: 'var(--accent)'  },
  { value: 'RISCHIO',   label: 'Rischio',   color: 'var(--danger)'  },
  { value: 'OPERATIVA', label: 'Operativa', color: 'var(--warning)' },
];

type TabKey = 'user' | 'client' | 'notes';

export const Profile: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const { userProfile, getClientData, updateUserProfile, updateClientProfile, addClientNote, removeClientNote } = useProfileStore();
  const activeClientId = useClientStore((s) => s.activeClientId);
  const clients        = useClientStore((s) => s.clients);

  const activeClient     = clients.find((c) => c.id === activeClientId);
  const { profile: clientProfile, notes: clientNotes } = getClientData(activeClientId);

  const [tab, setTab] = useState<TabKey>('user');
  const [savedUser,   setSavedUser]   = useState(false);
  const [savedClient, setSavedClient] = useState(false);

  // ── User form state ─────────────────────────────────────────────────
  const [uName,  setUName]  = useState(userProfile.name);
  const [uEmail, setUEmail] = useState(userProfile.email);
  const [uPhone, setUPhone] = useState(userProfile.phone ?? '');
  const [uRole,  setURole]  = useState(userProfile.role);

  // ── Client form state ───────────────────────────────────────────────
  const [cRS,      setCRS]      = useState(clientProfile.ragioneSociale ?? '');
  const [cPiva,    setCPiva]    = useState(clientProfile.piva ?? '');
  const [cSettore, setCSettore] = useState(clientProfile.settore ?? '');
  const [cAddr,    setCAddr]    = useState(clientProfile.indirizzo ?? '');
  const [cCitta,   setCCitta]   = useState(clientProfile.città ?? '');
  const [cRef,     setCRef]     = useState(clientProfile.referente ?? '');
  const [cTel,     setCTel]     = useState(clientProfile.telefono ?? '');
  const [cEmail2,  setCEmail2]  = useState(clientProfile.emailAzienda ?? '');

  // Reset client form when switching client
  useEffect(() => {
    const { profile } = getClientData(activeClientId);
    setCRS(profile.ragioneSociale ?? '');
    setCPiva(profile.piva ?? '');
    setCSettore(profile.settore ?? '');
    setCAddr(profile.indirizzo ?? '');
    setCCitta(profile.città ?? '');
    setCRef(profile.referente ?? '');
    setCTel(profile.telefono ?? '');
    setCEmail2(profile.emailAzienda ?? '');
  }, [activeClientId]);

  // ── New note form ────────────────────────────────────────────────────
  const [newNoteContent,  setNewNoteContent]  = useState('');
  const [newNoteCategory, setNewNoteCategory] = useState<ClientNotes['category']>('GENERALE');

  const saveUser = () => {
    updateUserProfile({
      name: uName, email: uEmail, phone: uPhone || undefined, role: uRole,
      avatarInitials: uName.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase(),
    });
    setSavedUser(true);
    setTimeout(() => setSavedUser(false), 2000);
  };

  const saveClient = () => {
    updateClientProfile(activeClientId, {
      ragioneSociale: cRS, piva: cPiva || undefined, settore: cSettore || undefined,
      indirizzo: cAddr || undefined, città: cCitta || undefined, referente: cRef || undefined,
      telefono: cTel || undefined, emailAzienda: cEmail2 || undefined,
    });
    setSavedClient(true);
    setTimeout(() => setSavedClient(false), 2000);
  };

  const addNote = () => {
    if (!newNoteContent.trim()) return;
    addClientNote(activeClientId, { clientId: activeClientId, content: newNoteContent.trim(), category: newNoteCategory });
    setNewNoteContent('');
  };

  const tabs: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
    { key: 'user',   label: 'Profilo Utente',  icon: <User size={14} /> },
    { key: 'client', label: 'Dati Cliente',    icon: <Building2 size={14} /> },
    { key: 'notes',  label: 'Appunti Cliente', icon: <FileText size={14} /> },
  ];

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Profilo</h1>
          <p className="page-subtitle">
            Gestisci il tuo profilo e i dati del cliente
            {activeClient && tab !== 'user' && (
              <> — <strong style={{ color: 'var(--accent)' }}>{activeClient.displayName}</strong></>
            )}
          </p>
        </div>
      </div>

      {/* Tab nav */}
      <div className="tab-nav">
        {tabs.map((t) => (
          <button key={t.key} className={`tab-btn ${tab === t.key ? 'active' : ''}`} onClick={() => setTab(t.key)}>
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      {/* ── User tab ──────────────────────────────────────────────────── */}
      {tab === 'user' && (
        <div className="profile-grid">
          <div className="card profile-avatar-card">
            <div className="profile-avatar-circle">{userProfile.avatarInitials}</div>
            <div className="profile-avatar-name">{userProfile.name}</div>
            <div className="profile-avatar-role">{userProfile.role}</div>
            {user && (
              <div className="profile-avatar-badge">
                <span className="status-dot" />
                {user.role.toUpperCase()}
              </div>
            )}
          </div>
          <div className="card" style={{ flex: 1 }}>
            <div className="card-header">
              <span className="section-title">DATI PERSONALI</span>
            </div>
            <div style={{ padding: '16px 20px' }}>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">NOME COMPLETO</label>
                  <input className="form-input" value={uName} onChange={(e) => setUName(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">EMAIL</label>
                  <input className="form-input" type="email" value={uEmail} onChange={(e) => setUEmail(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">TELEFONO</label>
                  <input className="form-input" type="tel" value={uPhone} onChange={(e) => setUPhone(e.target.value)} placeholder="+39 02 ..." />
                </div>
                <div className="form-group">
                  <label className="form-label">RUOLO</label>
                  <input className="form-input" value={uRole} onChange={(e) => setURole(e.target.value)} placeholder="es. CFO / Risk Manager" />
                </div>
              </div>
              <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
                <button className="btn btn-primary" onClick={saveUser}>
                  {savedUser ? <><Check size={14} /> Salvato</> : <><Save size={14} /> Salva Profilo</>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Client tab ────────────────────────────────────────────────── */}
      {tab === 'client' && (
        <div className="card">
          <div className="card-header">
            <span className="section-title">DATI AZIENDA — {activeClient?.displayName?.toUpperCase()}</span>
          </div>
          <div style={{ padding: '16px 20px' }}>
            <div className="form-grid form-grid-3">
              <div className="form-group form-col-span-2">
                <label className="form-label">RAGIONE SOCIALE *</label>
                <input className="form-input" value={cRS} onChange={(e) => setCRS(e.target.value)} placeholder="es. Acme S.r.l." />
              </div>
              <div className="form-group">
                <label className="form-label">PARTITA IVA</label>
                <input className="form-input" value={cPiva} onChange={(e) => setCPiva(e.target.value)} placeholder="IT00000000000" />
              </div>
              <div className="form-group">
                <label className="form-label">SETTORE</label>
                <input className="form-input" value={cSettore} onChange={(e) => setCSettore(e.target.value)} placeholder="es. Energia / Manufacturing" />
              </div>
              <div className="form-group form-col-span-2">
                <label className="form-label">INDIRIZZO</label>
                <input className="form-input" value={cAddr} onChange={(e) => setCAddr(e.target.value)} placeholder="Via Roma, 1" />
              </div>
              <div className="form-group">
                <label className="form-label">CITTÀ</label>
                <input className="form-input" value={cCitta} onChange={(e) => setCCitta(e.target.value)} placeholder="Milano" />
              </div>
              <div className="form-group">
                <label className="form-label">REFERENTE</label>
                <input className="form-input" value={cRef} onChange={(e) => setCRef(e.target.value)} placeholder="Nome Cognome" />
              </div>
              <div className="form-group">
                <label className="form-label">TELEFONO</label>
                <input className="form-input" value={cTel} onChange={(e) => setCTel(e.target.value)} placeholder="+39 02 ..." />
              </div>
              <div className="form-group">
                <label className="form-label">EMAIL AZIENDALE</label>
                <input className="form-input" type="email" value={cEmail2} onChange={(e) => setCEmail2(e.target.value)} placeholder="info@azienda.it" />
              </div>
            </div>
            <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-primary" onClick={saveClient}>
                {savedClient ? <><Check size={14} /> Salvato</> : <><Save size={14} /> Salva Dati Cliente</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Notes tab ─────────────────────────────────────────────────── */}
      {tab === 'notes' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card-header"><span className="section-title">NUOVO APPUNTO — {activeClient?.displayName?.toUpperCase()}</span></div>
            <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                {NOTE_CATEGORIES.map((c) => (
                  <button key={c.value} type="button"
                    className={`btn btn-sm ${newNoteCategory === c.value ? 'btn-primary' : 'btn-ghost'}`}
                    style={newNoteCategory === c.value ? { background: c.color + '22', border: `1px solid ${c.color}`, color: c.color } : {}}
                    onClick={() => setNewNoteCategory(c.value)}>
                    {c.label}
                  </button>
                ))}
              </div>
              <textarea className="form-input" rows={3}
                placeholder="Inserisci un appunto sulla società cliente…"
                value={newNoteContent} onChange={(e) => setNewNoteContent(e.target.value)}
                style={{ resize: 'vertical' }} />
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button className="btn btn-primary" onClick={addNote} disabled={!newNoteContent.trim()}>
                  <Plus size={14} /> Aggiungi Appunto
                </button>
              </div>
            </div>
          </div>

          {clientNotes.length === 0 ? (
            <div className="card" style={{ padding: 32 }}>
              <div className="empty-state">
                <FileText size={32} color="var(--text-muted)" />
                <h3 className="empty-state-title">Nessun appunto</h3>
                <p className="empty-state-desc">Aggiungi note interne sulla società del cliente.</p>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[...clientNotes].reverse().map((note) => {
                const cat = NOTE_CATEGORIES.find((c) => c.value === note.category);
                return (
                  <div key={note.id} className="card note-card">
                    <div className="note-card-header">
                      <span className="note-category-badge"
                        style={{ color: cat?.color, borderColor: cat?.color + '44', background: cat?.color + '15' }}>
                        {cat?.label ?? note.category}
                      </span>
                      <span className="note-date">
                        {new Date(note.createdAt).toLocaleDateString('it-IT', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <button className="btn-icon btn-icon-sm btn-icon-danger" onClick={() => removeClientNote(activeClientId, note.id)} title="Elimina">
                        <Trash2 size={12} />
                      </button>
                    </div>
                    <p className="note-content">{note.content}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
