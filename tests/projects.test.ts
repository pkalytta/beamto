import { describe, expect, it } from 'vitest';
import { BALANCE, SCANDAL } from '../src/content/balance';
import {
  DELAYS,
  IT_INCIDENTS,
  IT_PHASES,
  PHASE_AUSSCHREIBUNG,
  PHASE_ENTWICKLUNG,
  PHASE_PILOT,
  PROJECT_BALANCE,
  PROJECT_BY_ID,
  PROJECTS,
  VENDOR_BY_ID,
  VENDORS,
} from '../src/content/projects';
import { checkOrders } from '../src/core/achievements';
import { promote } from '../src/core/career';
import { burnRate, capacityRate, savingsRate, visibleRate } from '../src/core/economy';
import {
  fixIncident,
  incidentCandidates,
  incidentFixCost,
  startIncident,
  tickIncidents,
} from '../src/core/itIncidents';
import { attachUnit } from '../src/core/org';
import {
  categoryFactor,
  itBaseRate,
  legacyBaseRate,
  phaseDuration,
  projectsBaseRate,
} from '../src/core/projectRates';
import {
  abortProject,
  availableProjects,
  canCommission,
  changeRequestFiles,
  chooseVendor,
  commissionCost,
  commissionProject,
  delayCost,
  delayProject,
  fileChangeRequest,
  findProject,
  lockedProjects,
  phaseProgress,
  pilotSecondsLeft,
  tickProjects,
} from '../src/core/projects';
import { sanitizeProjects, type BauProject, type ItProject } from '../src/core/projectState';
import { deserialize, serialize } from '../src/core/save';
import { advance, closeYear } from '../src/core/simulation';
import { createInitialState, type GameState } from '../src/core/state';
import { HELP_BY_ID, HINTS } from '../src/content/help';
import { formatMoney, formatPercent } from '../src/core/format';
import {
  activeRows,
  catalogRows,
  legacyRows,
  lockedRows,
  phaseCells,
  projectRecords,
  totalMaintenance,
  vendorStats,
} from '../src/ui/projectPortalModel';
import { quietState } from './helpers';

/** Ruhiger Spielstand mit viel Geld und Vorgängen, ohne IT-Vorfälle. */
function richState(rank = 1): GameState {
  const s = quietState(7);
  s.rank = rank;
  s.budget = 1e9;
  s.cash = 1e9;
  s.files = 1e6;
  s.projects.incidentCooldownUntil = Number.POSITIVE_INFINITY;
  return s;
}

function it1(s: GameState): ItProject {
  const p = s.projects.active[0];
  if (!p || p.type !== 'it') throw new Error('kein IT-Projekt');
  return p;
}

function bau1(s: GameState): BauProject {
  const p = s.projects.active[0];
  if (!p || p.type !== 'bau') throw new Error('kein Bauprojekt');
  return p;
}

/** Schreitet in Ein-Sekunden-Schritten nur die Projekte fort (ohne Kalender). */
function tick(s: GameState, seconds: number): void {
  for (let t = 0; t < seconds; t++) {
    s.playTime += 1;
    tickProjects(s, 1);
  }
}

/** Bringt ein IT-Projekt mit Anbieter bis in den Pilotbetrieb. */
function toPilot(s: GameState, vendor: (typeof VENDORS)[number]['id'] = 'agile'): ItProject {
  const p = it1(s);
  while (p.phase < PHASE_AUSSCHREIBUNG) tick(s, 1);
  expect(chooseVendor(s, p.uid, vendor)).toBe('ok');
  while (p.phase < PHASE_PILOT) tick(s, 1);
  return p;
}

