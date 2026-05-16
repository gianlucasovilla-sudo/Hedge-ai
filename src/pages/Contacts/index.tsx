import React, { useState } from 'react';
import { Mail, MessageSquare, Send, CheckCircle, AlertCircle, Loader, Shield, Hash, ExternalLink, Phone } from 'lucide-react';
import { ContactService } from '../../services/ContactService';
import { ContactFormData } from '../../types';

export const Contacts: React.FC = () => {
  const [form, setForm] = useState<ContactFormData>({ nome: '', email: '', oggetto: '', messaggio: '' });
  const [status, setStatus]   = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [errors, setErrors]   = useState<Partial<Record<keyof ContactFormData, string>>>({});

  const validate = (): boolean => {
    const e: typeof errors = {};
    if (!form.email.trim()) e.email = 'L\'email è obbligatoria.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) e.email = 'Email non valida.';
    if (!form.messaggio.trim()) e.messaggio = 'Il messaggio è obbligatorio.';
    else if (form.messaggio.trim().length < 10) e.messaggio = 'Il messaggio è troppo breve (min. 10 caratteri).';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setStatus('loading');
    setErrorMsg('');
    const result = await ContactService.send(form);
    if (result.success) {
      setStatus('success');
      setForm({ nome: '', email: '', oggetto: '', messaggio: '' });
    } else {
      setStatus('error');
      setErrorMsg(result.error ?? 'Errore durante l\'invio. Riprova.');
    }
  };

  const isConfigured = ContactService.isConfigured();

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="page-eyebrow">CUSTOMER RELATIONS</p>
          <h1 className="page-title">Contatti</h1>
          <p className="page-subtitle">
            Accedi al supporto prioritario di Hedge AI. Il nostro team tecnico è a tua disposizione per l'ottimizzazione del terminale.
          </p>
        </div>
      </div>

      <div className="contacts-grid">
        {/* Left: form */}
        <div className="card contacts-form-card">
          {status === 'success' ? (
            <div className="contacts-success">
              <CheckCircle size={40} color="var(--accent)" />
              <h3>Messaggio inviato con successo</h3>
              <p>Risponderemo all'indirizzo <strong>{form.email || 'indicato'}</strong> entro 24 ore lavorative.</p>
              <button className="btn btn-primary" onClick={() => setStatus('idle')}>
                Invia un altro messaggio
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <div className="form-group">
                <label className="form-label">NOME (opzionale)</label>
                <input className="form-input" value={form.nome ?? ''} onChange={(e) => setForm({ ...form, nome: e.target.value })} placeholder="Il tuo nome" />
              </div>

              <div className="form-group">
                <label className="form-label">LA TUA EMAIL *</label>
                <input
                  className={`form-input ${errors.email ? 'form-input-error' : ''}`}
                  type="email"
                  value={form.email}
                  onChange={(e) => { setForm({ ...form, email: e.target.value }); setErrors({ ...errors, email: undefined }); }}
                  placeholder="nome.cognome@corporate.it"
                />
                {errors.email && <span className="form-field-error">{errors.email}</span>}
              </div>

              <div className="form-group">
                <label className="form-label">OGGETTO (opzionale)</label>
                <input className="form-input" value={form.oggetto ?? ''} onChange={(e) => setForm({ ...form, oggetto: e.target.value })} placeholder="es. Richiesta tecnica strategia" />
              </div>

              <div className="form-group">
                <label className="form-label">MESSAGGIO *</label>
                <textarea
                  className={`form-input ${errors.messaggio ? 'form-input-error' : ''}`}
                  rows={6}
                  value={form.messaggio}
                  onChange={(e) => { setForm({ ...form, messaggio: e.target.value }); setErrors({ ...errors, messaggio: undefined }); }}
                  placeholder="Descrivi la tua richiesta tecnica o strategica…"
                  style={{ resize: 'vertical' }}
                />
                {errors.messaggio && <span className="form-field-error">{errors.messaggio}</span>}
              </div>

              {!isConfigured && import.meta.env.DEV && (
                <div className="contacts-notice">
                  <AlertCircle size={13} color="var(--warning)" />
                  <span>
                    EmailJS non configurato — il click aprirà il tuo client mail di default.
                    Per inviare direttamente, configura <code>VITE_EMAILJS_*</code> nel file <code>.env</code>.
                  </span>
                </div>
              )}

              {status === 'error' && (
                <div className="form-error" style={{ marginBottom: 12 }}>
                  <AlertCircle size={13} /> {errorMsg}
                </div>
              )}

              <div className="contacts-form-footer">
                <span className="contacts-secure">
                  <Shield size={12} color="var(--accent)" />
                  SECURE TRANSMISSION ACTIVE
                </span>
                <button type="submit" className="btn btn-primary" disabled={status === 'loading'}>
                  {status === 'loading'
                    ? <><Loader size={14} className="spin" /> Invio in corso…</>
                    : <><Send size={14} /> INVIA MESSAGGIO</>}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Right: contact info */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Support contact card */}
          <div className="card contacts-info-card">
            <div className="contacts-info-icon">
              <MessageSquare size={20} color="var(--accent)" />
            </div>
            <div>
              <div className="contacts-info-title">Supporto tecnico Hedge AI</div>
              <a href="mailto:gianluca.sovilla@gmail.com" className="contacts-info-email">
                gianluca.sovilla@gmail.com
              </a>
            </div>
          </div>

          {/* Alternative channels */}
          <div className="card">
            <div className="card-header"><span className="section-title">Canali Alternativi</span></div>
            <div className="contacts-channels">
              <div className="contacts-channel">
                <div className="contacts-channel-icon" style={{ background: 'rgba(0,255,136,0.1)', border: '1px solid rgba(0,255,136,0.2)' }}>
                  <Phone size={14} color="var(--live-green)" />
                </div>
                <div>
                  <div className="contacts-channel-label">SIGNAL PROTOCOL</div>
                  <div className="contacts-channel-val">+39 02 ••• ••••</div>
                </div>
              </div>
              <div className="contacts-channel">
                <div className="contacts-channel-icon" style={{ background: 'rgba(168,255,0,0.1)', border: '1px solid rgba(168,255,0,0.2)' }}>
                  <Hash size={14} color="var(--accent)" />
                </div>
                <div>
                  <div className="contacts-channel-label">TERMINAL ID</div>
                  <div className="contacts-channel-val">HEDGE-AI-NODE-X4</div>
                </div>
              </div>
              <div className="contacts-channel">
                <div className="contacts-channel-icon" style={{ background: 'rgba(77,166,255,0.1)', border: '1px solid rgba(77,166,255,0.2)' }}>
                  <ExternalLink size={14} color="var(--info)" />
                </div>
                <div>
                  <div className="contacts-channel-label">DOCUMENTAZIONE</div>
                  <div className="contacts-channel-val">Support Portal ↗</div>
                </div>
              </div>
            </div>
          </div>

          {/* Response time */}
          <div className="card" style={{ padding: '14px 18px' }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <Mail size={16} color="var(--accent)" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
                  Tempi di risposta
                </div>
                <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                  Richieste tecniche urgenti: <strong>entro 4 ore</strong> lavorative.<br />
                  Richieste strategiche: <strong>entro 24 ore</strong> lavorative.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
