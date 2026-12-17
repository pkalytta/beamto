import { describe, expect, it } from 'vitest';
import {
  AFFAIR_IDS,
  DIVIDENDEN,
  MASKEN,
  MAUT,
  PANZER,
  SCHIFF,
  SHIP_HULL_PHASE,
  SHIP_INSOLVENCY_PHASE,
  SHIP_PHASES,
} from '../src/content/affairs';
import { CHATTER_REACTIONS } from '../src/content/chatter';
import { HEADLINE_TEMPLATES } from '../src/content/headlines';
import { HELP_BY_ID } from '../src/content/help';
import { ORDER_BY_ID } from '../src/content/achievements';
import { BALANCE } from '../src/content/balance';
import { checkOrders } from '../src/core/achievements';
import {
  acknowledgeAffairNotice,
  affairCount,
  affairsFilesFactor,
  answerDividendClaim,
  approveNachtrag,
  buyProtectiveGear,
  canCommissionMaut,
  canCommissionPanzer,
  commissionMaut,
  commissionPanzer,
  commissionSchiff,
  decommissionPanzer,
  dividendClaimMonth,
  dividendRisky,
  isCrisisYear,
  mautFails,
  panzerDefects,
  presentDividendClaim,
  sanitizeAffairs,
  schiffEstimate,
  shipAwaitsNachtrag,
  shipCostFactor,
  signMaut,
  tickAffairs,
} from '../src/core/affairs';
import { acceptOffer } from '../src/core/lobby';
import { deserialize, serialize } from '../src/core/save';
import { advance } from '../src/core/simulation';
import type { GameState } from '../src/core/state';
import { affairDecorItems } from '../src/scene/affairLayout';
import { computeLayout } from '../src/scene/layout';
import { fitsBubble } from '../src/scene/chatter';
import { quietState } from './helpers';

function rich(rank: number, seed = 1): GameState {
  const s = quietState(seed);
  s.rank = rank;
  s.budget = 400_000_000;
  s.cash = 400_000_000;
  s.files = 100_000;
  s.playTime = 1_000;
  return s;
}

/** Nur die Affären fortschreiben, mit fortlaufender Spielzeit. */
function tick(s: GameState, seconds: number, dt = 0.5): void {
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    tickAffairs(s, false);
    s.playTime += dt;
  }
}

/** Namens-Seed, bei dem `pred` gilt (deterministische Suche). */
function seedWhere(s: GameState, pred: (s: GameState) => boolean): void {
  for (let i = 0; i < 500 && !pred(s); i++) s.names.seed = (s.names.seed + 1) >>> 0;
  expect(pred(s)).toBe(true);
}

describe('Affären: Grundsätze', () => {
  it('nutzt nie den Spiel-RNG', () => {
    const s = rich(4);
    const rng = s.rng;
    commissionMaut(s);
    signMaut(s);
    commissionPanzer(s);
    commissionSchiff(s);
    buyProtectiveGear(s);
    presentDividendClaim(s);
    answerDividendClaim(s, 'pay');
    tick(s, 600);
    expect(s.rng).toBe(rng);
  });

  it('jede Schlagzeile der Affären hat Vorlagen', () => {
    const triggers = [
      'maut-start',
      'maut-vertrag',
      'maut-gekippt',
      'maut-eingefuehrt',
      'maut-glueck',
      'krise',
      'masken-kauf',
      'masken-affaere',
      'masken-lager',
      'masken-entsorgung',
      'dividende-antrag',
      'dividende-pruefung',
      'dividende-auszahlung',
      'dividende-ermittlung',
      'panzer-start',
      'panzer-runde',
      'panzer-bereitschaft',
      'panzer-ausmusterung',
      'schiff-start',
      'schiff-nachtrag',
      'schiff-insolvenz',
      'schiff-rumpf',
      'schiff-indienst',
    ];
    for (const t of triggers) {
      expect(HEADLINE_TEMPLATES.some((h) => h.triggers.includes(t as never))).toBe(true);
    }
    expect(HEADLINE_TEMPLATES.some((h) => h.text.includes('keine Erinnerung'))).toBe(true);
  });

  it('Flurfunk passt in die Blase', () => {
    for (const key of [
      'maut',
      'mautVertrag',
      'mautGekippt',
      'masken',
      'maskenAffaere',
      'dividende',
      'dividendePruefung',
      'ermittlung',
      'panzer',
      'panzerRunde',
      'schiff',
      'schiffNachtrag',
      'schiffIndienst',
    ] as const) {
      const lines = CHATTER_REACTIONS[key];
      expect(lines.length).toBeGreaterThanOrEqual(2);
      for (const line of lines) expect(fitsBubble(line), line).toBe(true);
    }
  });

  it('Dienstanweisung hat ein Kapitel', () => {
    const chapter = HELP_BY_ID.affaeren;
    expect(chapter.sections.length).toBe(AFFAIR_IDS.length);
    expect(chapter.live?.(rich(3)).length).toBeGreaterThan(0);
  });
});

