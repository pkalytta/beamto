import { describe, expect, it } from 'vitest';
import { BALANCE, SCANDAL } from '../src/content/balance';
import {
  CONSULTING,
  CONSULTING_FIRM_BY_ID,
  CONSULTING_FIRM_IDS,
  CONSULTING_FIRMS,
  consultingPriceTier,
  KOMET,
  KOMET_TEAM,
  type ConsultingFirmDef,
  type ConsultingFirmId,
} from '../src/content/consulting';
import { HELP_BY_ID, HINTS } from '../src/content/help';
import { checkOrders } from '../src/core/achievements';
import {
  acknowledgeConsultingAffair,
  availableFirms,
  backdateAwardNote,
  backdateCost,
  canCommissionConsulting,
  cancelFollowUp,
  commissionConsulting,
  commissionRisk,
  consultingBaseRate,
  consultingLevel,
  deliverableAmount,
  engagementBaseRate,
  engagementFee,
  engagementFiles,
  isHandyInquiry,
  isRareFirm,
  kometInTown,
  lockedFirms,
  noticeSecondsLeft,
  resetCost,
  resetPhone,
  revokeCancellation,
  runningEngagement,
  startConsultingAffair,
  tickConsulting,
} from '../src/core/consulting';
import { firmRate } from '../src/core/consultingState';
import { burnRate, capacityRate, globalMultiplier, visibleRate } from '../src/core/economy';
import { formatNumber, formatPercent } from '../src/core/format';
import { applyOffline } from '../src/core/offline';
import { attachUnit } from '../src/core/org';
import { deserialize, serialize, type SaveStorage } from '../src/core/save';
import { claimMemoryGap } from '../src/core/scandal';
import { advance, startNextYear } from '../src/core/simulation';
import { createInitialState, type GameState } from '../src/core/state';
import { GameController } from '../src/game';
import { projectRoom } from '../src/scene/consultingRoom';
import { computeLayout } from '../src/scene/layout';
import { quietState } from './helpers';

/** Ruhiger Spielstand in Rang 3 (voller Katalog) mit viel Geld und Vorgängen. */
function rank3(seed = 1): GameState {
  const s = quietState(seed);
  s.rank = 3;
  s.budget = 300_000_000;
  s.cash = 300_000_000;
  s.files = 50_000;
  s.playTime = 1_000;
  // Das seltene Haus „Komet“ (Easter Egg) soll die übrigen Tests nicht stören: Namens-Seed wählen, bei dem
  // Komet in diesem und den nächsten beiden Haushaltsjahren nicht in der Gegend ist.
  while (kometAround(s)) s.names.seed = (s.names.seed + 1) >>> 0;
  return s;
}

/** Nur die Beratung fortschreiben (ohne Wirtschaft), mit fortlaufender Spielzeit. */
function tick(s: GameState, seconds: number, dt = 0.5, offline = false): void {
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) {
    tickConsulting(s, dt, offline);
    s.playTime += dt;
  }
}

/** Ist Komet in einem Quartal dieses oder der nächsten beiden Haushaltsjahre in der Gegend? */
function kometAround(s: GameState): boolean {
  const { year, elapsedInYear } = s;
  let found = false;
  for (let y = year; y < year + 3 && !found; y++) {
    for (let q = 0; q < 4 && !found; q++) {
      s.year = y;
      s.elapsedInYear = q * 3 * BALANCE.monthSeconds;
      found = kometInTown(s);
    }
  }
  s.year = year;
  s.elapsedInYear = elapsedInYear;
  return found;
}

/** Die üblichen Beratungshäuser (ohne das seltene „Komet“). */
const REGULAR: readonly ConsultingFirmDef[] = (
  CONSULTING_FIRMS as readonly ConsultingFirmDef[]
).filter((f) => !f.rare);
const REGULAR_IDS = REGULAR.map((f) => f.id as ConsultingFirmId);

function only(s: GameState, firm: ConsultingFirmId) {
  const e = runningEngagement(s, firm);
  if (!e) throw new Error(`kein Vertrag mit ${firm}`);
  return e;
}

