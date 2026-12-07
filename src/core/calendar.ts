import { BALANCE, MONTHS_PER_YEAR, YEAR_SECONDS } from '../content/balance';

export const MONTH_NAMES = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
] as const;

const DECEMBER = 11;

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

/** Monat (0 = Januar … 11 = Dezember) zum Zeitpunkt `elapsed` im Haushaltsjahr. */
export function monthIndex(elapsed: number): number {
  const m = Math.floor(elapsed / BALANCE.monthSeconds);
  return Math.min(Math.max(m, 0), MONTHS_PER_YEAR - 1);
}

/** Tag im Monat (1-basiert). Der Monat wird gleichmäßig auf seine echten Kalendertage verteilt. */
export function dayOfMonth(year: number, elapsed: number): number {
  const m = monthIndex(elapsed);
  const intoMonth = Math.min(elapsed - m * BALANCE.monthSeconds, BALANCE.monthSeconds - 1e-9);
  const days = daysInMonth(year, m);
  return Math.floor((Math.max(intoMonth, 0) / BALANCE.monthSeconds) * days) + 1;
}

export function isDecember(elapsed: number): boolean {
  return monthIndex(elapsed) === DECEMBER;
}

/** Fortschritt des Haushaltsjahres von 0 bis 1. */
export function yearProgress(elapsed: number): number {
  return Math.min(Math.max(elapsed / YEAR_SECONDS, 0), 1);
}

/** Verbleibende Kalendertage bis zum 31.12. (für die Anzeige „Noch X Tage“). */
export function daysLeft(year: number, elapsed: number): number {
  const m = monthIndex(elapsed);
  let rest = daysInMonth(year, m) - dayOfMonth(year, elapsed);
  for (let i = m + 1; i < MONTHS_PER_YEAR; i++) rest += daysInMonth(year, i);
  return rest;
}
