import { describe, expect, it } from 'vitest';
import { BALANCE, YEAR_SECONDS } from '../src/content/balance';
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

  it('zählt den Kaufpreis eines Kanals als Mittelabfluss', () => {
    const s = createInitialState();
    expect(buyChannel(s, 'papierkorb')).toBe('ok');
    expect(s.owned.papierkorb).toBe(1);
    expect(s.spentThisYear).toBe(50);
    expect(s.cash).toBe(BALANCE.startBudget - 50);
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
    expect(buyChannel(s, 'gutachten')).toBe('ok');
    expect(approveChannel(s, 'papierkorb')).toBe('not-needed');
  });

  it('verbrennt im Takt und erzeugt Vorgänge', () => {
    const s = quietState();
    s.owned.kanonenofen = 1; // 12 €/s
    advanceTicks(s, 10);
    expect(s.spentThisYear).toBeCloseTo(120);
    expect(s.files).toBeCloseTo(BALANCE.baseFilesPerSecond * 10);
    expect(s.elapsedInYear).toBeCloseTo(10);
  });

  it('stoppt bei leerer Kasse (Haushaltssperre)', () => {
    const s = quietState();
    s.cash = 100;
    s.owned.kanonenofen = 1;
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
    s.owned.lizenzen = 1; // 4.000 €/s, leert die Kasse schnell
    advanceTicks(s, YEAR_SECONDS);
    const report = s.yearEnd!;
    expect(report.quota).toBeCloseTo(1);
    expect(report.rest).toBeCloseTo(0);
    expect(report.nextBudget).toBe(31_250);

    startNextYear(s);
    expect(s.year).toBe(BALANCE.firstYear + 1);
    expect(s.budget).toBe(31_250);
    expect(s.cash).toBe(31_250);
    expect(s.spentThisYear).toBe(0);
    expect(s.elapsedInYear).toBe(0);
    expect(s.yearEnd).toBeNull();
    expect(s.owned.lizenzen).toBe(1); // Kanäle bleiben über Jahre erhalten
  });
});