describe('Infrastrukturabgabe', () => {
  it('erst ab Rang 3', () => {
    expect(canCommissionMaut(rich(2))).toBe('not-possible');
    expect(canCommissionMaut(rich(3))).toBe('ok');
  });

  it('gekippt nach Unterschrift: Entschädigung, U-Ausschuss, Umlauf', () => {
    const s = rich(3);
    seedWhere(s, mautFails);
    commissionMaut(s);
    expect(signMaut(s)).toBe('ok');
    const spent = s.spentThisYear;
    tick(s, MAUT.courtSeconds + 1);
    expect(s.affairs.maut?.status).toBe('gekippt');
    expect(s.spentThisYear - spent).toBeCloseTo(s.budget * MAUT.compensationShare, -2);
    expect(s.inquiry).not.toBeNull();
    expect(s.affairs.notices.map((n) => n.kind)).toEqual(['maut']);
    expect(s.notes.some((n) => n.kind === 'affaere' && n.affair === 'maut')).toBe(true);
    expect(acknowledgeAffairNotice(s)).toBe(true);
    expect(s.affairs.notices).toEqual([]);
  });

  it('abwarten ist risikolos, bringt aber weniger', () => {
    const fail = rich(3);
    seedWhere(fail, mautFails);
    commissionMaut(fail);
    tick(fail, MAUT.courtSeconds + 1);
    expect(fail.affairs.maut?.status).toBe('gekippt');
    expect(fail.inquiry).toBeNull();

    const hold = rich(3);
    seedWhere(hold, (s) => !mautFails(s));
    commissionMaut(hold);
    const spent = hold.spentThisYear;
    tick(hold, MAUT.courtSeconds + 1);
    expect(hold.affairs.maut?.status).toBe('eingefuehrt');
    expect(hold.spentThisYear - spent).toBeCloseTo(hold.budget * MAUT.lateShare, -2);
  });
});

describe('Schutzausrüstung', () => {
  it('Krisenjahre sind deterministisch und erst ab dem vierten Jahr', () => {
    const s = rich(2);
    const years = Array.from({ length: 40 }, (_, i) => 2027 + i);
    const a = years.filter((y) => isCrisisYear(s, y));
    expect(a).toEqual(years.filter((y) => isCrisisYear(s, y)));
    expect(a.every((y) => y >= 2027 + MASKEN.fromYearIndex - 1)).toBe(true);
    expect(a.length).toBeGreaterThan(2);
    expect(a.length).toBeLessThan(25);
  });

  it('Vermittler kommt nur im Krisenjahr über das Lobby-Postfach', () => {
    const s = rich(2);
    s.year = 2035;
    seedWhere(s, (x) => isCrisisYear(x));
    s.lobby.cooldownUntil = 0;
    s.elapsedInYear = (MASKEN.lastMonth - 0.5) * BALANCE.monthSeconds;
    tick(s, 1);
    expect(s.lobby.offer?.id).toBe('schutzausruestung');
    const spent = s.spentThisYear;
    acceptOffer(s);
    expect(s.affairs.masks.bought).toBe(1);
    expect(s.spentThisYear - spent).toBeCloseTo(s.budget * MASKEN.priceShare, -2);
  });

  it('Lager, Entsorgung und Maskenaffäre', () => {
    const s = rich(2);
    seedWhere(s, (x) => {
      const t = rich(2);
      t.names.seed = x.names.seed;
      buyProtectiveGear(t);
      return t.affairs.masks.batches[0]?.revealAt !== null;
    });
    buyProtectiveGear(s);
    const batch = s.affairs.masks.batches[0]!;
    tick(s, MASKEN.revealMin + MASKEN.revealSpread + 1, 2);
    expect(s.affairs.masks.affairs).toBe(1);
    expect(s.affairs.notices.at(-1)?.kind).toBe('masken');
    for (let i = 1; i <= MASKEN.storageYears + 1; i++) {
      s.year += 1;
      tick(s, 1);
    }
    expect(s.affairs.masks.batches).toEqual([]);
    expect(batch.price).toBeGreaterThan(0);
  });
});

