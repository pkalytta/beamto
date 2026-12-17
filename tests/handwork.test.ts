import { describe, expect, it } from 'vitest';
import { BALANCE, HANDWORK, YEAR_SECONDS } from '../src/content/balance';
import { burnItem, GEAR, gearForRank, GOLDEN_NOTES } from '../src/content/handwork';
import { HELP_BY_ID } from '../src/content/help';
import { clickValue, requiredRate } from '../src/core/economy';
import { promote } from '../src/core/career';
import {
  buyGear,
  canBuyGear,
  claimGoldenNote,
  clickBreakdown,
  comboMultiplier,
  comboStacks,
  gearPrice,
  gearValue,
  goldenIsFrenzy,
  headcount,
  nextGear,
  perHeadValue,
  tickHandwork,
} from '../src/core/handwork';
import { createHandworkState, sanitizeHandwork } from '../src/core/handworkState';
import { deserialize, serialize } from '../src/core/save';
import { advance, clickBurn, closeYear } from '../src/core/simulation';
import type { GameState } from '../src/core/state';
import { quietState } from './helpers';

/** Klickt `count`-mal im Abstand `gap` Sekunden (Spielzeit läuft ohne Simulation weiter). */
function clickSeries(s: GameState, count: number, gap: number): number {
  let paid = 0;
  for (let i = 0; i < count; i++) {
    paid += clickBurn(s);
    s.playTime += gap;
  }
  return paid;
}

function richState(): GameState {
  const s = quietState();
  s.budget = 1_000_000;
  s.cash = 1_000_000;
  return s;
}

describe('Handarbeit: Brenngut je Rang', () => {
  it('Geldschein → Bündel → Koffer → Palette → Anordnung', () => {
    expect([1, 2, 3, 4, 5, 6].map((r) => burnItem(r).noun)).toEqual([
      'Geldschein',
      'Bündel',
      'Koffer',
      'Palette',
      'Anordnung',
      'Anordnung',
    ]);
  });

  it('jeder spielbare Rang hat zwei Ausrüstungsstufen', () => {
    for (const rank of [1, 2, 3, 4]) expect(gearForRank(rank)).toHaveLength(2);
    expect(new Set(GEAR.map((g) => g.id)).size).toBe(GEAR.length);
  });
});

describe('Handarbeit: Kombo', () => {
  it('drei Klicks je Sekunde bauen nichts auf (aktiver Bot bleibt unverändert)', () => {
    const s = richState();
    clickSeries(s, 30, 1 / 3);
    expect(comboMultiplier(s)).toBe(1);
    expect(clickBreakdown(s).total).toBe(clickValue(s));
  });

  it('schnelle Serien bauen bis ×3 auf, nach 2 s ohne Klick ist alles weg', () => {
    const s = richState();
    clickSeries(s, 60, 0.15);
    s.playTime -= 0.15;
    expect(comboMultiplier(s)).toBeCloseTo(HANDWORK.comboMaxMultiplier, 5);
    s.playTime += HANDWORK.comboResetSeconds + 0.01;
    expect(comboStacks(s)).toBe(0);
    expect(comboMultiplier(s)).toBe(1);
  });

  it('Autoklicker: höchstens ein zählender Klick je 0,1 s', () => {
    const s = richState();
    for (let i = 0; i < 100; i++) clickBurn(s); // alle zur selben Spielzeit
    expect(s.handwork.combo).toBe(1);
    expect(s.clicks).toBe(100);
  });

  it('im Dezember stärker und dann auch mehr Skandal', () => {
    const s = richState();
    s.elapsedInYear = YEAR_SECONDS - 30;
    clickSeries(s, 60, 0.15);
    s.playTime -= 0.15;
    const max = 1 + (HANDWORK.comboMaxMultiplier - 1) * HANDWORK.comboDecemberBoost;
    expect(comboMultiplier(s)).toBeCloseTo(max, 5);

    const before = s.scandal;
    s.playTime += 0.15;
    clickBurn(s);
    const december = s.scandal - before;

    const t = richState();
    const before2 = t.scandal;
    clickBurn(t);
    expect(december).toBeCloseTo((t.scandal - before2) * max, 8);
  });
});

