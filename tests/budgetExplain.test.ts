import { describe, expect, it } from 'vitest';
import { AUDIT, BALANCE, YEAR_SECONDS } from '../src/content/balance';
import { CHANNEL_IDS } from '../src/content/channels';
import { explainBudget } from '../src/core/budgetExplain';
import { budgetCalculation, capacityRate, reprimandFactor } from '../src/core/economy';
import { deserialize, serialize } from '../src/core/save';
import { closeYear, startNextYear } from '../src/core/simulation';
import type { YearEndReport } from '../src/core/state';
import { quietState } from './helpers';

/** Jahresabschluss für einen künstlichen Stand: Ansatz, Abfluss, Kanäle, Rügen. */
function closeWith(
  budget: number,
  spent: number,
  owned: Partial<Record<(typeof CHANNEL_IDS)[number], number>> = {},
  reprimands = 0,
): YearEndReport {
  const s = quietState();
  s.budget = budget;
  s.spentThisYear = spent;
  s.cash = Math.max(budget - spent, 0);
  s.reprimandsThisYear = reprimands;
  for (const [id, n] of Object.entries(owned)) s.owned[id as (typeof CHANNEL_IDS)[number]] = n;
  s.elapsedInYear = YEAR_SECONDS;
  return closeYear(s);
}

/** Bericht wie aus einem älteren Spielstand: ohne Grundrate. */
function withoutCapacity(report: YearEndReport): YearEndReport {
  const old: Record<string, unknown> = { ...report };
  delete old.capacity;
  return old as unknown as YearEndReport;
}