describe('Beratung: Inhalte', () => {
  it('hat erfundene Beratungshäuser mit Profil, eins davon als Starterangebot in Rang 2', () => {
    expect(CONSULTING_FIRMS.length).toBeGreaterThanOrEqual(5);
    expect(new Set(CONSULTING_FIRM_IDS).size).toBe(CONSULTING_FIRMS.length);
    const names = CONSULTING_FIRMS.map((f) => f.name).join(' | ');
    for (const name of ['McKonsult & Partner', 'Synergon Strategy Group', 'Dr. Folie & Partner']) {
      expect(names).toContain(name);
    }
    expect(names).toContain('Kosten-Kreativ KG');
    // keine Namen, die an echte Beratungs- oder Prüfungsgesellschaften erinnern
    for (const real of ['McKinsey', 'Schwinsey', 'Boston', 'Bain', 'Berger', 'Deloitte', 'KPMG']) {
      expect(names).not.toContain(real);
    }
    const starters = REGULAR.filter((f) => f.minRank === CONSULTING.minRank);
    expect(starters.map((f) => f.id)).toEqual(['folie']);
    for (const f of REGULAR) {
      expect(f.minRank).toBeGreaterThanOrEqual(CONSULTING.minRank);
      expect(f.minRank).toBeLessThanOrEqual(CONSULTING.fullRank);
      expect(f.seconds).toBeGreaterThan(CONSULTING.noticeSeconds);
      expect(f.rate).toBeGreaterThan(0);
      expect(f.riskPerSecond).toBeGreaterThan(0);
      expect(f.stickiness).toBeLessThan(0.5);
    }
  });

  it('Verfügbarkeit: Rang 1 nichts, Rang 2 nur das Starterangebot, ab Rang 3 alles', () => {
    const s = rank3();
    s.rank = 1;
    expect(availableFirms(s)).toEqual([]);
    expect(canCommissionConsulting(s, 'folie')).toBe('locked');
    s.rank = 2;
    expect(availableFirms(s).map((f) => f.id)).toEqual(['folie']);
    expect(lockedFirms(s).length).toBe(REGULAR.length - 1);
    expect(canCommissionConsulting(s, 'mckonsult')).toBe('locked');
    expect(canCommissionConsulting(s, 'folie')).toBe('ok');
    s.rank = 3;
    expect(availableFirms(s).length).toBe(REGULAR.length);
  });
});

describe('Beratung: Beauftragen', () => {
  it('kostet Honorar (Abfluss) und Vorgänge, der Speicher springt, je Haus nur ein Vertrag', () => {
    const s = rank3();
    const def = CONSULTING_FIRM_BY_ID.mckonsult;
    expect(commissionConsulting(s, 'mckonsult')).toBe('ok');
    expect(s.cash).toBe(300_000_000 - def.fee);
    expect(s.spentThisYear).toBe(def.fee);
    expect(s.files).toBe(50_000 - def.files);
    expect(s.consulting.meter).toBeCloseTo(def.riskCommission);
    expect(s.consulting.stats.commissioned).toBe(1);
    expect(s.news[0]).toContain('McKonsult & Partner');
    expect(canCommissionConsulting(s, 'mckonsult')).toBe('running');
    expect(commissionConsulting(s, 'mckonsult')).toBe('running');
  });

  it('freihändige Vergabe spart Vorgänge, kostet aber Speicher und mehr SMS', () => {
    const a = rank3();
    const b = rank3();
    commissionConsulting(a, 'synergon', 'ausschreibung');
    commissionConsulting(b, 'synergon', 'freihaendig');
    const files = CONSULTING_FIRM_BY_ID.synergon.files;
    expect(engagementFiles('synergon', 'freihaendig')).toBe(
      Math.ceil(files * CONSULTING.directFilesShare),
    );
    expect(b.files).toBeGreaterThan(a.files);
    expect(b.consulting.meter - a.consulting.meter).toBeCloseTo(CONSULTING.directRisk);
    expect(only(b, 'synergon').direct).toBe(true);
    const before = [a.consulting.meter, b.consulting.meter];
    tick(a, 10);
    tick(b, 10);
    const gainA = a.consulting.meter - before[0]!;
    const gainB = b.consulting.meter - before[1]!;
    expect(gainB).toBeGreaterThan(gainA * 1.3);
  });

  it('prüft Geld, Vorgänge, Jahresabschluss und die Sperre nach einer Affäre', () => {
    const s = rank3();
    s.cash = 100;
    expect(canCommissionConsulting(s, 'pruef')).toBe('too-expensive');
    s.cash = 50_000_000;
    s.files = 10;
    expect(canCommissionConsulting(s, 'pruef')).toBe('not-enough-files');
    expect(canCommissionConsulting(s, 'pruef', 'freihaendig')).toBe('not-enough-files');
    s.files = 50_000;
    s.consulting.cooldownUntil = s.playTime + 5;
    expect(canCommissionConsulting(s, 'pruef')).toBe('cooldown');
    s.consulting.cooldownUntil = 0;
    s.yearEnd = {
      year: s.year,
      budget: 1,
      spent: 1,
      quota: 1,
      rest: 0,
      reprimands: 0,
      peakScandal: 0,
      nextBudget: 1,
    };
    expect(canCommissionConsulting(s, 'pruef')).toBe('year-closed');
  });
});

