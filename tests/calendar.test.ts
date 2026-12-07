import { describe, expect, it } from 'vitest';
import { BALANCE, YEAR_SECONDS } from '../src/content/balance';
import { dayOfMonth, daysLeft, isDecember, monthIndex, yearProgress } from '../src/core/calendar';

const M = BALANCE.monthSeconds;

describe('Kalender', () => {
  it('ordnet die Sekunden im Jahr den richtigen Monaten zu', () => {
    expect(monthIndex(0)).toBe(0);
    expect(monthIndex(M - 0.01)).toBe(0);
    expect(monthIndex(M)).toBe(1);
    expect(monthIndex(11 * M)).toBe(11);
    expect(monthIndex(YEAR_SECONDS)).toBe(11);
  });

  it('erkennt das Dezemberfieber', () => {
    expect(isDecember(10 * M + 59)).toBe(false);
    expect(isDecember(11 * M)).toBe(true);
  });

  it('verteilt die echten Kalendertage auf den Monat', () => {
    expect(dayOfMonth(2027, 0)).toBe(1);
    // Februar 2027 hat 28 Tage, der letzte Moment ist der 28.
    expect(dayOfMonth(2027, 2 * M - 0.001)).toBe(28);
    // 2028 ist ein Schaltjahr.
    expect(dayOfMonth(2028, 2 * M - 0.001)).toBe(29);
    expect(dayOfMonth(2027, YEAR_SECONDS)).toBe(31);
  });

  it('zählt die verbleibenden Tage bis Silvester', () => {
    expect(daysLeft(2027, 0)).toBe(364);
    expect(daysLeft(2027, YEAR_SECONDS)).toBe(0);
  });

  it('berechnet den Jahresfortschritt', () => {
    expect(yearProgress(0)).toBe(0);
    expect(yearProgress(YEAR_SECONDS / 2)).toBeCloseTo(0.5);
    expect(yearProgress(YEAR_SECONDS * 2)).toBe(1);
  });
});
