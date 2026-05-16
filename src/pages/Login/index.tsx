import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, AlertCircle, Loader } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import logoImg from '../../assets/logo.png';

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useAuthStore((s) => s.login);

  const from = (location.state as any)?.from?.pathname || '/terminal';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email.trim()) { setError('Inserisci la tua email.'); return; }
    if (!password)     { setError('Inserisci la password.');  return; }
    const emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRx.test(email.trim())) { setError('Email non valida.'); return; }

    setLoading(true);
    const result = await login(email.trim(), password);
    setLoading(false);

    if (result.success) {
      navigate(from, { replace: true });
    } else {
      setError(result.error ?? 'Errore di accesso.');
    }
  };

  return (
    <div className="login-shell">
      {/* Background grid */}
      <div className="login-bg-grid" aria-hidden="true" />

      <div className="login-card">
        {/* Logo */}
        <div className="login-logo">
          <div className="login-logo-icon">
            <img src={logoImg} alt="Hedge AI" style={{ width: 48, height: 48, objectFit: 'contain', borderRadius: 8 }} />
          </div>
          <div>
            <div className="login-brand">Hedge AI</div>
            <div className="login-tagline">INTELLIGENT RISK MANAGEMENT</div>
          </div>
        </div>

        <div className="login-divider" />

        <h1 className="login-title">Accedi al terminale</h1>
        <p className="login-subtitle">
          Piattaforma professionale per la gestione del rischio finanziario.
        </p>

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          {/* Email */}
          <div className="form-group">
            <label className="form-label" htmlFor="login-email">EMAIL</label>
            <input
              id="login-email"
              type="email"
              className="form-input"
              placeholder="nome@azienda.it"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              disabled={loading}
            />
          </div>

          {/* Password */}
          <div className="form-group">
            <label className="form-label" htmlFor="login-pw">PASSWORD</label>
            <div className="input-pw-wrap">
              <input
                id="login-pw"
                type={showPw ? 'text' : 'password'}
                className="form-input"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                disabled={loading}
              />
              <button
                type="button"
                className="input-pw-toggle"
                onClick={() => setShowPw((v) => !v)}
                tabIndex={-1}
                aria-label={showPw ? 'Nascondi password' : 'Mostra password'}
              >
                {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {/* Remember me */}
          <label className="login-remember">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              disabled={loading}
            />
            <span>Ricordami su questo dispositivo</span>
          </label>

          {/* Error */}
          {error && (
            <div className="login-error" role="alert">
              <AlertCircle size={14} />
              <span>{error}</span>
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={loading}
          >
            {loading ? (
              <><Loader size={14} className="spin" /> Accesso in corso…</>
            ) : (
              'Accedi al terminale'
            )}
          </button>
        </form>

        {/* Demo hint */}
        <div className="login-demo-hint">
          <span className="login-demo-label">Credenziali demo</span>
          <code>admin@hedgeai.com</code>
          <span style={{ color: 'var(--text-muted)' }}>/</span>
          <code>hedge2024</code>
        </div>
      </div>

      <p className="login-footer">© 2026 Hedge AI. Proprietary Executive Terminal.</p>
    </div>
  );
};
