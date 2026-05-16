import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Search, ChevronDown, X, Zap } from 'lucide-react';
import { DerivativeInstrument } from '../../types';
import { DerivativesRepository } from '../../services/DerivativesRepository';

export interface DerivativeSelection {
  instrument: DerivativeInstrument;
  // auto-fill values derived from the instrument
  ticker: string;
  underlying: string;
  type: string;
  optionType?: string;
  strike?: number;
  expiry: string;
  contractSize: number;
  multiplier?: number;
  currency: string;
  exchange: string;
  segment?: string;
}

interface Props {
  value?: DerivativeSelection | null;
  onChange: (selection: DerivativeSelection | null) => void;
  placeholder?: string;
  disabled?: boolean;
}

function instrumentLabel(i: DerivativeInstrument): string {
  const parts = [i.ticker, i.underlying, i.type];
  if (i.optionType) parts.push(i.optionType);
  if (i.strike !== undefined) parts.push(`K${i.strike}`);
  parts.push(i.expiry.slice(0, 7));
  return parts.join(' · ');
}

function matchesQuery(i: DerivativeInstrument, q: string): boolean {
  const lq = q.toLowerCase();
  return (
    i.ticker.toLowerCase().includes(lq) ||
    i.underlying.toLowerCase().includes(lq) ||
    i.type.toLowerCase().includes(lq) ||
    (i.optionType?.toLowerCase().includes(lq) ?? false) ||
    (i.strike?.toString().includes(lq) ?? false) ||
    i.expiry.includes(lq) ||
    i.exchange.toLowerCase().includes(lq)
  );
}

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

export const DerivativeSelector: React.FC<Props> = ({
  value,
  onChange,
  placeholder = 'Cerca derivato per nome, ticker, underlying…',
  disabled = false,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const allInstruments = DerivativesRepository.getAll();

  const filtered = query.trim().length === 0
    ? allInstruments.slice(0, 20) // show first 20 when empty
    : allInstruments.filter((i) => matchesQuery(i, query)).slice(0, 30);

  // Group by underlying for cleaner display
  const grouped = filtered.reduce<Record<string, DerivativeInstrument[]>>((acc, i) => {
    if (!acc[i.underlying]) acc[i.underlying] = [];
    acc[i.underlying].push(i);
    return acc;
  }, {});

  const handleOpen = () => {
    if (disabled) return;
    setOpen(true);
    setQuery('');
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const handleSelect = useCallback((i: DerivativeInstrument) => {
    onChange(toSelection(i));
    setOpen(false);
    setQuery('');
  }, [onChange]);

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(null);
    setOpen(false);
  };

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const typeColors: Record<string, string> = {
    FUTURE: 'var(--info)',
    OPTION: 'var(--warning)',
    SWAP:   'var(--accent)',
  };
  const optColors: Record<string, string> = {
    CALL: 'var(--live-green)',
    PUT:  'var(--danger)',
  };

  return (
    <div className="deriv-selector" ref={containerRef}>
      {/* Trigger */}
      <button
        type="button"
        className={`deriv-selector-trigger ${open ? 'open' : ''} ${disabled ? 'disabled' : ''}`}
        onClick={handleOpen}
        disabled={disabled}
      >
        {value ? (
          <span className="deriv-selector-value">
            <span className="deriv-sel-ticker">{value.ticker}</span>
            <span className="deriv-sel-sep">·</span>
            <span className="deriv-sel-underlying">{value.underlying}</span>
            {value.optionType && (
              <span className="deriv-sel-badge" style={{ color: optColors[value.optionType] }}>
                {value.optionType}
              </span>
            )}
            {value.strike !== undefined && (
              <span className="deriv-sel-strike">K{value.strike}</span>
            )}
            <span className="deriv-sel-expiry">{value.expiry.slice(0, 7)}</span>
          </span>
        ) : (
          <span className="deriv-selector-placeholder">{placeholder}</span>
        )}
        <span className="deriv-selector-icons">
          {value && (
            <span className="deriv-sel-clear" onClick={handleClear} role="button" tabIndex={0}>
              <X size={12} />
            </span>
          )}
          <ChevronDown size={13} className={`deriv-sel-chevron ${open ? 'rotated' : ''}`} />
        </span>
      </button>

      {/* Dropdown */}
      {open && (
        <div className="deriv-selector-dropdown">
          {/* Search input */}
          <div className="deriv-selector-search">
            <Search size={13} color="var(--text-muted)" />
            <input
              ref={inputRef}
              type="text"
              className="deriv-selector-search-input"
              placeholder="Cerca ticker, underlying, strike, scadenza…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button type="button" className="deriv-sel-clear-q" onClick={() => setQuery('')}>
                <X size={11} />
              </button>
            )}
          </div>

          {/* Filter hint */}
          <div className="deriv-selector-hint">
            {allInstruments.length} strumenti disponibili
            {query && ` · ${filtered.length} risultati`}
          </div>

          {/* Results */}
          <div className="deriv-selector-results">
            {filtered.length === 0 ? (
              <div className="deriv-selector-empty">Nessun derivato trovato per "{query}"</div>
            ) : (
              Object.entries(grouped).map(([underlying, instruments]) => (
                <div key={underlying} className="deriv-selector-group">
                  <div className="deriv-selector-group-label">{underlying}</div>
                  {instruments.map((i) => {
                    const q = DerivativesRepository.getQuote(i.id);
                    return (
                      <button
                        key={i.id}
                        type="button"
                        className={`deriv-selector-item ${value?.instrument.id === i.id ? 'selected' : ''}`}
                        onClick={() => handleSelect(i)}
                      >
                        <div className="deriv-item-left">
                          <span className="deriv-item-ticker">{i.ticker}</span>
                          <span
                            className="deriv-item-type"
                            style={{ color: typeColors[i.type] }}
                          >
                            {i.type}
                          </span>
                          {i.optionType && (
                            <span style={{ color: optColors[i.optionType], fontSize: 10, fontWeight: 700 }}>
                              {i.optionType}
                            </span>
                          )}
                        </div>
                        <div className="deriv-item-mid">
                          {i.strike !== undefined && (
                            <span className="deriv-item-strike">K{i.strike}</span>
                          )}
                          <span className="deriv-item-expiry">{i.expiry.slice(0, 7)}</span>
                          <span className="deriv-item-size">×{i.contractSize}</span>
                        </div>
                        <div className="deriv-item-right">
                          {q?.last !== undefined ? (
                            <span className="deriv-item-price">{q.last.toLocaleString('it-IT')}</span>
                          ) : (
                            <span className="deriv-item-price-na">—</span>
                          )}
                        </div>
                        {value?.instrument.id === i.id && (
                          <Zap size={11} color="var(--accent)" style={{ flexShrink: 0 }} />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