describe('Beratung: Raten', () => {
  it('Tagessätze zählen zur Verbrennung und zur Grundrate, fallen aber kaum auf', () => {
    const s = rank3();
    const burn0 = burnRate(s);
    const visible0 = visibleRate(s);
    const capacity0 = capacityRate(s);
    commissionConsulting(s, 'mckonsult');
    const rate = CONSULTING_FIRM_BY_ID.mckonsult.rate;
    expect(consultingBaseRate(s)).toBeCloseTo(rate);
    expect(burnRate(s) - burn0).toBeCloseTo(rate * globalMultiplier(s));
    expect(capacityRate(s) - capacity0).toBeCloseTo(rate * globalMultiplier(s));
    expect(visibleRate(s) - visible0).toBeCloseTo(
      rate * CONSULTING.visibilityWeight * globalMultiplier(s),
    );
    expect(CONSULTING.visibilityWeight).toBeLessThan(SCANDAL.visibilityWeight[1]);
  });

  it('Drehtür, Zuständigkeit „Beratung & Gutachten“ und Golfclub wirken', () => {
    const s = rank3();
    commissionConsulting(s, 'synergon');
    const e = only(s, 'synergon');
    const base = engagementBaseRate(s, e);
    s.network.drehtuer = true;
    expect(engagementBaseRate(s, e)).toBeCloseTo(base * 1.5);
    s.network.drehtuer = false;
    // Ab Rang 3 hängen Zuständigkeiten an Referaten unter der Abteilung.
    expect(attachUnit(s, 'beratung', 'referat')).toBe('ok');
    expect(engagementBaseRate(s, e)).toBeCloseTo(base * 1.25);

    const g = rank3();
    const fee = engagementFee(g, 'mckonsult');
    const risk = commissionRisk(g, 'mckonsult', 'ausschreibung');
    g.network.golfclub = true;
    expect(engagementFee(g, 'mckonsult')).toBe(Math.ceil(fee * 0.8));
    expect(commissionRisk(g, 'mckonsult', 'ausschreibung')).toBeCloseTo(
      risk * (CONSULTING.networkRisk.golfclub ?? 1),
    );
  });
});

describe('Beratung: Preisliste nach Rang', () => {
  it('ab Rang 4 kosten Honorar und Tagessatz das Zehnfache, Komet bleibt beim alten Preis', () => {
    const tier = CONSULTING.priceTiers[0];
    expect(tier.fromRank).toBe(4);
    expect(tier.factor).toBe(10);
    expect(consultingPriceTier(3)).toBeNull();
    expect(consultingPriceTier(4)).toBe(tier);

    const s = rank3();
    const fee3 = engagementFee(s, 'mckonsult');
    commissionConsulting(s, 'mckonsult');
    const rate3 = consultingBaseRate(s);
    s.rank = 4;
    expect(engagementFee(s, 'mckonsult')).toBe(fee3 * tier.factor);
    expect(engagementFee(s, 'folie')).toBe(CONSULTING_FIRM_BY_ID.folie.fee * tier.factor);
    // Laufende Verträge rechnen nach der neuen Preisliste ab.
    expect(consultingBaseRate(s)).toBeCloseTo(rate3 * tier.factor);
    expect(firmRate(s, CONSULTING_FIRM_BY_ID.synergon)).toBe(
      CONSULTING_FIRM_BY_ID.synergon.rate * tier.factor,
    );
    expect(engagementFee(s, 'komet')).toBe(CONSULTING_FIRM_BY_ID.komet.fee);
    expect(firmRate(s, CONSULTING_FIRM_BY_ID.komet)).toBe(CONSULTING_FIRM_BY_ID.komet.rate);
    expect(commissionRisk(s, 'komet', 'freihaendig')).toBe(0);
  });

  it('die Prozesslandkarte wird teurer, aber nicht größer', () => {
    const s = rank3();
    commissionConsulting(s, 'synergon');
    const e = only(s, 'synergon');
    const files3 = deliverableAmount(s, e);
    s.rank = 4;
    expect(deliverableAmount(s, e)).toBe(files3);
  });
});

