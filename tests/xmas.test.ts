import { describe, expect, it } from 'vitest';
import { ORDER_BY_ID } from '../src/content/achievements';
import { BALANCE, XMAS_PARTY } from '../src/content/balance';
import { CHATTER_MOODS, CHATTER_REACTIONS } from '../src/content/chatter';
import { HELP_BY_ID } from '../src/content/help';
import { HEADLINE_TEMPLATES } from '../src/content/headlines';
import { XMAS_PARTY_PROGRAM, XMAS_TICKER } from '../src/content/xmas';
import { burnRate, capacityRate } from '../src/core/economy';
import { awardSecretOrder, isSecretOrderId } from '../src/core/eggs';
import { deserialize, serialize } from '../src/core/save';
import { buyChannel, closeYear, startNextYear } from '../src/core/simulation';
import { createInitialState, type GameState } from '../src/core/state';
import {
  holdXmasParty,
  isXmasBoostActive,
  xmasPartyAvailable,
  xmasPartyCost,
  xmasPartyLeaks,
} from '../src/core/xmasParty';
import { sanitizeXmasParty } from '../src/core/xmasPartyState';
import {
  activeMoods,
  chatterSituation,
  chatterSnapshot,
  detectChatterEvents,
  type ChatterSpeaker,
} from '../src/scene/chatter';
import { treeTile } from '../src/scene/xmasLayout';
import { computeLayout } from '../src/scene/layout';
import { CHANNEL_IDS } from '../src/content/channels';
import { partyProgram } from '../src/ui/XmasParty';
import {
  isXmasSeason,
  parseXmasOverride,
  TapCounter,
  TREE_TAPS,
  treeStage,
  xmasActive,
  xmasGags,
} from '../src/ui/xmas';
import { quietState } from './helpers';

/** Spielstand im Dezember mit Kanälen und voller Kasse. */
function december(seed = 1): GameState {
  const s = quietState(seed);
  s.files = 1e6;
  buyChannel(s, 'papierkorb');
  buyChannel(s, 'kanonenofen');
  s.elapsedInYear = 11 * BALANCE.monthSeconds + 1;
  return s;
}

/** Ein Seed, dessen Feier im ersten Jahr in die Presse kommt (bzw. nicht). */
function seedWhere(leaks: boolean): number {
  for (let seed = 1; seed < 500; seed++) {
    if (xmasPartyLeaks(createInitialState(seed)) === leaks) return seed;
  }
  throw new Error('kein passender Seed');
}

