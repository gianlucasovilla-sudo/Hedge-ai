import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Search, RefreshCw, Star, StarOff, X, AlertCircle, Filter, Wifi, WifiOff, Database } from 'lucide-react';
import { DerivativesRepository } from '../../services/DerivativesRepository';
import { EuronextCommodityService, EuronextFetchStatus } from '../../services/EuronextCommodityService';
import { YahooFinanceService, YahooFetchStatus } from '../../services/YahooFinanceService';
import { DerivativeInstrument, DerivativeQuote, FavoriteDerivative } from '../../types';
import { useMarketStore } from '../../store/useMarketStore';

const AUTO_REFRESH_SECONDS = 60;

function formatPrice(n: number | undefined): string {
  if (n == null) return '—';
  return n >= 1000 ? n.toFixed(0) : n >= 100 ? n.toFixed(2) : n.toFixed(2);
}

function formatChangePct(n: number | undefined): React.ReactNode {
  if (n == null) return <span style={{ color: 'var(--text-muted)' }}>—</span>;
  const isPos = n >= 0;
  return (
    <span style={{ color: isPos ? 'var(--accent)' : 'var(--danger)' }}>
      {isPos ? '+' : ''}{n.toFixed(2)}%
    </span>
  );
}

function qualityBadgeClass(q: DerivativeQuote['dataQuality'] | undefined): string {
  switch (q) {
    case 'REALTIME': return 'badge badge-active';
    case 'DELAYED':  return 'badge badge-info';
    case 'REFERENCE': return 'badge badge-warning';
    default:         return 'badge badge-alternative';
  }
}

const TYPE_FILTERS   = ['ALL', 'FUTURE', 'OPTION'];
const OPTION_FILTERS = ['ALL', 'CALL', 'PUT'];
const EXCHANGE_FILTERS = ['ALL', 'CME', 'CBOT', 'NYMEX', 'ICE', 'COMEX', 'MATIF', 'LIFFE', 'AMS', 'IDEM'];
const SEGMENT_FILTERS = ['ALL', 'FX', 'ENERGY', 'METALS', 'GRAIN', 'OILSEED', 'SOFTS', 'VEGETABLE', 'DAIRY'];

const EXCHANGE_LABELS: Record<string, string> = {
  IDEM:  'IDEM (Milano)',
  MATIF: 'MATIF (Parigi)',
  LIFFE: 'LIFFE (Londra)',
  AMS:   'Euronext (Amsterdam)',
  CME:   'CME (Chicago)',
  CBOT:  'CBOT (Chicago)',
  NYMEX: 'NYMEX (New York)',
  ICE:   'ICE (New York/London)',
  COMEX: 'COMEX (New York)',
};

