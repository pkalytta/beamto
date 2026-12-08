import { CHANNEL_BY_ID } from '../src/content/channels';
import { describe, expect, it } from 'vitest';
import {
  ACCIDENT,
  AUDIT,
  BALANCE,
  COUNTERMEASURES,
  GRANT,
  SCANDAL,
  SPECIAL_FUNDS,
  YEAR_SECONDS,
} from '../src/content/balance';
import { burnRate, globalMultiplier, savingsRate, scandalLevel } from '../src/core/economy';
import {
  answerAudit,
  claimGrant,
  counterReportCost,
  counterReportRisk,
  fixAccident,
  requestSpecialFunds,
  specialFundsAvailable,
  startAccident,
  startAudit,
  tickEvents,
} from '../src/core/events';
import { random } from '../src/core/rng';
import {
  addScandal,
  claimMemoryGap,
  commissionReport,
  foundWorkingGroup,
  reportCost,
} from '../src/core/scandal';
import { advanceTicks, clickBurn, startNextYear } from '../src/core/simulation';
import { createInitialState } from '../src/core/state';
import { quietState } from './helpers';

const OFEN = CHANNEL_BY_ID.kanonenofen.ratePerUnit;
describe('Zufall', () => {
  it('ist mit gleichem Seed reproduzierbar', () => {
    const a = { rng: 42 };
    const b = { rng: 42 };
    const xs = Array.from({ length: 5 }, () => random(a));
    expect(Array.from({ length: 5 }, () => random(b))).toEqual(xs);
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
  });
});

describe('Skandal-Meter', () => {
  it('steigt durch sichtbare Verbrennung und Klicks', () => {
    const s = quietState();
    s.owned.papierkorb = 20; // 40 €/s, Sichtbarkeit hoch
    advanceTicks(s, 10);
    expect(s.scandal).toBeGreaterThan(0);

    const t = quietState();
    clickBurn(t);
    expect(t.scandal).toBeGreaterThan(0);
  });

  it('steigt bei unauffälligen Kanälen kaum und klingt ab', () => {
    const s = quietState();
    s.scandal = 0.5;
    s.owned.dienstreise = 1; // 30 €/s, Sichtbarkeit niedrig
    advanceTicks(s, 10);
    expect(s.scandal).toBeLessThan(0.5);
  });

  it('dämpft die Kanäle je Pressestufe', () => {
    const s = quietState();
    s.owned.kanonenofen = 1;
    expect(scandalLevel(s)).toBe(0);
    s.scandal = 0.35;
    expect(scandalLevel(s)).toBe(1);
    expect(burnRate(s)).toBeCloseTo(OFEN * SCANDAL.levelMultipliers[1]);
    s.scandal = 0.7;
    expect(scandalLevel(s)).toBe(2);
    expect(burnRate(s)).toBeCloseTo(OFEN * SCANDAL.levelMultipliers[2]);
  });

  it('löst bei 100 % den Untersuchungsausschuss aus und setzt danach auf 50 %', () => {
    const s = quietState();
    s.owned.kanonenofen = 1;
    addScandal(s, 1);
    expect(scandalLevel(s)).toBe(3);
    expect(globalMultiplier(s)).toBeCloseTo(SCANDAL.inquiryMultiplier);
    advanceTicks(s, SCANDAL.inquirySeconds + 1);
    expect(s.inquiry).toBeNull();
    expect(s.scandal).toBeLessThanOrEqual(SCANDAL.afterInquiry);
  });

  it('verkürzt den U-Ausschuss per Erinnerungslücke (einmal)', () => {
    const s = quietState();
    s.files = 100;
    addScandal(s, 1);
    const until = s.inquiry!.until;
    expect(claimMemoryGap(s)).toBe('ok');
    expect(s.inquiry!.until).toBeCloseTo(until / 2);
    expect(s.files).toBe(100 - SCANDAL.memoryGapFiles);
    expect(claimMemoryGap(s)).toBe('not-possible');
  });

  it('senkt den Skandal per Gutachten, das als Abfluss zählt und teurer wird', () => {
    const s = quietState();
    s.scandal = 0.5;
    const cost = reportCost(s);
    expect(commissionReport(s)).toBe('ok');
    expect(s.scandal).toBeCloseTo(0.5 - COUNTERMEASURES.reportEffect);
    expect(s.spentThisYear).toBe(cost);
    expect(reportCost(s)).toBeGreaterThan(cost);
  });

  it('friert den Anstieg per Arbeitskreis ein', () => {
    const s = quietState();
    s.files = 100;
    s.owned.papierkorb = 50;
    expect(foundWorkingGroup(s)).toBe('ok');
    advanceTicks(s, 10);
    expect(s.scandal).toBe(0);
  });
});

