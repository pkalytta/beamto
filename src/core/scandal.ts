import { COUNTERMEASURES, SCANDAL } from '../content/balance';
import { monthIndex } from './calendar';
import { clickValue, requiredRate, visibleRate } from './economy';
import { announce } from './headlines';
import { spend } from './ledger';
import { addNote, type GameState } from './state';
import { scandalGainFactor } from './upgrades';
import { orderBonuses } from './orderEffects';
import { networkScandalDecayFactor, networkScandalGainFactor } from './network';
import { lobbyScandalFactor } from './lobbyState';
import {
  politicsReportFactor,
  politicsScandalDecayFactor,
  politicsScandalGainFactor,
} from './politicsEffects';

/*
 * Skandal-Meter (GDD 6.1). Sichtbare Verschwendung treibt den Skandal,
 * er klingt von selbst ab. Bei 100 % tagt der Untersuchungsausschuss.
 */

function clamp01(x: number): number {
  return Math.min(Math.max(x, 0), 1);
}

/** Dauer eines Untersuchungsausschusses in Sekunden (Verdienstkreuz „Stammgast im Ausschuss“ kürzt). */
export function inquirySeconds(state: GameState): number {
  return SCANDAL.inquirySeconds * orderBonuses(state).inquiryDuration;
}

function startInquiry(state: GameState): void {
  state.scandal = 1;
  state.inquiry = { until: state.playTime + inquirySeconds(state), memoryGapUsed: false };
  state.stats.inquiriesThisYear += 1;
  announce(state, 'inquiry-start');
}

/** Der U-Ausschuss ist überstanden: Zähler und Vermerk für die Personalakte. */
function endInquiry(state: GameState, memoryGap: boolean): void {
  state.inquiry = null;
  state.stats.inquiries += 1;
  if (!memoryGap) state.stats.inquiriesWithoutGap += 1;
  addNote(state, {
    year: state.year,
    month: monthIndex(state.elapsedInYear),
    kind: 'inquiry',
    memoryGap,
  });
}

/** Erhöht den Skandal (z. B. durch Klicks, Rügen, Sondermittel). Löst ggf. den U-Ausschuss aus. */
export function addScandal(state: GameState, amount: number): void {
  if (state.inquiry || amount <= 0) return;
  state.scandal = clamp01(state.scandal + amount);
  state.peakScandalThisYear = Math.max(state.peakScandalThisYear, state.scandal);
  if (state.scandal >= 1) startInquiry(state);
}

/** Skandal-Zuwachs für `euros` sichtbar verbranntes Geld mit Sichtbarkeitsgewicht `weight`. */
export function scandalForSpending(state: GameState, euros: number, weight: number): number {
  return (
    (SCANDAL.gainPerSecond *
      euros *
      weight *
      scandalGainFactor(state) *
      lobbyScandalFactor(state) *
      politicsScandalGainFactor(state) *
      networkScandalGainFactor(state)) /
    requiredRate(state)
  );
}

/**
 * Fortschreibung pro Simulationsschritt.
 * @param paidShare Anteil der angestrebten Verbrennung, der tatsächlich bezahlt wurde (0 bei leerer Kasse).
 */
export function updateScandal(state: GameState, dt: number, paidShare: number): void {
  if (state.inquiry) {
    if (state.playTime >= state.inquiry.until) {
      endInquiry(state, state.inquiry.memoryGapUsed);
      state.scandal = SCANDAL.afterInquiry;
      announce(state, 'inquiry-end');
    }
    return;
  }
  const frozen = state.playTime < state.scandalFrozenUntil;
  const gain = frozen ? 0 : scandalForSpending(state, visibleRate(state) * paidShare * dt, 1);
  state.scandal = clamp01(
    state.scandal -
      SCANDAL.decayPerSecond *
        networkScandalDecayFactor(state) *
        politicsScandalDecayFactor(state) *
        dt,
  );
  addScandal(state, gain);
}

// --- Gegenmaßnahmen -------------------------------------------------------

export function reportCost(state: GameState): number {
  const base = Math.max(
    COUNTERMEASURES.reportMinCost,
    state.budget * COUNTERMEASURES.reportBudgetShare,
  );
  return Math.ceil(base * COUNTERMEASURES.costGrowth ** state.usesThisYear.report);
}

export function workingGroupCost(state: GameState): number {
  return Math.ceil(
    COUNTERMEASURES.workingGroupFiles *
      COUNTERMEASURES.costGrowth ** state.usesThisYear.workingGroup,
  );
}

export type CountermeasureResult = 'ok' | 'too-expensive' | 'not-possible';

/** Gutachten „Wirtschaftlichkeit bestätigt“: kostet Geld (zählt als Abfluss) und senkt den Skandal. */
export function commissionReport(state: GameState): CountermeasureResult {
  if (state.inquiry || state.yearEnd) return 'not-possible';
  const cost = reportCost(state);
  if (state.cash < cost) return 'too-expensive';
  spend(state, cost);
  state.usesThisYear.report += 1;
  state.scandal = clamp01(
    state.scandal - COUNTERMEASURES.reportEffect * politicsReportFactor(state),
  );
  announce(state, 'report', { betrag: cost });
  return 'ok';
}

/** Arbeitskreis gründen: kostet Vorgänge, der Skandal steigt eine Weile nicht. */
export function foundWorkingGroup(state: GameState): CountermeasureResult {
  if (state.inquiry || state.yearEnd) return 'not-possible';
  const cost = workingGroupCost(state);
  if (state.files < cost) return 'too-expensive';
  state.files -= cost;
  state.usesThisYear.workingGroup += 1;
  state.stats.workingGroups += 1;
  state.scandalFrozenUntil =
    Math.max(state.scandalFrozenUntil, state.playTime) + COUNTERMEASURES.workingGroupSeconds;
  announce(state, 'working-group');
  return 'ok';
}

/** Im U-Ausschuss: „Erinnerungslücke geltend machen“ halbiert die Restdauer (einmal je Ausschuss). */
export function claimMemoryGap(state: GameState): CountermeasureResult {
  const inquiry = state.inquiry;
  if (!inquiry || inquiry.memoryGapUsed || state.yearEnd) return 'not-possible';
  if (state.files < SCANDAL.memoryGapFiles) return 'too-expensive';
  state.files -= SCANDAL.memoryGapFiles;
  const rest = Math.max(inquiry.until - state.playTime, 0);
  state.inquiry = { until: state.playTime + rest / 2, memoryGapUsed: true };
  announce(state, 'memory-gap');
  return 'ok';
}

/** Nur zur Lesbarkeit im UI: Restsekunden des U-Ausschusses. */
export function inquirySecondsLeft(state: GameState): number {
  return state.inquiry ? Math.max(state.inquiry.until - state.playTime, 0) : 0;
}

/** Klicks verbrennen sichtbar (Sichtbarkeit hoch). */
export function scandalForClick(state: GameState): number {
  return scandalForSpending(state, clickValue(state), SCANDAL.visibilityWeight[3]);
}
