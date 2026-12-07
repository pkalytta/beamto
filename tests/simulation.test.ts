import { describe, expect, it } from 'vitest';
import { BALANCE, YEAR_SECONDS } from '../src/content/balance';
import { CHANNEL_BY_ID } from '../src/content/channels';
import {
  advance,
  advanceTicks,
  approveChannel,
  buyChannel,
  clickBurn,
  startNextYear,
} from '../src/core/simulation';
import { createInitialState } from '../src/core/state';
import { quietState } from './helpers';

describe('Simulation', () => {
  it('startet mit dem Startbudget in voller Kasse', () => {
    const s = createInitialState();
    expect(s.year).toBe(BALANCE.firstYear);
    expect(s.cash).toBe(BALANCE.startBudget);
    expect(s.spentThisYear).toBe(0);
  });

  it('verbucht einen Klick als Mittelabfluss', () => {
    const s = createInitialState();
    expect(clickBurn(s)).toBe(BALANCE.clickValue);
    expect(s.cash).toBe(BALANCE.startBudget - BALANCE.clickValue);
    expect(s.spentThisYear).toBe(BALANCE.clickValue);
    expect(s.clicks).toBe(1);
  });

  it('kann nicht mehr verbrennen, als in der Kasse ist', () => {
    const s = createInitialState();
    s.cash = 4;
    expect(clickBurn(s)).toBe(4);
    expect(clickBurn(s)).toBe(0);
    expect(s.cash).toBe(0);
    expect(s.clicks).toBe(1);
  });

  it('zählt den Kaufpreis eines Kanals als Mittelabfluss und kostet Vorgänge', () => {
    const s = createInitialState();
    expect(buyChannel(s, 'papierkorb')).toBe('not-enough-files');
    s.files = 5;
    expect(buyChannel(s, 'papierkorb')).toBe('ok');
    expect(s.owned.papierkorb).toBe(1);
    expect(s.spentThisYear).toBe(50);
    expect(s.cash).toBe(BALANCE.startBudget - 50);
    expect(s.files).toBe(4);
  });

  it('lehnt Käufe ab, die die Kasse übersteigen', () => {
    const s = createInitialState();
    s.cash = 10;
    expect(buyChannel(s, 'papierkorb')).toBe('too-expensive');
    expect(s.owned.papierkorb).toBe(0);
  });

  it('verlangt eine Genehmigung in Vorgängen', () => {
    const s = createInitialState();
    s.cash = 1e9;
    expect(buyChannel(s, 'gutachten')).toBe('not-approved');
    expect(approveChannel(s, 'gutachten')).toBe('not-enough-files');
    s.files = 60;
    expect(approveChannel(s, 'gutachten')).toBe('ok');
    expect(s.files).toBe(10);
    s.files = 1_000;
    expect(buyChannel(s, 'gutachten')).toBe('ok');
    expect(approveChannel(s, 'papierkorb')).toBe('not-needed');
  });

  it('verbrennt im Takt und erzeugt Vorgänge', () => {
    const s = quietState();
    s.owned.kanonenofen = 1;
    advanceTicks(s, 10);
    expect(s.spentThisYear).toBeCloseTo(CHANNEL_BY_ID.kanonenofen.ratePerUnit * 10);
    expect(s.files).toBeCloseTo(BALANCE.baseFilesPerSecond * 10);
    expect(s.elapsedInYear).toBeCloseTo(10);
  });

  it('stoppt bei leerer Kasse (Haushaltssperre)', () => {
    const s = quietState();
    s.cash = 100;
    s.owned.kanonenofen = 10;
    advanceTicks(s, 60);
    expect(s.cash).toBe(0);
    expect(s.spentThisYear).toBeCloseTo(100);
  });

  it('schließt das Jahr am 31.12. ab und pausiert', () => {
    const s = quietState();
    s.owned.kanonenofen = 1;
    advanceTicks(s, YEAR_SECONDS + 100);
    expect(s.yearEnd).not.toBeNull();
    expect(s.elapsedInYear).toBe(YEAR_SECONDS);
    const spent = s.spentThisYear;
    advance(s, 10);
    expect(s.spentThisYear).toBe(spent); // pausiert
    expect(clickBurn(s)).toBe(0);
    expect(buyChannel(s, 'papierkorb')).toBe('year-closed');
  });

  it('beginnt das neue Jahr mit dem neuen Ansatz und verfallenem Rest', () => {
    const s = quietState();
    s.owned.lizenzen = 1; // leert die Kasse schnell
    s.owned.papierkorb = 3;
    s.files = 500;
    advanceTicks(s, 120);
    // Ohne Kanäle greift die Bedarfsanmeldung nicht, es zählt nur das Wachstum.
    s.owned.lizenzen = 0;
    advanceTicks(s, YEAR_SECONDS);
    const report = s.yearEnd!;
    const next = BALANCE.startBudget * BALANCE.budgetGrowth;
    expect(report.quota).toBeCloseTo(1);
    expect(report.rest).toBeCloseTo(0);
    expect(report.nextBudget).toBe(next);

    startNextYear(s);
    expect(s.year).toBe(BALANCE.firstYear + 1);
    expect(s.budget).toBe(next);
    expect(s.cash).toBe(next);
    expect(s.files).toBe(BALANCE.filesCarryCap); // Aktenaussonderung
    expect(s.spentThisYear).toBe(0);
    expect(s.elapsedInYear).toBe(0);
    expect(s.yearEnd).toBeNull();
    expect(s.owned.papierkorb).toBe(3); // Kanäle bleiben über Jahre erhalten
  });
});