describe('Projektkatalog', () => {
  it('hat eindeutige Projekte und Anbieter, alle erfunden und vollständig', () => {
    const ids = PROJECTS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(VENDORS).toHaveLength(5);
    for (const p of PROJECTS) {
      expect(p.cost).toBeGreaterThan(0);
      expect(p.rate).toBeGreaterThan(0);
      expect(p.tempo).toBeGreaterThan(0);
    }
    // Der Tiefbahnhof ist verfremdet.
    expect(PROJECTS.some((p) => p.name.includes('Stuttgart'))).toBe(false);
  });

  it('bietet in Rang 1 drei IT-Projekte, ab Rang 2 auch Bau, höhere Ränge gesperrt', () => {
    const s1 = createInitialState(1);
    expect(availableProjects(s1).map((p) => p.id)).toEqual(['passwort', 'excel', 'drucker']);
    expect(lockedProjects(s1).length).toBeGreaterThan(0);
    const s2 = createInitialState(1);
    s2.rank = 2;
    const r2 = availableProjects(s2);
    expect(r2.filter((p) => p.type === 'it')).toHaveLength(6);
    expect(r2.filter((p) => p.type === 'bau')).toHaveLength(3);
    expect(canCommission(richState(1), 'fahrrad')).toBe('locked');
    expect(canCommission(richState(2), 'aktex')).toBe('locked');
  });
});

describe('Projekte beauftragen', () => {
  it('kostet € (Abfluss) und Vorgänge, jedes Projekt läuft nur einmal', () => {
    const s = quietState(1);
    s.files = 100;
    const cost = PROJECT_BY_ID.passwort.cost;
    expect(commissionProject(s, 'passwort')).toBe('ok');
    expect(s.cash).toBe(BALANCE.startBudget - cost);
    expect(s.spentThisYear).toBe(cost);
    expect(s.files).toBe(100 - PROJECT_BY_ID.passwort.files);
    expect(canCommission(s, 'passwort')).toBe('running');
    expect(it1(s).phase).toBe(0);
  });

  it('scheitert an Geld oder Vorgängen', () => {
    const s = quietState(1);
    expect(canCommission(s, 'passwort')).toBe('not-enough-files');
    s.files = 1e6;
    s.cash = 10;
    expect(commissionProject(s, 'passwort')).toBe('too-expensive');
    expect(s.projects.active).toHaveLength(0);
  });

  it('macht Nachfolgeprojekte teurer', () => {
    const s = richState();
    const first = commissionCost(s, 'passwort');
    commissionProject(s, 'passwort');
    abortProject(s, it1(s).uid);
    expect(commissionCost(s, 'passwort')).toBe(Math.ceil(first * PROJECT_BALANCE.repeatCostGrowth));
  });

  it('„Schwager im Bauamt“ macht Bauprojekte billiger', () => {
    const s = richState(2);
    const before = commissionCost(s, 'fahrrad');
    s.network.schwager = true;
    expect(commissionCost(s, 'fahrrad')).toBe(Math.ceil(before * 0.8));
    expect(commissionCost(s, 'opendata')).toBe(PROJECT_BY_ID.opendata.cost);
  });
});

