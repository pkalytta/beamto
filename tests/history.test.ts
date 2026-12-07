import { describe, expect, it } from 'vitest';
import { SCANDAL, YEAR_SECONDS } from '../src/content/balance';
import { TUTORIAL_STEP_COUNT } from '../src/content/tutorial';
import { bestStreak, lifetimeRecords } from '../src/core/history';
import { spend } from '../src/core/ledger';
import { deserialize, serialize } from '../src/core/save';
import { addScandal, claimMemoryGap } from '../src/core/scandal';
import { advanceTicks, clickBurn, closeYear, startNextYear } from '../src/core/simulation';
import type { GameState, YearRecord } from '../src/core/state';
import { quietState } from './helpers';

/** Spielt das laufende Jahr bis Silvester durch. */
function finishYear(s: GameState): void {
  advanceTicks(s, YEAR_SECONDS - s.elapsedInYear + 1);
}

function record(partial: Partial<YearRecord>): YearRecord {
  return {
    year: 2027,
    budget: 100,
    spent: 100,
    quota: 1,
    rest: 0,
    reprimands: 0,
    peakScandal: 0,
    nextBudget: 200,
    decemberSpent: 0,
    clicks: 0,
    specialFunds: 0,
    inquiries: 0,
    emptiedAt: null,
    ...partial,
  };
}

describe('Personalakte: Lebenslauf', () => {
  it('schreibt zum Jahresabschluss eine Zeile mit den Jahreswerten', () => {
    const s = quietState();
    for (let i = 0; i < 3; i++) clickBurn(s);
    s.usesThisYear.specialFunds = 2;
    s.reprimandsThisYear = 1;
    s.elapsedInYear = 11 * 60 - 0.05;
    advanceTicks(s, 0.1); // Dezember beginnt
    spend(s, 1_000);
    finishYear(s);

    expect(s.yearEnd).not.toBeNull();
    expect(s.history).toHaveLength(1);
    const r = s.history[0];
    expect(r).toMatchObject({
      year: s.yearEnd?.year,
      budget: s.yearEnd?.budget,
      spent: s.yearEnd?.spent,
      quota: s.yearEnd?.quota,
      reprimands: 1,
      clicks: 3,
      specialFunds: 2,
      inquiries: 0,
      decemberSpent: 1_000,
      emptiedAt: null,
    });
  });

  it('setzt die Jahreszähler zum neuen Jahr zurück', () => {
    const s = quietState();
    clickBurn(s);
    finishYear(s);
    startNextYear(s);
    expect(s.stats.spentBeforeDecember).toBeNull();
    expect(s.stats.clicksAtYearStart).toBe(1);
    clickBurn(s);
    clickBurn(s);
    finishYear(s);
    expect(s.history.map((r) => r.year)).toEqual([2027, 2028]);
    expect(s.history[1]?.clicks).toBe(2);
  });

  it('merkt sich, seit wann die Kasse leer ist', () => {
    const s = quietState();
    s.budget = s.cash = 100;
    s.elapsedInYear = 300;
    spend(s, 100);
    expect(s.stats.cashEmptySince).toBe(300);
    s.elapsedInYear = 400;
    spend(s, 0);
    expect(s.stats.cashEmptySince).toBe(300);
    finishYear(s);
    expect(s.history[0]?.emptiedAt).toBe(300);
  });

  it('vermerkt Graubuch und U-Ausschüsse', () => {
    const s = quietState();
    s.scandal = 0.95;
    s.files = 100;
    addScandal(s, 0.1);
    expect(s.stats.inquiriesThisYear).toBe(1);
    claimMemoryGap(s);
    advanceTicks(s, SCANDAL.inquirySeconds);
    expect(s.notes).toEqual([
      { year: 2027, month: expect.any(Number) as number, kind: 'inquiry', memoryGap: true },
    ]);

    closeYear(s);
    expect(s.history[0]?.inquiries).toBe(1);
    expect(s.history[0]?.peakScandal).toBe(1);
    expect(s.notes.map((n) => n.kind)).toEqual(['inquiry', 'graubuch']);
    expect(s.orders.graubuch).toBe(2027);
  });
});