describe('Rechnungshof', () => {
  it('erteilt bei Fristablauf eine Rüge, die Skandal und nächsten Ansatz trifft', () => {
    const s = quietState();
    s.owned.lizenzen = 1;
    startAudit(s, 'lizenzen');
    advanceTicks(s, AUDIT.deadlineSeconds + 1);
    expect(s.audit).toBeNull();
    expect(s.reprimandsThisYear).toBe(1);
    expect(s.scandal).toBeGreaterThan(0);
    advanceTicks(s, 120); // Kasse leer
    s.owned.lizenzen = 0; // ohne Kanäle greift die Bedarfsanmeldung nicht
    advanceTicks(s, YEAR_SECONDS);
    expect(s.yearEnd!.reprimands).toBe(1);
    expect(s.yearEnd!.nextBudget).toBe(
      Math.round(BALANCE.startBudget * BALANCE.budgetGrowth * (1 - AUDIT.reprimandBudgetCut)),
    );
  });

  /** Setzt den Zufall so, dass der nächste Wurf unter (`below`) bzw. über `p` liegt. */
  function rollNext(s: { rng: number }, p: number, below: boolean): void {
    for (let seed = 1; seed < 100_000; seed++) {
      const roll = random({ rng: seed });
      if (below ? roll < p : roll >= p) {
        s.rng = seed;
        return;
      }
    }
    throw new Error('kein passender Seed');
  }

  it('lässt sich per Gegengutachten abwenden (zählt als Abfluss)', () => {
    const s = quietState();
    startAudit(s, 'papierkorb');
    const cost = counterReportCost(s);
    rollNext(s, counterReportRisk(s), false);
    expect(answerAudit(s, 'counter-report')).toBe('ok');
    expect(s.spentThisYear).toBe(cost);
    expect(s.reprimandsThisYear).toBe(0);
  });

  it('Gegengutachten wird mit jedem weiteren im Jahr riskanter', () => {
    const s = quietState();
    expect(counterReportRisk(s)).toBeCloseTo(AUDIT.counterReportRisk);
    s.usesThisYear.counterReport = 2;
    expect(counterReportRisk(s)).toBeCloseTo(
      AUDIT.counterReportRisk + 2 * AUDIT.counterReportRiskStep,
    );
    s.usesThisYear.counterReport = 50;
    expect(counterReportRisk(s)).toBe(AUDIT.counterReportRiskMax);
  });

  it('aufgeflogenes Gefälligkeitsgutachten: Geld weg, zwei Rügen und Skandal', () => {
    const s = quietState();
    startAudit(s, 'papierkorb');
    const cost = counterReportCost(s);
    rollNext(s, counterReportRisk(s), true);
    expect(answerAudit(s, 'counter-report')).toBe('counter-failed');
    expect(s.spentThisYear).toBe(cost);
    expect(s.reprimandsThisYear).toBe(AUDIT.counterReportFailReprimands);
    expect(s.scandal).toBeGreaterThanOrEqual(
      Math.min(
        AUDIT.counterReportFailReprimands * AUDIT.reprimandScandal + AUDIT.counterReportFailScandal,
        1,
      ) - 1e-9,
    );
    expect(s.usesThisYear.counterReport).toBe(1);
    expect(s.audit).toBeNull();
  });

  it('verlangt Vorgänge zum Schreddern und Verschieben', () => {
    const s = quietState();
    startAudit(s, 'papierkorb');
    expect(answerAudit(s, 'shred')).toBe('too-expensive');
    s.files = AUDIT.postponeFiles;
    expect(answerAudit(s, 'postpone')).toBe('ok');
    expect(s.postponedAudit).not.toBeNull();
    // Die verschobene Prüfung kommt wieder
    s.playTime = s.postponedAudit!.at;
    tickEvents(s, 0.1);
    expect(s.audit?.target).toBe('papierkorb');
  });
});