describe('IT-Projekte: Phasen im V-Modell XXL', () => {
  it('durchlaufen Bedarfsanalyse, Lastenheft und Ausschreibung mit steigender Rate', () => {
    const s = richState();
    commissionProject(s, 'excel');
    const p = it1(s);
    const r0 = itBaseRate(p);
    expect(r0).toBeCloseTo(PROJECT_BY_ID.excel.rate * IT_PHASES[0]!.rateShare);
    tick(s, Math.ceil(phaseDuration(p, 0)));
    expect(p.phase).toBe(1);
    expect(itBaseRate(p)).toBeGreaterThan(r0);
    tick(s, Math.ceil(phaseDuration(p, 1)));
    expect(p.phase).toBe(PHASE_AUSSCHREIBUNG);
  });

  it('warten am Ende der Ausschreibung auf den Zuschlag, dann vergibt die Stelle nach Aktenlage', () => {
    const s = richState();
    commissionProject(s, 'passwort');
    const p = it1(s);
    while (p.phase < PHASE_AUSSCHREIBUNG) tick(s, 1);
    tick(s, Math.ceil(phaseDuration(p)) + 1);
    expect(p.phase).toBe(PHASE_AUSSCHREIBUNG);
    expect(p.vendor).toBeNull();
    tick(s, PROJECT_BALANCE.vendorDeadlineSeconds);
    expect(p.vendor).toBe(PROJECT_BALANCE.defaultVendor);
    expect(p.phase).toBe(PHASE_ENTWICKLUNG);
  });

  it('beginnen mit externem Anbieter erst nach der Angebotsfrist', () => {
    const s = richState();
    commissionProject(s, 'passwort');
    const p = it1(s);
    while (p.phase < PHASE_AUSSCHREIBUNG) tick(s, 1);
    expect(chooseVendor(s, p.uid, 'grossrechner')).toBe('ok');
    expect(p.phase).toBe(PHASE_AUSSCHREIBUNG);
    expect(chooseVendor(s, p.uid, 'agile')).toBe('not-possible');
    tick(s, Math.ceil(phaseDuration(p)));
    expect(p.phase).toBe(PHASE_ENTWICKLUNG);
  });

  it('inhouse: keine Ausschreibung, aber Warteschlange mit kleiner Rate', () => {
    const s = richState();
    commissionProject(s, 'passwort');
    const p = it1(s);
    while (p.phase < PHASE_AUSSCHREIBUNG) tick(s, 1);
    chooseVendor(s, p.uid, 'itdb');
    expect(p.phase).toBe(PHASE_ENTWICKLUNG);
    expect(p.queue).toBe(PROJECT_BALANCE.inhouseQueueSeconds);
    expect(itBaseRate(p)).toBeCloseTo(
      PROJECT_BY_ID.passwort.rate * PROJECT_BALANCE.inhouseQueueRate,
    );
    tick(s, PROJECT_BALANCE.inhouseQueueSeconds);
    expect(p.queue).toBe(0);
    expect(p.elapsed).toBe(0);
    tick(s, 1);
    expect(p.elapsed).toBe(1);
  });

  it('Anbieter verändern Dauer und Rate', () => {
    const base = PROJECT_BY_ID.passwort.rate * IT_PHASES[PHASE_ENTWICKLUNG]!.rateShare;
    for (const v of VENDORS) {
      if (v.inhouse) continue;
      const s = richState();
      commissionProject(s, 'passwort');
      const p = it1(s);
      while (p.phase < PHASE_AUSSCHREIBUNG) tick(s, 1);
      chooseVendor(s, p.uid, v.id);
      while (p.phase < PHASE_ENTWICKLUNG) tick(s, 1);
      expect(itBaseRate(p), v.id).toBeCloseTo(base * v.rate);
      expect(phaseDuration(p), v.id).toBeCloseTo(
        IT_PHASES[PHASE_ENTWICKLUNG]!.seconds * PROJECT_BY_ID.passwort.tempo * v.tempo,
      );
    }
  });
});