describe('Beratung: Laufzeit, Ergebnis, Folgeauftrag', () => {
  it('verlängert sich automatisch: Generation, Tagessatz und SMS steigen', () => {
    const s = rank3();
    commissionConsulting(s, 'pruef');
    const e = only(s, 'pruef');
    const rate0 = engagementBaseRate(s, e);
    const def = CONSULTING_FIRM_BY_ID.pruef;
    tick(s, def.seconds + 1);
    expect(e.generation).toBe(1);
    expect(e.elapsed).toBeLessThan(5);
    expect(engagementBaseRate(s, e)).toBeCloseTo(rate0 * (1 + def.rateGrowth));
    expect(s.consulting.stats.renewals).toBe(1);
    expect(s.consulting.stats.delivered).toBe(1);
    expect(s.consulting.stats.maxGeneration).toBe(1);
    tick(s, def.seconds * 2);
    expect(e.generation).toBe(3);
    expect(checkOrders(s)).toContain('folgeauftrag');
  });

  it('Kündigung nur innerhalb der Frist; gekündigt endet der Vertrag (meistens)', () => {
    const s = rank3();
    commissionConsulting(s, 'mckonsult');
    const e = only(s, 'mckonsult');
    const def = CONSULTING_FIRM_BY_ID.mckonsult;
    tick(s, def.seconds - CONSULTING.noticeSeconds + 1);
    expect(noticeSecondsLeft(e)).toBe(0);
    expect(cancelFollowUp(s, e.uid)).toBe('too-late');
    tick(s, CONSULTING.noticeSeconds + 1);
    expect(e.generation).toBe(1);
    expect(cancelFollowUp(s, e.uid)).toBe('ok');
    expect(cancelFollowUp(s, e.uid)).toBe('not-possible');
    expect(revokeCancellation(s, e.uid)).toBe('ok');
    expect(e.cancelled).toBe(false);
    expect(cancelFollowUp(s, e.uid)).toBe('ok');
    tick(s, def.seconds);
    // endet oder verlängert sich trotz Kündigung („mündlich zugesagt“)
    const ended = runningEngagement(s, 'mckonsult') === undefined;
    expect(ended || s.consulting.stats.sticky === 1).toBe(true);
  });

  it('Folgeauftrag trotz Kündigung kommt etwa so oft wie angegeben, deterministisch je Seed', () => {
    const def = CONSULTING_FIRM_BY_ID.mckonsult;
    const outcome = (seed: number): boolean => {
      const s = rank3(seed);
      commissionConsulting(s, 'mckonsult');
      cancelFollowUp(s, only(s, 'mckonsult').uid);
      tick(s, def.seconds + 1);
      return runningEngagement(s, 'mckonsult') !== undefined;
    };
    const runs = Array.from({ length: 200 }, (_, i) => outcome(i + 1));
    const share = runs.filter(Boolean).length / runs.length;
    expect(share).toBeGreaterThan(def.stickiness - 0.1);
    expect(share).toBeLessThan(def.stickiness + 0.1);
    expect(outcome(7)).toBe(outcome(7));
  });

  it('Foliensatz: alle Raten kurz höher; nicht in der Grundrate', () => {
    const s = rank3();
    s.rank = 2;
    commissionConsulting(s, 'folie');
    const before = globalMultiplier(s);
    const capacity = capacityRate(s);
    const def = CONSULTING_FIRM_BY_ID.folie;
    tick(s, def.seconds + 0.5);
    const d = def.deliverable;
    if (d.kind !== 'boost') throw new Error('Foliensatz erwartet');
    expect(globalMultiplier(s)).toBeCloseTo(before * d.factor);
    // Grundrate: neuer Tagessatz, aber ohne Schwung
    expect(capacityRate(s) - capacity).toBeCloseTo(def.rate * def.rateGrowth * before, 5);
    tick(s, d.seconds + 1);
    expect(globalMultiplier(s)).toBeCloseTo(before);
    expect(s.consulting.boost).toBeNull();
  });

  it('Testat senkt Skandal und Speicher, Prozesslandkarte bringt Vorgänge, Schlussrechnung fließt ab', () => {
    const s = rank3();
    commissionConsulting(s, 'pruef');
    s.scandal = 0.5;
    s.consulting.meter = 0.5;
    tick(s, CONSULTING_FIRM_BY_ID.pruef.seconds);
    expect(s.scandal).toBeLessThan(0.5 - 0.1);
    expect(s.consulting.meter).toBeLessThan(0.5);

    const f = rank3();
    commissionConsulting(f, 'synergon');
    const files = f.files;
    const amount = deliverableAmount(f, only(f, 'synergon'));
    expect(amount).toBe(Math.ceil((engagementFee(f, 'synergon') * 0.3) / BALANCE.eurosPerFile));
    tick(f, CONSULTING_FIRM_BY_ID.synergon.seconds);
    expect(f.files).toBe(files + amount);

    const k = rank3();
    commissionConsulting(k, 'kostenkreativ');
    const spent = k.spentThisYear;
    const invoice = deliverableAmount(k, only(k, 'kostenkreativ'));
    tick(k, CONSULTING_FIRM_BY_ID.kostenkreativ.seconds);
    expect(k.spentThisYear).toBe(spent + invoice);
    expect(k.consulting.stats.fees).toBe(engagementFee(k, 'kostenkreativ') + invoice);
  });
});

