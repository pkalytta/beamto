import { describe, expect, it } from 'vitest';
import { ORDER_BY_ID, ORDERS, type OrderId } from '../src/content/achievements';
import { BALANCE, OFFLINE, ORDER_BONUS, SCANDAL } from '../src/content/balance';
import { CHANNEL_BY_ID } from '../src/content/channels';
import { explainBudget } from '../src/core/budgetExplain';
import { consultingCategoryFactor } from '../src/core/consultingState';
import {
  budgetGrowth,
  burnRate,
  channelPrice,
  filesRate,
  globalMultiplier,
  nextPrice,
} from '../src/core/economy';
import { applyOffline } from '../src/core/offline';
import { describeOrderBonus, orderBonuses } from '../src/core/orderEffects';
import { deserialize, serialize } from '../src/core/save';
import { addScandal } from '../src/core/scandal';
import { closeYear } from '../src/core/simulation';
import type { GameState } from '../src/core/state';
import { quietState } from './helpers';

function award(s: GameState, ...ids: OrderId[]): void {
  for (const id of ids) s.orders[id] = s.year;
}

describe('Verdienstorden: Boni je Stufe', () => {
  it('jede Ehrennadel gibt +2 % Vorgänge, jede Verdienstmedaille +3 % Verbrennung (additiv)', () => {
    const s = quietState();
    s.owned.sachbearbeitung = 2;
    const rate = burnRate(s);
    const files = filesRate(s);

    award(s, 'handarbeit', 'nachschlag', 'graubuch');
    expect(orderBonuses(s).nadeln).toBe(3);
    expect(filesRate(s)).toBeCloseTo(files * (1 + 3 * ORDER_BONUS.filesPerNadel));
    expect(burnRate(s)).toBeCloseTo(rate);

    award(s, 'teflon', 'pendler');
    expect(orderBonuses(s).medaillen).toBe(2);
    expect(burnRate(s)).toBeCloseTo(rate * (1 + 2 * ORDER_BONUS.burnPerMedaille));
    expect(filesRate(s)).toBeCloseTo(files * (1 + 3 * ORDER_BONUS.filesPerNadel));
  });

  it('Kreuze geben keinen pauschalen Bonus, nur ihren Sondereffekt', () => {
    const s = quietState();
    s.owned.sachbearbeitung = 2;
    const rate = burnRate(s);
    const files = filesRate(s);
    award(s, 'jubilaeum');
    expect(orderBonuses(s).kreuze).toBe(1);
    expect(burnRate(s)).toBeCloseTo(rate);
    expect(filesRate(s)).toBeCloseTo(files);
  });

  it('jedes Kreuz hat einen Sondereffekt, Nadeln und Medaillen keinen', () => {
    for (const o of ORDERS) {
      expect('effect' in o, o.id).toBe(o.tier === 'kreuz');
    }
  });

  it('beschreibt den Bonus jedes Ordens', () => {
    expect(describeOrderBonus(ORDER_BY_ID.handarbeit)).toBe('+2 % Vorgänge');
    expect(describeOrderBonus(ORDER_BY_ID.teflon)).toBe('+3 % Verbrennung');
    expect(describeOrderBonus(ORDER_BY_ID.schaufel)).toBe('Dezemberfieber +0,25');
    expect(describeOrderBonus(ORDER_BY_ID.million)).toBe('Kanalpreise −5 %');
    for (const o of ORDERS) expect(describeOrderBonus(o).length).toBeGreaterThan(5);
  });

  it('listet aktive Kreuz-Effekte in der Reihenfolge der Ordensliste', () => {
    const s = quietState();
    award(s, 'stammgast', 'schaufel');
    expect(orderBonuses(s).crossEffects.map((o) => o.id)).toEqual(['schaufel', 'stammgast']);
  });
});

describe('Verdienstkreuze: Sondereffekte', () => {
  it('Goldene Schaufel: Dezemberfieber +0,25', () => {
    const s = quietState();
    s.elapsedInYear = BALANCE.monthSeconds * 11 + 1;
    const before = globalMultiplier(s);
    award(s, 'schaufel');
    expect(globalMultiplier(s)).toBeCloseTo(before + 0.25);
  });

  it('Millionengrab: Kanäle 5 % billiger', () => {
    const s = quietState();
    s.owned.kanonenofen = 10;
    const def = CHANNEL_BY_ID.kanonenofen;
    expect(nextPrice(s, 'kanonenofen')).toBe(channelPrice(def, 10));
    award(s, 'million');
    expect(nextPrice(s, 'kanonenofen')).toBe(channelPrice(def, 10, 0.95));
    expect(nextPrice(s, 'kanonenofen')).toBeLessThan(channelPrice(def, 10));
  });

  it('Lückenloser Mittelabfluss: Ansatz wächst bei vollem Abfluss ×2,2 statt ×2', () => {
    const s = quietState();
    award(s, 'lueckenlos');
    expect(budgetGrowth(s)).toBeCloseTo(BALANCE.budgetGrowth + 0.2);
    s.spentThisYear = s.budget;
    s.cash = 0;
    const report = closeYear(s);
    expect(report.budgetGrowth).toBeCloseTo(2.2);
    expect(report.nextBudget).toBe(Math.round(report.budget * 2.2));
    // Die Erklärung im Jahresabschluss rechnet mit demselben Faktor.
    expect(explainBudget(report).matches).toBe(true);
  });

  it('ohne Kreuz bleibt der Bericht wie bisher (kein Feld budgetGrowth)', () => {
    const s = quietState();
    s.spentThisYear = s.budget;
    s.cash = 0;
    const report = closeYear(s);
    expect(report.budgetGrowth).toBeUndefined();
    expect(report.nextBudget).toBe(Math.round(report.budget * BALANCE.budgetGrowth));
  });

  it('Dienstjubiläum: Homeoffice-Effizienz +10 Prozentpunkte', () => {
    const s = quietState();
    award(s, 'jubilaeum');
    const r = applyOffline(s, 400);
    expect(r.gameSeconds).toBeCloseTo(400 * (OFFLINE.efficiency + 0.1), 6);
  });

  it('Stammgast im Ausschuss: U-Ausschuss 25 % kürzer', () => {
    const s = quietState();
    award(s, 'stammgast');
    addScandal(s, 1);
    expect(s.inquiry).not.toBeNull();
    expect(s.inquiry!.until - s.playTime).toBeCloseTo(SCANDAL.inquirySeconds * 0.75);
  });

  it('Beraterrepublik: Tagessätze der Beratung +20 %', () => {
    const s = quietState();
    const before = consultingCategoryFactor(s);
    award(s, 'beraterrepublik');
    expect(consultingCategoryFactor(s)).toBeCloseTo(before * 1.2);
  });
});

describe('Verdienstorden: Spielstände', () => {
  it('übernimmt den Wachstumsfaktor im Jahresabschluss und lädt alte Berichte ohne ihn', () => {
    const s = quietState();
    award(s, 'lueckenlos');
    s.spentThisYear = s.budget;
    s.cash = 0;
    closeYear(s);
    const loaded = deserialize(serialize(s, 0)).state;
    expect(loaded.yearEnd?.budgetGrowth).toBeCloseTo(2.2);
    expect(orderBonuses(loaded).budgetGrowth).toBeCloseTo(0.2);

    const old = JSON.parse(serialize(s, 0)) as { state: { yearEnd: Record<string, unknown> } };
    delete old.state.yearEnd.budgetGrowth;
    const reloaded = deserialize(JSON.stringify(old)).state;
    expect(reloaded.yearEnd?.budgetGrowth).toBeUndefined();
  });
});