describe('IT-Projekte: ewiger Pilot und Go-Live', () => {
  it('Change Request setzt den Countdown zurück, erhöht Rate und Skandal', () => {
    const s = richState();
    commissionProject(s, 'passwort');
    const p = toPilot(s, 'lizenzhaus');
    tick(s, 10);
    const left = pilotSecondsLeft(p);
    expect(left).toBeCloseTo(phaseDuration(p) - 10);
    const rate = itBaseRate(p);
    const files = s.files;
    const cost = changeRequestFiles(p);
    expect(fileChangeRequest(s, p.uid)).toBe('ok');
    expect(s.files).toBe(files - cost);
    expect(pilotSecondsLeft(p)).toBeCloseTo(phaseDuration(p));
    expect(itBaseRate(p)).toBeCloseTo(rate * (1 + PROJECT_BALANCE.changeRequestRate));
    expect(s.scandal).toBeCloseTo(PROJECT_BALANCE.changeRequestScandal);
    expect(changeRequestFiles(p)).toBeGreaterThan(cost);
  });

  it('Agile Bürokratie halbiert die Vorgänge für Change Requests', () => {
    const a = richState();
    commissionProject(a, 'passwort');
    const pa = toPilot(a, 'agile');
    const b = richState();
    commissionProject(b, 'passwort');
    const pb = toPilot(b, 'grossrechner');
    expect(changeRequestFiles(pa)).toBe(Math.ceil(PROJECT_BALANCE.changeRequestFiles * 0.5));
    expect(changeRequestFiles(pb)).toBe(PROJECT_BALANCE.changeRequestFiles);
  });

  it('Change Requests gibt es nur im Pilotbetrieb', () => {
    const s = richState();
    commissionProject(s, 'passwort');
    expect(fileChangeRequest(s, it1(s).uid)).toBe('not-possible');
  });

  it('Go-Live beendet die Rate, kostet die Feier und hinterlässt ein Altsystem', () => {
    const s = richState();
    commissionProject(s, 'excel');
    const p = toPilot(s, 'lizenzhaus');
    const spent = s.spentThisYear;
    tick(s, Math.ceil(pilotSecondsLeft(p)) + 1);
    expect(s.projects.active).toHaveLength(0);
    expect(s.projects.legacy).toHaveLength(1);
    const legacy = s.projects.legacy[0]!;
    expect(legacy.uid).toBe(p.uid);
    expect(legacy.rate).toBeCloseTo(
      PROJECT_BY_ID.excel.rate * PROJECT_BALANCE.legacyShare * VENDOR_BY_ID.lizenzhaus.legacy,
    );
    expect(s.spentThisYear - spent).toBe(
      Math.ceil(PROJECT_BY_ID.excel.cost * PROJECT_BALANCE.goLiveShare),
    );
    expect(s.projects.stats.goLives).toBe(1);
    expect(projectsBaseRate(s)).toBeCloseTo(legacy.rate);
    // Jedes Haushaltsjahr im Keller wird die Wartung teurer (Zinseszins).
    s.year += 3;
    expect(projectsBaseRate(s)).toBeCloseTo(legacy.rate * (1 + PROJECT_BALANCE.legacyGrowth) ** 3);
  });

  it('Abbruch macht ebenfalls ein Altsystem und kostet Skandal', () => {
    const s = richState();
    commissionProject(s, 'passwort');
    expect(abortProject(s, it1(s).uid)).toBe('ok');
    expect(s.projects.legacy[0]?.aborted).toBe(true);
    expect(s.projects.stats.aborted).toBe(1);
    expect(s.scandal).toBeCloseTo(PROJECT_BALANCE.abortScandal);
  });

  it('Behördly kann insolvent gehen: Altsystem ohne Support', () => {
    const s = richState();
    commissionProject(s, 'drucker');
    const p = toPilot(s, 'behoerdly');
    // Bei ewig verlängertem Pilotbetrieb geht das Start-up früher oder später pleite.
    for (let i = 0; i < 20_000 && s.projects.active.length > 0; i++) {
      if (pilotSecondsLeft(p) < 5) fileChangeRequest(s, p.uid);
      tick(s, 1);
    }
    expect(s.projects.stats.insolvencies).toBe(1);
    const legacy = s.projects.legacy[0]!;
    expect(legacy.orphaned).toBe(true);
    expect(legacy.rate).toBeCloseTo(
      PROJECT_BY_ID.drucker.rate * PROJECT_BALANCE.legacyShare * PROJECT_BALANCE.orphanMaintenance,
    );
  });

  it('andere Anbieter gehen nie pleite', () => {
    const s = richState();
    commissionProject(s, 'drucker');
    const p = toPilot(s, 'agile');
    for (let i = 0; i < 3_000; i++) {
      if (pilotSecondsLeft(p) < 5) fileChangeRequest(s, p.uid);
      tick(s, 1);
    }
    expect(s.projects.active).toHaveLength(1);
    expect(s.projects.stats.maxChangeRequests).toBeGreaterThan(12);
  });
});