describe('Beratung: Diensthandy und Berateraffäre', () => {
  it('Speicher klingt ab und füllt sich mit laufenden Verträgen', () => {
    const s = rank3();
    s.consulting.meter = 0.5;
    tick(s, 100);
    expect(s.consulting.meter).toBeCloseTo(0.5 - CONSULTING.decayPerSecond * 100);
    commissionConsulting(s, 'kostenkreativ', 'freihaendig');
    const m = s.consulting.meter;
    tick(s, 10);
    expect(s.consulting.meter).toBeGreaterThan(m);
    s.consulting.meter = 0.8;
    expect(consultingLevel(s)).toBe(2);
  });

  it('bei 100 %: alle Verträge enden, U-Ausschuss „Diensthandy“, Sperre, Vermerk', () => {
    const s = rank3();
    commissionConsulting(s, 'mckonsult');
    commissionConsulting(s, 'synergon');
    s.consulting.meter = 0.995;
    tick(s, 30);
    const c = s.consulting;
    expect(c.engagements).toEqual([]);
    expect(c.meter).toBeCloseTo(CONSULTING.afterAffair, 2);
    expect(c.stats.affairs).toBe(1);
    expect(s.inquiry).not.toBeNull();
    expect(isHandyInquiry(s)).toBe(true);
    expect(c.notice).toMatchObject({ ended: 2, inquiry: true });
    expect(s.notes.at(-1)?.kind).toBe('berater');
    expect(canCommissionConsulting(s, 'pruef')).toBe('cooldown');
    expect(consultingBaseRate(s)).toBe(0);
    // Erinnerungslücke heißt hier „Handydaten gelöscht“, ist aber dieselbe Mechanik
    expect(claimMemoryGap(s)).toBe('ok');
    expect(acknowledgeConsultingAffair(s)).toBe(true);
    expect(acknowledgeConsultingAffair(s)).toBe(false);
    // Nach dem Ausschuss ist der Hinweis auf das Handy weg
    s.inquiry = null;
    tickConsulting(s, 0.1);
    expect(c.inquiry).toBe(false);
  });

  it('läuft schon ein U-Ausschuss, gibt es keinen zweiten', () => {
    const s = rank3();
    s.inquiry = { until: s.playTime + 50, memoryGapUsed: false };
    startConsultingAffair(s);
    expect(s.consulting.notice?.inquiry).toBe(false);
    expect(isHandyInquiry(s)).toBe(false);
  });

  it('auch die Beauftragung kann die Affäre auslösen', () => {
    const s = rank3();
    s.consulting.meter = 0.95;
    commissionConsulting(s, 'mckonsult');
    expect(s.consulting.stats.affairs).toBe(1);
    expect(s.consulting.engagements).toEqual([]);
  });

  it('Diensthandy zurücksetzen: billig, aber Skandal; Kosten steigen im Jahr', () => {
    const s = rank3();
    s.consulting.meter = 0.7;
    const files = s.files;
    const cost = resetCost(s);
    expect(cost).toBe(CONSULTING.resetFiles);
    expect(resetPhone(s)).toBe('ok');
    expect(s.files).toBe(files - cost);
    expect(s.consulting.meter).toBeCloseTo(0.7 - CONSULTING.resetEffect);
    expect(s.scandal).toBeCloseTo(CONSULTING.resetScandal);
    expect(resetCost(s)).toBe(Math.ceil(CONSULTING.resetFiles * CONSULTING.costGrowth));
    expect(checkOrders(s)).toContain('werkseinstellung');
    s.files = 0;
    expect(resetPhone(s)).toBe('too-expensive');
    s.consulting.meter = 0;
    s.files = 100;
    expect(resetPhone(s)).toBe('not-possible');
  });

  it('Vergabevermerk nachträglich: Kosten nach laufenden Verträgen, neues Jahr beginnt von vorn', () => {
    const s = rank3();
    expect(backdateCost(s)).toBe(CONSULTING.backdateMinFiles);
    commissionConsulting(s, 'mckonsult');
    commissionConsulting(s, 'pruef');
    const files =
      (CONSULTING_FIRM_BY_ID.mckonsult.files + CONSULTING_FIRM_BY_ID.pruef.files) *
      CONSULTING.backdateShare;
    expect(backdateCost(s)).toBe(Math.ceil(files));
    s.consulting.meter = 0.6;
    const meter = s.consulting.meter;
    expect(backdateAwardNote(s)).toBe('ok');
    expect(s.consulting.meter).toBeCloseTo(meter - CONSULTING.backdateEffect);
    expect(backdateCost(s)).toBe(Math.ceil(files * CONSULTING.costGrowth));
    expect(s.scandal).toBe(0);
    s.year += 1;
    expect(backdateCost(s)).toBe(Math.ceil(files));
  });

  it('verleiht „Beraterrepublik“ für fünf Häuser gleichzeitig', () => {
    const s = rank3();
    s.network.golfclub = true;
    for (const id of REGULAR_IDS) expect(commissionConsulting(s, id)).toBe('ok');
    expect(s.consulting.stats.maxConcurrent).toBe(REGULAR_IDS.length);
    expect(checkOrders(s)).toContain('beraterrepublik');
  });
});

