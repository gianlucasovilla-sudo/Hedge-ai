/**
 * ReadinessScore — calcola il punteggio di "bank-readiness" del cliente.
 *
 * Usa dati da tutti gli store per produrre un punteggio 0–100 e un
 * livello: NOT_READY | PARTIAL | ALMOST | BANK_READY
 *
 * Pesi:
 *   Onboarding completato     20 pt
 *   Profilo aziendale         15 pt
 *   Dati bilancio             15 pt
 *   Esposizioni inserite      25 pt
 *   Strategia generata        15 pt
 *   Policy di rischio          10 pt
 */

import { OnboardingData } from '../store/useOnboardingStore';
import { ClientData }     from '../store/useProfileStore';
import { ClientBalanceEntry } from '../store/useBalanceStore';
import { Exposure }       from '../types';
import { ActiveStrategy } from '../types';

export type ReadinessLevel = 'NOT_READY' | 'PARTIAL' | 'ALMOST' | 'BANK_READY';

export interface ReadinessDetail {
  label:    string;
  score:    number;  // punti ottenuti
  maxScore: number;  // punti massimi
  status:   'OK' | 'WARN' | 'MISSING';
  hint:     string;
}

export interface ReadinessResult {
  total:    number;            // 0–100
  level:    ReadinessLevel;
  label:    string;
  color:    string;
  details:  ReadinessDetail[];
  missing:  string[];          // lista breve di cosa manca per passare al livello successivo
}

export function computeReadiness(
  onboarding:    OnboardingData,
  clientData:    ClientData,
  balanceEntry:  ClientBalanceEntry,
  exposures:     Exposure[],
  activeStrategy: ActiveStrategy | null,
): ReadinessResult {
  const details: ReadinessDetail[] = [];

  // ── 1. Onboarding (20 pt) ─────────────────────────────────────────────────
  const onbCompleted = !!onboarding.completedAt;
  const onbSteps     = onboarding.currentStep;
  const onbScore     = onbCompleted ? 20 : Math.round((onbSteps / 6) * 14);
  details.push({
    label: 'Onboarding completato',
    score: onbScore, maxScore: 20,
    status: onbCompleted ? 'OK' : onbSteps > 2 ? 'WARN' : 'MISSING',
    hint: onbCompleted
      ? 'Profilo intake completato'
      : `Step ${onbSteps}/6 completati — continua l'onboarding`,
  });

  // ── 2. Profilo aziendale (15 pt) ─────────────────────────────────────────
  const p = clientData.profile;
  const profileFields = [p.ragioneSociale, p.piva, p.settore, p.referente, p.emailAzienda];
  const profileFilled = profileFields.filter(Boolean).length;
  const profileScore  = Math.round((profileFilled / profileFields.length) * 15);
  details.push({
    label: 'Profilo aziendale',
    score: profileScore, maxScore: 15,
    status: profileFilled >= 4 ? 'OK' : profileFilled >= 2 ? 'WARN' : 'MISSING',
    hint: profileFilled >= 5
      ? 'Tutti i dati aziendali presenti'
      : `Mancano ${5 - profileFilled} campi (ragione sociale, P.IVA, settore, referente, email)`,
  });

  // ── 3. Dati bilancio (15 pt) ─────────────────────────────────────────────
  const b = balanceEntry.balance;
  const balanceFields = [b.revenue, b.ebitda, b.liquidity, b.maxBudget];
  const balanceFilled = balanceFields.filter((v) => v > 0).length;
  const balanceScore  = Math.round((balanceFilled / 4) * 15);
  details.push({
    label: 'Dati finanziari',
    score: balanceScore, maxScore: 15,
    status: balanceFilled >= 3 ? 'OK' : balanceFilled >= 1 ? 'WARN' : 'MISSING',
    hint: balanceFilled >= 4
      ? 'Revenue, EBITDA, liquidità e budget inseriti'
      : 'Inserire i dati di bilancio in "Dati di Bilancio"',
  });

  // ── 4. Esposizioni (25 pt) ────────────────────────────────────────────────
  const hasExposures  = exposures.length > 0;
  const hasSpotPrice  = exposures.some((e) => e.spotPrice > 0);
  const hasQuantity   = exposures.some((e) => e.quantity > 0);
  const hasHorizon    = exposures.some((e) => e.horizon);
  const expScore =
    (!hasExposures ? 0 : 8) +
    (hasSpotPrice  ? 7 : 0) +
    (hasQuantity   ? 5 : 0) +
    (hasHorizon    ? 5 : 0);
  details.push({
    label: 'Esposizioni commodity',
    score: Math.min(expScore, 25), maxScore: 25,
    status: expScore >= 20 ? 'OK' : expScore >= 8 ? 'WARN' : 'MISSING',
    hint: hasExposures
      ? `${exposures.length} esposizione/i inserita/e con prezzi e orizzonti`
      : 'Aggiungere almeno un\'esposizione in "Esposizioni"',
  });

  // ── 5. Strategia generata (15 pt) ─────────────────────────────────────────
  const hasStrategy = !!activeStrategy;
  const stratScore  = hasStrategy ? 15 : 0;
  details.push({
    label: 'Strategia di copertura',
    score: stratScore, maxScore: 15,
    status: hasStrategy ? 'OK' : 'MISSING',
    hint: hasStrategy
      ? `Strategia attiva: ${activeStrategy!.strategyName}`
      : 'Generare una strategia in "AI Strategy Engine"',
  });

  // ── 6. Policy di rischio (10 pt) ─────────────────────────────────────────
  const hasTolerance  = exposures.some((e) => e.riskTolerance);
  const hasBudget     = exposures.some((e) => e.maxHedgeBudget && e.maxHedgeBudget > 0);
  const policyScore   = (hasTolerance ? 5 : 0) + (hasBudget ? 5 : 0);
  details.push({
    label: 'Policy di rischio',
    score: policyScore, maxScore: 10,
    status: policyScore >= 8 ? 'OK' : policyScore >= 4 ? 'WARN' : 'MISSING',
    hint: policyScore >= 10
      ? 'Tolleranza al rischio e budget impostati'
      : 'Impostare tolleranza al rischio e budget massimo nelle esposizioni',
  });

  const total = details.reduce((s, d) => s + d.score, 0);

  let level: ReadinessLevel;
  let label: string;
  let color: string;
  if (total >= 86)      { level = 'BANK_READY'; label = 'Bank Ready';       color = '#a8ff00'; }
  else if (total >= 61) { level = 'ALMOST';     label = 'Quasi Pronto';     color = '#ffb020'; }
  else if (total >= 31) { level = 'PARTIAL';    label = 'Parzialmente Pronto'; color = '#4da6ff'; }
  else                  { level = 'NOT_READY';  label = 'Non Pronto';       color = '#ff4d6d'; }

  const missing = details
    .filter((d) => d.status !== 'OK')
    .map((d) => d.hint)
    .slice(0, 3);

  return { total, level, label, color, details, missing };
}