describe('Bau-Großprojekte', () => {
  it('wachsen von selbst, jeder Bauabschnitt erhöht die Rate', () => {
    const s = richState(2);
    commissionProject(s, 'fahrrad');
    const p = bau1(s);
    const r0 = projectsBaseRate(s);
    tick(s, Math.ceil(PROJECT_BY_ID.fahrrad.tempo / 2) + 2);
    expect(p.progress).toBeGreaterThan(0.45);
    expect(projectsBaseRate(s)).toBeCloseTo(r0 * (1 + 2 * PROJECT_BALANCE.sectionRate));
  });

  it('Verzögerung setzt den Fortschritt zurück, erhöht Rate und Skandal', () => {
    const s = richState(2);
    commissionProject(s, 'tiefbahnhof');
    const p = bau1(s);
    tick(s, 300);
    const progress = p.progress;
    const plan = DELAYS.find((d) => d.id === 'planaenderung')!;
    const cost = delayCost(p, 'planaenderung');
    const files = s.files;
    expect(delayProject(s, p.uid, 'planaenderung')).toBe('ok');
    expect(p.progress).toBeCloseTo(progress - plan.setback);
    expect(p.rateBonus).toBeCloseTo(plan.rate);
    expect(s.files).toBe(files - cost.files);
    expect(s.scandal).toBeCloseTo(plan.scandal);
    expect(delayCost(p, 'planaenderung').files).toBeGreaterThan(cost.files);

    const spent = s.spentThisYear;
    expect(delayProject(s, p.uid, 'nachtrag')).toBe('ok');
    expect(s.spentThisYear - spent).toBe(delayCost(p, 'nachtrag').euros);
    expect(delayProject(s, p.uid, 'brandschutz')).toBe('ok');
    expect(p.progress).toBe(0);
    expect(s.projects.stats.delays).toBe(3);
  });

  it('Fertigstellung: Rate endet, Einweihungsfeier und Ehrennadel', () => {
    const s = richState(2);
    commissionProject(s, 'fahrrad');
    const spent = s.spentThisYear;
    tick(s, PROJECT_BY_ID.fahrrad.tempo + 1);
    expect(s.projects.active).toHaveLength(0);
    expect(s.projects.legacy).toHaveLength(0);
    expect(s.projects.stats.inaugurated).toBe(1);
    expect(s.spentThisYear - spent).toBe(
      Math.ceil(PROJECT_BY_ID.fahrrad.cost * PROJECT_BALANCE.inaugurationShare),
    );
    expect(checkOrders(s)).toContain('einweihung');
  });

  it('ohne Vorgänge keine Verzögerung', () => {
    const s = richState(2);
    commissionProject(s, 'fahrrad');
    s.files = 0;
    expect(delayProject(s, bau1(s).uid, 'brandschutz')).toBe('not-enough-files');
  });
});

describe('Projekte im Haushalt', () => {
  it('zählen zur Verbrennung und zur Grundrate der Bedarfsanmeldung', () => {
    const s = richState();
    const before = burnRate(s);
    const cap = capacityRate(s);
    commissionProject(s, 'excel');
    expect(burnRate(s)).toBeCloseTo(before + projectsBaseRate(s));
    expect(capacityRate(s)).toBeCloseTo(cap + projectsBaseRate(s));
    expect(visibleRate(s)).toBeGreaterThan(0);
  });

  it('werden über die Kasse bezahlt', () => {
    const s = quietState(3);
    s.files = 1e4;
    commissionProject(s, 'passwort');
    const cash = s.cash;
    advance(s, 10);
    expect(cash - s.cash).toBeCloseTo(projectsBaseRate(s) * 10, 5);
  });

  it('Zuständigkeit „IT & Digitalisierung“ stärkt IT-Projekte und Altsysteme', () => {
    const s = richState(2);
    commissionProject(s, 'opendata');
    const r = projectsBaseRate(s);
    attachUnit(s, 'it');
    expect(categoryFactor(s, 'it')).toBeGreaterThan(1);
    expect(projectsBaseRate(s)).toBeCloseTo(r * categoryFactor(s, 'it'));
    expect(categoryFactor(s, 'bau')).toBe(1);
  });

  it('Altsysteme gehen in die Bedarfsanmeldung ein, auch mit IT-Vorfall', () => {
    const s = richState();
    commissionProject(s, 'passwort');
    abortProject(s, it1(s).uid);
    const cap = capacityRate(s);
    startIncident(s, s.projects.legacy[0]!.uid);
    expect(legacyBaseRate(s)).toBe(0);
    expect(capacityRate(s)).toBeCloseTo(cap);
  });
});