describe('Beratung: Determinismus, Dienstschluss, Beförderung', () => {
  it('ist deterministisch und lässt den Zufall des Spielablaufs unberührt', () => {
    const run = (): GameState => {
      const s = rank3(4);
      commissionConsulting(s, 'mckonsult');
      commissionConsulting(s, 'kostenkreativ');
      cancelFollowUp(s, only(s, 'mckonsult').uid);
      const rng = s.rng;
      tick(s, 400);
      expect(s.rng).toBe(rng);
      return s;
    };
    expect(run().consulting).toEqual(run().consulting);
  });

  it('läuft im ganzen Spiel mit (advance), ohne die Hauptsimulation zu stören', () => {
    const s = rank3(2);
    commissionConsulting(s, 'folie');
    const spent = s.spentThisYear;
    for (let i = 0; i < 300; i++) advance(s, 0.5);
    expect(s.spentThisYear).toBeGreaterThan(spent);
    expect(only(s, 'folie').generation).toBe(1);
  });

  it('Dienstschluss: Verträge laufen weiter, aber keine Affäre und kein Würfeln', () => {
    const s = rank3(5);
    commissionConsulting(s, 'kostenkreativ');
    s.consulting.meter = 0.9;
    cancelFollowUp(s, only(s, 'kostenkreativ').uid);
    tick(s, 60, 1, true);
    expect(s.consulting.stats.affairs).toBe(0);
    expect(s.consulting.meter).toBeLessThanOrEqual(0.99);
    tick(s, 70, 1, true);
    // gekündigt und im Dienstschluss ohne Würfeln: endet sicher
    expect(runningEngagement(s, 'kostenkreativ')).toBeUndefined();
    expect(s.consulting.stats.sticky).toBe(0);

    const o = rank3(6);
    commissionConsulting(o, 'mckonsult');
    o.consulting.meter = 0.98;
    applyOffline(o, 3_600);
    expect(o.consulting.stats.affairs).toBe(0);
  });

  it('Verträge überdauern Jahreswechsel (Berater:innen bleiben immer)', () => {
    const s = rank3();
    commissionConsulting(s, 'pruef');
    s.elapsedInYear = 12 * BALANCE.monthSeconds - 0.2;
    advance(s, 1);
    expect(s.yearEnd).not.toBeNull();
    startNextYear(s);
    expect(runningEngagement(s, 'pruef')).toBeDefined();
  });
});