describe('Dividendenkarussell', () => {
  it('Antragsjahre aus dem Hash', () => {
    const s = rich(2);
    const months = Array.from({ length: 30 }, (_, i) => dividendClaimMonth(s, 2027 + i));
    expect(months.some((m) => m === null)).toBe(true);
    expect(months.some((m) => m !== null)).toBe(true);
  });

  it('prüfen kostet Vorgänge und bremst eine Weile', () => {
    const s = rich(2);
    presentDividendClaim(s);
    const files = s.files;
    expect(answerDividendClaim(s, 'check')).toBe('ok');
    expect(s.files).toBeLessThan(files);
    expect(affairsFilesFactor(s)).toBe(DIVIDENDEN.checkFilesFactor);
    s.playTime += DIVIDENDEN.checkSeconds + 1;
    expect(affairsFilesFactor(s)).toBe(1);
  });

  it('Genehmigungsfiktion zahlt aus; ab der dritten Auszahlung ermittelt die Staatsanwaltschaft', () => {
    const s = rich(2);
    for (let i = 0; i < DIVIDENDEN.investigationFrom; i++) {
      presentDividendClaim(s);
      if (i === DIVIDENDEN.investigationFrom - 1) expect(dividendRisky(s)).toBe(true);
      tick(s, DIVIDENDEN.deadlineSeconds + 1);
      s.affairs.dividends.lastYear = s.year;
    }
    expect(s.affairs.dividends.paid).toBe(DIVIDENDEN.investigationFrom);
    expect(s.affairs.dividends.investigationAt).not.toBeNull();
    const reprimands = s.reprimandsThisYear;
    tick(s, DIVIDENDEN.investigationDelay + DIVIDENDEN.investigationSpread + 1, 2);
    expect(s.affairs.dividends.investigations).toBe(1);
    expect(s.affairs.dividends.series).toBe(0);
    expect(s.reprimandsThisYear - reprimands).toBe(DIVIDENDEN.investigationReprimands);
  });
});

describe('Schützenpanzer', () => {
  it('erst ab Rang 4, dann endlose Nachrüstung', () => {
    expect(canCommissionPanzer(rich(3))).toBe('not-possible');
    const s = rich(4);
    expect(commissionPanzer(s)).toBe('ok');
    expect(s.affairs.panzer?.status).toBe('zulauf');
    tick(s, PANZER.deliverySeconds + PANZER.roundSeconds * 5 + 1);
    expect(s.affairs.panzer?.status).toBe('nachruestung');
    expect(s.affairs.panzer?.rounds).toBe(6);
    expect(panzerDefects(s).length).toBeGreaterThan(0);
    expect(decommissionPanzer(s)).toBe('ok');
    const rounds = s.affairs.panzer?.rounds;
    tick(s, PANZER.roundSeconds * 3);
    expect(s.affairs.panzer?.rounds).toBe(rounds);
  });
});