describe('IT-Vorfälle', () => {
  it('werden ohne IT nie gewürfelt und verändern den Zufall nicht', () => {
    const s = quietState(9);
    s.playTime = 1_000;
    const rng = s.rng;
    tickIncidents(s, 100, false);
    expect(s.rng).toBe(rng);
    expect(s.projects.incident).toBeNull();
  });

  it('kommen mit Altsystemen häufiger', () => {
    const s = richState();
    commissionProject(s, 'passwort');
    const one = incidentCandidates(s).reduce((a, c) => a + c.weight, 0);
    abortProject(s, it1(s).uid);
    commissionProject(s, 'excel');
    const two = incidentCandidates(s).reduce((a, c) => a + c.weight, 0);
    expect(two).toBeCloseTo(one + 0.5 * IT_INCIDENTS.legacyWeight * 2);
  });

  it('stoppen das Projekt, sparen Geld und werden mit Vorgängen oder Geld behoben', () => {
    const s = quietState(4);
    s.files = 1e4;
    s.projects.incidentCooldownUntil = Number.POSITIVE_INFINITY;
    commissionProject(s, 'excel');
    const p = it1(s);
    const rate = projectsBaseRate(s);
    startIncident(s, p.uid);
    expect(projectsBaseRate(s)).toBe(0);
    expect(savingsRate(s)).toBeCloseTo(rate * IT_INCIDENTS.savingsShare);
    const elapsed = p.elapsed;
    tick(s, 5);
    expect(p.elapsed).toBe(elapsed);

    const spent = s.spentThisYear;
    const cost = incidentFixCost(s);
    expect(fixIncident(s, 'euros')).toBe('ok');
    expect(s.spentThisYear - spent).toBe(cost.euros);
    expect(s.projects.incident).toBeNull();

    startIncident(s, p.uid);
    const files = s.files;
    expect(fixIncident(s, 'files')).toBe('ok');
    expect(s.files).toBe(files - IT_INCIDENTS.fixFiles);
  });

  it('erledigen sich nach SLA von selbst', () => {
    const s = richState();
    commissionProject(s, 'passwort');
    startIncident(s, it1(s).uid);
    tick(s, IT_INCIDENTS.autoFixSeconds + 1);
    expect(s.projects.incident).toBeNull();
  });

  it('treten im Spiel tatsächlich auf (deterministisch je Seed)', () => {
    const run = (seed: number) => {
      const s = quietState(seed);
      s.files = 1e5;
      s.cash = s.budget = 1e7;
      commissionProject(s, 'passwort');
      for (let i = 0; i < 600; i++) advance(s, 1);
      return s.projects.stats.incidents;
    };
    expect(run(11)).toBe(run(11));
    expect(run(11) + run(12) + run(13)).toBeGreaterThan(0);
  });
});

describe('Erblast: Projekte überdauern Jahr und Beförderung', () => {
  it('laufen nach dem Jahreswechsel und nach der Beförderung weiter', () => {
    const s = richState();
    commissionProject(s, 'drucker');
    commissionProject(s, 'passwort');
    abortProject(s, s.projects.active[1]!.uid);
    s.rankSpent = 2e6;
    s.elapsedInYear = 12 * 60 - 1;
    advance(s, 1);
    expect(s.yearEnd).not.toBeNull();
    expect(promote(s)).not.toBeNull();
    expect(s.rank).toBe(2);
    expect(s.projects.active).toHaveLength(1);
    expect(s.projects.legacy).toHaveLength(1);
    expect(burnRate(s)).toBeGreaterThan(0);
  });

  it('Jahresabschluss rechnet die Grundrate mit Projekten', () => {
    const s = richState();
    commissionProject(s, 'excel');
    const report = closeYear(s);
    expect(report.capacity).toBeCloseTo(projectsBaseRate(s));
  });
});