describe('Handarbeit: Ausrüstung der Belegschaft', () => {
  it('Köpfe: Sie selbst plus Sachbearbeitung', () => {
    const s = richState();
    expect(headcount(s)).toBe(1);
    s.owned.sachbearbeitung = 4;
    expect(headcount(s)).toBe(5);
  });

  it('Beschaffung zählt als Abfluss, Betrag je Kopf wächst mit dem Ansatz', () => {
    const s = richState();
    s.owned.sachbearbeitung = 9;
    expect(gearValue(s)).toBe(0);
    const first = nextGear(s)!;
    const price = gearPrice(s, first);
    expect(price).toBe(Math.ceil(Math.max(first.minPrice, first.priceShare * s.budget)));
    expect(buyGear(s)).toBe('ok');
    expect(s.spentThisYear).toBe(price);
    expect(perHeadValue(s)).toBeCloseTo(first.perHead * requiredRate(s), 8);
    expect(gearValue(s)).toBeCloseTo(10 * first.perHead * requiredRate(s), 8);
    s.budget *= 10;
    expect(gearValue(s)).toBeCloseTo(10 * first.perHead * requiredRate(s), 8);
    expect(buyGear(s)).toBe('ok');
    expect(canBuyGear(s)).toBe('none');
  });

  it('Schaufel-Anteil treibt den Skandal nicht', () => {
    const a = richState();
    a.owned.sachbearbeitung = 20;
    buyGear(a);
    buyGear(a);
    const b = richState();
    const sa = a.scandal;
    const sb = b.scandal;
    const paidA = clickBurn(a);
    const paidB = clickBurn(b);
    expect(paidA).toBeGreaterThan(paidB * 5);
    expect(a.scandal - sa).toBeCloseTo(b.scandal - sb, 10);
  });

  it('Goldene Schaufel legt etwas drauf', () => {
    const s = richState();
    buyGear(s);
    const plain = gearValue(s);
    s.orders = { ...s.orders, schaufel: s.year };
    expect(gearValue(s)).toBeCloseTo(plain * HANDWORK.goldenShovelFactor, 8);
  });

  it('Beförderung: Ausrüstung bleibt im alten Referat', () => {
    const s = richState();
    s.rankSpent = 1e9;
    buyGear(s);
    closeYear(s);
    expect(promote(s)).not.toBeNull();
    expect(s.rank).toBe(2);
    expect(s.handwork.gear).toBe(0);
    expect(nextGear(s)?.rank).toBe(2);
  });
});