export const Derivatives: React.FC = () => {
  const setIsLiveData = useMarketStore((s) => s.setIsLiveData);
  const [search, setSearch]                   = useState('');
  const [typeFilter, setTypeFilter]           = useState('ALL');
  const [underlyingFilter, setUnderlyingFilter] = useState('ALL');
  const [optionFilter, setOptionFilter]       = useState('ALL');
  const [exchangeFilter, setExchangeFilter]   = useState('ALL');
  const [segmentFilter, setSegmentFilter]     = useState('ALL');
  const [lastUpdate, setLastUpdate]           = useState(new Date());
  const [syncing, setSyncing]                 = useState(false);
  const [countdown, setCountdown]             = useState(AUTO_REFRESH_SECONDS);
  const [fetchStatus, setFetchStatus]         = useState<EuronextFetchStatus>('IDLE');
  const [yahooStatus, setYahooStatus]         = useState<YahooFetchStatus>('IDLE');
  const [yahooLoaded, setYahooLoaded]         = useState(false);
  const [selectedId, setSelectedId]           = useState<string | null>(null);
  const [favorites, setFavorites]             = useState<FavoriteDerivative[]>([]);
  const [quotes, setQuotes]                   = useState(() => DerivativesRepository.getAllQuotes());

  // ── Refresh con fetch live ────────────────────────────────────────────────
  const handleRefresh = useCallback(async () => {
    setSyncing(true);
    setFetchStatus('LOADING');
    setCountdown(AUTO_REFRESH_SECONDS);

    // Fetch Euronext + FRED in parallelo
    const [euronextResult, fredResult] = await Promise.allSettled([
      EuronextCommodityService.fetchAll(),
      YahooFinanceService.fetchAllPrices(),
    ]);

    // Euronext
    try {
      if (euronextResult.status === 'fulfilled') {
        const { quotes: liveQuotes, status } = euronextResult.value;
        if (liveQuotes.length > 0) {
          DerivativesRepository.updateLiveQuotes(liveQuotes);
          setFetchStatus('LIVE');
          setIsLiveData(true);
        } else {
          setFetchStatus(status);
          setIsLiveData(false);
        }
      } else {
        setFetchStatus('ERROR');
        setIsLiveData(false);
      }
    } catch {
      setFetchStatus('ERROR');
      setIsLiveData(false);
    }

    // Yahoo Finance
    if (fredResult.status === 'fulfilled') {
      const { results, status } = fredResult.value;
      const { instruments, quotes: yhQuotes } = YahooFinanceService.buildInstruments(results);
      DerivativesRepository.updateYahooData(instruments, yhQuotes);
      setYahooStatus(status);
      setYahooLoaded(true);
    }

    setQuotes({ ...DerivativesRepository.getAllQuotes() });
    setLastUpdate(new Date());
    setSyncing(false);
  }, []);

  // ── Auto-refresh ogni AUTO_REFRESH_SECONDS ────────────────────────────────
  useEffect(() => {
    handleRefresh(); // fetch iniziale

    const refreshTimer = setInterval(handleRefresh, AUTO_REFRESH_SECONDS * 1000);
    return () => clearInterval(refreshTimer);
  }, [handleRefresh]);

  // ── Countdown timer visuale ───────────────────────────────────────────────
  useEffect(() => {
    const tick = setInterval(() => {
      setCountdown((c) => (c <= 1 ? AUTO_REFRESH_SECONDS : c - 1));
    }, 1000);
    return () => clearInterval(tick);
  }, []);

  const instruments = DerivativesRepository.getAll();
  const underlyings = ['ALL', ...DerivativesRepository.getUnderlyings()];

  const filtered = useMemo(() => {
    return DerivativesRepository.filter({
      type:       typeFilter    !== 'ALL' ? typeFilter    : undefined,
      underlying: underlyingFilter !== 'ALL' ? underlyingFilter : undefined,
      optionType: optionFilter  !== 'ALL' ? optionFilter  : undefined,
      exchange:   exchangeFilter !== 'ALL' ? exchangeFilter : undefined,
    }).filter((i) => {
      if (segmentFilter !== 'ALL' && (i.segment ?? '') !== segmentFilter) return false;
      if (!search) return true;
      const s = search.toLowerCase();
      return (
        i.ticker.toLowerCase().includes(s) ||
        i.underlying.toLowerCase().includes(s) ||
        i.exchange.toLowerCase().includes(s) ||
        (i.segment ?? '').toLowerCase().includes(s)
      );
    });
  }, [search, typeFilter, underlyingFilter, optionFilter, exchangeFilter, segmentFilter, quotes]);

  const selectedInstrument = selectedId ? instruments.find((i) => i.id === selectedId) : null;
  const selectedQuote      = selectedId ? quotes[selectedId] : null;
  const favoriteIds        = new Set(favorites.map((f) => f.instrumentId));

  const toggleFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavorites((prev) =>
      favoriteIds.has(id)
        ? prev.filter((f) => f.instrumentId !== id)
        : [...prev, { instrumentId: id, addedAt: new Date().toISOString() }]
    );
  };

  const favoriteInstruments = instruments.filter((i) => favoriteIds.has(i.id));

  // ── Banner di stato ──────────────────────────────────────────────────────
  const isLive      = fetchStatus === 'LIVE';
  const isCorsBlock = fetchStatus === 'CORS_BLOCKED';

  return (
    <div className="page">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Derivati</h1>
          <p className="page-subtitle">CME · CBOT · NYMEX · ICE · COMEX · MATIF · LIFFE · AMS · IDEM — FX, Energy, Metals, Agri · <span style={{ color: 'var(--info)' }}>Prezzi: Yahoo Finance</span></p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>
            Aggiorn.: {lastUpdate.toLocaleTimeString('it-IT')}
            {' · '}
            <span style={{ color: countdown <= 10 ? 'var(--warning)' : 'var(--text-muted)' }}>
              refresh in {countdown}s
            </span>
          </span>
          <button className="btn btn-secondary btn-sm" onClick={handleRefresh} disabled={syncing}>
            <RefreshCw size={13} className={syncing ? 'spin' : ''} />
            {syncing ? 'Aggiornamento...' : 'Aggiorna'}
          </button>
        </div>
      </div>

      {/* Status banner */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
        {/* Euronext row */}
        <div className="data-quality-notice" style={{
          borderColor: isLive ? 'var(--accent)' : 'var(--border)',
          background: isLive ? 'rgba(0,212,136,0.05)' : undefined,
        }}>
          {isLive
            ? <Wifi size={13} color="var(--accent)" />
            : <WifiOff size={13} color={isCorsBlock ? 'var(--warning)' : 'var(--text-muted)'} />
          }
          <span style={{ color: isLive ? 'var(--accent)' : 'var(--text-muted)' }}>
            {isLive
              ? 'Euronext live — aggiornamento automatico ogni 60s'
              : isCorsBlock
                ? 'Euronext: CORS bloccato. Dati indicativi — configurare VITE_EURONEXT_PROXY_URL.'
                : fetchStatus === 'LOADING'
                  ? 'Recupero prezzi Euronext in corso...'
                  : 'Euronext: dati di riferimento indicativi.'}
          </span>
        </div>
        {/* Yahoo Finance row */}
        <div className="data-quality-notice" style={{
          borderColor: yahooStatus === 'LIVE' ? 'var(--info)' : 'var(--border)',
          background: yahooStatus === 'LIVE' ? 'rgba(0,150,255,0.05)' : undefined,
        }}>
          <Database size={13} color={yahooStatus === 'LIVE' ? 'var(--info)' : 'var(--text-muted)'} />
          <span style={{ color: yahooStatus === 'LIVE' ? 'var(--info)' : 'var(--text-muted)' }}>
            {!yahooLoaded
              ? 'Yahoo Finance: caricamento commodity derivatives...'
              : yahooStatus === 'LIVE'
                ? 'Yahoo Finance — prezzi live · Energy, Metals, Grain, Oilseed, Softs, Livestock'
                : yahooStatus === 'CORS_BLOCKED'
                  ? 'Yahoo Finance: CORS bloccato dal browser. Dati di riferimento in uso (prezzi indicativi).'
                  : 'Yahoo Finance: dati di riferimento indicativi.'}
          </span>
          {yahooLoaded && (
            <span style={{ marginLeft: 'auto', fontSize: 10, color: 'var(--text-muted)' }}>
              finance.yahoo.com — gratuito, nessuna chiave
            </span>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="derivatives-filter-bar">
        <div className="header-search" style={{ flex: 1, maxWidth: 260 }}>
          <Search size={13} color="var(--text-muted)" />
          <input
            className="header-search-input"
            placeholder="Cerca ticker, sottostante, mercato..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* Tipo */}
        <div className="filter-group">
          <Filter size={13} color="var(--text-muted)" />
          {TYPE_FILTERS.map((t) => (
            <button
              key={t}
              className={['filter-chip', typeFilter === t ? 'active' : ''].join(' ')}
              onClick={() => setTypeFilter(t)}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Borsa */}
        <div className="filter-group">
          {EXCHANGE_FILTERS.map((ex) => (
            <button
              key={ex}
              className={['filter-chip', exchangeFilter === ex ? 'active' : ''].join(' ')}
              onClick={() => setExchangeFilter(ex)}
            >
              {ex}
            </button>
          ))}
        </div>

        {/* Segmento */}
        <div className="filter-group">
          {SEGMENT_FILTERS.map((seg) => (
            <button
              key={seg}
              className={['filter-chip', segmentFilter === seg ? 'active' : ''].join(' ')}
              onClick={() => setSegmentFilter(seg)}
            >
              {seg}
            </button>
          ))}
        </div>

        {/* Sottostante */}
        <select
          className="form-select form-select-sm"
          value={underlyingFilter}
          onChange={(e) => setUnderlyingFilter(e.target.value)}
        >
          {underlyings.map((u) => <option key={u} value={u}>{u}</option>)}
        </select>

        {/* Call/Put — visibile solo se filtro opzioni */}
        {(typeFilter === 'OPTION' || typeFilter === 'ALL') && (
          <div className="filter-group">
            {OPTION_FILTERS.map((o) => (
              <button
                key={o}
                className={['filter-chip', optionFilter === o ? 'active' : ''].join(' ')}
                onClick={() => setOptionFilter(o)}
              >
                {o}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="derivatives-layout">
        {/* Table */}
        <div className="derivatives-table-area">
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>TICKER</th>
                    <th>SOTTOSTANTE</th>
                    <th>MERCATO</th>
                    <th>TIPO</th>
                    <th>STRIKE</th>
                    <th>SCADENZA</th>
                    <th>BID</th>
                    <th>ASK</th>
                    <th>LAST</th>
                    <th>CHG%</th>
                    <th>VOL</th>
                    <th>★</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((inst) => {
                    const quote = quotes[inst.id];
                    const isSelected = selectedId === inst.id;
                    const isFav      = favoriteIds.has(inst.id);
                    const isEuronext = inst.exchange !== 'IDEM';
                    return (
                      <tr
                        key={inst.id}
                        className={isSelected ? 'tr-selected' : ''}
                        onClick={() => setSelectedId(isSelected ? null : inst.id)}
                        style={{ cursor: 'pointer', opacity: isEuronext ? 0.95 : 1 }}
                      >
                        <td>
                          <span className="td-ticker">{inst.ticker}</span>
                        </td>
                        <td>
                          <span className="td-secondary">{inst.underlying}</span>
                        </td>
                        <td>
                          <span style={{ fontSize: 11, color: isEuronext ? 'var(--info)' : 'var(--text-muted)' }}>
                            {inst.exchange}
                          </span>
                        </td>
                        <td>
                          <span className={`badge ${inst.type === 'FUTURE' ? 'badge-info' : inst.optionType === 'CALL' ? 'badge-active' : 'badge-danger'}`}>
                            {inst.type === 'OPTION' ? inst.optionType : inst.type}
                          </span>
                        </td>
                        <td className="td-mono">{inst.strike != null ? formatPrice(inst.strike) : '—'}</td>
                        <td className="td-mono">{inst.expiry}</td>
                        <td className="td-mono">{formatPrice(quote?.bid)}</td>
                        <td className="td-mono">{formatPrice(quote?.ask)}</td>
                        <td className="td-mono td-bold">{formatPrice(quote?.last)}</td>
                        <td className="td-mono">{formatChangePct(quote?.changePct)}</td>
                        <td className="td-mono">{quote?.volume?.toLocaleString('it-IT') ?? '—'}</td>
                        <td>
                          <button
                            className="btn-icon btn-icon-sm"
                            onClick={(e) => toggleFavorite(inst.id, e)}
                            style={{ color: isFav ? 'var(--warning)' : 'var(--text-muted)' }}
                          >
                            {isFav ? <Star size={13} fill="currentColor" /> : <StarOff size={13} />}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={12} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '32px 0' }}>
                        Nessuno strumento trovato per i filtri selezionati.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div style={{ padding: '6px 12px', borderTop: '1px solid var(--border)', fontSize: 11, color: 'var(--text-muted)' }}>
              {filtered.length} strumenti · {instruments.filter(i => i.id.startsWith('YF-')).length} da Yahoo Finance · {instruments.filter(i => ['MATIF','LIFFE','AMS'].includes(i.exchange)).length} Euronext commodity
            </div>
          </div>
        </div>

        {/* Right panel */}
        <div className="derivatives-right-panel">
          {/* Contract detail */}
          <div className="card" style={{ marginBottom: 12 }}>
            <div className="card-header">
              <span className="section-title">CONTRATTO SELEZIONATO</span>
              {selectedId && (
                <button className="btn-icon btn-icon-sm" onClick={() => setSelectedId(null)}>
                  <X size={13} />
                </button>
              )}
            </div>
            {!selectedInstrument ? (
              <div className="empty-state" style={{ padding: '24px 0' }}>
                <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>Clicca su un contratto per vedere i dettagli.</p>
              </div>
            ) : (
              <div className="derivative-detail">
                <div className="derivative-detail-ticker">{selectedInstrument.ticker}</div>
                <div className="derivative-detail-name">{selectedInstrument.underlying}</div>

                <div className="derivative-detail-grid">
                  <DetailRow label="Tipo"     value={selectedInstrument.type + (selectedInstrument.optionType ? ` ${selectedInstrument.optionType}` : '')} />
                  <DetailRow label="Strike"   value={selectedInstrument.strike != null ? formatPrice(selectedInstrument.strike) : '—'} />
                  <DetailRow label="Scadenza" value={selectedInstrument.expiry} mono />
                  <DetailRow label="Lotto"    value={`${selectedInstrument.contractSize} t`} mono />
                  <DetailRow label="Borsa"    value={EXCHANGE_LABELS[selectedInstrument.exchange] ?? selectedInstrument.exchange} />
                  <DetailRow label="Valuta"   value={selectedInstrument.currency} />
                  {selectedInstrument.segment && (
                    <DetailRow label="Segmento" value={selectedInstrument.segment} />
                  )}
                </div>

                {selectedQuote && (
                  <>
                    <div className="derivative-price-grid">
                      <div className="derivative-price-item">
                        <span className="derivative-price-label">BID</span>
                        <span className="derivative-price-value">{formatPrice(selectedQuote.bid)}</span>
                      </div>
                      <div className="derivative-price-item">
                        <span className="derivative-price-label">ASK</span>
                        <span className="derivative-price-value">{formatPrice(selectedQuote.ask)}</span>
                      </div>
                      <div className="derivative-price-item">
                        <span className="derivative-price-label">LAST</span>
                        <span className="derivative-price-value td-bold">{formatPrice(selectedQuote.last)}</span>
                      </div>
                      <div className="derivative-price-item">
                        <span className="derivative-price-label">VOL</span>
                        <span className="derivative-price-value">{selectedQuote.volume?.toLocaleString('it-IT') ?? '—'}</span>
                      </div>
                    </div>
                    <div style={{ marginTop: 8, display: 'flex', gap: 6, alignItems: 'center' }}>
                      <span className={qualityBadgeClass(selectedQuote.dataQuality)} style={{ fontSize: 10 }}>
                        {selectedQuote.dataQuality}
                      </span>
                      {selectedQuote.changePct != null && (
                        <span style={{ fontSize: 11 }}>{formatChangePct(selectedQuote.changePct)}</span>
                      )}
                    </div>
                    {selectedQuote.dataQuality === 'REFERENCE' && (
                      <p style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 6 }}>
                        Prezzo indicativo · non real-time.<br />
                        {selectedInstrument?.id.startsWith('YF-')
                          ? 'Fonte: Yahoo Finance (finance.yahoo.com) — gratuito, nessuna chiave API.'
                          : 'Fonte: Euronext product catalog. Verificare su live.euronext.com'}
                      </p>
                    )}
                  </>
                )}

                <button
                  className="btn btn-secondary btn-sm"
                  style={{ marginTop: 12, width: '100%' }}
                  onClick={(e) => toggleFavorite(selectedInstrument.id, e)}
                >
                  {favoriteIds.has(selectedInstrument.id) ? (
                    <><Star size={12} fill="currentColor" /> Rimuovi dai Preferiti</>
                  ) : (
                    <><StarOff size={12} /> Aggiungi ai Preferiti</>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Favorites */}
          <div className="card">
            <div className="card-header">
              <span className="section-title">PREFERITI</span>
              <span className="badge badge-alternative">{favoriteInstruments.length}</span>
            </div>
            {favoriteInstruments.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: 12, padding: '12px 0' }}>
                Nessun preferito. Clicca sulla stella ★ per aggiungere.
              </p>
            ) : (
              <div className="favorites-list">
                {favoriteInstruments.map((inst) => {
                  const q = quotes[inst.id];
                  return (
                    <div key={inst.id} className="favorite-item" onClick={() => setSelectedId(inst.id)}>
                      <div>
                        <span className="td-ticker">{inst.ticker}</span>
                        <span className="td-secondary" style={{ marginLeft: 6, fontSize: 11 }}>{inst.underlying}</span>
                        <span style={{ marginLeft: 4, fontSize: 10, color: 'var(--info)' }}>{inst.exchange}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="td-mono" style={{ fontSize: 12 }}>{formatPrice(q?.last)}</span>
                        {formatChangePct(q?.changePct)}
                        <button className="btn-icon btn-icon-sm" onClick={(e) => toggleFavorite(inst.id, e)}>
                          <Star size={12} fill="var(--warning)" color="var(--warning)" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Euronext legend */}
          <div className="card" style={{ marginTop: 12 }}>
            <div className="card-header">
              <span className="section-title">MERCATI</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 11 }}>
              {Object.entries(EXCHANGE_LABELS).map(([code, label]) => (
                <div key={code} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: code === 'IDEM' ? 'var(--text-muted)' : 'var(--info)', fontWeight: 600 }}>{code}</span>
                  <span style={{ color: 'var(--text-muted)' }}>{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Commodity Spot Prices */}
      <div style={{ marginTop: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <div>
            <span className="section-title">COMMODITY SPOT PRICES</span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 10 }}>
              Prezzo ultimo per sottostante (future front-month) · clicca per dettaglio
            </span>
          </div>
        </div>
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>COMMODITY</th>
                <th>TICKER</th>
                <th>MERCATO</th>
                <th>SEGMENTO</th>
                <th>SPOT (LAST)</th>
                <th>BID</th>
                <th>ASK</th>
                <th>CHG%</th>
                <th>VOLUME</th>
                <th>CONTRACT SIZE</th>
                <th>VALUTA</th>
                <th>SCADENZA</th>
                <th>QUALITÀ</th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                const underlyingMap = new Map<string, { inst: DerivativeInstrument; quote: DerivativeQuote | undefined }>();
                instruments
                  .filter(i => i.type === 'FUTURE')
                  .sort((a, b) => a.expiry.localeCompare(b.expiry))
                  .forEach(inst => {
                    if (!underlyingMap.has(inst.underlying)) {
                      underlyingMap.set(inst.underlying, { inst, quote: quotes[inst.id] });
                    }
                  });
                return Array.from(underlyingMap.values()).map(({ inst, quote }) => (
                  <tr key={inst.id} onClick={() => setSelectedId(inst.id)} style={{ cursor: 'pointer' }}
                    className={selectedId === inst.id ? 'tr-selected' : ''}>
                    <td><span className="td-name">{inst.underlying}</span></td>
                    <td><span className="td-ticker">{inst.ticker}</span></td>
                    <td>
                      <span style={{ fontSize: 11, color: inst.exchange !== 'IDEM' ? 'var(--info)' : 'var(--text-muted)' }}>
                        {EXCHANGE_LABELS[inst.exchange] ?? inst.exchange}
                      </span>
                    </td>
                    <td>
                      <span className="badge badge-alternative" style={{ fontSize: 10 }}>
                        {inst.segment ?? '—'}
                      </span>
                    </td>
                    <td className="td-mono td-bold" style={{ color: '#a8ff00' }}>
                      {formatPrice(quote?.last)}
                    </td>
                    <td className="td-mono">{formatPrice(quote?.bid)}</td>
                    <td className="td-mono">{formatPrice(quote?.ask)}</td>
                    <td className="td-mono">{formatChangePct(quote?.changePct)}</td>
                    <td className="td-mono">{quote?.volume?.toLocaleString('it-IT') ?? '—'}</td>
                    <td className="td-mono">{inst.contractSize} t</td>
                    <td className="td-mono">{inst.currency}</td>
                    <td className="td-mono">{inst.expiry.slice(0, 7)}</td>
                    <td>
                      <span className={qualityBadgeClass(quote?.dataQuality)} style={{ fontSize: 10 }}>
                        {quote?.dataQuality ?? '—'}
                      </span>
                    </td>
                  </tr>
                ));
              })()}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

interface DetailRowProps {
  label: string;
  value: string;
  mono?: boolean;
}

const DetailRow: React.FC<DetailRowProps> = ({ label, value, mono }) => (
  <div className="detail-row">
    <span className="detail-row-label">{label}</span>
    <span className={['detail-row-value', mono ? 'td-mono' : ''].filter(Boolean).join(' ')}>{value}</span>
  </div>
);
