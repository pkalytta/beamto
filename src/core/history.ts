import { BALANCE, SCANDAL, YEAR_SECONDS } from '../content/balance';
import { isDecember } from './calendar';
import type { GameState, YearEndReport, YearRecord } from './state';

/*
 * Personalakte (GDD 10.2): Lebenslauf der Haushaltsjahre, Jahreszähler und Rekorde.
 * Die Zähler werden im Kern fortgeschrieben (Ledger, Ereignisse), hier nur ausgewertet.
 */

/** Ab diesem Skandal-Höchststand steht das Amt im Graubuch der Steuerverschwendung (Hauptstadtpresse). */
export function isGraubuch(peakScandal: number): boolean {
  return peakScandal >= SCANDAL.levelThresholds[1];
}

/** Vollständig abgeflossen (Quote 100 %, mit der Toleranz aus `quota()`). */
export function isComplete(record: YearEndReport): boolean {
  return record.quota >= 1 - 1e-9;
}

/** Ab dieser Sekunde im Haushaltsjahr ist Heiligabend (24.12.). */
export const CHRISTMAS_EVE = YEAR_SECONDS - (BALANCE.monthSeconds * 8) / 31;

/** Punktlandung: genau 100,00 % und die Kasse war bis Heiligabend nicht leer. */
export function isPunktlandung(record: YearRecord): boolean {
  return (
    isComplete(record) &&
    record.quota < 1.00005 &&
    (record.emptiedAt === null || record.emptiedAt >= CHRISTMAS_EVE)
  );
}

/** Schreibt fort, wie viel bis Ende November abgeflossen ist. Aufruf nach jedem Simulationsschritt. */
export function trackDecember(state: GameState): void {
  if (state.stats.spentBeforeDecember === null && isDecember(state.elapsedInYear)) {
    state.stats.spentBeforeDecember = state.spentThisYear;
  }
}

/** Mittelabfluss im Dezember des laufenden Jahres (0 vor dem 01.12.). */
export function decemberSpent(state: GameState): number {
  const before = state.stats.spentBeforeDecember;
  return before === null ? 0 : Math.max(state.spentThisYear - before, 0);
}

/** Lebenslauf-Zeile zum Jahresabschluss. */
export function yearRecord(state: GameState, report: YearEndReport): YearRecord {
  return {
    ...report,
    decemberSpent: decemberSpent(state),
    clicks: Math.max(state.clicks - state.stats.clicksAtYearStart, 0),
    specialFunds: state.usesThisYear.specialFunds,
    inquiries: state.stats.inquiriesThisYear,
    emptiedAt: state.stats.cashEmptySince,
  };
}

/** Setzt die Jahreszähler zum neuen Haushaltsjahr zurück. */
export function resetYearStats(state: GameState): void {
  state.stats.spentBeforeDecember = null;
  state.stats.cashEmptySince = state.cash >= 1 ? null : 0;
  state.stats.clicksAtYearStart = state.clicks;
  state.stats.inquiriesThisYear = 0;
}

/** Längste Folge vollständig abgeflossener Jahre. */
export function bestStreak(history: readonly YearRecord[]): number {
  let best = 0;
  let run = 0;
  for (const r of history) {
    run = isComplete(r) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

export interface YearBest {
  readonly value: number;
  readonly year: number;
}

/** Höchster Wert über alle Jahre (bei Gleichstand das früheste). null = noch kein Jahr mit Wert > 0. */
function best(history: readonly YearRecord[], pick: (r: YearRecord) => number): YearBest | null {
  let result: YearBest | null = null;
  for (const r of history) {
    const value = pick(r);
    if (value > 0 && (result === null || value > result.value)) result = { value, year: r.year };
  }
  return result;
}

export interface LifetimeRecords {
  /** Abgeschlossene Haushaltsjahre. */
  readonly years: number;
  /** Davon vollständig abgeflossen. */
  readonly completeYears: number;
  readonly bestStreak: number;
  readonly highestSpent: YearBest | null;
  readonly highestBudget: YearBest | null;
  readonly bestDecember: YearBest | null;
  readonly mostReprimands: YearBest | null;
  readonly highestScandal: YearBest | null;
  readonly mostClicks: YearBest | null;
  readonly mostSpecialFunds: YearBest | null;
  readonly totalSpent: number;
  readonly totalClicks: number;
  readonly inquiries: number;
  readonly graubuch: number;
}

/** Rekorde für die Personalakte (und später das Scoreboard, GDD 14). */
export function lifetimeRecords(state: GameState): LifetimeRecords {
  const h = state.history;
  return {
    years: h.length,
    completeYears: h.filter(isComplete).length,
    bestStreak: bestStreak(h),
    highestSpent: best(h, (r) => r.spent),
    highestBudget: best(h, (r) => r.budget),
    bestDecember: best(h, (r) => r.decemberSpent),
    mostReprimands: best(h, (r) => r.reprimands),
    highestScandal: best(h, (r) => r.peakScandal),
    mostClicks: best(h, (r) => r.clicks),
    mostSpecialFunds: best(h, (r) => r.specialFunds),
    totalSpent: state.lifetimeSpent,
    totalClicks: state.clicks,
    inquiries: state.stats.inquiries,
    graubuch: h.filter((r) => isGraubuch(r.peakScandal)).length,
  };
}