describe('Projekte im Spielstand', () => {
  it('übersteht Speichern und Laden', () => {
    const s = richState(2);
    commissionProject(s, 'excel');
    commissionProject(s, 'fahrrad');
    commissionProject(s, 'passwort');
    abortProject(s, s.projects.active[2]!.uid);
    tick(s, 50);
    startIncident(s, s.projects.legacy[0]!.uid);
    const loaded = deserialize(serialize(s, 0)).state;
    expect(loaded.projects).toEqual(s.projects);
  });

  it('alte Spielstände ohne Projekte laden mit leerem Keller', () => {
    const s = createInitialState(5);
    const raw = JSON.parse(serialize(s, 0)) as { state: Record<string, unknown> };
    delete raw.state.projects;
    const loaded = deserialize(JSON.stringify(raw)).state;
    expect(loaded.projects.active).toEqual([]);
    expect(loaded.projects.legacy).toEqual([]);
    expect(loaded.projects.nextUid).toBe(1);
  });

  it('verwirft Unsinn und repariert Nummern', () => {
    const p = sanitizeProjects({
      active: [
        { uid: 3, def: 'passwort', phase: 99, elapsed: -5, vendor: 'gibtsnicht' },
        { uid: 3, def: 'excel' },
        { uid: 4, def: 'passwort' },
        { uid: 5, def: 'unbekannt' },
        'quatsch',
      ],
      legacy: [{ uid: 9, def: 'excel', rate: 2, orphaned: true }],
      incident: { target: 42, variant: 1, until: 10 },
      nextUid: 2,
      commissioned: { passwort: 2, nix: 4 },
      stats: { goLives: 'viele' },
    });
    expect(p.active).toHaveLength(1);
    const a = p.active[0] as ItProject;
    expect(a.phase).toBe(IT_PHASES.length - 1);
    expect(a.elapsed).toBe(0);
    expect(a.vendor).toBeNull();
    expect(p.legacy[0]?.orphaned).toBe(true);
    expect(p.incident).toBeNull();
    expect(p.nextUid).toBe(10);
    expect(p.commissioned).toEqual({ passwort: 2 });
    expect(p.stats.goLives).toBe(0);
  });
});

describe('Verdienstorden der Projekte', () => {
  it('„Ewiger Pilot“ und „Keller voller Altlasten“', () => {
    const s = richState();
    s.projects.stats.maxChangeRequests = 12;
    for (let i = 0; i < 10; i++) {
      s.projects.legacy.push({
        uid: 100 + i,
        def: 'passwort',
        vendor: null,
        since: s.year,
        aborted: false,
        orphaned: false,
        rate: 1,
      });
    }
    const orders = checkOrders(s);
    expect(orders).toContain('ewigerpilot');
    expect(orders).toContain('keller');
  });
});

describe('Skandal durch Projekte', () => {
  it('Baustellen sind sichtbarer als Altsysteme', () => {
    const a = richState(2);
    const visible0 = visibleRate(a);
    const burn0 = burnRate(a);
    commissionProject(a, 'fahrrad');
    const bau = (visibleRate(a) - visible0) / (burnRate(a) - burn0);
    expect(bau).toBeCloseTo(SCANDAL.visibilityWeight[PROJECT_BALANCE.visibility.bau]);
    const b = richState();
    commissionProject(b, 'passwort');
    abortProject(b, it1(b).uid);
    expect(visibleRate(b) / burnRate(b)).toBeCloseTo(
      SCANDAL.visibilityWeight[PROJECT_BALANCE.visibility.legacy],
    );
    expect(findProject(a, bau1(a).uid)).toBeDefined();
  });
});

// --- Dienstanweisung und Anzeige-Modell -------------------------------------------------