describe('Effizienz-Unfälle', () => {
  it('lassen einen Kanal sparen statt verbrennen', () => {
    const s = quietState();
    s.owned.kanonenofen = 1;
    advanceTicks(s, 10);
    const spent = s.spentThisYear;
    startAccident(s, 'kanonenofen');
    expect(burnRate(s)).toBe(0);
    expect(savingsRate(s)).toBeCloseTo(OFEN * ACCIDENT.savingsShare);
    advanceTicks(s, 5);
    expect(s.spentThisYear).toBeCloseTo(spent - 5 * OFEN * ACCIDENT.savingsShare);
    expect(fixAccident(s)).toBe(true);
    expect(burnRate(s)).toBeCloseTo(OFEN);
  });

  it('erledigen sich nach einer Weile von selbst', () => {
    const s = quietState();
    s.owned.kanonenofen = 1;
    startAccident(s, 'kanonenofen');
    advanceTicks(s, ACCIDENT.autoFixSeconds + 1);
    expect(s.accident).toBeNull();
  });
});

describe('Fördermittelbescheid', () => {
  it('bringt eine Wirkung und verschwindet', () => {
    const effects = new Set<string>();
    for (let seed = 1; seed < 40; seed++) {
      const s = quietState(seed);
      s.grant = { expiresAt: 100 };
      const before = { budget: s.budget, files: s.files };
      const effect = claimGrant(s);
      expect(s.grant).toBeNull();
      effects.add(String(effect));
      if (effect === 'rush') expect(globalMultiplier(s)).toBe(GRANT.rushMultiplier);
      if (effect === 'funds')
        expect(s.budget).toBe(Math.round(before.budget * (1 + GRANT.budgetShare)));
      if (effect === 'files') expect(s.files).toBeGreaterThanOrEqual(GRANT.filesMin);
    }
    expect(effects).toEqual(new Set(['rush', 'funds', 'files']));
  });

  it('verfällt ungeklickt', () => {
    const s = quietState();
    s.grant = { expiresAt: GRANT.visibleSeconds };
    advanceTicks(s, GRANT.visibleSeconds + 1);
    expect(s.grant).toBeNull();
  });
});

describe('Sondermittel', () => {
  it('gibt es erst bei (fast) leerer Kasse', () => {
    const s = quietState();
    s.files = 1_000;
    expect(specialFundsAvailable(s)).toBe(false);
    expect(requestSpecialFunds(s)).toBe('not-available');
  });

  it('stocken Ansatz und Kasse auf, kosten Vorgänge und Skandal', () => {
    const s = quietState();
    s.cash = 0;
    s.files = 100;
    expect(requestSpecialFunds(s)).toBe('ok');
    const amount = BALANCE.startBudget * SPECIAL_FUNDS.budgetShare;
    expect(s.cash).toBe(amount);
    expect(s.budget).toBe(BALANCE.startBudget + amount);
    expect(s.files).toBe(100 - SPECIAL_FUNDS.files);
    expect(s.scandal).toBeCloseTo(SPECIAL_FUNDS.scandal);
  });

  it('lassen den nächsten Ansatz wachsen, wenn sie ausgegeben werden', () => {
    const s = quietState();
    s.owned.lizenzen = 1;
    s.files = 100;
    advanceTicks(s, 120); // Kasse leer
    expect(requestSpecialFunds(s)).toBe('ok');
    advanceTicks(s, 120);
    s.owned.lizenzen = 0; // ohne Kanäle greift die Bedarfsanmeldung nicht
    advanceTicks(s, YEAR_SECONDS);
    const total = BALANCE.startBudget * (1 + SPECIAL_FUNDS.budgetShare);
    expect(s.yearEnd!.nextBudget).toBe(Math.round(total * BALANCE.budgetGrowth));
    startNextYear(s);
    expect(s.usesThisYear.specialFunds).toBe(0);
  });
});

describe('Ereignisse im Spielverlauf', () => {
  it('treten bei laufendem Spiel zufällig auf', () => {
    const s = createInitialState(7);
    s.owned.papierkorb = 5;
    s.owned.kanonenofen = 2;
    let audits = 0;
    let accidents = 0;
    let grants = 0;
    for (let i = 0; i < 5_000; i++) {
      advanceTicks(s, 1);
      if (s.audit) {
        audits++;
        answerAudit(s, 'ignore');
      }
      if (s.accident) {
        accidents++;
        fixAccident(s);
      }
      if (s.grant) {
        grants++;
        claimGrant(s);
      }
      if (s.yearEnd) startNextYear(s);
    }
    expect(audits).toBeGreaterThan(0);
    expect(accidents).toBeGreaterThan(0);
    expect(grants).toBeGreaterThan(0);
  });
});
