import React, { useState, useRef, useEffect } from 'react';
import { RefreshCw, Bell, LogOut, User, Building2, FileText, ChevronDown, Plus, Check, Pencil, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { useProfileStore } from '../../store/useProfileStore';
import { useClientStore } from '../../store/useClientStore';
import { useMarketStore } from '../../store/useMarketStore';
import { useNotificationStore } from '../../store/useNotificationStore';
import { useStrategyStore } from '../../store/useStrategyStore';

export const Header: React.FC = () => {
  const navigate   = useNavigate();
  const logout     = useAuthStore((s) => s.logout);
  const user       = useAuthStore((s) => s.user);
  const { userProfile } = useProfileStore();
  const { clients, activeClientId, addClient, removeClient, setActiveClient, updateClientName } = useClientStore();
  const isLiveData = useMarketStore((s) => s.isLiveData);
  const { notifications, addNotification, markAllRead } = useNotificationStore();
  const activeStrategy = useStrategyStore((s) => s.activeStrategy);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const [syncing,       setSyncing]       = useState(false);
  const [profileOpen,   setProfileOpen]   = useState(false);
  const [clientOpen,    setClientOpen]    = useState(false);
  const [bellOpen,      setBellOpen]      = useState(false);
  const [addingClient,  setAddingClient]  = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [editingName,     setEditingName]     = useState('');

  const profileRef = useRef<HTMLDivElement>(null);
  const clientRef  = useRef<HTMLDivElement>(null);
  const bellRef    = useRef<HTMLDivElement>(null);
  const newClientInputRef = useRef<HTMLInputElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  const activeClient = clients.find((c) => c.id === activeClientId) ?? clients[0];

  const handleSync = () => {
    setSyncing(true);
    setTimeout(() => {
      setSyncing(false);
      // Check worst-case alert
      if (activeStrategy && activeStrategy.worstCaseRoi < -5) {
        addNotification({
          title: 'Attenzione: Worst-case critico',
          message: `La strategia "${activeStrategy.strategyName}" ha un worst-case ROI di ${activeStrategy.worstCaseRoi.toFixed(1)}%. Verifica l'esposizione.`,
          type: 'strategy_alert',
        });
      }
    }, 1500);
  };

  const handleLogout = () => {
    setProfileOpen(false);
    logout();
    navigate('/login');
  };

  // Close dropdowns on outside click
  useEffect(() => {
    if (!profileOpen && !clientOpen && !bellOpen) return;
    const handler = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
      if (clientRef.current && !clientRef.current.contains(e.target as Node)) {
        setClientOpen(false);
        setAddingClient(false);
        setNewClientName('');
        setEditingClientId(null);
      }
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [profileOpen, clientOpen, bellOpen]);

  // Focus new client input when adding
  useEffect(() => {
    if (addingClient) {
      setTimeout(() => newClientInputRef.current?.focus(), 50);
    }
  }, [addingClient]);

  // Focus edit input
  useEffect(() => {
    if (editingClientId) {
      setTimeout(() => editInputRef.current?.focus(), 50);
    }
  }, [editingClientId]);

  const handleAddClient = () => {
    const name = newClientName.trim() || `Cliente ${clients.length + 1}`;
    const entry = addClient(name);
    setActiveClient(entry.id);
    setAddingClient(false);
    setNewClientName('');
    setClientOpen(false);
    navigate('/profile?tab=client');
  };

  const handleSwitchClient = (id: string) => {
    setActiveClient(id);
    setClientOpen(false);
  };

  const handleStartEdit = (e: React.MouseEvent, id: string, currentName: string) => {
    e.stopPropagation();
    setEditingClientId(id);
    setEditingName(currentName);
  };

  const handleSaveEdit = (e?: React.KeyboardEvent) => {
    if (e && e.key !== 'Enter') return;
    if (editingClientId && editingName.trim()) {
      updateClientName(editingClientId, editingName.trim());
    }
    setEditingClientId(null);
  };

  const handleDeleteClient = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    removeClient(id);
  };

  const initials = userProfile.avatarInitials || (user?.name?.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase() ?? 'EU');

  return (
    <header className="header">
      {/* Left: Live Status */}
      <div className="header-left">
        <span className="header-label">MARKET STATUS</span>
        <span className="status-live" style={{ color: isLiveData ? 'var(--live-green)' : '#f59e0b' }}>
          <span className="status-dot" style={{ background: isLiveData ? 'var(--live-green)' : '#f59e0b' }} />
          Market: {isLiveData ? 'LIVE' : 'REF'}
        </span>
      </div>

      {/* Right: Actions */}
      <div className="header-right">
        <button className="btn btn-secondary btn-sm" onClick={handleSync}>
          <RefreshCw size={14} className={syncing ? 'spin' : ''} />
          Sync Data
        </button>
        {/* ── Bell Notifications ─────────────────────────────── */}
        <div style={{ position: 'relative' }} ref={bellRef}>
          <button
            className="btn-icon"
            onClick={() => { setBellOpen((v) => !v); if (!bellOpen) markAllRead(); }}
            style={{ position: 'relative' }}
          >
            <Bell size={16} />
            {unreadCount > 0 && (
              <span style={{
                position: 'absolute', top: -4, right: -4,
                background: 'var(--danger)', color: '#fff',
                fontSize: 9, fontWeight: 700,
                borderRadius: '50%', width: 16, height: 16,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {bellOpen && (
            <div style={{
              position: 'absolute', top: 'calc(100% + 8px)', right: 0,
              width: 320, background: 'var(--surface)', border: '1px solid var(--border)',
              borderRadius: 8, boxShadow: '0 8px 24px rgba(0,0,0,0.4)', zIndex: 200,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', borderBottom: '1px solid var(--border-subtle)' }}>
                <span style={{ fontSize: 12, fontWeight: 600 }}>Notifiche</span>
                <button onClick={() => setBellOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                  <X size={13} />
                </button>
              </div>
              <div style={{ maxHeight: 320, overflowY: 'auto' }}>
                {notifications.length === 0 ? (
                  <div style={{ padding: '24px 14px', textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
                    Nessuna notifica
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div key={n.id} style={{
                      padding: '10px 14px',
                      borderBottom: '1px solid var(--border-subtle)',
                      background: n.read ? 'transparent' : 'rgba(168,255,0,0.03)',
                    }}>
                      <div style={{ fontSize: 11, fontWeight: 600, color: n.type === 'strategy_alert' ? 'var(--warning)' : 'var(--accent)', marginBottom: 2 }}>
                        {n.title}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.4 }}>{n.message}</div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 4 }}>
                        {new Date(n.timestamp).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* ── Client Switcher ────────────────────────────────── */}
        <div className="client-switcher-wrap" ref={clientRef}>
          <button
            className={`client-switcher-btn ${clientOpen ? 'open' : ''}`}
            onClick={() => { setClientOpen((v) => !v); setProfileOpen(false); }}
            title="Cambia cliente"
          >
            <Building2 size={13} className="client-switcher-icon" />
            <span className="client-switcher-name">
              {activeClient?.displayName ?? '—'}
            </span>
            <ChevronDown size={11} className={`client-chevron ${clientOpen ? 'rotated' : ''}`} />
          </button>

          {clientOpen && (
            <div className="client-dropdown">
              <div className="client-dropdown-label">CLIENTI</div>

              {clients.map((c) => (
                <div
                  key={c.id}
                  className={`client-dd-item ${c.id === activeClientId ? 'active' : ''}`}
                  onClick={() => !editingClientId && handleSwitchClient(c.id)}
                >
                  {editingClientId === c.id ? (
                    <input
                      ref={editInputRef}
                      className="client-edit-input"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      onKeyDown={handleSaveEdit}
                      onBlur={() => handleSaveEdit()}
                      onClick={(e) => e.stopPropagation()}
                    />
                  ) : (
                    <>
                      <span className="client-dd-check">
                        {c.id === activeClientId && <Check size={11} />}
                      </span>
                      <span className="client-dd-name">{c.displayName}</span>
                      <span className="client-dd-actions">
                        <button
                          className="client-dd-action-btn"
                          title="Rinomina"
                          onClick={(e) => handleStartEdit(e, c.id, c.displayName)}
                        >
                          <Pencil size={10} />
                        </button>
                        {clients.length > 1 && (
                          <button
                            className="client-dd-action-btn client-dd-action-danger"
                            title="Elimina cliente"
                            onClick={(e) => handleDeleteClient(e, c.id)}
                          >
                            <Trash2 size={10} />
                          </button>
                        )}
                      </span>
                    </>
                  )}
                </div>
              ))}

              <div className="client-dropdown-divider" />

              {addingClient ? (
                <div className="client-add-row">
                  <input
                    ref={newClientInputRef}
                    className="client-edit-input"
                    placeholder={`Cliente ${clients.length + 1}`}
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleAddClient(); if (e.key === 'Escape') { setAddingClient(false); setNewClientName(''); } }}
                  />
                  <button className="btn btn-primary btn-xs" onClick={handleAddClient}>
                    <Check size={11} /> Ok
                  </button>
                </div>
              ) : (
                <button
                  className="client-dd-add-btn"
                  onClick={() => setAddingClient(true)}
                >
                  <Plus size={12} />
                  Aggiungi cliente
                </button>
              )}
            </div>
          )}
        </div>

        {/* ── Profile dropdown ───────────────────────────────── */}
        <div className="profile-dropdown-wrap" ref={profileRef}>
          <button
            className={`header-profile-btn ${profileOpen ? 'open' : ''}`}
            onClick={() => { setProfileOpen((v) => !v); setClientOpen(false); }}
            aria-label="Profilo utente"
          >
            <div className="header-avatar">{initials}</div>
            <ChevronDown size={12} className={`profile-chevron ${profileOpen ? 'rotated' : ''}`} />
          </button>

          {profileOpen && (
            <div className="profile-dropdown">
              <div className="profile-dropdown-header">
                <div className="profile-dd-avatar">{initials}</div>
                <div>
                  <div className="profile-dd-name">{userProfile.name}</div>
                  <div className="profile-dd-email">{userProfile.email}</div>
                </div>
              </div>
              <div className="profile-dropdown-divider" />

              <button className="profile-dd-item" onClick={() => { setProfileOpen(false); navigate('/profile'); }}>
                <User size={14} /> Il mio profilo
              </button>
              <button className="profile-dd-item" onClick={() => { setProfileOpen(false); navigate('/profile?tab=client'); }}>
                <Building2 size={14} /> Dati cliente
              </button>
              <button className="profile-dd-item" onClick={() => { setProfileOpen(false); navigate('/profile?tab=notes'); }}>
                <FileText size={14} /> Appunti cliente
              </button>

              <div className="profile-dropdown-divider" />
              <button className="profile-dd-item profile-dd-danger" onClick={handleLogout}>
                <LogOut size={14} /> Disconnetti
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