describe('Beratung: Spielstand', () => {
  it('übersteht Speichern und Laden vollständig', () => {
    const s = rank3();
    commissionConsulting(s, 'mckonsult', 'freihaendig');
    commissionConsulting(s, 'folie');
    tick(s, 130);
    cancelFollowUp(s, only(s, 'mckonsult').uid);
    s.consulting.boost = { factor: 1.1, until: s.playTime + 10 };
    s.consulting.uses = { year: s.year, reset: 2, backdate: 1 };
    s.consulting.notice = { year: s.year, month: 4, ended: 2, inquiry: true };
    s.consulting.cooldownUntil = Number.POSITIVE_INFINITY;
    const loaded = deserialize(serialize(s, 0)).state;
    expect(loaded.consulting).toEqual(s.consulting);
  });

  it('lädt alte Spielstände ohne Beratung mit leerem Rahmenvertrag', () => {
    const s = rank3(9);
    const raw = JSON.parse(serialize(s, 0)) as { state: Record<string, unknown> };
    delete raw.state.consulting;
    const loaded = deserialize(JSON.stringify(raw)).state;
    expect(loaded.consulting).toEqual(createInitialState(9).consulting);
  });

  it('verwirft Unsinn: unbekannte Häuser, doppelte Verträge, Zahlen außerhalb des Bereichs', () => {
    const s = rank3();
    const raw = JSON.parse(serialize(s, 0)) as { state: Record<string, unknown> };
    raw.state.consulting = {
      rng: 'x',
      meter: 3,
      engagements: [
        { uid: 4, firm: 'folie', generation: 2, elapsed: 9999, cancelled: true },
        { uid: 5, firm: 'folie', generation: 1 },
        { uid: 6, firm: 'echte-beratung' },
        { uid: 0, firm: 'pruef' },
        'quatsch',
      ],
      nextUid: 1,
      boost: { factor: -3, until: 'bald' },
      uses: { year: -1, reset: 'oft' },
      notice: { year: 1990, month: 40, ended: -2 },
      stats: { commissioned: -1, renewals: 3 },
    };
    const c = deserialize(JSON.stringify(raw)).state.consulting;
    expect(c.meter).toBe(1);
    expect(c.engagements).toHaveLength(1);
    expect(c.engagements[0]).toMatchObject({ uid: 4, firm: 'folie', generation: 2 });
    expect(c.engagements[0]?.elapsed).toBe(CONSULTING_FIRM_BY_ID.folie.seconds);
    expect(c.nextUid).toBe(5);
    expect(c.boost).toEqual({ factor: 1, until: 0 });
    expect(c.uses).toEqual({ year: 0, reset: 0, backdate: 0 });
    expect(c.notice).toEqual({ year: BALANCE.firstYear, month: 11, ended: 0, inquiry: false });
    expect(c.stats.commissioned).toBe(0);
    expect(c.stats.renewals).toBe(3);
    expect(typeof c.rng).toBe('number');
  });

  it('Vermerke zur Berateraffäre bleiben erhalten', () => {
    const s = rank3();
    startConsultingAffair(s);
    const loaded = deserialize(serialize(s, 0)).state;
    expect(loaded.notes.at(-1)).toEqual(s.notes.at(-1));
    expect(loaded.notes.at(-1)?.kind).toBe('berater');
  });
});

describe('Beratung: Dienstanweisung und Controller', () => {
  it('nennt die Werte aus den Konstanten', () => {
    const chapter = HELP_BY_ID.beratung;
    const text = chapter.sections
      .flatMap((sec) => [
        sec.title,
        ...sec.text,
        ...(sec.facts ?? []).map((f) => `${f.label} ${f.value}`),
      ])
      .join('\n');
    for (const f of REGULAR) expect(text).toContain(f.name);
    expect(text).not.toContain('Komet');
    expect(text).toContain(`${formatNumber(CONSULTING.noticeSeconds)} s`);
    expect(text).toContain(`${formatNumber(CONSULTING.resetFiles)} Vorgänge`);
    expect(text).toContain(`−${formatPercent(CONSULTING.resetEffect, 0)}`);
    expect(text).toContain(`+${formatPercent(CONSULTING.affairScandal, 0)}`);
    expect(text).toContain('Golfclub');
    expect(text).toContain('Drehtür');
    expect(HINTS.beratung.chapter).toBe('beratung');
    expect(chapter.live?.(rank3()).length).toBeGreaterThan(3);
  });

  it('Controller: Aktionen über game.run, Umlauf zur Affäre', () => {
    const items = new Map<string, string>();
    const storage: SaveStorage = {
      getItem: (k) => items.get(k) ?? null,
      setItem: (k, v) => void items.set(k, v),
    };
    const game = new GameController({ storage, now: () => 1_000, seed: () => 3 });
    game.state = rank3(3);
    expect(game.run((s) => commissionConsulting(s, 'synergon'))).toBe('ok');
    const uid = only(game.state, 'synergon').uid;
    expect(game.run((s) => cancelFollowUp(s, uid))).toBe('ok');
    game.state.consulting.meter = 0.99;
    game.run((s) => commissionConsulting(s, 'mckonsult'));
    expect(game.state.consulting.notice).not.toBeNull();
    expect(game.run((s) => acknowledgeConsultingAffair(s))).toBe(true);
  });
});

