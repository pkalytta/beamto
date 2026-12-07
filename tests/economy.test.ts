import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/content/balance';
import { CHANNEL_BY_ID } from '../src/content/channels';
import { burnRate, channelPrice, filesRate, nextBudget, quota } from '../src/core/economy';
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
    s.owned.papierkorb = 3; // 3 × 2 €/s
    s.owned.kanonenofen = 2; // 2 × 12 €/s
    expect(burnRate(s)).toBe(30);
  });

  it('verdoppelt die Rate im Dezember', () => {
    const s = createInitialState();
    s.owned.papierkorb = 1;
    s.elapsedInYear = 11 * BALANCE.monthSeconds + 1;
    expect(burnRate(s)).toBe(2 * BALANCE.decemberMultiplier);
  });

  it('erzeugt Vorgänge aus der Grundrate und dem Personal', () => {
    const s = createInitialState();
    expect(filesRate(s)).toBeCloseTo(BALANCE.baseFilesPerSecond);
    s.owned.sachbearbeitung = 2;
    expect(filesRate(s)).toBeCloseTo(BALANCE.baseFilesPerSecond + 0.4);
  });

  describe('Budget fürs nächste Jahr', () => {
    it('wächst bei vollständigem Mittelabfluss um 25 %', () => {
      expect(nextBudget(25_000, 25_000)).toBe(31_250);
    });

    it('wächst bei Mehrausgaben vom tatsächlichen Abfluss aus', () => {
      expect(nextBudget(25_000, 30_000)).toBe(37_500);
    });

    it('wird bei Haushaltsrest gekürzt', () => {
      // Quote 80 % → 25.000 × 0,8 × 0,9
      expect(nextBudget(25_000, 20_000)).toBe(18_000);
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
    expect(nextBudget(25_000, 24_999.999999999894)).toBe(Math.round(24_999.999999999894 * 1.25));
    expect(quota(24_998, 25_000)).toBeLessThan(1);
  });
});
