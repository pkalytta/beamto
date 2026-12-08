import { describe, expect, it } from 'vitest';
import { ORG, ORG_UNIT_TYPES, OWN_UNIT } from '../src/content/org';
import { rankDef } from '../src/content/ranks';
import { promote } from '../src/core/career';
import { filesRate, globalMultiplier, orgRate } from '../src/core/economy';
import { attachUnit, unitPrice } from '../src/core/org';
import { closeYear } from '../src/core/simulation';
import {
  orgCheckReason,
  orgPlanModel,
  RESPONSIBILITY_OPTIONS,
  responsibilityPreview,
} from '../src/ui/orgPlanModel';
import { quietState } from './helpers';

function rank2State() {
  const s = quietState();
  s.rankSpent = rankDef(1).appraisal[1];
  closeYear(s);
  promote(s);
  s.cash = 1e9;
  return s;
}

describe('ORGA-PLAN: Ansichtsmodell', () => {
  it('Rang 1: kein Organigramm, keine Plätze, nur man selbst', () => {
    const m = orgPlanModel(quietState());
    expect(m.available).toBe(false);
    expect(m.rank).toBe(1);
    expect(m.units).toEqual([]);
    expect(m.slots).toEqual([]);
    expect(m.totalRate).toBe(0);
    expect(m.leadRate).toBe(0);
  });

  it('Rang 2 ohne Sachgebiete: eigener Knoten mit Leitungsaufwand, alle Plätze frei', () => {
    const s = rank2State();
    const m = orgPlanModel(s);
    expect(m.available).toBe(true);
    expect(m.ownName).toBe(OWN_UNIT[2].name);
    expect(m.rankTitle).toBe(rankDef(2).title);
    expect(m.leadRate).toBeCloseTo(ORG.leadRate * globalMultiplier(s));
    expect(m.parkinson).toBe(0);
    expect(m.slotCount).toBe(ORG_UNIT_TYPES.sachgebiet.slots);
    expect(m.slots).toHaveLength(ORG_UNIT_TYPES.sachgebiet.slots);
    // Nur der erste freie Platz ist direkt einrichtbar, die übrigen kosten der Reihe nach mehr.
    expect(m.slots[0]).toMatchObject({ index: 1, next: true, check: 'ok', price: unitPrice(s) });
    expect(m.slots.slice(1).every((slot) => !slot.next && slot.check === 'no-slot')).toBe(true);
    for (let i = 1; i < m.slots.length; i++) {
      expect(m.slots[i]!.price).toBeGreaterThan(m.slots[i - 1]!.price);
    }
  });

  it('Sachgebiete: Raten mit Multiplikatoren, Summen passen zur Wirtschaft', () => {
    const s = rank2State();
    attachUnit(s, 'it');
    attachUnit(s, null);
    const m = orgPlanModel(s);
    expect(m.units).toHaveLength(2);
    expect(m.slots).toHaveLength(ORG_UNIT_TYPES.sachgebiet.slots - 2);
    expect(m.slots[0]!.price).toBe(unitPrice(s));
    expect(m.staffedCount).toBe(2);
    expect(m.parkinson).toBeCloseTo(2 * ORG.parkinsonPerUnit);

    const [it1, plain] = m.units;
    expect(it1!.rate).toBeCloseTo(ORG_UNIT_TYPES.sachgebiet.rate * globalMultiplier(s));
    expect(it1!.files).toBeGreaterThan(0);
    expect(it1!.doorSign).toContain(it1!.code);
    expect(it1!.categoryFactor).toBeCloseTo(1 + ORG.responsibilityBonus);
    expect(it1!.duplicate).toBe(false);
    expect(plain!.responsibilityLabel).toBe('ohne Zuständigkeit');
    expect(plain!.categoryFactor).toBe(1);

    // Summe = Leitungsaufwand + Sachgebiete = orgRate der Wirtschaft.
    expect(m.totalRate).toBeCloseTo(orgRate(s));
    expect(m.totalRate).toBeCloseTo(m.leadRate + m.units.reduce((sum, u) => sum + u.rate, 0));
    // Vorgänge der Sachgebiete sind Teil der Gesamt-Vorgänge.
    expect(m.totalFiles).toBeLessThan(filesRate(s));
    expect(m.totalFiles).toBeCloseTo(2 * it1!.files);
  });

  it('markiert Doppelzuständigkeit nur bei besetzten OEs', () => {
    const s = rank2State();
    attachUnit(s, 'oeffentlichkeit');
    attachUnit(s, 'oeffentlichkeit');
    let m = orgPlanModel(s);
    expect(m.units.every((u) => u.duplicate)).toBe(true);
    expect(m.units[0]!.categoryFactor).toBeCloseTo(
      1 + ORG.responsibilityBonus + ORG.duplicateBonusEarly,
    );

    s.org.units[1]!.staffed = false;
    m = orgPlanModel(s);
    expect(m.units[0]!.duplicate).toBe(false);
    expect(m.units[1]!.duplicate).toBe(false);
    expect(m.units[1]!.rate).toBe(0);
    expect(m.units[1]!.files).toBe(0);
    expect(m.units[1]!.categoryFactor).toBe(1);
    expect(m.units[1]!.restaffCheck).toBe('ok');
    expect(m.units[0]!.restaffCheck).toBe('not-available');
  });

  it('Vorschau der Zuständigkeit: +25 %, mit vorhandener OE Doppelzuständigkeit', () => {
    const s = rank2State();
    expect(responsibilityPreview(s, null)).toEqual({ factor: 1, duplicate: false });
    expect(responsibilityPreview(s, 'bau').factor).toBeCloseTo(1 + ORG.responsibilityBonus);
    attachUnit(s, 'bau');
    const p = responsibilityPreview(s, 'bau');
    expect(p.duplicate).toBe(true);
    expect(p.factor).toBeCloseTo(1 + ORG.responsibilityBonus + ORG.duplicateBonusEarly);
    // Die eigene OE zählt beim Umstellen nicht doppelt.
    const own = s.org.units[0]!.id;
    expect(responsibilityPreview(s, 'bau', own)).toEqual({
      factor: 1 + ORG.responsibilityBonus,
      duplicate: false,
    });
  });

  it('Erbhof: OEs aus früheren Rängen sind markiert und zählen zum Bonus', () => {
    const s = rank2State();
    attachUnit(s, 'reisen');
    attachUnit(s, null);
    // Wie nach einer weiteren Beförderung: die erste OE stammt aus einem früheren Rang.
    (s.org.units[0] as { rank: number }).rank = 1;
    const m = orgPlanModel(s);
    expect(m.units[0]).toMatchObject({ inherited: true, fromRank: 1 });
    expect(m.units[1]!.inherited).toBe(false);
    expect(m.heritageCount).toBe(1);
    expect(m.heritageBonus).toBeCloseTo(ORG.heritagePerUnit);
  });

  it('volle Leitungsspanne: keine freien Plätze mehr', () => {
    const s = rank2State();
    s.cash = 1e15;
    for (let i = 0; i < ORG_UNIT_TYPES.sachgebiet.slots; i++) attachUnit(s);
    expect(orgPlanModel(s).slots).toEqual([]);
  });

  it('sperrt Einrichten bei leerer Kasse und abgeschlossenem Jahr, mit Begründung', () => {
    const s = rank2State();
    s.cash = 0;
    expect(orgPlanModel(s).slots[0]!.check).toBe('not-enough-cash');
    s.cash = 1e9;
    closeYear(s);
    expect(orgPlanModel(s).slots[0]!.check).toBe('year-closed');
    expect(orgCheckReason('ok')).toBeNull();
    for (const check of ['year-closed', 'not-enough-cash', 'no-slot', 'not-available'] as const) {
      expect(orgCheckReason(check)).toBeTruthy();
    }
  });

  it('bietet jede Zuständigkeit genau einmal an', () => {
    expect(new Set(RESPONSIBILITY_OPTIONS).size).toBe(RESPONSIBILITY_OPTIONS.length);
    expect(RESPONSIBILITY_OPTIONS).toContain('it');
  });
});
