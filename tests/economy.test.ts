import { describe, expect, it } from 'vitest';
import { BALANCE, YEAR_SECONDS } from '../src/content/balance';
import { CHANNEL_BY_ID } from '../src/content/channels';
import {
  capacityRate,
  burnRate,
  channelPrice,
  filesRate,
  nextBudget,
  purchaseFiles,
  quota,
} from '../src/core/economy';
import { createInitialState } from '../src/core/state';

describe('Wirtschaft', () => {
  it('steigert den Preis je gekaufter Einheit um 15 %', () => {
    const tonne = CHANNEL_BY_ID.papierkorb;
    expect(channelPrice(tonne, 0)).toBe(50);
    expect(channelPrice(tonne, 1)).toBe(58); // 57,5 aufgerundet
    expect(channelPrice(tonne, 10)).toBe(Math.ceil(50 * 1.15 ** 10));
  });

  it('summiert die Verbrennungsrate aller Kanäle', () => {
    const s = createInitialState();
    expect(burnRate(s)).toBe(0);
    s.owned.papierkorb = 3;
    s.owned.kanonenofen = 2;
    expect(burnRate(s)).toBeCloseTo(
      3 * CHANNEL_BY_ID.papierkorb.ratePerUnit + 2 * CHANNEL_BY_ID.kanonenofen.ratePerUnit,
    );
  });

  it('verdoppelt die Rate im Dezember', () => {
    const s = createInitialState();
    s.owned.papierkorb = 1;
    s.elapsedInYear = 11 * BALANCE.monthSeconds + 1;
    expect(burnRate(s)).toBeCloseTo(
      CHANNEL_BY_ID.papierkorb.ratePerUnit * BALANCE.decemberMultiplier,
    );
  });

  it('erzeugt Vorgänge aus der Grundrate und dem Personal', () => {
    const s = createInitialState();
    expect(filesRate(s)).toBeCloseTo(BALANCE.baseFilesPerSecond);
    s.owned.sachbearbeitung = 2;
    expect(filesRate(s)).toBeCloseTo(
      BALANCE.baseFilesPerSecond + 2 * (CHANNEL_BY_ID.sachbearbeitung.filesPerUnit ?? 0),
    );
  });

  describe('Budget fürs nächste Jahr', () => {
    it('wächst bei vollständigem Mittelabfluss um den Wachstumsfaktor', () => {
      expect(nextBudget(25_000, 25_000)).toBe(25_000 * BALANCE.budgetGrowth);
    });

    it('wächst bei Mehrausgaben vom tatsächlichen Abfluss aus', () => {
      expect(nextBudget(25_000, 30_000)).toBe(30_000 * BALANCE.budgetGrowth);
    });

    it('wird bei Haushaltsrest auf den Abfluss gekürzt', () => {
      expect(nextBudget(25_000, 20_000)).toBe(20_000);
    });

    it('kürzt höchstens um die Hälfte', () => {
      expect(nextBudget(25_000, 2_000)).toBe(25_000 * BALANCE.budgetFloorShare);
    });

    it('beträgt mindestens die Bedarfsanmeldung (Grundrate × Jahr × Faktor)', () => {
      const demand = 100 * YEAR_SECONDS * BALANCE.capacityBudgetFactor;
      expect(nextBudget(25_000, 25_000, 100)).toBe(Math.round(demand));
      // auch nach einem Haushaltsrest
      expect(nextBudget(25_000, 20_000, 100)).toBe(Math.round(demand));
      // eine kleine Grundrate ändert nichts
      expect(nextBudget(25_000, 25_000, 1)).toBe(25_000 * BALANCE.budgetGrowth);
    });

    it('berechnet die Quote', () => {
      expect(quota(6_580, 25_000)).toBeCloseTo(0.2632);
      expect(quota(1, 0)).toBe(0);
    });
  });
});

describe('Quote bei Gleitkomma-Drift', () => {
  it('wertet einen Rest unter 1 € als 100 % und kürzt nicht', () => {
    expect(quota(24_999.999999999894, 25_000)).toBe(1);
    expect(nextBudget(25_000, 24_999.999999999894)).toBe(
      Math.round(24_999.999999999894 * BALANCE.budgetGrowth),
    );
    expect(quota(24_998, 25_000)).toBeLessThan(1);
  });
});

describe('Vergabevermerk', () => {
  it('kostet einen Vorgang je angefangene Wertgrenze', () => {
    expect(purchaseFiles(50)).toBe(1);
    expect(purchaseFiles(BALANCE.eurosPerFile)).toBe(1);
    expect(purchaseFiles(BALANCE.eurosPerFile + 1)).toBe(2);
  });
});

describe('Grundrate für die Bedarfsanmeldung', () => {
  it('ignoriert Dezemberfieber, Skandal, Rausch und Unfälle', () => {
    const s = createInitialState(1);
    s.owned.papierkorb = 10;
    const base = capacityRate(s);
    expect(base).toBeCloseTo(10 * CHANNEL_BY_ID.papierkorb.ratePerUnit);
    s.elapsedInYear = YEAR_SECONDS - 1;
    s.scandal = 0.7;
    s.rushUntil = s.playTime + 100;
    s.accident = { target: 'papierkorb', until: s.playTime + 10 } as typeof s.accident;
    expect(capacityRate(s)).toBeCloseTo(base);
  });
});
