import { describe, expect, it } from 'vitest';
import { ORDER_IDS, ORDERS } from '../src/content/achievements';
import { ORDER_BONUS, SCANDAL, YEAR_SECONDS } from '../src/content/balance';
import { checkMeta, checkOrders, orderCount, orderProgress } from '../src/core/achievements';
import { burnRate, filesRate, orderBurnFactor, orderFilesFactor } from '../src/core/economy';
import { spend } from '../src/core/ledger';
import { addScandal, claimMemoryGap } from '../src/core/scandal';
import { advance, advanceTicks } from '../src/core/simulation';
import { createInitialState } from '../src/core/state';
import { skipTutorial } from '../src/core/tutorial';
import { GameController } from '../src/game';
import { quietState } from './helpers';

describe('Verdienstorden: Inhalt', () => {
  it('hat 15 bis 40 Orden in drei Stufen mit eindeutigen Ids', () => {
    expect(ORDERS.length).toBeGreaterThanOrEqual(15);
    expect(ORDERS.length).toBeLessThanOrEqual(40);
    expect(new Set(ORDER_IDS).size).toBe(ORDERS.length);
    for (const tier of ['nadel', 'medaille', 'kreuz']) {
      expect(ORDERS.some((o) => o.tier === tier)).toBe(true);
    }
  });
});

describe('Verdienstorden: Verleihung', () => {
  it('beginnt ohne Orden und ohne Bonus', () => {
    const s = createInitialState();
    expect(orderCount(s)).toBe(0);
    expect(orderFilesFactor(s)).toBe(1);
    expect(orderBurnFactor(s)).toBe(1);
    expect(checkOrders(s)).toEqual([]);
  });

  it('verleiht einmalig, meldet es im Ticker und gibt der Ehrennadel +2 % Vorgänge', () => {
    const s = quietState();
    s.owned.kanonenofen = 2;
    const rate = burnRate(s);
    const files = filesRate(s);
    s.clicks = 1_000;

    expect(checkOrders(s)).toEqual(['handarbeit']);
    expect(s.orders.handarbeit).toBe(s.year);
    expect(s.news[0]).toContain('Ehrennadel für Handarbeit');
    expect(orderFilesFactor(s)).toBeCloseTo(1 + ORDER_BONUS.filesPerNadel);
    expect(burnRate(s)).toBeCloseTo(rate);
    expect(filesRate(s)).toBeCloseTo(files * 1.02);

    // Verliehen ist verliehen: kein zweites Mal, auch nicht nach Rückgang des Zählers
    expect(checkOrders(s)).toEqual([]);
    s.clicks = 0;
    expect(checkOrders(s)).toEqual([]);
    expect(s.orders.handarbeit).toBe(s.year);
  });

  it('prüft während der Simulation einmal je Sekunde Spielzeit', () => {
    const s = quietState();
    s.clicks = 999;
    advanceTicks(s, 0.5);
    s.clicks = 1_000;
    advance(s, 0.3); // 0,8 s: noch keine volle Sekunde
    expect(s.orders.handarbeit).toBeUndefined();
    advance(s, 0.3); // 1,1 s
    expect(s.orders.handarbeit).toBe(s.year);
  });

  it('ist deterministisch', () => {
    const a = quietState(5);
    const b = quietState(5);
    for (const s of [a, b]) {
      s.owned.papierkorb = 30;
      s.files = 1_000;
      advanceTicks(s, 200);
    }
    expect(a.orders.brandschutz).toBe(a.year);
    expect(a).toEqual(b);
  });

  it('„Kenntnisnahme ohne Lektüre“ für das Überspringen der Einarbeitung', () => {
    const s = createInitialState();
    expect(skipTutorial(s)).toBe(true);
    expect(checkMeta(s)).toEqual(['kenntnisnahme']);
  });

  it('Teflon nur ohne Erinnerungslücke, Stammgast zählt jeden U-Ausschuss', () => {
    const clean = quietState();
    clean.scandal = 0.95;
    addScandal(clean, 0.1);
    expect(clean.inquiry).not.toBeNull();
    advanceTicks(clean, SCANDAL.inquirySeconds + 2);
    expect(clean.inquiry).toBeNull();
    expect(clean.orders.teflon).toBe(clean.year);

    const gap = quietState();
    gap.scandal = 0.95;
    gap.files = SCANDAL.memoryGapFiles;
    addScandal(gap, 0.1);
    expect(claimMemoryGap(gap)).toBe('ok');
    advanceTicks(gap, SCANDAL.inquirySeconds);
    expect(gap.inquiry).toBeNull();
    expect(gap.orders.teflon).toBeUndefined();
    expect(gap.stats.inquiries).toBe(1);
    expect(orderProgress(gap, 'stammgast')).toEqual({ value: 1, goal: 3 });
  });

  it('Schippe und Goldene Schaufel messen den Abfluss im Dezember', () => {
    const s = quietState();
    s.budget = s.cash = 1_000_000;
    spend(s, 500_000); // vor dem Dezember: zählt nicht
    s.elapsedInYear = 11 * 60 - 0.05;
    advanceTicks(s, 0.1);
    expect(s.stats.spentBeforeDecember).toBe(500_000);

    spend(s, 20_000);
    checkOrders(s);
    expect(s.orders.schippe).toBe(s.year);
    expect(s.orders.schaufel).toBeUndefined();
    expect(orderProgress(s, 'schaufel')).toEqual({ value: 20_000, goal: 100_000 });

    spend(s, 80_000);
    checkOrders(s);
    expect(s.orders.schaufel).toBe(s.year);
  });

  it('Punktlandung: 100,00 %, Kasse erst an Heiligabend oder später leer', () => {
    const late = quietState();
    late.budget = late.cash = 1_000;
    late.elapsedInYear = YEAR_SECONDS - 2;
    spend(late, 1_000);
    advanceTicks(late, 3);
    expect(late.yearEnd).not.toBeNull();
    expect(late.orders.punktlandung).toBe(late.year);

    const early = quietState();
    early.budget = early.cash = 1_000;
    early.elapsedInYear = 100;
    spend(early, 1_000);
    advanceTicks(early, YEAR_SECONDS);
    expect(early.yearEnd?.quota).toBeGreaterThanOrEqual(1);
    expect(early.orders.punktlandung).toBeUndefined();
  });

  it('Rügen-Hattrick bei drei Rügen in einem Jahr', () => {
    const s = quietState();
    s.reprimandsThisYear = 3;
    expect(checkOrders(s)).toContain('hattrick');
  });
});