describe('Personalakte: Rekorde', () => {
  it('ermittelt Bestwerte mit Jahr und die längste Serie', () => {
    const s = quietState();
    s.history = [
      record({ year: 2027, spent: 50, quota: 0.5, reprimands: 2, decemberSpent: 10 }),
      record({ year: 2028, spent: 300, budget: 300, decemberSpent: 40, peakScandal: 0.7 }),
      record({ year: 2029, spent: 200, budget: 200, reprimands: 2, clicks: 9 }),
      record({ year: 2030, spent: 250, budget: 250 }),
    ];
    const r = lifetimeRecords(s);
    expect(r.years).toBe(4);
    expect(r.completeYears).toBe(3);
    expect(r.bestStreak).toBe(3);
    expect(r.highestSpent).toEqual({ value: 300, year: 2028 });
    expect(r.bestDecember).toEqual({ value: 40, year: 2028 });
    expect(r.mostReprimands).toEqual({ value: 2, year: 2027 });
    expect(r.mostClicks).toEqual({ value: 9, year: 2029 });
    expect(r.mostSpecialFunds).toBeNull();
    expect(r.graubuch).toBe(1);
  });

  it('zählt Serien vollständig abgeflossener Jahre', () => {
    const full = record({});
    const rest = record({ quota: 0.9 });
    expect(bestStreak([])).toBe(0);
    expect(bestStreak([full, full, rest, full])).toBe(2);
  });
});

describe('Personalakte im Spielstand', () => {
  it('übersteht den Rundlauf', () => {
    const s = quietState();
    clickBurn(s);
    s.scandal = 0.95;
    addScandal(s, 0.1);
    advanceTicks(s, SCANDAL.inquirySeconds + 2);
    finishYear(s);
    expect(s.history).toHaveLength(1);
    expect(Object.keys(s.orders).length).toBeGreaterThan(0);
    expect(deserialize(serialize(s, 0)).state).toEqual(s);
  });

  it('ergänzt fehlende Felder alter Spielstände', () => {
    const s = quietState();
    const raw = JSON.parse(serialize(s, 0)) as { state: Record<string, unknown> };
    for (const key of ['history', 'notes', 'stats', 'orders', 'tutorial']) delete raw.state[key];
    const loaded = deserialize(JSON.stringify(raw)).state;
    expect(loaded.history).toEqual([]);
    expect(loaded.notes).toEqual([]);
    expect(loaded.orders).toEqual({});
    expect(loaded.stats).toEqual(s.stats);
    // Bestandsbeamt:innen gelten als eingearbeitet: keine Mappe auf dem Schreibtisch
    expect(loaded.tutorial).toMatchObject({ step: TUTORIAL_STEP_COUNT, open: false });
  });

  it('verwirft Unsinn in Lebenslauf, Vermerken und Orden', () => {
    const s = quietState();
    const raw = JSON.parse(serialize(s, 0)) as { state: Record<string, unknown> };
    raw.state.history = [{ year: 'gestern' }, { ...record({ year: 2027 }), clicks: -5 }, 7];
    raw.state.notes = [
      { kind: 'erfunden', year: 2027 },
      { kind: 'graubuch', year: 2028, month: 99 },
    ];
    raw.state.orders = { teflon: 2028, erfunden: 2027, million: 'bald' };
    const loaded = deserialize(JSON.stringify(raw)).state;
    expect(loaded.history).toHaveLength(1);
    expect(loaded.history[0]?.clicks).toBe(0);
    expect(loaded.notes).toEqual([{ kind: 'graubuch', year: 2028, month: 11, memoryGap: false }]);
    expect(loaded.orders).toEqual({ teflon: 2028 });
  });
});