describe('Erklärung des neuen Haushaltsansatzes', () => {
  it('rechnet bei vollständigem Abfluss mit dem Wachstumsfaktor', () => {
    const r = closeWith(40_000, 40_000);
    const e = explainBudget(r);
    expect(e.rule).toBe('growth');
    expect(e.ruleAmount).toBe(40_000 * BALANCE.budgetGrowth);
    expect(e.demandApplied).toBe(false);
    expect(e.nextBudget).toBe(r.nextBudget);
    expect(e.matches).toBe(true);
  });

  it('kürzt bei Haushaltsrest auf den Abfluss, höchstens bis zur Untergrenze', () => {
    const cut = explainBudget(closeWith(40_000, 30_000));
    expect(cut.rule).toBe('cut');
    expect(cut.nextBudget).toBe(30_000);

    const floor = explainBudget(closeWith(40_000, 1_000));
    expect(floor.rule).toBe('floor');
    expect(floor.floorAmount).toBe(40_000 * BALANCE.budgetFloorShare);
    expect(floor.nextBudget).toBe(40_000 * BALANCE.budgetFloorShare);
  });

  it('zeigt die Bedarfsanmeldung aus der Grundrate zum Jahresende', () => {
    const r = closeWith(40_000, 10_000, { gutachten: 2, papierkorb: 7 });
    expect(r.capacity).toBeGreaterThan(0);
    const e = explainBudget(r);
    expect(e.capacityKnown).toBe(true);
    expect(e.demand).toBeCloseTo(r.capacity! * YEAR_SECONDS * BALANCE.capacityBudgetFactor, 6);
    expect(e.demandApplied).toBe(true);
    expect(e.beforeReprimands).toBe(Math.round(e.demand));
    expect(e.nextBudget).toBe(r.nextBudget);
  });

  it('kürzt je Rüge, aber nie unter die Untergrenze', () => {
    expect(reprimandFactor(1)).toBeCloseTo(1 - AUDIT.reprimandBudgetCut, 10);
    expect(reprimandFactor(1_000)).toBe(AUDIT.reprimandBudgetFloor);
    const r = closeWith(40_000, 40_000, {}, 3);
    const e = explainBudget(r);
    expect(e.reprimandFactor).toBeCloseTo(1 - 3 * AUDIT.reprimandBudgetCut, 10);
    expect(e.nextBudget).toBe(
      Math.round(40_000 * BALANCE.budgetGrowth * (1 - 3 * AUDIT.reprimandBudgetCut)),
    );
    expect(e.matches).toBe(true);
  });

  it('trifft den Bescheid von closeYear in vielen Lagen exakt', () => {
    let seed = 7;
    const rand = (): number => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed / 2_147_483_648;
    };
    for (let i = 0; i < 300; i++) {
      const budget = Math.round(1_000 + rand() * 5_000_000);
      const spent = rand() < 0.4 ? budget : budget * rand() * 1.2;
      const owned: Partial<Record<(typeof CHANNEL_IDS)[number], number>> = {};
      for (const id of CHANNEL_IDS) if (rand() < 0.3) owned[id] = Math.floor(rand() * 40);
      const r = closeWith(budget, spent, owned, Math.floor(rand() * 12));
      const e = explainBudget(r);
      expect(e.nextBudget).toBe(r.nextBudget);
      expect(e.matches).toBe(true);
    }
  });

  it('rechnet die übertragenen Ausgabereste wie der Jahreswechsel', () => {
    const s = quietState();
    s.budget = 100_000;
    s.cash = 40_001;
    s.spentThisYear = 59_999;
    s.network = { ausgabereste: true };
    s.elapsedInYear = YEAR_SECONDS;
    const r = closeYear(s);
    const e = explainBudget(r, 0.25);
    expect(e.carry).toBe(Math.round(40_001 * 0.25));
    startNextYear(s);
    expect(s.budget).toBe(e.total);
  });

  it('erklärt Berichte aus älteren Spielständen ohne Grundrate so weit wie möglich', () => {
    const r = closeWith(40_000, 10_000, { gutachten: 2 });
    const e = explainBudget(withoutCapacity(r));
    expect(e.capacityKnown).toBe(false);
    expect(e.matches).toBe(false);
    expect(e.inferredDemand).toBe(r.nextBudget);
    expect(e.reportedNextBudget).toBe(r.nextBudget);

    const plain = closeWith(40_000, 40_000);
    const p = explainBudget(withoutCapacity(plain));
    expect(p.inferredDemand).toBeNull();
    expect(p.matches).toBe(true);
  });

  it('nutzt dieselbe Rechnung wie budgetCalculation mit der Grundrate des Stands', () => {
    const s = quietState();
    s.owned.fachtagung = 3;
    s.budget = 2_000_000;
    s.spentThisYear = 1_500_000;
    s.elapsedInYear = YEAR_SECONDS;
    const cap = capacityRate(s);
    const r = closeYear(s);
    expect(r.capacity).toBe(cap);
    expect(r.nextBudget).toBe(budgetCalculation(2_000_000, 1_500_000, cap).nextBudget);
  });
});

describe('Spielstand: Grundrate im Jahresabschluss', () => {
  it('bleibt beim Speichern erhalten und fehlt in alten Ständen', () => {
    const s = quietState();
    s.owned.papierkorb = 4;
    s.elapsedInYear = YEAR_SECONDS;
    closeYear(s);
    const loaded = deserialize(serialize(s, 1)).state;
    expect(loaded.yearEnd?.capacity).toBe(s.yearEnd?.capacity);
    expect(loaded.history[0]?.capacity).toBe(s.yearEnd?.capacity);

    const raw = JSON.parse(serialize(s, 1)) as { state: { yearEnd: Record<string, unknown> } };
    delete raw.state.yearEnd.capacity;
    const old = deserialize(JSON.stringify(raw)).state;
    expect(old.yearEnd).not.toBeNull();
    expect(old.yearEnd && 'capacity' in old.yearEnd).toBe(false);

    raw.state.yearEnd.capacity = 'kaputt';
    expect(deserialize(JSON.stringify(raw)).state.yearEnd?.capacity).toBeUndefined();
  });
});