describe('Handarbeit: Sonderscheine', () => {
  it('erscheinen nach Hash, ohne den Zufallsstrom zu berühren', () => {
    const s = richState();
    const rng = s.rng;
    s.playTime = HANDWORK.goldenFirstSeconds;
    tickHandwork(s, false);
    expect(s.handwork.golden).not.toBeNull();
    expect(GOLDEN_NOTES[s.handwork.golden!.kind]).toBeDefined();
    expect(s.rng).toBe(rng);
    const gap = s.handwork.goldenNextAt - s.playTime;
    expect(gap).toBeGreaterThanOrEqual(HANDWORK.goldenMinSeconds);
    expect(gap).toBeLessThanOrEqual(HANDWORK.goldenMaxSeconds);
    s.playTime += HANDWORK.goldenVisibleSeconds;
    tickHandwork(s, false);
    expect(s.handwork.golden).toBeNull();
  });

  it('Dienstschluss: kein Sonderschein', () => {
    const s = richState();
    s.playTime = HANDWORK.goldenFirstSeconds;
    tickHandwork(s, true);
    expect(s.handwork.golden).toBeNull();
    expect(s.handwork.goldenIndex).toBe(1);
  });

  it('Klickrausch ×7 oder Sofortabfluss (gedeckelt durch die Kasse)', () => {
    const s = richState();
    s.owned.papierkorb = 10;
    let frenzy = false;
    let instant = false;
    for (let i = 0; i < 20 && !(frenzy && instant); i++) {
      s.playTime = s.handwork.goldenNextAt;
      tickHandwork(s, false);
      const index = s.handwork.golden!.index;
      const spent = s.spentThisYear;
      const effect = claimGoldenNote(s)!;
      expect(effect.kind === 'frenzy').toBe(goldenIsFrenzy(s, index));
      if (effect.kind === 'frenzy') {
        frenzy = true;
        expect(clickBreakdown(s).frenzy).toBe(HANDWORK.frenzyMultiplier);
        s.playTime += HANDWORK.frenzySeconds;
        expect(clickBreakdown(s).frenzy).toBe(1);
      } else {
        instant = true;
        expect(effect.amount).toBeGreaterThan(0);
        expect(s.spentThisYear - spent).toBeCloseTo(effect.amount, 6);
      }
    }
    expect(frenzy && instant).toBe(true);
    expect(claimGoldenNote(s)).toBeNull();

    const poor = richState();
    poor.cash = 3;
    poor.playTime = poor.handwork.goldenNextAt;
    tickHandwork(poor, false);
    while (goldenIsFrenzy(poor, poor.handwork.golden!.index)) {
      poor.handwork.golden = null;
      poor.playTime = poor.handwork.goldenNextAt;
      tickHandwork(poor, false);
    }
    expect(claimGoldenNote(poor)).toMatchObject({ kind: 'instant', amount: 3 });
  });

  it('laufen im Spiel mit und enden zum Jahresabschluss', () => {
    const s = richState();
    let seen = 0;
    for (let t = 0; t < YEAR_SECONDS && !s.yearEnd; t += BALANCE.tickSeconds) {
      const had = s.handwork.golden !== null;
      advance(s, BALANCE.tickSeconds);
      if (!had && s.handwork.golden) seen += 1;
    }
    expect(seen).toBeGreaterThanOrEqual(2);
    expect(s.handwork.golden).toBeNull();
  });
});

describe('Handarbeit: Spielstand und Hilfe', () => {
  it('wird gespeichert, alte Stände laden ohne Ausrüstung', () => {
    const s = richState();
    buyGear(s);
    clickSeries(s, 5, 0.15);
    const loaded = deserialize(serialize(s, 0)).state;
    expect(loaded.handwork).toEqual(s.handwork);

    const raw = JSON.parse(serialize(s, 0)) as { state: Record<string, unknown> };
    delete raw.state.handwork;
    const old = deserialize(JSON.stringify(raw)).state;
    expect(old.handwork).toEqual(createHandworkState(s.playTime));

    expect(sanitizeHandwork({ gear: 9, combo: -1, comboAt: 'x', golden: 3 }, 10, 2)).toMatchObject({
      gear: 2,
      combo: 0,
      comboAt: null,
      golden: null,
      goldenNextAt: 10 + HANDWORK.goldenFirstSeconds,
    });
  });

  it('Dienstanweisung nennt die Werte', () => {
    const chapter = HELP_BY_ID.handarbeit;
    const text = chapter.sections
      .flatMap((x) => [...x.text, ...(x.facts ?? []).map((f) => `${f.label} ${f.value}`)])
      .join(' ');
    for (const g of GEAR) expect(text).toContain(g.name);
    expect(text).toContain('Bündel');
    expect(text).toContain('Sofortabfluss');
    expect(HELP_BY_ID.kanaele.sections[0]!.text.join(' ')).toContain('Grundanteil');
    expect(chapter.live?.(richState()).length).toBeGreaterThan(0);
  });
});