describe('Beratung in der Szene', () => {
  it('Projektraum im ersten Leerstand ab Rang 2, nicht in Rang 1', () => {
    const s = createInitialState(1);
    expect(projectRoom(computeLayout(s.owned, { rank: 1, units: [] }))).toBeNull();
    expect(projectRoom(computeLayout(s.owned, { rank: 2, units: [] }))?.kind).toBe('leerstand');
  });
});

describe('Beratung: Komet (Easter Egg)', () => {
  /** Rang-3-Stand mit Komet in der Gegend. */
  function withKomet(): GameState {
    const s = rank3();
    while (!kometInTown(s)) s.names.seed = (s.names.seed + 1) >>> 0;
    return s;
  }

  it('ist selten: etwa jedes vierte Quartal, abhängig vom Namens-Seed, ohne Spiel-Zufall', () => {
    const s = rank3();
    const rng = s.rng;
    let hits = 0;
    const total = 400;
    for (let i = 0; i < total; i++) {
      s.names.seed = i * 7919;
      if (kometInTown(s)) hits++;
    }
    expect(hits / total).toBeGreaterThan(1 / KOMET.quarterOdds - 0.08);
    expect(hits / total).toBeLessThan(1 / KOMET.quarterOdds + 0.08);
    expect(s.rng).toBe(rng);
  });

  it('steht nur im Portal, wenn Komet in der Gegend ist, und nie im Ausblick', () => {
    const away = rank3();
    expect(availableFirms(away).some((f) => f.id === 'komet')).toBe(false);
    expect(lockedFirms(away).some((f) => f.id === 'komet')).toBe(false);
    expect(canCommissionConsulting(away, 'komet')).toBe('locked');
    const s = withKomet();
    s.rank = 1;
    expect(canCommissionConsulting(s, 'komet')).toBe('locked');
    s.rank = 2;
    expect(availableFirms(s).map((f) => f.id)).toContain('komet');
    expect(canCommissionConsulting(s, 'komet')).toBe('ok');
  });

  it('liefert, geht danach, schickt keine SMS und verleiht den Orden', () => {
    const s = withKomet();
    const rng = s.consulting.rng;
    expect(commissionRisk(s, 'komet', 'freihaendig')).toBe(0);
    expect(commissionConsulting(s, 'komet', 'freihaendig')).toBe('ok');
    expect(isRareFirm('komet')).toBe(true);
    expect(s.consulting.meter).toBe(0);
    expect(cancelFollowUp(s, only(s, 'komet').uid)).toBe('not-possible');
    expect(checkOrders(s)).toContain('komet');
    const files = s.files;
    tick(s, CONSULTING_FIRM_BY_ID.komet.seconds + 1);
    expect(runningEngagement(s, 'komet')).toBeUndefined();
    expect(s.files).toBeGreaterThan(files);
    expect(s.consulting.meter).toBe(0);
    expect(s.consulting.stats.renewals).toBe(0);
    expect(s.consulting.stats.delivered).toBe(1);
    expect(s.consulting.rng).toBe(rng);
  });

  it('übersteht eine Berateraffäre und taucht nie in negativen Meldungen auf', () => {
    const s = withKomet();
    commissionConsulting(s, 'komet');
    commissionConsulting(s, 'mckonsult');
    startConsultingAffair(s);
    expect(runningEngagement(s, 'komet')).toBeDefined();
    expect(runningEngagement(s, 'mckonsult')).toBeUndefined();
    expect(s.consulting.notice?.ended).toBe(1);
    const negative = s.news.filter((n) => /Affäre|Folgeauftrag|gelöscht|Kündigung/.test(n));
    for (const n of negative) expect(n).not.toContain('Komet');
  });

  it('hat ein festes Team mit Sprüchen, die in Sprechblasen und Pixelschrift passen', () => {
    expect(KOMET_TEAM.map((m) => `${m.first} ${m.last}`)).toEqual([
      'Martin Wippe',
      'Waldo Anti-Kanow',
      'Peter Davids',
      'Mario Stüber',
      'Klaus Fromm',
    ]);
    expect(KOMET_TEAM.find((m) => m.last === 'Anti-Kanow')?.signature).toBe(
      'Ich bin sicher nicht vom KGB.',
    );
  });

  it('alte Spielstände ohne Komet-Zähler laden', () => {
    const s = withKomet();
    const raw = JSON.parse(serialize(s, 0)) as {
      state: { consulting: { stats: Record<string, unknown> } };
    };
    delete raw.state.consulting.stats.komet;
    const loaded = deserialize(JSON.stringify(raw)).state;
    expect(loaded.consulting.stats.komet).toBe(0);
  });
});