describe('Projekte: Dienstanweisung und PROJEKT-PORTAL', () => {
  const chapterText = (id: 'itprojekte' | 'bauprojekte'): string =>
    HELP_BY_ID[id].sections
      .flatMap((s) => [...s.text, ...(s.facts ?? []).flatMap((f) => [f.label, f.value])])
      .join('\n');

  it('Kapitel nennen die Zahlen aus den Konstanten', () => {
    const it = chapterText('itprojekte');
    expect(it).toContain(formatMoney(PROJECT_BY_ID.passwort.cost));
    expect(it).toContain(`${PROJECT_BALANCE.vendorDeadlineSeconds}\u00a0s`);
    expect(it).toContain(`+${formatPercent(PROJECT_BALANCE.changeRequestRate, 0)}`);
    for (const v of VENDORS) expect(it).toContain(v.name);
    const bau = chapterText('bauprojekte');
    for (const d of DELAYS) expect(bau).toContain(d.name);
    expect(bau).toContain(formatPercent(PROJECT_BALANCE.inaugurationShare, 0));
    expect(HELP_BY_ID.bauprojekte.fromRank).toBe(2);
    expect(HINTS.projekte.chapter).toBe('itprojekte');
    expect(HINTS.projekte.text).toContain(
      `+${formatPercent(PROJECT_BALANCE.changeRequestScandal, 0)}`,
    );
  });

  it('Katalog: Gründe für gesperrte Knöpfe, gesperrte Projekte der höheren Ränge', () => {
    const s = richState(1);
    const rows = catalogRows(s);
    expect(rows.map((r) => r.def.id)).toEqual(
      PROJECTS.filter((p) => p.minRank <= 1).map((p) => p.id),
    );
    expect(rows.every((r) => r.reason === null)).toBe(true);
    commissionProject(s, 'passwort');
    s.cash = 0;
    const after = catalogRows(s);
    expect(after.find((r) => r.def.id === 'passwort')?.reason).toBe('läuft bereits');
    expect(after.find((r) => r.def.id === 'excel')?.reason).toBe('Kasse reicht nicht');
    expect(lockedRows(s).every((d) => d.minRank > 1)).toBe(true);
    expect(lockedRows(s).some((d) => d.type === 'bau')).toBe(true);
  });

  it('Laufende Projekte: Zeitstrahl, Countdown, Anbieter und Keller-Wartung', () => {
    const s = richState(2);
    commissionProject(s, 'passwort');
    commissionProject(s, 'fahrrad');
    const p = it1(s);
    p.phase = PHASE_PILOT;
    p.elapsed = 30;
    p.vendor = 'agile';
    const [itRow, bauRow] = activeRows(s);
    expect(itRow?.pilot).toBe(true);
    expect(itRow?.secondsLeft).toBe(Math.ceil(pilotSecondsLeft(p)));
    expect(phaseCells(p).map((c) => c.fill)).toEqual([1, 1, 1, 1, phaseProgress(p)]);
    expect(bauRow?.p.type).toBe('bau');
    expect(totalMaintenance(s)).toBe(0);
    abortProject(s, p.uid);
    expect(legacyRows(s)[0]?.state).toBe('abgebrochen, läuft trotzdem');
    expect(totalMaintenance(s)).toBeGreaterThan(0);
  });

  it('Anbieter-Karten leiten ihre Kennzahlen aus den Feldern ab', () => {
    for (const v of VENDORS) {
      const stats = vendorStats(v);
      expect(stats.find((x) => x.label === 'Rate ab Entwicklung')?.value).toBe(
        `×${String(v.rate).replace('.', ',')}`,
      );
    }
    const lizenz = vendorStats(VENDOR_BY_ID.lizenzhaus);
    expect(lizenz.find((x) => x.label === 'Rate ab Entwicklung')?.good).toBe(true);
    expect(vendorStats(VENDOR_BY_ID.agile).find((x) => x.label === 'IT-Vorfälle')?.good).toBe(
      false,
    );
  });

  it('Personalakte: Rekorde zu Projekten', () => {
    const s = richState(1);
    s.projects.stats.goLives = 4;
    s.projects.stats.maxChangeRequests = 7;
    s.projects.stats.changeRequests = 12;
    const rows = Object.fromEntries(projectRecords(s).map(([label, [value]]) => [label, value]));
    expect(rows['IT-Projekte live gegangen']).toBe('4');
    expect(rows['Change Requests (Rekord je Projekt)']).toBe('12 (7)');
  });
});