describe('Weihnachten: echtes Datum (kosmetisch)', () => {
  it('gilt vom 1. bis 26. Dezember, unabhängig vom Jahr', () => {
    expect(isXmasSeason(new Date(2026, 10, 30))).toBe(false);
    expect(isXmasSeason(new Date(2026, 11, 1))).toBe(true);
    expect(isXmasSeason(new Date(2031, 11, 24, 23, 59))).toBe(true);
    expect(isXmasSeason(new Date(2026, 11, 26))).toBe(true);
    expect(isXmasSeason(new Date(2026, 11, 27))).toBe(false);
    expect(isXmasSeason(new Date(2027, 6, 15))).toBe(false);
  });

  it('lässt sich im Dev-Server per Adresszeile übersteuern', () => {
    expect(parseXmasOverride('?xmas=1')).toBe(true);
    expect(parseXmasOverride('?foo=2&xmas=0')).toBe(false);
    expect(parseXmasOverride('')).toBeNull();
    expect(xmasActive(new Date(2027, 6, 15), true)).toBe(true);
    expect(xmasActive(new Date(2027, 11, 15), false)).toBe(false);
    expect(xmasActive(new Date(2027, 11, 15), null)).toBe(true);
  });

  it('Ticker: je Tag zwei Advents-Meldungen, außerhalb des Zeitraums keine', () => {
    expect(xmasGags(new Date(2027, 6, 15), false)).toEqual([]);
    const day1 = xmasGags(new Date(2027, 11, 1), true);
    const day2 = xmasGags(new Date(2027, 11, 2), true);
    expect(day1).toHaveLength(2);
    expect(day2).toHaveLength(2);
    expect(day1).not.toEqual(day2);
    expect(new Set(XMAS_TICKER).size).toBe(XMAS_TICKER.length);
    expect(XMAS_TICKER.join()).toContain('Rentierschlitten europaweit ausgeschrieben');
    expect(XMAS_TICKER.join()).toContain('Weihnachtsmann ohne Zuständigkeit');
    expect(XMAS_TICKER.join()).toContain('Wichtelbudget nicht abgeflossen');
  });

  it('Baum wächst mit dem Rang und steht auf dem Vorplatz', () => {
    expect([1, 2, 3, 4, 5, 6].map(treeStage)).toEqual([1, 2, 3, 4, 4, 4]);
    const owned = Object.fromEntries(CHANNEL_IDS.map((id) => [id, 0])) as Record<
      (typeof CHANNEL_IDS)[number],
      number
    >;
    for (const rank of [1, 2, 3]) {
      const layout = computeLayout(owned, { rank, units: [] });
      const t = treeTile(layout, treeStage(rank));
      const { plaza } = layout;
      expect(t.x).toBeGreaterThanOrEqual(plaza.x);
      expect(t.y).toBeGreaterThanOrEqual(plaza.y);
      expect(t.y).toBeLessThan(plaza.y + plaza.d);
    }
  });

  it('Lametta-Easter-Egg: erst der 24. Klick in Folge zählt', () => {
    const c = new TapCounter();
    let t = 0;
    for (let i = 1; i < TREE_TAPS; i++) expect(c.tap((t += 100))).toBe(false);
    expect(c.tap((t += 100))).toBe(true);
    expect(c.count).toBe(0);
    // Pause zu lang: Zählung beginnt neu
    for (let i = 1; i < TREE_TAPS; i++) c.tap((t += 100));
    expect(c.tap(t + 5000)).toBe(false);
    expect(c.count).toBe(1);
  });

  it('versteckter Orden „Engel des Mittelabflusses“ (Ehrennadel), einmalig', () => {
    const engel = ORDER_BY_ID.engel;
    expect(engel.name).toBe('Engel des Mittelabflusses');
    expect(engel.tier).toBe('nadel');
    expect(engel.secret).toBe(true);
    expect(isSecretOrderId('engel')).toBe(true);
    const s = quietState();
    const cash = s.cash;
    expect(awardSecretOrder(s, 'engel')).toBe(true);
    expect(awardSecretOrder(s, 'engel')).toBe(false);
    expect(s.cash).toBe(cash);
  });

  it('Flurfunk: Advents-Sprüche nur mit echtem Datum, Reaktion auf die Feier', () => {
    const clerk: ChatterSpeaker = {
      id: 'sachbearbeitung#0',
      role: 'desk',
      roomKind: 'buero',
      channel: 'sachbearbeitung',
      x: 0,
      y: 0,
    };
    const s = quietState();
    const moods = (xmas: boolean) =>
      activeMoods(clerk, chatterSituation(s, xmas), false).map(([m]) => m);
    expect(moods(false)).not.toContain('weihnachten');
    expect(moods(true)).toContain('weihnachten');
    expect(CHATTER_MOODS.weihnachten.length).toBeGreaterThanOrEqual(10);

    const d = december();
    const before = chatterSnapshot(d);
    holdXmasParty(d);
    const events = detectChatterEvents(before, chatterSnapshot(d)).map((e) => e.reaction);
    expect(events).toContain('weihnachtsfeier');
    expect(CHATTER_REACTIONS.weihnachtsfeier.length).toBeGreaterThanOrEqual(3);
  });
});