describe('Segelschulschiff', () => {
  it('kostet am Ende das Zwanzigfache und bringt den Orden', () => {
    const s = rich(2);
    const estimate = schiffEstimate(s);
    expect(commissionSchiff(s)).toBe('ok');
    let insolvent = false;
    for (let i = 0; i < SHIP_PHASES.length + 2; i++) {
      tick(s, SCHIFF.phaseSeconds + 1);
      if (s.affairs.schiff?.phase === SHIP_INSOLVENCY_PHASE) insolvent = true;
      if (shipAwaitsNachtrag(s)) expect(approveNachtrag(s)).toBe('ok');
    }
    expect(insolvent).toBe(true);
    expect(s.affairs.schiff?.done).toBe(true);
    expect(s.affairs.schiff?.phase).toBeGreaterThan(SHIP_HULL_PHASE);
    expect(shipCostFactor(s)).toBeCloseTo(20, 1);
    expect(s.affairs.schiff?.paid).toBeGreaterThanOrEqual(estimate * 20 - 10);
    expect(checkOrders(s)).toContain('albatros');
  });
});

describe('Orden „Systemrelevant“', () => {
  it('versteckt, ab drei von fünf Affären', () => {
    expect(ORDER_BY_ID.systemrelevant.secret).toBe(true);
    const s = rich(4);
    commissionSchiff(s);
    commissionPanzer(s);
    expect(affairCount(s.affairs)).toBe(2);
    expect(checkOrders(s)).not.toContain('systemrelevant');
    buyProtectiveGear(s);
    expect(affairCount(s.affairs)).toBe(3);
    expect(checkOrders(s)).toContain('systemrelevant');
  });
});

describe('Spielstand', () => {
  it('alte Spielstände ohne Affären laden', () => {
    const s = rich(3);
    const raw = JSON.parse(serialize(s, 0));
    delete raw.state.affairs;
    const loaded = deserialize(JSON.stringify(raw)).state;
    expect(loaded.affairs.maut).toBeNull();
    expect(loaded.affairs.masks.batches).toEqual([]);
  });

  it('Rundreise erhält die Affären', () => {
    const s = rich(4);
    commissionMaut(s);
    commissionPanzer(s);
    commissionSchiff(s);
    buyProtectiveGear(s);
    presentDividendClaim(s);
    const loaded = deserialize(serialize(s, 0)).state;
    expect(loaded.affairs).toEqual(s.affairs);
  });

  it('Unsinn wird bereinigt', () => {
    const a = sanitizeAffairs({ maut: { status: 'quatsch' }, masks: 5, panzer: { rounds: -3 } });
    expect(a.maut === null || ['klage', 'eingefuehrt', 'gekippt'].includes(a.maut.status)).toBe(
      true,
    );
    expect(a.masks.bought).toBe(0);
    expect(a.panzer === null || a.panzer.rounds >= 0).toBe(true);
  });
});

describe('Vorplatz', () => {
  it('Schiff, Panzer und Kisten stehen ab Rang 2 auf dem Vorplatz', () => {
    const s = rich(4);
    commissionPanzer(s);
    commissionSchiff(s);
    buyProtectiveGear(s);
    const layout = computeLayout(s.owned, { rank: s.rank, units: [] });
    const items = affairDecorItems(layout, s.affairs);
    expect(items.map((i) => i.kind).sort()).toEqual(['kisten', 'panzer', 'schiff']);
    const { plaza } = layout;
    for (const i of items) {
      expect(i.x).toBeGreaterThanOrEqual(plaza.x);
      expect(i.y).toBeGreaterThanOrEqual(plaza.y);
      expect(i.x + i.w).toBeLessThanOrEqual(plaza.x + plaza.w);
      expect(i.y + i.d).toBeLessThanOrEqual(plaza.y + plaza.d);
    }
  });
});

describe('Simulation', () => {
  it('Affären laufen im normalen Takt mit', () => {
    const s = rich(2);
    commissionSchiff(s);
    advance(s, SCHIFF.phaseSeconds + 1);
    advance(s, 1);
    expect(shipAwaitsNachtrag(s)).toBe(true);
  });
});
