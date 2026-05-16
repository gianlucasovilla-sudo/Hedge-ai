import { DerivativeInstrument, DerivativeQuote } from '../types';

const NOW = new Date().toISOString();

// ─── Euronext commodity instruments ──────────────────────────────────────────
// Fonte: live.euronext.com/en/products/commodities/commodity-futures/list
// Mercati: MATIF (Paris), LIFFE (London), AMS (Amsterdam)
// Scadenze: mesi principali 2026-2027 secondo calendario Euronext
const EURONEXT_COMMODITY_INSTRUMENTS: DerivativeInstrument[] = [

  // ── MATIF Paris — Grano Tenero da Foraggio (Milling Wheat · EBM) ────────
  { id: 'EBM-K26', ticker: 'EBMK26', underlying: 'Grano Tenero', type: 'FUTURE', expiry: '2026-05-29', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'EBM-U26', ticker: 'EBMU26', underlying: 'Grano Tenero', type: 'FUTURE', expiry: '2026-09-28', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'EBM-Z26', ticker: 'EBMZ26', underlying: 'Grano Tenero', type: 'FUTURE', expiry: '2026-12-28', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'EBM-H27', ticker: 'EBMH27', underlying: 'Grano Tenero', type: 'FUTURE', expiry: '2027-03-29', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  // Milling Wheat Options
  { id: 'EBM-PUT-K26-210', ticker: 'EBMPK26210', underlying: 'Grano Tenero', type: 'OPTION', optionType: 'PUT', strike: 210, expiry: '2026-05-29', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'EBM-CALL-K26-240', ticker: 'EBMCK26240', underlying: 'Grano Tenero', type: 'OPTION', optionType: 'CALL', strike: 240, expiry: '2026-05-29', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'EBM-PUT-U26-200', ticker: 'EBMPU26200', underlying: 'Grano Tenero', type: 'OPTION', optionType: 'PUT', strike: 200, expiry: '2026-09-28', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'EBM-CALL-U26-250', ticker: 'EBMCU26250', underlying: 'Grano Tenero', type: 'OPTION', optionType: 'CALL', strike: 250, expiry: '2026-09-28', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'GRAIN', isActive: true, lastUpdate: NOW },

  // ── MATIF Paris — Mais (Corn · EMA) ─────────────────────────────────────
  { id: 'EMA-M26', ticker: 'EMAM26', underlying: 'Mais', type: 'FUTURE', expiry: '2026-06-30', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'EMA-V26', ticker: 'EMAV26', underlying: 'Mais', type: 'FUTURE', expiry: '2026-10-30', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'EMA-H27', ticker: 'EMAH27', underlying: 'Mais', type: 'FUTURE', expiry: '2027-03-31', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  // Corn Options
  { id: 'EMA-PUT-M26-195', ticker: 'EMAPM26195', underlying: 'Mais', type: 'OPTION', optionType: 'PUT', strike: 195, expiry: '2026-06-30', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'EMA-CALL-M26-220', ticker: 'EMACM26220', underlying: 'Mais', type: 'OPTION', optionType: 'CALL', strike: 220, expiry: '2026-06-30', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'GRAIN', isActive: true, lastUpdate: NOW },

  // ── MATIF Paris — Colza (Rapeseed · ECO) ────────────────────────────────
  { id: 'ECO-K26', ticker: 'ECOK26', underlying: 'Colza', type: 'FUTURE', expiry: '2026-05-29', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'OILSEED', isActive: true, lastUpdate: NOW },
  { id: 'ECO-Q26', ticker: 'ECOQ26', underlying: 'Colza', type: 'FUTURE', expiry: '2026-08-28', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'OILSEED', isActive: true, lastUpdate: NOW },
  { id: 'ECO-X26', ticker: 'ECOX26', underlying: 'Colza', type: 'FUTURE', expiry: '2026-11-27', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'OILSEED', isActive: true, lastUpdate: NOW },
  { id: 'ECO-G27', ticker: 'ECOG27', underlying: 'Colza', type: 'FUTURE', expiry: '2027-02-26', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'OILSEED', isActive: true, lastUpdate: NOW },
  // Rapeseed Options
  { id: 'ECO-PUT-K26-450', ticker: 'ECOPK26450', underlying: 'Colza', type: 'OPTION', optionType: 'PUT', strike: 450, expiry: '2026-05-29', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'OILSEED', isActive: true, lastUpdate: NOW },
  { id: 'ECO-CALL-K26-520', ticker: 'ECOCK26520', underlying: 'Colza', type: 'OPTION', optionType: 'CALL', strike: 520, expiry: '2026-05-29', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'OILSEED', isActive: true, lastUpdate: NOW },
  { id: 'ECO-PUT-Q26-440', ticker: 'ECOPQ26440', underlying: 'Colza', type: 'OPTION', optionType: 'PUT', strike: 440, expiry: '2026-08-28', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'OILSEED', isActive: true, lastUpdate: NOW },

  // ── MATIF Paris — Orzo da Birra (Malting Barley · BBR) ──────────────────
  { id: 'BBR-M26', ticker: 'BBRM26', underlying: 'Orzo da Birra', type: 'FUTURE', expiry: '2026-06-30', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'BBR-U26', ticker: 'BBRU26', underlying: 'Orzo da Birra', type: 'FUTURE', expiry: '2026-09-28', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'BBR-Z26', ticker: 'BBRZ26', underlying: 'Orzo da Birra', type: 'FUTURE', expiry: '2026-12-28', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'GRAIN', isActive: true, lastUpdate: NOW },

  // ── MATIF Paris — Grano Foraggero (Feed Wheat · EBW) ────────────────────
  { id: 'EBW-K26', ticker: 'EBWK26', underlying: 'Grano Foraggero', type: 'FUTURE', expiry: '2026-05-29', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'EBW-U26', ticker: 'EBWU26', underlying: 'Grano Foraggero', type: 'FUTURE', expiry: '2026-09-28', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'EBW-Z26', ticker: 'EBWZ26', underlying: 'Grano Foraggero', type: 'FUTURE', expiry: '2026-12-28', contractSize: 50, currency: 'EUR', exchange: 'MATIF', segment: 'GRAIN', isActive: true, lastUpdate: NOW },

  // ── LIFFE London — Zucchero Bianco #5 (White Sugar · SB) ────────────────
  { id: 'SB-M26', ticker: 'SBM26', underlying: 'Zucchero Bianco', type: 'FUTURE', expiry: '2026-06-30', contractSize: 50, currency: 'USD', exchange: 'LIFFE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'SB-Q26', ticker: 'SBQ26', underlying: 'Zucchero Bianco', type: 'FUTURE', expiry: '2026-08-28', contractSize: 50, currency: 'USD', exchange: 'LIFFE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'SB-V26', ticker: 'SBV26', underlying: 'Zucchero Bianco', type: 'FUTURE', expiry: '2026-10-30', contractSize: 50, currency: 'USD', exchange: 'LIFFE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'SB-Z26', ticker: 'SBZ26', underlying: 'Zucchero Bianco', type: 'FUTURE', expiry: '2026-12-31', contractSize: 50, currency: 'USD', exchange: 'LIFFE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  // White Sugar Options
  { id: 'SB-PUT-M26-460', ticker: 'SBPM26460', underlying: 'Zucchero Bianco', type: 'OPTION', optionType: 'PUT', strike: 460, expiry: '2026-06-30', contractSize: 50, currency: 'USD', exchange: 'LIFFE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'SB-CALL-M26-540', ticker: 'SBCM26540', underlying: 'Zucchero Bianco', type: 'OPTION', optionType: 'CALL', strike: 540, expiry: '2026-06-30', contractSize: 50, currency: 'USD', exchange: 'LIFFE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },

  // ── LIFFE London — Caffè Robusta (Robusta Coffee · LRC) ─────────────────
  { id: 'LRC-K26', ticker: 'LRCK26', underlying: 'Caffè Robusta', type: 'FUTURE', expiry: '2026-05-28', contractSize: 10, currency: 'USD', exchange: 'LIFFE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'LRC-N26', ticker: 'LRCN26', underlying: 'Caffè Robusta', type: 'FUTURE', expiry: '2026-07-31', contractSize: 10, currency: 'USD', exchange: 'LIFFE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'LRC-U26', ticker: 'LRCU26', underlying: 'Caffè Robusta', type: 'FUTURE', expiry: '2026-09-30', contractSize: 10, currency: 'USD', exchange: 'LIFFE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'LRC-Z26', ticker: 'LRCZ26', underlying: 'Caffè Robusta', type: 'FUTURE', expiry: '2026-11-28', contractSize: 10, currency: 'USD', exchange: 'LIFFE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },

  // ── LIFFE London — Cacao (Cocoa · LCC) ──────────────────────────────────
  { id: 'LCC-K26', ticker: 'LCCK26', underlying: 'Cacao', type: 'FUTURE', expiry: '2026-05-28', contractSize: 10, currency: 'GBP', exchange: 'LIFFE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'LCC-N26', ticker: 'LCCN26', underlying: 'Cacao', type: 'FUTURE', expiry: '2026-07-31', contractSize: 10, currency: 'GBP', exchange: 'LIFFE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'LCC-U26', ticker: 'LCCU26', underlying: 'Cacao', type: 'FUTURE', expiry: '2026-09-30', contractSize: 10, currency: 'GBP', exchange: 'LIFFE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'LCC-Z26', ticker: 'LCCZ26', underlying: 'Cacao', type: 'FUTURE', expiry: '2026-11-28', contractSize: 10, currency: 'GBP', exchange: 'LIFFE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  // Cocoa Options
  { id: 'LCC-PUT-K26-6500', ticker: 'LCCPK266500', underlying: 'Cacao', type: 'OPTION', optionType: 'PUT', strike: 6500, expiry: '2026-05-28', contractSize: 10, currency: 'GBP', exchange: 'LIFFE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'LCC-CALL-K26-8000', ticker: 'LCCK268000', underlying: 'Cacao', type: 'OPTION', optionType: 'CALL', strike: 8000, expiry: '2026-05-28', contractSize: 10, currency: 'GBP', exchange: 'LIFFE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },

  // ── Euronext Amsterdam — Patate (Potatoes · PTT) ─────────────────────────
  { id: 'PTT-K26', ticker: 'PTTK26', underlying: 'Patate', type: 'FUTURE', expiry: '2026-05-29', contractSize: 25, currency: 'EUR', exchange: 'AMS', segment: 'VEGETABLE', isActive: true, lastUpdate: NOW },
  { id: 'PTT-N26', ticker: 'PTTN26', underlying: 'Patate', type: 'FUTURE', expiry: '2026-07-31', contractSize: 25, currency: 'EUR', exchange: 'AMS', segment: 'VEGETABLE', isActive: true, lastUpdate: NOW },
  { id: 'PTT-X26', ticker: 'PTTX26', underlying: 'Patate', type: 'FUTURE', expiry: '2026-11-27', contractSize: 25, currency: 'EUR', exchange: 'AMS', segment: 'VEGETABLE', isActive: true, lastUpdate: NOW },
];

// ─── Quote di riferimento Euronext commodity ──────────────────────────────────
// dataQuality = 'REFERENCE' — valori indicativi aprile 2026, NON prezzi di mercato reali.
// Per prezzi live configurare VITE_EURONEXT_PROXY_URL.
const EURONEXT_REFERENCE_QUOTES: Record<string, DerivativeQuote> = {
  'EBM-K26':        { instrumentId: 'EBM-K26',        bid: 222.25, ask: 222.75, last: 222.50, timestamp: NOW, dataQuality: 'REFERENCE' },
  'EBM-U26':        { instrumentId: 'EBM-U26',        bid: 219.50, ask: 220.00, last: 219.75, timestamp: NOW, dataQuality: 'REFERENCE' },
  'EBM-Z26':        { instrumentId: 'EBM-Z26',        bid: 218.00, ask: 218.50, last: 218.25, timestamp: NOW, dataQuality: 'REFERENCE' },
  'EBM-H27':        { instrumentId: 'EBM-H27',        bid: 217.00, ask: 217.50, last: 217.25, timestamp: NOW, dataQuality: 'REFERENCE' },
  'EBM-PUT-K26-210':  { instrumentId: 'EBM-PUT-K26-210',  bid: 4.20,  ask: 4.60,  last: 4.40,  timestamp: NOW, dataQuality: 'REFERENCE' },
  'EBM-CALL-K26-240': { instrumentId: 'EBM-CALL-K26-240', bid: 3.80,  ask: 4.20,  last: 4.00,  timestamp: NOW, dataQuality: 'REFERENCE' },
  'EBM-PUT-U26-200':  { instrumentId: 'EBM-PUT-U26-200',  bid: 5.50,  ask: 6.00,  last: 5.75,  timestamp: NOW, dataQuality: 'REFERENCE' },
  'EBM-CALL-U26-250': { instrumentId: 'EBM-CALL-U26-250', bid: 4.00,  ask: 4.50,  last: 4.25,  timestamp: NOW, dataQuality: 'REFERENCE' },

  'EMA-M26':        { instrumentId: 'EMA-M26',        bid: 206.50, ask: 207.00, last: 206.75, timestamp: NOW, dataQuality: 'REFERENCE' },
  'EMA-V26':        { instrumentId: 'EMA-V26',        bid: 203.75, ask: 204.25, last: 204.00, timestamp: NOW, dataQuality: 'REFERENCE' },
  'EMA-H27':        { instrumentId: 'EMA-H27',        bid: 201.50, ask: 202.00, last: 201.75, timestamp: NOW, dataQuality: 'REFERENCE' },
  'EMA-PUT-M26-195':  { instrumentId: 'EMA-PUT-M26-195',  bid: 3.80,  ask: 4.20,  last: 4.00,  timestamp: NOW, dataQuality: 'REFERENCE' },
  'EMA-CALL-M26-220': { instrumentId: 'EMA-CALL-M26-220', bid: 3.20,  ask: 3.60,  last: 3.40,  timestamp: NOW, dataQuality: 'REFERENCE' },

  'ECO-K26':        { instrumentId: 'ECO-K26',        bid: 481.00, ask: 481.50, last: 481.25, timestamp: NOW, dataQuality: 'REFERENCE' },
  'ECO-Q26':        { instrumentId: 'ECO-Q26',        bid: 475.25, ask: 475.75, last: 475.50, timestamp: NOW, dataQuality: 'REFERENCE' },
  'ECO-X26':        { instrumentId: 'ECO-X26',        bid: 470.00, ask: 470.50, last: 470.25, timestamp: NOW, dataQuality: 'REFERENCE' },
  'ECO-G27':        { instrumentId: 'ECO-G27',        bid: 466.50, ask: 467.00, last: 466.75, timestamp: NOW, dataQuality: 'REFERENCE' },
  'ECO-PUT-K26-450':  { instrumentId: 'ECO-PUT-K26-450',  bid: 9.50,  ask: 10.50, last: 10.00, timestamp: NOW, dataQuality: 'REFERENCE' },
  'ECO-CALL-K26-520': { instrumentId: 'ECO-CALL-K26-520', bid: 8.00,  ask: 9.00,  last: 8.50,  timestamp: NOW, dataQuality: 'REFERENCE' },
  'ECO-PUT-Q26-440':  { instrumentId: 'ECO-PUT-Q26-440',  bid: 11.00, ask: 12.00, last: 11.50, timestamp: NOW, dataQuality: 'REFERENCE' },

  'BBR-M26':        { instrumentId: 'BBR-M26',        bid: 213.75, ask: 214.25, last: 214.00, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BBR-U26':        { instrumentId: 'BBR-U26',        bid: 211.50, ask: 212.00, last: 211.75, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BBR-Z26':        { instrumentId: 'BBR-Z26',        bid: 209.75, ask: 210.25, last: 210.00, timestamp: NOW, dataQuality: 'REFERENCE' },

  'EBW-K26':        { instrumentId: 'EBW-K26',        bid: 211.25, ask: 211.75, last: 211.50, timestamp: NOW, dataQuality: 'REFERENCE' },
  'EBW-U26':        { instrumentId: 'EBW-U26',        bid: 208.75, ask: 209.25, last: 209.00, timestamp: NOW, dataQuality: 'REFERENCE' },
  'EBW-Z26':        { instrumentId: 'EBW-Z26',        bid: 207.00, ask: 207.50, last: 207.25, timestamp: NOW, dataQuality: 'REFERENCE' },

  'SB-M26':         { instrumentId: 'SB-M26',         bid: 487.00, ask: 488.00, last: 487.50, timestamp: NOW, dataQuality: 'REFERENCE' },
  'SB-Q26':         { instrumentId: 'SB-Q26',         bid: 484.50, ask: 485.50, last: 485.00, timestamp: NOW, dataQuality: 'REFERENCE' },
  'SB-V26':         { instrumentId: 'SB-V26',         bid: 481.00, ask: 482.00, last: 481.50, timestamp: NOW, dataQuality: 'REFERENCE' },
  'SB-Z26':         { instrumentId: 'SB-Z26',         bid: 478.50, ask: 479.50, last: 479.00, timestamp: NOW, dataQuality: 'REFERENCE' },
  'SB-PUT-M26-460':   { instrumentId: 'SB-PUT-M26-460',   bid: 7.50,  ask: 8.50,  last: 8.00,  timestamp: NOW, dataQuality: 'REFERENCE' },
  'SB-CALL-M26-540':  { instrumentId: 'SB-CALL-M26-540',  bid: 5.50,  ask: 6.50,  last: 6.00,  timestamp: NOW, dataQuality: 'REFERENCE' },

  'LRC-K26':        { instrumentId: 'LRC-K26',        bid: 3538.00, ask: 3542.00, last: 3540.00, timestamp: NOW, dataQuality: 'REFERENCE' },
  'LRC-N26':        { instrumentId: 'LRC-N26',        bid: 3510.00, ask: 3514.00, last: 3512.00, timestamp: NOW, dataQuality: 'REFERENCE' },
  'LRC-U26':        { instrumentId: 'LRC-U26',        bid: 3480.00, ask: 3484.00, last: 3482.00, timestamp: NOW, dataQuality: 'REFERENCE' },
  'LRC-Z26':        { instrumentId: 'LRC-Z26',        bid: 3452.00, ask: 3456.00, last: 3454.00, timestamp: NOW, dataQuality: 'REFERENCE' },

  'LCC-K26':        { instrumentId: 'LCC-K26',        bid: 7245.00, ask: 7255.00, last: 7250.00, timestamp: NOW, dataQuality: 'REFERENCE' },
  'LCC-N26':        { instrumentId: 'LCC-N26',        bid: 7180.00, ask: 7190.00, last: 7185.00, timestamp: NOW, dataQuality: 'REFERENCE' },
  'LCC-U26':        { instrumentId: 'LCC-U26',        bid: 7110.00, ask: 7120.00, last: 7115.00, timestamp: NOW, dataQuality: 'REFERENCE' },
  'LCC-Z26':        { instrumentId: 'LCC-Z26',        bid: 7050.00, ask: 7060.00, last: 7055.00, timestamp: NOW, dataQuality: 'REFERENCE' },
  'LCC-PUT-K26-6500':  { instrumentId: 'LCC-PUT-K26-6500',  bid: 155.00, ask: 165.00, last: 160.00, timestamp: NOW, dataQuality: 'REFERENCE' },
  'LCC-CALL-K26-8000': { instrumentId: 'LCC-CALL-K26-8000', bid: 90.00,  ask: 100.00, last: 95.00,  timestamp: NOW, dataQuality: 'REFERENCE' },

  'PTT-K26':        { instrumentId: 'PTT-K26',        bid: 14.75, ask: 14.85, last: 14.80, timestamp: NOW, dataQuality: 'REFERENCE' },
  'PTT-N26':        { instrumentId: 'PTT-N26',        bid: 13.90, ask: 14.00, last: 13.95, timestamp: NOW, dataQuality: 'REFERENCE' },
  'PTT-X26':        { instrumentId: 'PTT-X26',        bid: 12.80, ask: 12.90, last: 12.85, timestamp: NOW, dataQuality: 'REFERENCE' },
};

const INSTRUMENTS: DerivativeInstrument[] = [
  // FTSE MIB Futures
  { id: 'FIB-MAR24', ticker: 'FIBH4', underlying: 'FTSE MIB', type: 'FUTURE', expiry: '2024-03-15', contractSize: 5, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  { id: 'FIB-JUN24', ticker: 'FIBM4', underlying: 'FTSE MIB', type: 'FUTURE', expiry: '2024-06-21', contractSize: 5, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  { id: 'FIB-SEP24', ticker: 'FIBU4', underlying: 'FTSE MIB', type: 'FUTURE', expiry: '2024-09-20', contractSize: 5, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  { id: 'FIB-DEC24', ticker: 'FIBZ4', underlying: 'FTSE MIB', type: 'FUTURE', expiry: '2024-12-20', contractSize: 5, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  // Mini FTSE MIB Futures
  { id: 'MINI-MAR24', ticker: 'MINIH4', underlying: 'FTSE MIB', type: 'FUTURE', expiry: '2024-03-15', contractSize: 1, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  { id: 'MINI-JUN24', ticker: 'MINIM4', underlying: 'FTSE MIB', type: 'FUTURE', expiry: '2024-06-21', contractSize: 1, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  // ENI Futures
  { id: 'ENI-FUT-JUN24', ticker: 'ENIM4', underlying: 'ENI', type: 'FUTURE', expiry: '2024-06-21', contractSize: 500, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  { id: 'ENI-FUT-SEP24', ticker: 'ENIU4', underlying: 'ENI', type: 'FUTURE', expiry: '2024-09-20', contractSize: 500, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  // ENI Options
  { id: 'ENI-PUT-MAR24-14', ticker: 'ENIP140H4', underlying: 'ENI', type: 'OPTION', optionType: 'PUT', strike: 14.0, expiry: '2024-03-15', contractSize: 500, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  { id: 'ENI-CALL-MAR24-16', ticker: 'ENIC160H4', underlying: 'ENI', type: 'OPTION', optionType: 'CALL', strike: 16.0, expiry: '2024-03-15', contractSize: 500, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  { id: 'ENI-PUT-JUN24-13', ticker: 'ENIP130M4', underlying: 'ENI', type: 'OPTION', optionType: 'PUT', strike: 13.0, expiry: '2024-06-21', contractSize: 500, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  { id: 'ENI-CALL-JUN24-17', ticker: 'ENIC170M4', underlying: 'ENI', type: 'OPTION', optionType: 'CALL', strike: 17.0, expiry: '2024-06-21', contractSize: 500, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  // ENEL Futures
  { id: 'ENEL-FUT-JUN24', ticker: 'ENELM4', underlying: 'ENEL', type: 'FUTURE', expiry: '2024-06-21', contractSize: 1000, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  { id: 'ENEL-FUT-SEP24', ticker: 'ENELU4', underlying: 'ENEL', type: 'FUTURE', expiry: '2024-09-20', contractSize: 1000, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  // ENEL Options
  { id: 'ENEL-PUT-JUN24-5', ticker: 'ENELP50M4', underlying: 'ENEL', type: 'OPTION', optionType: 'PUT', strike: 5.0, expiry: '2024-06-21', contractSize: 1000, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  { id: 'ENEL-CALL-JUN24-7', ticker: 'ENELC70M4', underlying: 'ENEL', type: 'OPTION', optionType: 'CALL', strike: 7.0, expiry: '2024-06-21', contractSize: 1000, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  // Stellantis Options
  { id: 'STLAM-PUT-MAR24-18', ticker: 'STLAP180H4', underlying: 'Stellantis', type: 'OPTION', optionType: 'PUT', strike: 18.0, expiry: '2024-03-15', contractSize: 500, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  { id: 'STLAM-CALL-MAR24-24', ticker: 'STLAC240H4', underlying: 'Stellantis', type: 'OPTION', optionType: 'CALL', strike: 24.0, expiry: '2024-03-15', contractSize: 500, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  { id: 'STLAM-PUT-JUN24-16', ticker: 'STLAP160M4', underlying: 'Stellantis', type: 'OPTION', optionType: 'PUT', strike: 16.0, expiry: '2024-06-21', contractSize: 500, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  { id: 'STLAM-CALL-JUN24-26', ticker: 'STLAC260M4', underlying: 'Stellantis', type: 'OPTION', optionType: 'CALL', strike: 26.0, expiry: '2024-06-21', contractSize: 500, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  // UniCredit Options
  { id: 'UCG-PUT-MAR24-22', ticker: 'UCGP220H4', underlying: 'UniCredit', type: 'OPTION', optionType: 'PUT', strike: 22.0, expiry: '2024-03-15', contractSize: 500, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  { id: 'UCG-CALL-MAR24-30', ticker: 'UCGC300H4', underlying: 'UniCredit', type: 'OPTION', optionType: 'CALL', strike: 30.0, expiry: '2024-03-15', contractSize: 500, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  { id: 'UCG-PUT-JUN24-20', ticker: 'UCGP200M4', underlying: 'UniCredit', type: 'OPTION', optionType: 'PUT', strike: 20.0, expiry: '2024-06-21', contractSize: 500, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  // Natural Gas Futures
  { id: 'GASNAT-JUN24', ticker: 'GASM4', underlying: 'Natural Gas', type: 'FUTURE', expiry: '2024-06-28', contractSize: 10000, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  { id: 'GASNAT-SEP24', ticker: 'GASU4', underlying: 'Natural Gas', type: 'FUTURE', expiry: '2024-09-27', contractSize: 10000, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  // Intesa Sanpaolo Options
  { id: 'ISP-PUT-JUN24-2.8', ticker: 'ISPP280M4', underlying: 'Intesa SP', type: 'OPTION', optionType: 'PUT', strike: 2.8, expiry: '2024-06-21', contractSize: 1000, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
  { id: 'ISP-CALL-JUN24-3.4', ticker: 'ISPC340M4', underlying: 'Intesa SP', type: 'OPTION', optionType: 'CALL', strike: 3.4, expiry: '2024-06-21', contractSize: 1000, currency: 'EUR', exchange: 'IDEM', isActive: true, lastUpdate: NOW },
];

const MOCK_QUOTES: Record<string, DerivativeQuote> = {
  'FIB-MAR24': { instrumentId: 'FIB-MAR24', bid: 30180, ask: 30195, last: 30190, change: 120, changePct: 0.40, volume: 18420, openInterest: 124500, timestamp: NOW, dataQuality: 'MOCK' },
  'FIB-JUN24': { instrumentId: 'FIB-JUN24', bid: 30050, ask: 30070, last: 30060, change: 80, changePct: 0.27, volume: 9820, openInterest: 88200, timestamp: NOW, dataQuality: 'MOCK' },
  'FIB-SEP24': { instrumentId: 'FIB-SEP24', bid: 29900, ask: 29930, last: 29915, change: -45, changePct: -0.15, volume: 2340, openInterest: 32400, timestamp: NOW, dataQuality: 'MOCK' },
  'FIB-DEC24': { instrumentId: 'FIB-DEC24', bid: 29720, ask: 29760, last: 29740, change: -80, changePct: -0.27, volume: 880, openInterest: 14100, timestamp: NOW, dataQuality: 'MOCK' },
  'MINI-MAR24': { instrumentId: 'MINI-MAR24', bid: 30182, ask: 30192, last: 30188, change: 118, changePct: 0.39, volume: 34200, openInterest: 215000, timestamp: NOW, dataQuality: 'MOCK' },
  'MINI-JUN24': { instrumentId: 'MINI-JUN24', bid: 30048, ask: 30068, last: 30058, change: 78, changePct: 0.26, volume: 18600, openInterest: 142000, timestamp: NOW, dataQuality: 'MOCK' },
  'ENI-FUT-JUN24': { instrumentId: 'ENI-FUT-JUN24', bid: 15.22, ask: 15.24, last: 15.23, change: 0.18, changePct: 1.20, volume: 4200, openInterest: 28400, timestamp: NOW, dataQuality: 'MOCK' },
  'ENI-FUT-SEP24': { instrumentId: 'ENI-FUT-SEP24', bid: 15.10, ask: 15.14, last: 15.12, change: 0.10, changePct: 0.67, volume: 1800, openInterest: 12200, timestamp: NOW, dataQuality: 'MOCK' },
  'ENI-PUT-MAR24-14': { instrumentId: 'ENI-PUT-MAR24-14', bid: 0.08, ask: 0.10, last: 0.09, change: -0.02, changePct: -18.18, volume: 320, openInterest: 2400, timestamp: NOW, dataQuality: 'MOCK' },
  'ENI-CALL-MAR24-16': { instrumentId: 'ENI-CALL-MAR24-16', bid: 0.12, ask: 0.14, last: 0.13, change: 0.03, changePct: 30.0, volume: 480, openInterest: 3200, timestamp: NOW, dataQuality: 'MOCK' },
  'ENI-PUT-JUN24-13': { instrumentId: 'ENI-PUT-JUN24-13', bid: 0.18, ask: 0.21, last: 0.19, change: 0.01, changePct: 5.56, volume: 220, openInterest: 1800, timestamp: NOW, dataQuality: 'MOCK' },
  'ENI-CALL-JUN24-17': { instrumentId: 'ENI-CALL-JUN24-17', bid: 0.22, ask: 0.25, last: 0.23, change: 0.02, changePct: 9.52, volume: 180, openInterest: 1400, timestamp: NOW, dataQuality: 'MOCK' },
  'ENEL-FUT-JUN24': { instrumentId: 'ENEL-FUT-JUN24', bid: 6.08, ask: 6.10, last: 6.09, change: -0.04, changePct: -0.65, volume: 6800, openInterest: 42000, timestamp: NOW, dataQuality: 'MOCK' },
  'ENEL-FUT-SEP24': { instrumentId: 'ENEL-FUT-SEP24', bid: 6.02, ask: 6.06, last: 6.04, change: -0.08, changePct: -1.31, volume: 2200, openInterest: 18400, timestamp: NOW, dataQuality: 'MOCK' },
  'ENEL-PUT-JUN24-5': { instrumentId: 'ENEL-PUT-JUN24-5', bid: 0.04, ask: 0.06, last: 0.05, change: -0.01, changePct: -16.67, volume: 540, openInterest: 4200, timestamp: NOW, dataQuality: 'MOCK' },
  'ENEL-CALL-JUN24-7': { instrumentId: 'ENEL-CALL-JUN24-7', bid: 0.08, ask: 0.10, last: 0.09, change: 0.01, changePct: 12.50, volume: 380, openInterest: 3100, timestamp: NOW, dataQuality: 'MOCK' },
  'STLAM-PUT-MAR24-18': { instrumentId: 'STLAM-PUT-MAR24-18', bid: 0.28, ask: 0.32, last: 0.30, change: -0.05, changePct: -14.29, volume: 420, openInterest: 3400, timestamp: NOW, dataQuality: 'MOCK' },
  'STLAM-CALL-MAR24-24': { instrumentId: 'STLAM-CALL-MAR24-24', bid: 0.35, ask: 0.40, last: 0.37, change: 0.08, changePct: 27.59, volume: 560, openInterest: 4200, timestamp: NOW, dataQuality: 'MOCK' },
  'STLAM-PUT-JUN24-16': { instrumentId: 'STLAM-PUT-JUN24-16', bid: 0.42, ask: 0.48, last: 0.45, change: -0.03, changePct: -6.25, volume: 280, openInterest: 2200, timestamp: NOW, dataQuality: 'MOCK' },
  'STLAM-CALL-JUN24-26': { instrumentId: 'STLAM-CALL-JUN24-26', bid: 0.55, ask: 0.62, last: 0.58, change: 0.12, changePct: 26.09, volume: 340, openInterest: 2800, timestamp: NOW, dataQuality: 'MOCK' },
  'UCG-PUT-MAR24-22': { instrumentId: 'UCG-PUT-MAR24-22', bid: 0.18, ask: 0.22, last: 0.20, change: -0.04, changePct: -16.67, volume: 680, openInterest: 5200, timestamp: NOW, dataQuality: 'MOCK' },
  'UCG-CALL-MAR24-30': { instrumentId: 'UCG-CALL-MAR24-30', bid: 0.25, ask: 0.29, last: 0.27, change: 0.06, changePct: 28.57, volume: 740, openInterest: 5800, timestamp: NOW, dataQuality: 'MOCK' },
  'UCG-PUT-JUN24-20': { instrumentId: 'UCG-PUT-JUN24-20', bid: 0.30, ask: 0.36, last: 0.33, change: -0.02, changePct: -5.71, volume: 420, openInterest: 3400, timestamp: NOW, dataQuality: 'MOCK' },
  'GASNAT-JUN24': { instrumentId: 'GASNAT-JUN24', bid: 28.40, ask: 28.60, last: 28.50, change: -0.80, changePct: -2.73, volume: 3200, openInterest: 24000, timestamp: NOW, dataQuality: 'MOCK' },
  'GASNAT-SEP24': { instrumentId: 'GASNAT-SEP24', bid: 27.80, ask: 28.00, last: 27.90, change: -0.60, changePct: -2.11, volume: 1400, openInterest: 10800, timestamp: NOW, dataQuality: 'MOCK' },
  'ISP-PUT-JUN24-2.8': { instrumentId: 'ISP-PUT-JUN24-2.8', bid: 0.06, ask: 0.08, last: 0.07, change: -0.01, changePct: -12.50, volume: 820, openInterest: 6400, timestamp: NOW, dataQuality: 'MOCK' },
  'ISP-CALL-JUN24-3.4': { instrumentId: 'ISP-CALL-JUN24-3.4', bid: 0.09, ask: 0.11, last: 0.10, change: 0.02, changePct: 25.00, volume: 960, openInterest: 7200, timestamp: NOW, dataQuality: 'MOCK' },
};

// ─── Barchart.com FX + Commodity Instruments ─────────────────────────────────
// Source: barchart.com futures & options — CME, NYMEX, ICE, COMEX, CBOT
// Prices: reference values April 2026 — dataQuality: REFERENCE
const BARCHART_INSTRUMENTS: DerivativeInstrument[] = [

  // ── FX CME — EUR/USD (6E) ────────────────────────────────────────────────
  { id: 'BC-6E-M26', ticker: '6EM26', underlying: 'EUR/USD', type: 'FUTURE', expiry: '2026-06-15', contractSize: 125000, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },
  { id: 'BC-6E-U26', ticker: '6EU26', underlying: 'EUR/USD', type: 'FUTURE', expiry: '2026-09-14', contractSize: 125000, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },
  { id: 'BC-6E-Z26', ticker: '6EZ26', underlying: 'EUR/USD', type: 'FUTURE', expiry: '2026-12-14', contractSize: 125000, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },
  { id: 'BC-6E-PUT-M26-108', ticker: '6EPM26108', underlying: 'EUR/USD', type: 'OPTION', optionType: 'PUT', strike: 1.08, expiry: '2026-06-05', contractSize: 125000, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },
  { id: 'BC-6E-CALL-M26-114', ticker: '6ECM26114', underlying: 'EUR/USD', type: 'OPTION', optionType: 'CALL', strike: 1.14, expiry: '2026-06-05', contractSize: 125000, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },
  { id: 'BC-6E-PUT-U26-106', ticker: '6EPU26106', underlying: 'EUR/USD', type: 'OPTION', optionType: 'PUT', strike: 1.06, expiry: '2026-09-04', contractSize: 125000, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },
  { id: 'BC-6E-CALL-U26-116', ticker: '6ECU26116', underlying: 'EUR/USD', type: 'OPTION', optionType: 'CALL', strike: 1.16, expiry: '2026-09-04', contractSize: 125000, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },

  // ── FX CME — GBP/USD (6B) ────────────────────────────────────────────────
  { id: 'BC-6B-M26', ticker: '6BM26', underlying: 'GBP/USD', type: 'FUTURE', expiry: '2026-06-15', contractSize: 62500, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },
  { id: 'BC-6B-U26', ticker: '6BU26', underlying: 'GBP/USD', type: 'FUTURE', expiry: '2026-09-14', contractSize: 62500, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },
  { id: 'BC-6B-PUT-M26-128', ticker: '6BPM26128', underlying: 'GBP/USD', type: 'OPTION', optionType: 'PUT', strike: 1.28, expiry: '2026-06-05', contractSize: 62500, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },
  { id: 'BC-6B-CALL-M26-136', ticker: '6BCM26136', underlying: 'GBP/USD', type: 'OPTION', optionType: 'CALL', strike: 1.36, expiry: '2026-06-05', contractSize: 62500, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },

  // ── FX CME — USD/JPY (6J) ────────────────────────────────────────────────
  { id: 'BC-6J-M26', ticker: '6JM26', underlying: 'USD/JPY', type: 'FUTURE', expiry: '2026-06-15', contractSize: 12500000, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },
  { id: 'BC-6J-U26', ticker: '6JU26', underlying: 'USD/JPY', type: 'FUTURE', expiry: '2026-09-14', contractSize: 12500000, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },
  { id: 'BC-6J-PUT-M26-0007000', ticker: '6JPM260007000', underlying: 'USD/JPY', type: 'OPTION', optionType: 'PUT', strike: 0.007000, expiry: '2026-06-05', contractSize: 12500000, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },

  // ── FX CME — USD/CAD (6C) ────────────────────────────────────────────────
  { id: 'BC-6C-M26', ticker: '6CM26', underlying: 'USD/CAD', type: 'FUTURE', expiry: '2026-06-15', contractSize: 100000, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },
  { id: 'BC-6C-U26', ticker: '6CU26', underlying: 'USD/CAD', type: 'FUTURE', expiry: '2026-09-14', contractSize: 100000, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },
  { id: 'BC-6C-PUT-M26-136', ticker: '6CPM26136', underlying: 'USD/CAD', type: 'OPTION', optionType: 'PUT', strike: 1.36, expiry: '2026-06-05', contractSize: 100000, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },

  // ── FX CME — AUD/USD (6A) ────────────────────────────────────────────────
  { id: 'BC-6A-M26', ticker: '6AM26', underlying: 'AUD/USD', type: 'FUTURE', expiry: '2026-06-15', contractSize: 100000, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },
  { id: 'BC-6A-U26', ticker: '6AU26', underlying: 'AUD/USD', type: 'FUTURE', expiry: '2026-09-14', contractSize: 100000, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },
  { id: 'BC-6A-PUT-M26-063', ticker: '6APM26063', underlying: 'AUD/USD', type: 'OPTION', optionType: 'PUT', strike: 0.63, expiry: '2026-06-05', contractSize: 100000, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },
  { id: 'BC-6A-CALL-M26-067', ticker: '6ACM26067', underlying: 'AUD/USD', type: 'OPTION', optionType: 'CALL', strike: 0.67, expiry: '2026-06-05', contractSize: 100000, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },

  // ── FX CME — CHF/USD (6S) ────────────────────────────────────────────────
  { id: 'BC-6S-M26', ticker: '6SM26', underlying: 'CHF/USD', type: 'FUTURE', expiry: '2026-06-15', contractSize: 125000, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },
  { id: 'BC-6S-U26', ticker: '6SU26', underlying: 'CHF/USD', type: 'FUTURE', expiry: '2026-09-14', contractSize: 125000, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },

  // ── FX CME — NZD/USD (6N) ────────────────────────────────────────────────
  { id: 'BC-6N-M26', ticker: '6NM26', underlying: 'NZD/USD', type: 'FUTURE', expiry: '2026-06-15', contractSize: 100000, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },
  { id: 'BC-6N-U26', ticker: '6NU26', underlying: 'NZD/USD', type: 'FUTURE', expiry: '2026-09-14', contractSize: 100000, currency: 'USD', exchange: 'CME', segment: 'FX', isActive: true, lastUpdate: NOW },

  // ── Energy NYMEX — WTI Crude Oil (CL) ────────────────────────────────────
  { id: 'BC-CL-K26', ticker: 'CLK26', underlying: 'WTI Crude', type: 'FUTURE', expiry: '2026-04-21', contractSize: 1000, currency: 'USD', exchange: 'NYMEX', segment: 'ENERGY', isActive: true, lastUpdate: NOW },
  { id: 'BC-CL-M26', ticker: 'CLM26', underlying: 'WTI Crude', type: 'FUTURE', expiry: '2026-05-20', contractSize: 1000, currency: 'USD', exchange: 'NYMEX', segment: 'ENERGY', isActive: true, lastUpdate: NOW },
  { id: 'BC-CL-N26', ticker: 'CLN26', underlying: 'WTI Crude', type: 'FUTURE', expiry: '2026-06-22', contractSize: 1000, currency: 'USD', exchange: 'NYMEX', segment: 'ENERGY', isActive: true, lastUpdate: NOW },
  { id: 'BC-CL-Q26', ticker: 'CLQ26', underlying: 'WTI Crude', type: 'FUTURE', expiry: '2026-07-21', contractSize: 1000, currency: 'USD', exchange: 'NYMEX', segment: 'ENERGY', isActive: true, lastUpdate: NOW },
  { id: 'BC-CL-Z26', ticker: 'CLZ26', underlying: 'WTI Crude', type: 'FUTURE', expiry: '2026-11-20', contractSize: 1000, currency: 'USD', exchange: 'NYMEX', segment: 'ENERGY', isActive: true, lastUpdate: NOW },
  { id: 'BC-CL-PUT-M26-62', ticker: 'CLPM26620', underlying: 'WTI Crude', type: 'OPTION', optionType: 'PUT', strike: 62, expiry: '2026-04-15', contractSize: 1000, currency: 'USD', exchange: 'NYMEX', segment: 'ENERGY', isActive: true, lastUpdate: NOW },
  { id: 'BC-CL-CALL-M26-75', ticker: 'CLCM26750', underlying: 'WTI Crude', type: 'OPTION', optionType: 'CALL', strike: 75, expiry: '2026-04-15', contractSize: 1000, currency: 'USD', exchange: 'NYMEX', segment: 'ENERGY', isActive: true, lastUpdate: NOW },
  { id: 'BC-CL-PUT-N26-60', ticker: 'CLPN26600', underlying: 'WTI Crude', type: 'OPTION', optionType: 'PUT', strike: 60, expiry: '2026-05-14', contractSize: 1000, currency: 'USD', exchange: 'NYMEX', segment: 'ENERGY', isActive: true, lastUpdate: NOW },
  { id: 'BC-CL-CALL-N26-78', ticker: 'CLCN26780', underlying: 'WTI Crude', type: 'OPTION', optionType: 'CALL', strike: 78, expiry: '2026-05-14', contractSize: 1000, currency: 'USD', exchange: 'NYMEX', segment: 'ENERGY', isActive: true, lastUpdate: NOW },

  // ── Energy ICE — Brent Crude (B) ─────────────────────────────────────────
  { id: 'BC-B-K26', ticker: 'BK26', underlying: 'Brent Crude', type: 'FUTURE', expiry: '2026-04-30', contractSize: 1000, currency: 'USD', exchange: 'ICE', segment: 'ENERGY', isActive: true, lastUpdate: NOW },
  { id: 'BC-B-M26', ticker: 'BM26', underlying: 'Brent Crude', type: 'FUTURE', expiry: '2026-05-29', contractSize: 1000, currency: 'USD', exchange: 'ICE', segment: 'ENERGY', isActive: true, lastUpdate: NOW },
  { id: 'BC-B-N26', ticker: 'BN26', underlying: 'Brent Crude', type: 'FUTURE', expiry: '2026-06-30', contractSize: 1000, currency: 'USD', exchange: 'ICE', segment: 'ENERGY', isActive: true, lastUpdate: NOW },
  { id: 'BC-B-Z26', ticker: 'BZ26', underlying: 'Brent Crude', type: 'FUTURE', expiry: '2026-11-30', contractSize: 1000, currency: 'USD', exchange: 'ICE', segment: 'ENERGY', isActive: true, lastUpdate: NOW },
  { id: 'BC-B-PUT-M26-66', ticker: 'BPM26660', underlying: 'Brent Crude', type: 'OPTION', optionType: 'PUT', strike: 66, expiry: '2026-04-24', contractSize: 1000, currency: 'USD', exchange: 'ICE', segment: 'ENERGY', isActive: true, lastUpdate: NOW },
  { id: 'BC-B-CALL-M26-80', ticker: 'BCM26800', underlying: 'Brent Crude', type: 'OPTION', optionType: 'CALL', strike: 80, expiry: '2026-04-24', contractSize: 1000, currency: 'USD', exchange: 'ICE', segment: 'ENERGY', isActive: true, lastUpdate: NOW },

  // ── Energy NYMEX — Natural Gas (NG) ──────────────────────────────────────
  { id: 'BC-NG-K26', ticker: 'NGK26', underlying: 'Natural Gas', type: 'FUTURE', expiry: '2026-04-29', contractSize: 10000, currency: 'USD', exchange: 'NYMEX', segment: 'ENERGY', isActive: true, lastUpdate: NOW },
  { id: 'BC-NG-M26', ticker: 'NGM26', underlying: 'Natural Gas', type: 'FUTURE', expiry: '2026-05-28', contractSize: 10000, currency: 'USD', exchange: 'NYMEX', segment: 'ENERGY', isActive: true, lastUpdate: NOW },
  { id: 'BC-NG-N26', ticker: 'NGN26', underlying: 'Natural Gas', type: 'FUTURE', expiry: '2026-06-26', contractSize: 10000, currency: 'USD', exchange: 'NYMEX', segment: 'ENERGY', isActive: true, lastUpdate: NOW },
  { id: 'BC-NG-Q26', ticker: 'NGQ26', underlying: 'Natural Gas', type: 'FUTURE', expiry: '2026-07-29', contractSize: 10000, currency: 'USD', exchange: 'NYMEX', segment: 'ENERGY', isActive: true, lastUpdate: NOW },
  { id: 'BC-NG-PUT-M26-185', ticker: 'NGPM26185', underlying: 'Natural Gas', type: 'OPTION', optionType: 'PUT', strike: 1.85, expiry: '2026-04-23', contractSize: 10000, currency: 'USD', exchange: 'NYMEX', segment: 'ENERGY', isActive: true, lastUpdate: NOW },
  { id: 'BC-NG-CALL-M26-260', ticker: 'NGCM26260', underlying: 'Natural Gas', type: 'OPTION', optionType: 'CALL', strike: 2.60, expiry: '2026-04-23', contractSize: 10000, currency: 'USD', exchange: 'NYMEX', segment: 'ENERGY', isActive: true, lastUpdate: NOW },

  // ── Energy NYMEX — Heating Oil (HO) ──────────────────────────────────────
  { id: 'BC-HO-M26', ticker: 'HOM26', underlying: 'Heating Oil', type: 'FUTURE', expiry: '2026-05-29', contractSize: 42000, currency: 'USD', exchange: 'NYMEX', segment: 'ENERGY', isActive: true, lastUpdate: NOW },
  { id: 'BC-HO-N26', ticker: 'HON26', underlying: 'Heating Oil', type: 'FUTURE', expiry: '2026-06-30', contractSize: 42000, currency: 'USD', exchange: 'NYMEX', segment: 'ENERGY', isActive: true, lastUpdate: NOW },
  { id: 'BC-HO-PUT-M26-195', ticker: 'HOPM26195', underlying: 'Heating Oil', type: 'OPTION', optionType: 'PUT', strike: 1.95, expiry: '2026-04-28', contractSize: 42000, currency: 'USD', exchange: 'NYMEX', segment: 'ENERGY', isActive: true, lastUpdate: NOW },

  // ── Energy NYMEX — RBOB Gasoline (RB) ────────────────────────────────────
  { id: 'BC-RB-M26', ticker: 'RBM26', underlying: 'RBOB Gasoline', type: 'FUTURE', expiry: '2026-05-29', contractSize: 42000, currency: 'USD', exchange: 'NYMEX', segment: 'ENERGY', isActive: true, lastUpdate: NOW },
  { id: 'BC-RB-N26', ticker: 'RBN26', underlying: 'RBOB Gasoline', type: 'FUTURE', expiry: '2026-06-30', contractSize: 42000, currency: 'USD', exchange: 'NYMEX', segment: 'ENERGY', isActive: true, lastUpdate: NOW },

  // ── Metals COMEX — Gold (GC) ──────────────────────────────────────────────
  { id: 'BC-GC-M26', ticker: 'GCM26', underlying: 'Gold', type: 'FUTURE', expiry: '2026-06-26', contractSize: 100, currency: 'USD', exchange: 'COMEX', segment: 'METALS', isActive: true, lastUpdate: NOW },
  { id: 'BC-GC-Q26', ticker: 'GCQ26', underlying: 'Gold', type: 'FUTURE', expiry: '2026-08-27', contractSize: 100, currency: 'USD', exchange: 'COMEX', segment: 'METALS', isActive: true, lastUpdate: NOW },
  { id: 'BC-GC-Z26', ticker: 'GCZ26', underlying: 'Gold', type: 'FUTURE', expiry: '2026-12-29', contractSize: 100, currency: 'USD', exchange: 'COMEX', segment: 'METALS', isActive: true, lastUpdate: NOW },
  { id: 'BC-GC-PUT-M26-2900', ticker: 'GCPM262900', underlying: 'Gold', type: 'OPTION', optionType: 'PUT', strike: 2900, expiry: '2026-05-25', contractSize: 100, currency: 'USD', exchange: 'COMEX', segment: 'METALS', isActive: true, lastUpdate: NOW },
  { id: 'BC-GC-CALL-M26-3300', ticker: 'GCCM263300', underlying: 'Gold', type: 'OPTION', optionType: 'CALL', strike: 3300, expiry: '2026-05-25', contractSize: 100, currency: 'USD', exchange: 'COMEX', segment: 'METALS', isActive: true, lastUpdate: NOW },
  { id: 'BC-GC-PUT-Q26-2800', ticker: 'GCPQ262800', underlying: 'Gold', type: 'OPTION', optionType: 'PUT', strike: 2800, expiry: '2026-07-27', contractSize: 100, currency: 'USD', exchange: 'COMEX', segment: 'METALS', isActive: true, lastUpdate: NOW },
  { id: 'BC-GC-CALL-Q26-3400', ticker: 'GCCQ263400', underlying: 'Gold', type: 'OPTION', optionType: 'CALL', strike: 3400, expiry: '2026-07-27', contractSize: 100, currency: 'USD', exchange: 'COMEX', segment: 'METALS', isActive: true, lastUpdate: NOW },

  // ── Metals COMEX — Silver (SI) ────────────────────────────────────────────
  { id: 'BC-SI-K26', ticker: 'SIK26', underlying: 'Silver', type: 'FUTURE', expiry: '2026-04-29', contractSize: 5000, currency: 'USD', exchange: 'COMEX', segment: 'METALS', isActive: true, lastUpdate: NOW },
  { id: 'BC-SI-N26', ticker: 'SIN26', underlying: 'Silver', type: 'FUTURE', expiry: '2026-06-26', contractSize: 5000, currency: 'USD', exchange: 'COMEX', segment: 'METALS', isActive: true, lastUpdate: NOW },
  { id: 'BC-SI-PUT-K26-29', ticker: 'SIPK26290', underlying: 'Silver', type: 'OPTION', optionType: 'PUT', strike: 29, expiry: '2026-04-22', contractSize: 5000, currency: 'USD', exchange: 'COMEX', segment: 'METALS', isActive: true, lastUpdate: NOW },
  { id: 'BC-SI-CALL-K26-37', ticker: 'SICK26370', underlying: 'Silver', type: 'OPTION', optionType: 'CALL', strike: 37, expiry: '2026-04-22', contractSize: 5000, currency: 'USD', exchange: 'COMEX', segment: 'METALS', isActive: true, lastUpdate: NOW },

  // ── Metals COMEX — Copper (HG) ────────────────────────────────────────────
  { id: 'BC-HG-K26', ticker: 'HGK26', underlying: 'Copper', type: 'FUTURE', expiry: '2026-04-29', contractSize: 25000, currency: 'USD', exchange: 'COMEX', segment: 'METALS', isActive: true, lastUpdate: NOW },
  { id: 'BC-HG-N26', ticker: 'HGN26', underlying: 'Copper', type: 'FUTURE', expiry: '2026-06-26', contractSize: 25000, currency: 'USD', exchange: 'COMEX', segment: 'METALS', isActive: true, lastUpdate: NOW },
  { id: 'BC-HG-PUT-K26-420', ticker: 'HGPK26420', underlying: 'Copper', type: 'OPTION', optionType: 'PUT', strike: 4.20, expiry: '2026-04-22', contractSize: 25000, currency: 'USD', exchange: 'COMEX', segment: 'METALS', isActive: true, lastUpdate: NOW },
  { id: 'BC-HG-CALL-K26-480', ticker: 'HGCK26480', underlying: 'Copper', type: 'OPTION', optionType: 'CALL', strike: 4.80, expiry: '2026-04-22', contractSize: 25000, currency: 'USD', exchange: 'COMEX', segment: 'METALS', isActive: true, lastUpdate: NOW },

  // ── Metals NYMEX — Platinum (PL) ─────────────────────────────────────────
  { id: 'BC-PL-N26', ticker: 'PLN26', underlying: 'Platinum', type: 'FUTURE', expiry: '2026-06-26', contractSize: 50, currency: 'USD', exchange: 'NYMEX', segment: 'METALS', isActive: true, lastUpdate: NOW },
  { id: 'BC-PL-V26', ticker: 'PLV26', underlying: 'Platinum', type: 'FUTURE', expiry: '2026-10-27', contractSize: 50, currency: 'USD', exchange: 'NYMEX', segment: 'METALS', isActive: true, lastUpdate: NOW },

  // ── Agri CBOT — Wheat (ZW) ───────────────────────────────────────────────
  { id: 'BC-ZW-K26', ticker: 'ZWK26', underlying: 'CBOT Wheat', type: 'FUTURE', expiry: '2026-05-14', contractSize: 5000, currency: 'USD', exchange: 'CBOT', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZW-N26', ticker: 'ZWN26', underlying: 'CBOT Wheat', type: 'FUTURE', expiry: '2026-07-14', contractSize: 5000, currency: 'USD', exchange: 'CBOT', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZW-U26', ticker: 'ZWU26', underlying: 'CBOT Wheat', type: 'FUTURE', expiry: '2026-09-14', contractSize: 5000, currency: 'USD', exchange: 'CBOT', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZW-Z26', ticker: 'ZWZ26', underlying: 'CBOT Wheat', type: 'FUTURE', expiry: '2026-12-14', contractSize: 5000, currency: 'USD', exchange: 'CBOT', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZW-PUT-K26-500', ticker: 'ZWPK26500', underlying: 'CBOT Wheat', type: 'OPTION', optionType: 'PUT', strike: 500, expiry: '2026-04-23', contractSize: 5000, currency: 'USD', exchange: 'CBOT', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZW-CALL-K26-580', ticker: 'ZWCK26580', underlying: 'CBOT Wheat', type: 'OPTION', optionType: 'CALL', strike: 580, expiry: '2026-04-23', contractSize: 5000, currency: 'USD', exchange: 'CBOT', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZW-PUT-N26-490', ticker: 'ZWPN26490', underlying: 'CBOT Wheat', type: 'OPTION', optionType: 'PUT', strike: 490, expiry: '2026-06-25', contractSize: 5000, currency: 'USD', exchange: 'CBOT', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZW-CALL-N26-595', ticker: 'ZWCN26595', underlying: 'CBOT Wheat', type: 'OPTION', optionType: 'CALL', strike: 595, expiry: '2026-06-25', contractSize: 5000, currency: 'USD', exchange: 'CBOT', segment: 'GRAIN', isActive: true, lastUpdate: NOW },

  // ── Agri CBOT — Corn (ZC) ────────────────────────────────────────────────
  { id: 'BC-ZC-K26', ticker: 'ZCK26', underlying: 'CBOT Corn', type: 'FUTURE', expiry: '2026-05-14', contractSize: 5000, currency: 'USD', exchange: 'CBOT', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZC-N26', ticker: 'ZCN26', underlying: 'CBOT Corn', type: 'FUTURE', expiry: '2026-07-14', contractSize: 5000, currency: 'USD', exchange: 'CBOT', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZC-U26', ticker: 'ZCU26', underlying: 'CBOT Corn', type: 'FUTURE', expiry: '2026-09-14', contractSize: 5000, currency: 'USD', exchange: 'CBOT', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZC-Z26', ticker: 'ZCZ26', underlying: 'CBOT Corn', type: 'FUTURE', expiry: '2026-12-14', contractSize: 5000, currency: 'USD', exchange: 'CBOT', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZC-PUT-K26-420', ticker: 'ZCPK26420', underlying: 'CBOT Corn', type: 'OPTION', optionType: 'PUT', strike: 420, expiry: '2026-04-23', contractSize: 5000, currency: 'USD', exchange: 'CBOT', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZC-CALL-K26-490', ticker: 'ZCCK26490', underlying: 'CBOT Corn', type: 'OPTION', optionType: 'CALL', strike: 490, expiry: '2026-04-23', contractSize: 5000, currency: 'USD', exchange: 'CBOT', segment: 'GRAIN', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZC-PUT-N26-415', ticker: 'ZCPN26415', underlying: 'CBOT Corn', type: 'OPTION', optionType: 'PUT', strike: 415, expiry: '2026-06-25', contractSize: 5000, currency: 'USD', exchange: 'CBOT', segment: 'GRAIN', isActive: true, lastUpdate: NOW },

  // ── Agri CBOT — Soybeans (ZS) ────────────────────────────────────────────
  { id: 'BC-ZS-K26', ticker: 'ZSK26', underlying: 'Soybeans', type: 'FUTURE', expiry: '2026-05-14', contractSize: 5000, currency: 'USD', exchange: 'CBOT', segment: 'OILSEED', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZS-N26', ticker: 'ZSN26', underlying: 'Soybeans', type: 'FUTURE', expiry: '2026-07-14', contractSize: 5000, currency: 'USD', exchange: 'CBOT', segment: 'OILSEED', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZS-X26', ticker: 'ZSX26', underlying: 'Soybeans', type: 'FUTURE', expiry: '2026-11-13', contractSize: 5000, currency: 'USD', exchange: 'CBOT', segment: 'OILSEED', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZS-PUT-K26-950', ticker: 'ZSPK26950', underlying: 'Soybeans', type: 'OPTION', optionType: 'PUT', strike: 950, expiry: '2026-04-23', contractSize: 5000, currency: 'USD', exchange: 'CBOT', segment: 'OILSEED', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZS-CALL-K26-1060', ticker: 'ZSCK261060', underlying: 'Soybeans', type: 'OPTION', optionType: 'CALL', strike: 1060, expiry: '2026-04-23', contractSize: 5000, currency: 'USD', exchange: 'CBOT', segment: 'OILSEED', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZS-PUT-N26-940', ticker: 'ZSPN26940', underlying: 'Soybeans', type: 'OPTION', optionType: 'PUT', strike: 940, expiry: '2026-06-25', contractSize: 5000, currency: 'USD', exchange: 'CBOT', segment: 'OILSEED', isActive: true, lastUpdate: NOW },

  // ── Agri CBOT — Soybean Oil (ZL) ─────────────────────────────────────────
  { id: 'BC-ZL-K26', ticker: 'ZLK26', underlying: 'Soybean Oil', type: 'FUTURE', expiry: '2026-05-14', contractSize: 60000, currency: 'USD', exchange: 'CBOT', segment: 'OILSEED', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZL-N26', ticker: 'ZLN26', underlying: 'Soybean Oil', type: 'FUTURE', expiry: '2026-07-14', contractSize: 60000, currency: 'USD', exchange: 'CBOT', segment: 'OILSEED', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZL-PUT-K26-42', ticker: 'ZLPK26420', underlying: 'Soybean Oil', type: 'OPTION', optionType: 'PUT', strike: 42, expiry: '2026-04-23', contractSize: 60000, currency: 'USD', exchange: 'CBOT', segment: 'OILSEED', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZL-CALL-K26-50', ticker: 'ZLCK26500', underlying: 'Soybean Oil', type: 'OPTION', optionType: 'CALL', strike: 50, expiry: '2026-04-23', contractSize: 60000, currency: 'USD', exchange: 'CBOT', segment: 'OILSEED', isActive: true, lastUpdate: NOW },

  // ── Agri CBOT — Soybean Meal (ZM) ────────────────────────────────────────
  { id: 'BC-ZM-K26', ticker: 'ZMK26', underlying: 'Soybean Meal', type: 'FUTURE', expiry: '2026-05-14', contractSize: 100, currency: 'USD', exchange: 'CBOT', segment: 'OILSEED', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZM-N26', ticker: 'ZMN26', underlying: 'Soybean Meal', type: 'FUTURE', expiry: '2026-07-14', contractSize: 100, currency: 'USD', exchange: 'CBOT', segment: 'OILSEED', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZM-PUT-K26-280', ticker: 'ZMPK26280', underlying: 'Soybean Meal', type: 'OPTION', optionType: 'PUT', strike: 280, expiry: '2026-04-23', contractSize: 100, currency: 'USD', exchange: 'CBOT', segment: 'OILSEED', isActive: true, lastUpdate: NOW },
  { id: 'BC-ZM-CALL-K26-330', ticker: 'ZMCK26330', underlying: 'Soybean Meal', type: 'OPTION', optionType: 'CALL', strike: 330, expiry: '2026-04-23', contractSize: 100, currency: 'USD', exchange: 'CBOT', segment: 'OILSEED', isActive: true, lastUpdate: NOW },

  // ── Agri ICE — Coffee C (KC) ─────────────────────────────────────────────
  { id: 'BC-KC-K26', ticker: 'KCK26', underlying: 'ICE Coffee', type: 'FUTURE', expiry: '2026-05-18', contractSize: 37500, currency: 'USD', exchange: 'ICE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'BC-KC-N26', ticker: 'KCN26', underlying: 'ICE Coffee', type: 'FUTURE', expiry: '2026-07-20', contractSize: 37500, currency: 'USD', exchange: 'ICE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'BC-KC-U26', ticker: 'KCU26', underlying: 'ICE Coffee', type: 'FUTURE', expiry: '2026-09-18', contractSize: 37500, currency: 'USD', exchange: 'ICE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'BC-KC-PUT-K26-300', ticker: 'KCPK26300', underlying: 'ICE Coffee', type: 'OPTION', optionType: 'PUT', strike: 300, expiry: '2026-04-16', contractSize: 37500, currency: 'USD', exchange: 'ICE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'BC-KC-CALL-K26-365', ticker: 'KCCK26365', underlying: 'ICE Coffee', type: 'OPTION', optionType: 'CALL', strike: 365, expiry: '2026-04-16', contractSize: 37500, currency: 'USD', exchange: 'ICE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },

  // ── Agri ICE — Sugar #11 (SB ICE) ────────────────────────────────────────
  { id: 'BC-SB-K26', ticker: 'SBK26', underlying: 'ICE Sugar', type: 'FUTURE', expiry: '2026-04-30', contractSize: 112000, currency: 'USD', exchange: 'ICE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'BC-SB-N26', ticker: 'SBN26', underlying: 'ICE Sugar', type: 'FUTURE', expiry: '2026-06-30', contractSize: 112000, currency: 'USD', exchange: 'ICE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'BC-SB-V26', ticker: 'SBV26', underlying: 'ICE Sugar', type: 'FUTURE', expiry: '2026-09-30', contractSize: 112000, currency: 'USD', exchange: 'ICE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'BC-SB-PUT-K26-18', ticker: 'SBPK26180', underlying: 'ICE Sugar', type: 'OPTION', optionType: 'PUT', strike: 18, expiry: '2026-04-16', contractSize: 112000, currency: 'USD', exchange: 'ICE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'BC-SB-CALL-K26-22', ticker: 'SBCK26220', underlying: 'ICE Sugar', type: 'OPTION', optionType: 'CALL', strike: 22, expiry: '2026-04-16', contractSize: 112000, currency: 'USD', exchange: 'ICE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },

  // ── Agri ICE — Cocoa (CC ICE) ─────────────────────────────────────────────
  { id: 'BC-CC-K26', ticker: 'CCK26', underlying: 'ICE Cocoa', type: 'FUTURE', expiry: '2026-05-14', contractSize: 10, currency: 'USD', exchange: 'ICE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'BC-CC-N26', ticker: 'CCN26', underlying: 'ICE Cocoa', type: 'FUTURE', expiry: '2026-07-14', contractSize: 10, currency: 'USD', exchange: 'ICE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'BC-CC-U26', ticker: 'CCU26', underlying: 'ICE Cocoa', type: 'FUTURE', expiry: '2026-09-14', contractSize: 10, currency: 'USD', exchange: 'ICE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'BC-CC-PUT-K26-7500', ticker: 'CCPK267500', underlying: 'ICE Cocoa', type: 'OPTION', optionType: 'PUT', strike: 7500, expiry: '2026-04-14', contractSize: 10, currency: 'USD', exchange: 'ICE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'BC-CC-CALL-K26-9500', ticker: 'CCCK269500', underlying: 'ICE Cocoa', type: 'OPTION', optionType: 'CALL', strike: 9500, expiry: '2026-04-14', contractSize: 10, currency: 'USD', exchange: 'ICE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },

  // ── Agri ICE — Cotton #2 (CT) ─────────────────────────────────────────────
  { id: 'BC-CT-K26', ticker: 'CTK26', underlying: 'Cotton', type: 'FUTURE', expiry: '2026-05-06', contractSize: 50000, currency: 'USD', exchange: 'ICE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'BC-CT-N26', ticker: 'CTN26', underlying: 'Cotton', type: 'FUTURE', expiry: '2026-07-08', contractSize: 50000, currency: 'USD', exchange: 'ICE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'BC-CT-PUT-K26-63', ticker: 'CTPK26630', underlying: 'Cotton', type: 'OPTION', optionType: 'PUT', strike: 63, expiry: '2026-04-17', contractSize: 50000, currency: 'USD', exchange: 'ICE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'BC-CT-CALL-K26-75', ticker: 'CTCK26750', underlying: 'Cotton', type: 'OPTION', optionType: 'CALL', strike: 75, expiry: '2026-04-17', contractSize: 50000, currency: 'USD', exchange: 'ICE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },

  // ── Agri ICE — Orange Juice (OJ) ─────────────────────────────────────────
  { id: 'BC-OJ-K26', ticker: 'OJK26', underlying: 'Orange Juice', type: 'FUTURE', expiry: '2026-05-01', contractSize: 15000, currency: 'USD', exchange: 'ICE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
  { id: 'BC-OJ-N26', ticker: 'OJN26', underlying: 'Orange Juice', type: 'FUTURE', expiry: '2026-07-01', contractSize: 15000, currency: 'USD', exchange: 'ICE', segment: 'SOFTS', isActive: true, lastUpdate: NOW },
];

// ─── Quote di riferimento Barchart ────────────────────────────────────────────
const BARCHART_REFERENCE_QUOTES: Record<string, DerivativeQuote> = {
  // FX CME
  'BC-6E-M26': { instrumentId: 'BC-6E-M26', bid: 1.1078, ask: 1.1080, last: 1.1079, change: 0.0015, changePct: 0.14, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6E-U26': { instrumentId: 'BC-6E-U26', bid: 1.1063, ask: 1.1065, last: 1.1064, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6E-Z26': { instrumentId: 'BC-6E-Z26', bid: 1.1048, ask: 1.1050, last: 1.1049, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6E-PUT-M26-108':  { instrumentId: 'BC-6E-PUT-M26-108',  bid: 0.0052, ask: 0.0056, last: 0.0054, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6E-CALL-M26-114': { instrumentId: 'BC-6E-CALL-M26-114', bid: 0.0038, ask: 0.0042, last: 0.0040, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6E-PUT-U26-106':  { instrumentId: 'BC-6E-PUT-U26-106',  bid: 0.0060, ask: 0.0066, last: 0.0063, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6E-CALL-U26-116': { instrumentId: 'BC-6E-CALL-U26-116', bid: 0.0048, ask: 0.0054, last: 0.0051, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6B-M26': { instrumentId: 'BC-6B-M26', bid: 1.3196, ask: 1.3200, last: 1.3198, change: 0.0018, changePct: 0.14, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6B-U26': { instrumentId: 'BC-6B-U26', bid: 1.3175, ask: 1.3179, last: 1.3177, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6B-PUT-M26-128':  { instrumentId: 'BC-6B-PUT-M26-128',  bid: 0.0065, ask: 0.0072, last: 0.0069, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6B-CALL-M26-136': { instrumentId: 'BC-6B-CALL-M26-136', bid: 0.0048, ask: 0.0054, last: 0.0051, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6J-M26': { instrumentId: 'BC-6J-M26', bid: 0.006992, ask: 0.006994, last: 0.006993, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6J-U26': { instrumentId: 'BC-6J-U26', bid: 0.007010, ask: 0.007014, last: 0.007012, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6J-PUT-M26-0007000': { instrumentId: 'BC-6J-PUT-M26-0007000', bid: 0.000038, ask: 0.000042, last: 0.000040, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6C-M26': { instrumentId: 'BC-6C-M26', bid: 1.3816, ask: 1.3820, last: 1.3818, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6C-U26': { instrumentId: 'BC-6C-U26', bid: 1.3798, ask: 1.3802, last: 1.3800, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6C-PUT-M26-136':  { instrumentId: 'BC-6C-PUT-M26-136',  bid: 0.0055, ask: 0.0062, last: 0.0059, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6A-M26': { instrumentId: 'BC-6A-M26', bid: 0.6447, ask: 0.6450, last: 0.6449, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6A-U26': { instrumentId: 'BC-6A-U26', bid: 0.6432, ask: 0.6436, last: 0.6434, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6A-PUT-M26-063':  { instrumentId: 'BC-6A-PUT-M26-063',  bid: 0.0040, ask: 0.0046, last: 0.0043, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6A-CALL-M26-067': { instrumentId: 'BC-6A-CALL-M26-067', bid: 0.0032, ask: 0.0038, last: 0.0035, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6S-M26': { instrumentId: 'BC-6S-M26', bid: 1.1168, ask: 1.1172, last: 1.1170, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6S-U26': { instrumentId: 'BC-6S-U26', bid: 1.1155, ask: 1.1159, last: 1.1157, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6N-M26': { instrumentId: 'BC-6N-M26', bid: 0.5947, ask: 0.5950, last: 0.5949, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-6N-U26': { instrumentId: 'BC-6N-U26', bid: 0.5934, ask: 0.5938, last: 0.5936, timestamp: NOW, dataQuality: 'REFERENCE' },
  // Energy
  'BC-CL-K26': { instrumentId: 'BC-CL-K26', bid: 68.30, ask: 68.40, last: 68.35, change: -1.20, changePct: -1.72, volume: 182000, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-CL-M26': { instrumentId: 'BC-CL-M26', bid: 68.10, ask: 68.20, last: 68.15, change: -1.15, changePct: -1.66, volume: 95000, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-CL-N26': { instrumentId: 'BC-CL-N26', bid: 67.90, ask: 68.00, last: 67.95, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-CL-Q26': { instrumentId: 'BC-CL-Q26', bid: 67.70, ask: 67.80, last: 67.75, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-CL-Z26': { instrumentId: 'BC-CL-Z26', bid: 67.10, ask: 67.20, last: 67.15, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-CL-PUT-M26-62': { instrumentId: 'BC-CL-PUT-M26-62', bid: 1.85, ask: 2.10, last: 1.98, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-CL-CALL-M26-75': { instrumentId: 'BC-CL-CALL-M26-75', bid: 0.72, ask: 0.88, last: 0.80, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-CL-PUT-N26-60': { instrumentId: 'BC-CL-PUT-N26-60', bid: 1.60, ask: 1.85, last: 1.72, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-CL-CALL-N26-78': { instrumentId: 'BC-CL-CALL-N26-78', bid: 0.58, ask: 0.72, last: 0.65, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-B-K26': { instrumentId: 'BC-B-K26', bid: 72.10, ask: 72.20, last: 72.15, change: -0.95, changePct: -1.30, volume: 145000, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-B-M26': { instrumentId: 'BC-B-M26', bid: 71.90, ask: 72.00, last: 71.95, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-B-N26': { instrumentId: 'BC-B-N26', bid: 71.70, ask: 71.80, last: 71.75, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-B-Z26': { instrumentId: 'BC-B-Z26', bid: 71.20, ask: 71.30, last: 71.25, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-B-PUT-M26-66': { instrumentId: 'BC-B-PUT-M26-66', bid: 1.95, ask: 2.20, last: 2.08, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-B-CALL-M26-80': { instrumentId: 'BC-B-CALL-M26-80', bid: 0.62, ask: 0.78, last: 0.70, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-NG-K26': { instrumentId: 'BC-NG-K26', bid: 2.13, ask: 2.15, last: 2.14, change: 0.04, changePct: 1.90, volume: 75000, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-NG-M26': { instrumentId: 'BC-NG-M26', bid: 2.11, ask: 2.13, last: 2.12, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-NG-N26': { instrumentId: 'BC-NG-N26', bid: 2.09, ask: 2.11, last: 2.10, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-NG-Q26': { instrumentId: 'BC-NG-Q26', bid: 2.08, ask: 2.10, last: 2.09, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-NG-PUT-M26-185': { instrumentId: 'BC-NG-PUT-M26-185', bid: 0.085, ask: 0.100, last: 0.093, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-NG-CALL-M26-260': { instrumentId: 'BC-NG-CALL-M26-260', bid: 0.045, ask: 0.058, last: 0.052, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-HO-M26': { instrumentId: 'BC-HO-M26', bid: 2.13, ask: 2.15, last: 2.14, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-HO-N26': { instrumentId: 'BC-HO-N26', bid: 2.11, ask: 2.13, last: 2.12, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-HO-PUT-M26-195': { instrumentId: 'BC-HO-PUT-M26-195', bid: 0.042, ask: 0.052, last: 0.047, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-RB-M26': { instrumentId: 'BC-RB-M26', bid: 2.18, ask: 2.20, last: 2.19, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-RB-N26': { instrumentId: 'BC-RB-N26', bid: 2.15, ask: 2.17, last: 2.16, timestamp: NOW, dataQuality: 'REFERENCE' },
  // Metals
  'BC-GC-M26': { instrumentId: 'BC-GC-M26', bid: 3095.00, ask: 3098.00, last: 3096.50, change: 18.50, changePct: 0.60, volume: 185000, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-GC-Q26': { instrumentId: 'BC-GC-Q26', bid: 3088.00, ask: 3091.00, last: 3089.50, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-GC-Z26': { instrumentId: 'BC-GC-Z26', bid: 3075.00, ask: 3078.00, last: 3076.50, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-GC-PUT-M26-2900': { instrumentId: 'BC-GC-PUT-M26-2900', bid: 28.50, ask: 32.00, last: 30.25, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-GC-CALL-M26-3300': { instrumentId: 'BC-GC-CALL-M26-3300', bid: 22.00, ask: 26.00, last: 24.00, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-GC-PUT-Q26-2800': { instrumentId: 'BC-GC-PUT-Q26-2800', bid: 35.00, ask: 40.00, last: 37.50, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-GC-CALL-Q26-3400': { instrumentId: 'BC-GC-CALL-Q26-3400', bid: 28.00, ask: 33.00, last: 30.50, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-SI-K26': { instrumentId: 'BC-SI-K26', bid: 32.35, ask: 32.42, last: 32.38, change: 0.42, changePct: 1.31, volume: 48000, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-SI-N26': { instrumentId: 'BC-SI-N26', bid: 32.15, ask: 32.22, last: 32.18, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-SI-PUT-K26-29': { instrumentId: 'BC-SI-PUT-K26-29', bid: 0.42, ask: 0.52, last: 0.47, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-SI-CALL-K26-37': { instrumentId: 'BC-SI-CALL-K26-37', bid: 0.28, ask: 0.38, last: 0.33, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-HG-K26': { instrumentId: 'BC-HG-K26', bid: 4.48, ask: 4.50, last: 4.49, change: -0.06, changePct: -1.32, volume: 42000, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-HG-N26': { instrumentId: 'BC-HG-N26', bid: 4.45, ask: 4.47, last: 4.46, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-HG-PUT-K26-420': { instrumentId: 'BC-HG-PUT-K26-420', bid: 0.055, ask: 0.068, last: 0.062, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-HG-CALL-K26-480': { instrumentId: 'BC-HG-CALL-K26-480', bid: 0.040, ask: 0.052, last: 0.046, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-PL-N26': { instrumentId: 'BC-PL-N26', bid: 998.00, ask: 1002.00, last: 1000.00, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-PL-V26': { instrumentId: 'BC-PL-V26', bid: 992.00, ask: 996.00, last: 994.00, timestamp: NOW, dataQuality: 'REFERENCE' },
  // Agri CBOT
  'BC-ZW-K26': { instrumentId: 'BC-ZW-K26', bid: 537.75, ask: 538.25, last: 538.00, change: -6.25, changePct: -1.15, volume: 58000, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZW-N26': { instrumentId: 'BC-ZW-N26', bid: 544.50, ask: 545.00, last: 544.75, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZW-U26': { instrumentId: 'BC-ZW-U26', bid: 549.25, ask: 549.75, last: 549.50, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZW-Z26': { instrumentId: 'BC-ZW-Z26', bid: 552.00, ask: 552.50, last: 552.25, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZW-PUT-K26-500': { instrumentId: 'BC-ZW-PUT-K26-500', bid: 8.50, ask: 10.00, last: 9.25, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZW-CALL-K26-580': { instrumentId: 'BC-ZW-CALL-K26-580', bid: 6.25, ask: 7.75, last: 7.00, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZW-PUT-N26-490': { instrumentId: 'BC-ZW-PUT-N26-490', bid: 10.50, ask: 12.50, last: 11.50, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZW-CALL-N26-595': { instrumentId: 'BC-ZW-CALL-N26-595', bid: 8.00, ask: 10.00, last: 9.00, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZC-K26': { instrumentId: 'BC-ZC-K26', bid: 453.25, ask: 453.75, last: 453.50, change: -4.75, changePct: -1.04, volume: 65000, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZC-N26': { instrumentId: 'BC-ZC-N26', bid: 456.00, ask: 456.50, last: 456.25, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZC-U26': { instrumentId: 'BC-ZC-U26', bid: 459.25, ask: 459.75, last: 459.50, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZC-Z26': { instrumentId: 'BC-ZC-Z26', bid: 462.50, ask: 463.00, last: 462.75, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZC-PUT-K26-420': { instrumentId: 'BC-ZC-PUT-K26-420', bid: 7.25, ask: 8.75, last: 8.00, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZC-CALL-K26-490': { instrumentId: 'BC-ZC-CALL-K26-490', bid: 5.50, ask: 7.00, last: 6.25, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZC-PUT-N26-415': { instrumentId: 'BC-ZC-PUT-N26-415', bid: 9.25, ask: 11.25, last: 10.25, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZS-K26': { instrumentId: 'BC-ZS-K26', bid: 1002.50, ask: 1003.00, last: 1002.75, change: -8.50, changePct: -0.84, volume: 45000, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZS-N26': { instrumentId: 'BC-ZS-N26', bid: 1007.25, ask: 1007.75, last: 1007.50, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZS-X26': { instrumentId: 'BC-ZS-X26', bid: 1012.00, ask: 1012.50, last: 1012.25, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZS-PUT-K26-950': { instrumentId: 'BC-ZS-PUT-K26-950', bid: 14.50, ask: 17.00, last: 15.75, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZS-CALL-K26-1060': { instrumentId: 'BC-ZS-CALL-K26-1060', bid: 10.25, ask: 12.75, last: 11.50, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZS-PUT-N26-940': { instrumentId: 'BC-ZS-PUT-N26-940', bid: 18.00, ask: 21.00, last: 19.50, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZL-K26': { instrumentId: 'BC-ZL-K26', bid: 45.28, ask: 45.38, last: 45.33, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZL-N26': { instrumentId: 'BC-ZL-N26', bid: 45.62, ask: 45.72, last: 45.67, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZL-PUT-K26-42': { instrumentId: 'BC-ZL-PUT-K26-42', bid: 0.55, ask: 0.68, last: 0.62, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZL-CALL-K26-50': { instrumentId: 'BC-ZL-CALL-K26-50', bid: 0.38, ask: 0.50, last: 0.44, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZM-K26': { instrumentId: 'BC-ZM-K26', bid: 298.50, ask: 299.00, last: 298.75, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZM-N26': { instrumentId: 'BC-ZM-N26', bid: 301.25, ask: 301.75, last: 301.50, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZM-PUT-K26-280': { instrumentId: 'BC-ZM-PUT-K26-280', bid: 4.25, ask: 5.25, last: 4.75, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-ZM-CALL-K26-330': { instrumentId: 'BC-ZM-CALL-K26-330', bid: 3.00, ask: 4.00, last: 3.50, timestamp: NOW, dataQuality: 'REFERENCE' },
  // Agri ICE
  'BC-KC-K26': { instrumentId: 'BC-KC-K26', bid: 328.50, ask: 329.50, last: 329.00, change: -4.50, changePct: -1.35, volume: 22000, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-KC-N26': { instrumentId: 'BC-KC-N26', bid: 331.25, ask: 332.25, last: 331.75, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-KC-U26': { instrumentId: 'BC-KC-U26', bid: 334.00, ask: 335.00, last: 334.50, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-KC-PUT-K26-300': { instrumentId: 'BC-KC-PUT-K26-300', bid: 8.50, ask: 10.50, last: 9.50, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-KC-CALL-K26-365': { instrumentId: 'BC-KC-CALL-K26-365', bid: 5.50, ask: 7.50, last: 6.50, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-SB-K26': { instrumentId: 'BC-SB-K26', bid: 19.38, ask: 19.42, last: 19.40, change: -0.22, changePct: -1.12, volume: 38000, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-SB-N26': { instrumentId: 'BC-SB-N26', bid: 19.52, ask: 19.56, last: 19.54, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-SB-V26': { instrumentId: 'BC-SB-V26', bid: 19.65, ask: 19.69, last: 19.67, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-SB-PUT-K26-18': { instrumentId: 'BC-SB-PUT-K26-18', bid: 0.38, ask: 0.46, last: 0.42, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-SB-CALL-K26-22': { instrumentId: 'BC-SB-CALL-K26-22', bid: 0.25, ask: 0.32, last: 0.29, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-CC-K26': { instrumentId: 'BC-CC-K26', bid: 8470, ask: 8490, last: 8480, change: -120, changePct: -1.40, volume: 18000, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-CC-N26': { instrumentId: 'BC-CC-N26', bid: 8380, ask: 8400, last: 8390, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-CC-U26': { instrumentId: 'BC-CC-U26', bid: 8310, ask: 8330, last: 8320, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-CC-PUT-K26-7500': { instrumentId: 'BC-CC-PUT-K26-7500', bid: 155, ask: 185, last: 170, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-CC-CALL-K26-9500': { instrumentId: 'BC-CC-CALL-K26-9500', bid: 90, ask: 115, last: 103, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-CT-K26': { instrumentId: 'BC-CT-K26', bid: 68.10, ask: 68.30, last: 68.20, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-CT-N26': { instrumentId: 'BC-CT-N26', bid: 68.50, ask: 68.70, last: 68.60, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-CT-PUT-K26-63': { instrumentId: 'BC-CT-PUT-K26-63', bid: 1.12, ask: 1.38, last: 1.25, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-CT-CALL-K26-75': { instrumentId: 'BC-CT-CALL-K26-75', bid: 0.68, ask: 0.90, last: 0.79, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-OJ-K26': { instrumentId: 'BC-OJ-K26', bid: 263.00, ask: 264.00, last: 263.50, timestamp: NOW, dataQuality: 'REFERENCE' },
  'BC-OJ-N26': { instrumentId: 'BC-OJ-N26', bid: 261.00, ask: 262.00, last: 261.50, timestamp: NOW, dataQuality: 'REFERENCE' },
};

// ─── CME Dairy instruments (Yahoo Finance source) ────────────────────────────
// Prezzi di riferimento aprile 2026 — dataQuality: REFERENCE
// Classe III: 200.000 lbs ≈ 91 t · prezzo per cwt · USD
// Classe IV : 200.000 lbs ≈ 91 t · prezzo per cwt · USD
// NFDM/Whey/Burro: 44.000 lbs ≈ 20 t · prezzo per lb · USD
const DAIRY_INSTRUMENTS: DerivativeInstrument[] = [

  // ── Latte Classe III (Class III Milk · DC) ───────────────────────────────
  { id: 'DC-M26', ticker: 'DCM26', underlying: 'Latte Classe III', type: 'FUTURE', expiry: '2026-06-30', contractSize: 91, currency: 'USD', exchange: 'CME', segment: 'DAIRY', isActive: true, lastUpdate: NOW },
  { id: 'DC-U26', ticker: 'DCU26', underlying: 'Latte Classe III', type: 'FUTURE', expiry: '2026-09-30', contractSize: 91, currency: 'USD', exchange: 'CME', segment: 'DAIRY', isActive: true, lastUpdate: NOW },
  { id: 'DC-Z26', ticker: 'DCZ26', underlying: 'Latte Classe III', type: 'FUTURE', expiry: '2026-12-31', contractSize: 91, currency: 'USD', exchange: 'CME', segment: 'DAIRY', isActive: true, lastUpdate: NOW },
  { id: 'DC-H27', ticker: 'DCH27', underlying: 'Latte Classe III', type: 'FUTURE', expiry: '2027-03-31', contractSize: 91, currency: 'USD', exchange: 'CME', segment: 'DAIRY', isActive: true, lastUpdate: NOW },
  { id: 'DC-PUT-M26-18', ticker: 'DCPM2618', underlying: 'Latte Classe III', type: 'OPTION', optionType: 'PUT', strike: 18.00, expiry: '2026-06-25', contractSize: 91, currency: 'USD', exchange: 'CME', segment: 'DAIRY', isActive: true, lastUpdate: NOW },
  { id: 'DC-CALL-M26-21', ticker: 'DCCM2621', underlying: 'Latte Classe III', type: 'OPTION', optionType: 'CALL', strike: 21.00, expiry: '2026-06-25', contractSize: 91, currency: 'USD', exchange: 'CME', segment: 'DAIRY', isActive: true, lastUpdate: NOW },
  { id: 'DC-PUT-U26-17', ticker: 'DCPU2617', underlying: 'Latte Classe III', type: 'OPTION', optionType: 'PUT', strike: 17.00, expiry: '2026-09-25', contractSize: 91, currency: 'USD', exchange: 'CME', segment: 'DAIRY', isActive: true, lastUpdate: NOW },
  { id: 'DC-CALL-U26-22', ticker: 'DCCU2622', underlying: 'Latte Classe III', type: 'OPTION', optionType: 'CALL', strike: 22.00, expiry: '2026-09-25', contractSize: 91, currency: 'USD', exchange: 'CME', segment: 'DAIRY', isActive: true, lastUpdate: NOW },

  // ── Latte Classe IV (Class IV Milk · GDK) ───────────────────────────────
  { id: 'GDK-M26', ticker: 'GDKM26', underlying: 'Latte Classe IV', type: 'FUTURE', expiry: '2026-06-30', contractSize: 91, currency: 'USD', exchange: 'CME', segment: 'DAIRY', isActive: true, lastUpdate: NOW },
  { id: 'GDK-U26', ticker: 'GDKU26', underlying: 'Latte Classe IV', type: 'FUTURE', expiry: '2026-09-30', contractSize: 91, currency: 'USD', exchange: 'CME', segment: 'DAIRY', isActive: true, lastUpdate: NOW },
  { id: 'GDK-Z26', ticker: 'GDKZ26', underlying: 'Latte Classe IV', type: 'FUTURE', expiry: '2026-12-31', contractSize: 91, currency: 'USD', exchange: 'CME', segment: 'DAIRY', isActive: true, lastUpdate: NOW },

  // ── Latte Polvere Scremato (Nonfat Dry Milk · GNF) ──────────────────────
  { id: 'GNF-M26', ticker: 'GNFM26', underlying: 'Latte Polvere Scremato', type: 'FUTURE', expiry: '2026-06-30', contractSize: 20, currency: 'USD', exchange: 'CME', segment: 'DAIRY', isActive: true, lastUpdate: NOW },
  { id: 'GNF-U26', ticker: 'GNFU26', underlying: 'Latte Polvere Scremato', type: 'FUTURE', expiry: '2026-09-30', contractSize: 20, currency: 'USD', exchange: 'CME', segment: 'DAIRY', isActive: true, lastUpdate: NOW },
  { id: 'GNF-Z26', ticker: 'GNFZ26', underlying: 'Latte Polvere Scremato', type: 'FUTURE', expiry: '2026-12-31', contractSize: 20, currency: 'USD', exchange: 'CME', segment: 'DAIRY', isActive: true, lastUpdate: NOW },

  // ── Siero di Latte (Dry Whey · DY) ─────────────────────────────────────
  { id: 'DY-M26', ticker: 'DYM26', underlying: 'Siero di Latte', type: 'FUTURE', expiry: '2026-06-30', contractSize: 20, currency: 'USD', exchange: 'CME', segment: 'DAIRY', isActive: true, lastUpdate: NOW },
  { id: 'DY-U26', ticker: 'DYU26', underlying: 'Siero di Latte', type: 'FUTURE', expiry: '2026-09-30', contractSize: 20, currency: 'USD', exchange: 'CME', segment: 'DAIRY', isActive: true, lastUpdate: NOW },
  { id: 'DY-Z26', ticker: 'DYZ26', underlying: 'Siero di Latte', type: 'FUTURE', expiry: '2026-12-31', contractSize: 20, currency: 'USD', exchange: 'CME', segment: 'DAIRY', isActive: true, lastUpdate: NOW },

  // ── Burro (Cash-settled Butter · CB) ────────────────────────────────────
  { id: 'CB-M26', ticker: 'CBM26', underlying: 'Burro', type: 'FUTURE', expiry: '2026-06-30', contractSize: 20, currency: 'USD', exchange: 'CME', segment: 'DAIRY', isActive: true, lastUpdate: NOW },
  { id: 'CB-U26', ticker: 'CBU26', underlying: 'Burro', type: 'FUTURE', expiry: '2026-09-30', contractSize: 20, currency: 'USD', exchange: 'CME', segment: 'DAIRY', isActive: true, lastUpdate: NOW },
  { id: 'CB-Z26', ticker: 'CBZ26', underlying: 'Burro', type: 'FUTURE', expiry: '2026-12-31', contractSize: 20, currency: 'USD', exchange: 'CME', segment: 'DAIRY', isActive: true, lastUpdate: NOW },
  { id: 'CB-PUT-M26-250', ticker: 'CBPM26250', underlying: 'Burro', type: 'OPTION', optionType: 'PUT', strike: 250.00, expiry: '2026-06-25', contractSize: 20, currency: 'USD', exchange: 'CME', segment: 'DAIRY', isActive: true, lastUpdate: NOW },
  { id: 'CB-CALL-M26-280', ticker: 'CBCM26280', underlying: 'Burro', type: 'OPTION', optionType: 'CALL', strike: 280.00, expiry: '2026-06-25', contractSize: 20, currency: 'USD', exchange: 'CME', segment: 'DAIRY', isActive: true, lastUpdate: NOW },
];

const DAIRY_REFERENCE_QUOTES: Record<string, DerivativeQuote> = {
  'DC-M26':          { instrumentId: 'DC-M26',          bid: 19.35, ask: 19.65, last: 19.50, timestamp: NOW, dataQuality: 'REFERENCE' },
  'DC-U26':          { instrumentId: 'DC-U26',          bid: 19.00, ask: 19.30, last: 19.15, timestamp: NOW, dataQuality: 'REFERENCE' },
  'DC-Z26':          { instrumentId: 'DC-Z26',          bid: 18.70, ask: 19.00, last: 18.85, timestamp: NOW, dataQuality: 'REFERENCE' },
  'DC-H27':          { instrumentId: 'DC-H27',          bid: 18.40, ask: 18.70, last: 18.55, timestamp: NOW, dataQuality: 'REFERENCE' },
  'DC-PUT-M26-18':   { instrumentId: 'DC-PUT-M26-18',   bid: 0.38,  ask: 0.52,  last: 0.45,  timestamp: NOW, dataQuality: 'REFERENCE' },
  'DC-CALL-M26-21':  { instrumentId: 'DC-CALL-M26-21',  bid: 0.22,  ask: 0.34,  last: 0.28,  timestamp: NOW, dataQuality: 'REFERENCE' },
  'DC-PUT-U26-17':   { instrumentId: 'DC-PUT-U26-17',   bid: 0.50,  ask: 0.66,  last: 0.58,  timestamp: NOW, dataQuality: 'REFERENCE' },
  'DC-CALL-U26-22':  { instrumentId: 'DC-CALL-U26-22',  bid: 0.18,  ask: 0.30,  last: 0.24,  timestamp: NOW, dataQuality: 'REFERENCE' },

  'GDK-M26':         { instrumentId: 'GDK-M26',         bid: 19.88, ask: 20.12, last: 20.00, timestamp: NOW, dataQuality: 'REFERENCE' },
  'GDK-U26':         { instrumentId: 'GDK-U26',         bid: 19.55, ask: 19.85, last: 19.70, timestamp: NOW, dataQuality: 'REFERENCE' },
  'GDK-Z26':         { instrumentId: 'GDK-Z26',         bid: 19.25, ask: 19.55, last: 19.40, timestamp: NOW, dataQuality: 'REFERENCE' },

  'GNF-M26':         { instrumentId: 'GNF-M26',         bid: 1.20,  ask: 1.24,  last: 1.22,  timestamp: NOW, dataQuality: 'REFERENCE' },
  'GNF-U26':         { instrumentId: 'GNF-U26',         bid: 1.18,  ask: 1.22,  last: 1.20,  timestamp: NOW, dataQuality: 'REFERENCE' },
  'GNF-Z26':         { instrumentId: 'GNF-Z26',         bid: 1.16,  ask: 1.20,  last: 1.18,  timestamp: NOW, dataQuality: 'REFERENCE' },

  'DY-M26':          { instrumentId: 'DY-M26',          bid: 0.54,  ask: 0.58,  last: 0.56,  timestamp: NOW, dataQuality: 'REFERENCE' },
  'DY-U26':          { instrumentId: 'DY-U26',          bid: 0.52,  ask: 0.56,  last: 0.54,  timestamp: NOW, dataQuality: 'REFERENCE' },
  'DY-Z26':          { instrumentId: 'DY-Z26',          bid: 0.50,  ask: 0.54,  last: 0.52,  timestamp: NOW, dataQuality: 'REFERENCE' },

  'CB-M26':          { instrumentId: 'CB-M26',          bid: 2.62,  ask: 2.68,  last: 2.65,  timestamp: NOW, dataQuality: 'REFERENCE' },
  'CB-U26':          { instrumentId: 'CB-U26',          bid: 2.58,  ask: 2.64,  last: 2.61,  timestamp: NOW, dataQuality: 'REFERENCE' },
  'CB-Z26':          { instrumentId: 'CB-Z26',          bid: 2.54,  ask: 2.60,  last: 2.57,  timestamp: NOW, dataQuality: 'REFERENCE' },
  'CB-PUT-M26-250':  { instrumentId: 'CB-PUT-M26-250',  bid: 0.09,  ask: 0.13,  last: 0.11,  timestamp: NOW, dataQuality: 'REFERENCE' },
  'CB-CALL-M26-280': { instrumentId: 'CB-CALL-M26-280', bid: 0.06,  ask: 0.10,  last: 0.08,  timestamp: NOW, dataQuality: 'REFERENCE' },
};

const ALL_INSTRUMENTS: DerivativeInstrument[] = [
  ...INSTRUMENTS,
  ...EURONEXT_COMMODITY_INSTRUMENTS,
  ...BARCHART_INSTRUMENTS,
  ...DAIRY_INSTRUMENTS,
];

const ALL_QUOTES: Record<string, DerivativeQuote> = {
  ...MOCK_QUOTES,
  ...EURONEXT_REFERENCE_QUOTES,
  ...BARCHART_REFERENCE_QUOTES,
  ...DAIRY_REFERENCE_QUOTES,
};

// ─── Stato dinamico FRED (aggiornato a runtime da FredApiService) ─────────────
let _fredInstruments: DerivativeInstrument[] = [];
let _fredQuotes: Record<string, DerivativeQuote> = {};

function effectiveInstruments(): DerivativeInstrument[] {
  return _fredInstruments.length > 0
    ? [...ALL_INSTRUMENTS, ..._fredInstruments]
    : ALL_INSTRUMENTS;
}

function effectiveQuotes(): Record<string, DerivativeQuote> {
  return _fredInstruments.length > 0
    ? { ...ALL_QUOTES, ..._fredQuotes }
    : ALL_QUOTES;
}

export class DerivativesRepository {
  static getAll(): DerivativeInstrument[] {
    return effectiveInstruments();
  }

  static getById(id: string): DerivativeInstrument | undefined {
    return effectiveInstruments().find((i) => i.id === id);
  }

  static getQuote(instrumentId: string): DerivativeQuote | undefined {
    return effectiveQuotes()[instrumentId];
  }

  static getAllQuotes(): Record<string, DerivativeQuote> {
    return effectiveQuotes();
  }

  /** Aggiorna gli strumenti e le quote derivati da Yahoo Finance */
  static updateYahooData(
    instruments: DerivativeInstrument[],
    quotes: Record<string, DerivativeQuote>
  ): void {
    _fredInstruments = instruments;
    _fredQuotes = quotes;
  }

  /** Aggiorna quote Euronext commodity con dati live (chiamato dopo EuronextCommodityService.fetchAll) */
  static updateLiveQuotes(liveQuotes: Array<{ ticker: string; last?: number; bid?: number; ask?: number; change?: number; changePct?: number; volume?: number }>): void {
    const now = new Date().toISOString();
    for (const lq of liveQuotes) {
      // Aggiorna tutte le scadenze dello stesso prodotto
      const matching = EURONEXT_COMMODITY_INSTRUMENTS.filter((i) => i.ticker.startsWith(lq.ticker));
      for (const inst of matching) {
        ALL_QUOTES[inst.id] = {
          instrumentId: inst.id,
          bid:        lq.bid,
          ask:        lq.ask,
          last:       lq.last,
          change:     lq.change,
          changePct:  lq.changePct,
          volume:     lq.volume,
          timestamp:  now,
          dataQuality: 'REALTIME',
        };
      }
    }
  }

  static getUnderlyings(): string[] {
    return [...new Set(effectiveInstruments().map((i) => i.underlying))];
  }

  static getExchanges(): string[] {
    return [...new Set(effectiveInstruments().map((i) => i.exchange))];
  }

  /** Returns unique commodity underlyings from physical instruments (Euronext + CME Dairy) */
  static getCommodityUnderlyings(): string[] {
    const all = [...EURONEXT_COMMODITY_INSTRUMENTS, ...DAIRY_INSTRUMENTS];
    return [...new Set(all.map((i) => i.underlying))];
  }

  /** Returns the nearest-expiry FUTURE for a given underlying (front-month) */
  static getFrontMonthFuture(underlying: string): DerivativeInstrument | undefined {
    const all = [...EURONEXT_COMMODITY_INSTRUMENTS, ...DAIRY_INSTRUMENTS];
    return all
      .filter((i) => i.underlying === underlying && i.type === 'FUTURE')
      .sort((a, b) => a.expiry.localeCompare(b.expiry))[0];
  }

  static filter(opts: {
    type?: string;
    underlying?: string;
    optionType?: string;
    exchange?: string;
  }): DerivativeInstrument[] {
    return effectiveInstruments().filter((i) => {
      if (opts.type && opts.type !== 'ALL' && i.type !== opts.type) return false;
      if (opts.underlying && opts.underlying !== 'ALL' && i.underlying !== opts.underlying) return false;
      if (opts.exchange && opts.exchange !== 'ALL' && i.exchange !== opts.exchange) return false;
      if (opts.optionType && opts.optionType !== 'ALL') {
        if (i.type !== 'OPTION') return false;
        if (i.optionType !== opts.optionType) return false;
      }
      return true;
    });
  }
}
