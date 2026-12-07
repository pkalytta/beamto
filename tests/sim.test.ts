import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/content/balance';
import { advance } from '../src/core/simulation';
import { STRATEGIES, botTick, createBot } from '../scripts/sim/bot';
import { checkInvariants, runCampaign } from '../scripts/sim/run';
import { quietState } from './helpers';

const SEED = 42;
const YEARS = 2;

describe('Balancing-Bot', () => {
  for (const strategy of STRATEGIES) {
    it(`spielt „${strategy}“ deterministisch und ohne Invariantenverletzung`, () => {
      const problems = new Set<string>();
      const first = runCampaign({
        strategy,
        seed: SEED,
        years: YEARS,
        onTick: (state) => checkInvariants(state).forEach((p) => problems.add(p)),
      });
      const second = runCampaign({ strategy, seed: SEED, years: YEARS });

      expect([...problems]).toEqual([]);
      expect(second).toEqual(first);
      expect(first).toHaveLength(YEARS);
      for (const row of first) {
        expect(Number.isFinite(row.quota)).toBe(true);
        expect(row.rest).toBeGreaterThanOrEqual(0);
        expect(row.spent).toBeLessThanOrEqual(row.startBudget + row.addedFunds + 1e-6);
        expect(row.peakScandal).toBeGreaterThanOrEqual(0);
        expect(row.peakScandal).toBeLessThanOrEqual(1);
      }
      expect(first[1]?.year).toBe(BALANCE.firstYear + 1);
    });
  }

  it('liefert für verschiedene Seeds unterschiedliche Verläufe', () => {
    const a = runCampaign({ strategy: 'active', seed: 1, years: 1 });
    const b = runCampaign({ strategy: 'active', seed: 2, years: 1 });
    expect(a).not.toEqual(b);
  });

  it('kauft im ruhigen Spielstand Kanäle und lässt eine Reserve', () => {
    const s = quietState();
    s.files = 500; // Vergabevermerk: Käufe kosten Vorgänge (der Bot genehmigt auch)
    const bot = createBot('idle');
    botTick(bot, s, BALANCE.tickSeconds);
    expect(bot.actions.purchases).toBeGreaterThan(0);
    expect(s.cash).toBeGreaterThanOrEqual(s.budget * bot.config.reserveShare);
  });

  it('klickt als aktiver Bot etwa dreimal pro Sekunde', () => {
    const s = quietState();
    const bot = createBot('active');
    bot.nextDecisionAt = Number.POSITIVE_INFINITY; // nur klicken, nichts kaufen
    for (let i = 0; i < 100; i++) {
      botTick(bot, s, BALANCE.tickSeconds);
      advance(s, BALANCE.tickSeconds);
    }
    expect(bot.actions.clicks).toBeGreaterThanOrEqual(29);
    expect(bot.actions.clicks).toBeLessThanOrEqual(30);
  });
});