describe('Weihnachtsfeier (Spiel-Dezember)', () => {
  it('nur im Dezember des Spielkalenders und einmal je Haushaltsjahr', () => {
    const s = december(seedWhere(false));
    s.elapsedInYear = 10 * BALANCE.monthSeconds;
    expect(xmasPartyAvailable(s)).toBe(false);
    expect(holdXmasParty(s)).toBe('not-available');
    s.elapsedInYear = 11 * BALANCE.monthSeconds + 1;
    expect(xmasPartyAvailable(s)).toBe(true);
    expect(holdXmasParty(s)).toBe('ok');
    expect(holdXmasParty(s)).toBe('not-available');
    expect(s.xmasParty.held).toBe(1);
  });

  it('kostet einen Anteil am Ansatz und zählt als Mittelabfluss', () => {
    const s = december(seedWhere(false));
    const cost = xmasPartyCost(s);
    expect(cost).toBe(Math.max(XMAS_PARTY.minCost, Math.ceil(s.budget * XMAS_PARTY.budgetShare)));
    const spent = s.spentThisYear;
    const rank = s.rankSpent;
    const cash = s.cash;
    holdXmasParty(s);
    expect(s.spentThisYear - spent).toBe(cost);
    expect(s.rankSpent - rank).toBe(cost);
    expect(cash - s.cash).toBe(cost);
  });

  it('zu wenig Geld: wird nicht gefeiert', () => {
    const s = december();
    s.cash = xmasPartyCost(s) - 1;
    expect(holdXmasParty(s)).toBe('too-expensive');
    expect(s.xmasParty.held).toBe(0);
    expect(xmasPartyAvailable(s)).toBe(true);
  });

  it('Glühweinrausch erhöht alle Raten kurz, nicht aber die Grundrate der Bedarfsanmeldung', () => {
    const s = december(seedWhere(false));
    const rate = burnRate(s);
    const capacity = capacityRate(s);
    holdXmasParty(s);
    expect(isXmasBoostActive(s)).toBe(true);
    expect(burnRate(s)).toBeCloseTo(rate * XMAS_PARTY.boostMultiplier, 6);
    expect(capacityRate(s)).toBeCloseTo(capacity, 6);
    s.playTime += XMAS_PARTY.boostSeconds;
    expect(isXmasBoostActive(s)).toBe(false);
  });

  it('Pressefotos: Skandal und eigene Schlagzeile, ohne den Spiel-Zufall zu berühren', () => {
    const s = december(seedWhere(true));
    const rng = s.rng;
    const scandal = s.scandal;
    expect(holdXmasParty(s)).toBe('leaked');
    expect(s.rng).toBe(rng);
    expect(s.scandal - scandal).toBeCloseTo(XMAS_PARTY.leakScandal, 9);
    expect(s.xmasParty.leaks).toBe(1);
    const leakTexts = HEADLINE_TEMPLATES.filter((t) => t.triggers.includes('xmas-leak'));
    expect(leakTexts.length).toBeGreaterThanOrEqual(4);
    expect(s.news[0]).toBeTruthy();

    const calm = december(seedWhere(false));
    const calmRng = calm.rng;
    expect(holdXmasParty(calm)).toBe('ok');
    expect(calm.rng).toBe(calmRng);
    expect(calm.xmasParty.leaks).toBe(0);
  });

  it('Pressefotos bei etwa jeder vierten Feier', () => {
    let leaks = 0;
    for (let seed = 1; seed <= 400; seed++) if (xmasPartyLeaks(createInitialState(seed))) leaks++;
    expect(leaks / 400).toBeGreaterThan(XMAS_PARTY.leakChance - 0.07);
    expect(leaks / 400).toBeLessThan(XMAS_PARTY.leakChance + 0.07);
  });

  it('im nächsten Haushaltsjahr wieder möglich, der Rausch endet am Jahresabschluss', () => {
    const s = december(seedWhere(false));
    holdXmasParty(s);
    s.elapsedInYear = BALANCE.monthSeconds * 12;
    closeYear(s);
    expect(s.xmasParty.boostUntil).toBe(0);
    startNextYear(s);
    s.elapsedInYear = 11 * BALANCE.monthSeconds + 1;
    expect(xmasPartyAvailable(s)).toBe(true);
  });

  it('Spielstand: Teilzustand wird gespeichert, alte Stände laden ohne Feier', () => {
    const s = december(seedWhere(false));
    holdXmasParty(s);
    const loaded = deserialize(serialize(s, 0)).state;
    expect(loaded.xmasParty).toEqual(s.xmasParty);

    const raw = JSON.parse(serialize(s, 0)) as { state: Record<string, unknown> };
    delete raw.state.xmasParty;
    const old = deserialize(JSON.stringify(raw)).state;
    expect(old.xmasParty).toEqual({ year: 0, boostUntil: 0, held: 0, leaks: 0, leaked: false });

    expect(
      sanitizeXmasParty({ year: -3, boostUntil: 'x', held: 2.7, leaks: 9, leaked: 'ja' }),
    ).toEqual({ year: 0, boostUntil: 0, held: 2, leaks: 2, leaked: false });
    expect(sanitizeXmasParty([1, 2])).toEqual(sanitizeXmasParty(undefined));
  });

  it('Dienstanweisung und Einladung: Abschnitt im Kapitel Dezemberfieber, Programm je Jahr', () => {
    const section = HELP_BY_ID.dezember.sections.find((x) => x.title === 'Weihnachtsfeier');
    expect(section).toBeDefined();
    const program = partyProgram(2027);
    expect(program).toHaveLength(3);
    expect(new Set(program).size).toBe(3);
    for (const item of program) expect(XMAS_PARTY_PROGRAM).toContain(item);
    expect(partyProgram(2028)).not.toEqual(program);
  });
});