describe('GameController: Toast „Verliehen“', () => {
  it('meldet neue Orden einmal und lässt sie quittieren', () => {
    const game = new GameController({ storage: null, seed: () => 1 });
    expect(game.orderToasts.value).toEqual([]);
    expect(game.skipTutorial()).toBe(true);
    expect(game.orderToasts.value).toEqual(['kenntnisnahme']);
    game.update(100);
    expect(game.orderToasts.value).toEqual(['kenntnisnahme']);
    game.dismissOrderToast();
    expect(game.orderToasts.value).toEqual([]);
  });

  it('kündigt bereits verliehene Orden nach Import nicht erneut an', () => {
    const a = new GameController({ storage: null, seed: () => 1 });
    a.skipTutorial();
    const b = new GameController({ storage: null, seed: () => 2 });
    expect(b.importSave(a.exportSave())).toEqual({ ok: true });
    expect(b.state.orders.kenntnisnahme).toBeDefined();
    b.update(100);
    expect(b.orderToasts.value).toEqual([]);
  });

  it('öffnet und schließt die Personalakte', () => {
    const game = new GameController({ storage: null, seed: () => 1 });
    expect(game.personalakteOpen.value).toBe(false);
    game.openPersonalakte();
    expect(game.personalakteOpen.value).toBe(true);
    game.closePersonalakte();
    expect(game.personalakteOpen.value).toBe(false);
  });
});
