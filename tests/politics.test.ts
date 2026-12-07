import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/content/balance';
import { CHANNEL_IDS } from '../src/content/channels';
import {
  BUDGET_FREEZE,
  ELECTION,
  JUBILEE_BY_ID,
  PARTIES,
  PARTY_IDS,
  YEAR_MODIFIERS,
  type PartyId,
  type YearModifierId,
} from '../src/content/politics';
import { FIRST_ELECTION_YEAR, FIRST_JUBILEE_YEAR } from '../src/content/politicsHelp';
import { HELP_BY_ID, HINTS } from '../src/content/help';
import { formatNumber, formatPercent } from '../src/core/format';
import { promote, promotionBudget } from '../src/core/career';
import { channelRate, clickValue, filesRate } from '../src/core/economy';
import { specialFundsAvailable } from '../src/core/events';
import {
  acknowledgeCircular,
  acknowledgeElection,
  applyBudgetPolicy,
  buyJubileeItem,
  callSupplementary,
  canBuyJubilee,
  capacityUnder,
  closeYearPolitics,
  debtBrakeReward,
  electionWeights,
  holdElection,
  jubileePrice,
  MAX_POLITICS_LOG,
  needsCircular,
  needsElectionNight,
  rollModifiers,
  rollVote,
  sanitizePolitics,
  startYearPolitics,
  supplementaryAmount,
  supplementaryAvailable,
  tickPolitics,
  type Vote,
} from '../src/core/politics';
import {
  createPoliticsState,
  halveFactor,
  isCampaign,
  isElectionYear,
  isFrozen,
  isJubileeYear,
  isProvisional,
  nextElectionYear,
  politicsAccidentFactor,
  politicsAuditFactor,
  politicsBlocksSpecialFunds,
  politicsBudgetFactor,
  politicsChannelFactor,
  politicsFilesFactor,
  politicsReportFactor,
  politicsScandalDecayFactor,
  politicsScandalGainFactor,
  politicsWaivesApproval,
  yearIndex,
  type Leadership,
} from '../src/core/politicsEffects';
import { deserialize, serialize } from '../src/core/save';
import {
  advance,
  advanceTicks,
  canBuy,
  closeYear,
  needsApproval,
  startNextYear,
} from '../src/core/simulation';
import { createInitialState, type GameState } from '../src/core/state';
import { canBuyUpgrade } from '../src/core/upgrades';
import { rankDef } from '../src/content/ranks';
import { GameController } from '../src/game';
import { quietState } from './helpers';

const MONTH = BALANCE.monthSeconds;

function lead(party: PartyId | null, partner: PartyId | null = null): Leadership {
  return { party, partner, since: BALANCE.firstYear };
}

/** Spielstand mit je einer Einheit jedes Kanals (für Ratenvergleiche). */
function stocked(seed = 1): GameState {
  const s = quietState(seed);
  for (const id of CHANNEL_IDS) s.owned[id] = 1;
  return s;
}

function withModifiers(s: GameState, ...ids: YearModifierId[]): GameState {
  s.politics.modifierYear = s.year;
  s.politics.modifiers = ids;
  return s;
}

/** Spielt `years` Jahreswechsel ohne Simulation der Monate (nur Politik). */
function runYears(s: GameState, years: number, scandal = 0.2): void {
  for (let i = 0; i < years; i++) {
    s.peakScandalThisYear = scandal;
    closeYear(s);
    acknowledgeElection(s);
    startNextYear(s);
    acknowledgeCircular(s);
  }
}

describe('Wahlkalender', () => {
  it('wählt alle vier Jahre, erstmals 2030', () => {
    expect(FIRST_ELECTION_YEAR).toBe(2030);
    expect(yearIndex(BALANCE.firstYear)).toBe(1);
    const years = [];
    for (let y = 2027; y <= 2045; y++) if (isElectionYear(y)) years.push(y);
    expect(years).toEqual([2030, 2034, 2038, 2042]);
    expect(nextElectionYear(2027)).toBe(2030);
    expect(nextElectionYear(2030)).toBe(2030);
    expect(nextElectionYear(2031)).toBe(2034);
    expect(nextElectionYear(2037)).toBe(2038);
  });

  it('feiert alle 25 Jahre seit 1958 Jubiläum', () => {
    expect(FIRST_JUBILEE_YEAR).toBe(2033);
    expect(isJubileeYear(2033)).toBe(true);
    expect(isJubileeYear(2058)).toBe(true);
    expect(isJubileeYear(2032)).toBe(false);
    expect(isJubileeYear(YEAR_MODIFIERS.jubilee.founded)).toBe(false);
  });

  it('Wahlkampf ab Juli im Wahljahr, nicht im Jahresabschluss', () => {
    const s = quietState();
    s.year = 2030;
    s.elapsedInYear = ELECTION.campaignFromMonth * MONTH - 1;
    expect(isCampaign(s)).toBe(false);
    s.elapsedInYear = ELECTION.campaignFromMonth * MONTH + 1;
    expect(isCampaign(s)).toBe(true);
    s.year = 2031;
    expect(isCampaign(s)).toBe(false);
    s.year = 2030;
    closeYear(s);
    expect(isCampaign(s)).toBe(false);
  });
});

describe('Startzustand und Determinismus', () => {
  it('beginnt kommissarisch mit eigenem Zufallsstrom', () => {
    const s = createInitialState(5);
    expect(s.politics).toEqual(createPoliticsState(5));
    expect(s.politics.leadership.party).toBeNull();
    expect(s.politics.rng).not.toBe(s.rng);
    expect(createPoliticsState(5).rng).not.toBe(createPoliticsState(6).rng);
  });

  it('liefert für denselben Seed dieselben Wahlen und Rundschreiben', () => {
    const a = quietState(42);
    const b = quietState(42);
    runYears(a, 16);
    runYears(b, 16);
    expect(a.politics).toEqual(b.politics);
    expect(a.politics.log.filter((e) => e.kind === 'election')).toHaveLength(4);
  });

  it('verschiedene Seeds wählen verschieden', () => {
    const winners = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const s = quietState(seed);
      runYears(s, 4);
      winners.add(`${s.politics.leadership.party}|${s.politics.leadership.partner}`);
    }
    expect(winners.size).toBeGreaterThan(3);
  });

  it('verschiebt den Spiel-Zufall (state.rng) nicht', () => {
    const s = quietState(9);
    const rng = s.rng;
    s.year = 2030;
    holdElection(s);
    rollModifiers(s, true);
    expect(s.rng).toBe(rng);
  });
});

describe('Wahl', () => {
  it('Gewichte: Grundgewicht, Amtsbonus, Skandal stärkt die Sparsamen', () => {
    const s = quietState();
    s.peakScandalThisYear = 0;
    const base = electionWeights(s);
    for (const p of PARTIES) expect(base[p.id as PartyId]).toBe(p.weight);
    s.politics.leadership = lead('psm', 'udt');
    s.peakScandalThisYear = 0.5;
    const w = electionWeights(s);
    expect(w.psm).toBe(base.psm + ELECTION.incumbentBonus);
    expect(w.udt).toBe(base.udt + ELECTION.incumbentBonus);
    expect(w.bne).toBeCloseTo(base.bne + (ELECTION.scandalWeight.bne ?? 0) * 0.5);
    expect(w.lhd).toBeCloseTo(base.lhd + (ELECTION.scandalWeight.lhd ?? 0) * 0.5);
    expect(w.lws).toBe(base.lws);
  });

  it('Stimmenanteile ergeben mit „Sonstigen“ 100 %, Koalition nur unter der Schwelle', () => {
    let coalitions = 0;
    const weights = electionWeights(quietState());
    for (let rng = 1; rng <= 300; rng++) {
      const v = rollVote({ rng }, weights);
      const total = PARTY_IDS.reduce((sum, id) => sum + v.shares[id], 0);
      const others = 1 - total;
      expect(others).toBeGreaterThanOrEqual(ELECTION.othersShare[0] - 1e-9);
      expect(others).toBeLessThanOrEqual(ELECTION.othersShare[1] + 1e-9);
      const sorted = [...PARTY_IDS].sort((a, b) => v.shares[b] - v.shares[a]);
      expect(v.party).toBe(sorted[0]);
      if (v.shares[v.party] < ELECTION.coalitionThreshold) {
        expect(v.partner).toBe(sorted[1]);
        coalitions++;
      } else {
        expect(v.partner).toBeNull();
      }
    }
    // Große Koalition kommt vor, ist aber nicht die Regel.
    expect(coalitions).toBeGreaterThan(10);
    expect(coalitions).toBeLessThan(150);
  });

  it('eine übermächtige Partei regiert allein', () => {
    const weights = Object.fromEntries(PARTY_IDS.map((id) => [id, 1])) as Record<PartyId, number>;
    weights.lhd = 1000;
    const v = rollVote({ rng: 3 }, weights);
    expect(v.party).toBe('lhd');
    expect(v.partner).toBeNull();
  });

  it('viel Skandal lässt die Neue Ehrlichkeit öfter gewinnen', () => {
    const count = (scandal: number): number => {
      let n = 0;
      for (let seed = 1; seed <= 300; seed++) {
        const s = quietState(seed);
        s.peakScandalThisYear = scandal;
        if (rollVote(s.politics, electionWeights(s)).party === 'bne') n++;
      }
      return n;
    };
    expect(count(0.9)).toBeGreaterThan(count(0) * 1.5);
  });

  it('setzt die Hausleitung ab dem Folgejahr, protokolliert und meldet', () => {
    const s = quietState(4);
    s.year = 2030;
    const result = holdElection(s);
    expect(s.politics.lastElection).toEqual(result);
    expect(s.politics.leadership).toEqual({
      party: result.party,
      partner: result.partner,
      since: 2031,
    });
    expect(s.politics.log.at(-1)).toMatchObject({
      kind: 'election',
      party: result.party,
      year: 2030,
    });
    expect(s.headlines.recent[0]).toMatch(/^wahl-/);
  });

  it('Parteibuch: zweite Auszählung gilt, wenn die Grundrate darunter höher ist', () => {
    let recounts = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = stocked(seed);
      s.network.parteibuch = true;
      s.year = 2030;
      const since = 2031;
      const holder = { rng: s.politics.rng };
      const weights = electionWeights(s);
      const first = rollVote(holder, weights);
      const second = rollVote(holder, weights);
      const cap = (v: Vote) => capacityUnder(s, { party: v.party, partner: v.partner, since });
      const better = cap(second) > cap(first) ? second : first;
      const result = holdElection(s);
      expect(result.party).toBe(better.party);
      expect(result.partner).toBe(better.partner);
      expect(result.recount).toBe(better === second);
      expect(cap(result)).toBeGreaterThanOrEqual(cap(first));
      if (result.recount) recounts++;
    }
    expect(recounts).toBeGreaterThan(5);
  });

  it('ohne Parteibuch zählt nur die erste Auszählung', () => {
    const s = stocked(8);
    s.year = 2030;
    const first = rollVote({ rng: s.politics.rng }, electionWeights(s));
    const result = holdElection(s);
    expect(result.party).toBe(first.party);
    expect(result.recount).toBe(false);
  });

  it('Jahreswechsel im Wahljahr: Wahlabend einmal, danach quittiert', () => {
    const s = quietState(11);
    s.year = 2029;
    closeYear(s);
    expect(s.politics.lastElection).toBeNull();
    expect(needsElectionNight(s)).toBe(false);
    startNextYear(s);
    closeYear(s);
    expect(s.politics.lastElection?.year).toBe(2030);
    expect(needsElectionNight(s)).toBe(true);
    acknowledgeElection(s);
    expect(needsElectionNight(s)).toBe(false);
    startNextYear(s);
    expect(s.politics.leadership.since).toBe(2031);
    expect(s.politics.leadership.party).not.toBeNull();
  });
});

describe('Wirkungen der Parteien', () => {
  const ratio = (s: GameState, id: (typeof CHANNEL_IDS)[number], l: Leadership): number => {
    s.politics.leadership = lead(null);
    const before = channelRate(s, id);
    s.politics.leadership = l;
    return channelRate(s, id) / before;
  };

  it('kommissarisch: alles neutral', () => {
    const s = stocked();
    for (const id of CHANNEL_IDS) expect(politicsChannelFactor(s, id)).toBe(1);
    expect(politicsScandalGainFactor(s)).toBe(1);
    expect(politicsBudgetFactor(s)).toBe(1);
    expect(politicsBlocksSpecialFunds(s)).toBe(false);
  });

  it('PSM: Beratung ×1,5, Skandal ×1,2', () => {
    const s = stocked();
    expect(ratio(s, 'gutachten', lead('psm'))).toBeCloseTo(1.5);
    expect(ratio(s, 'moderation', lead('psm'))).toBeCloseTo(1.5);
    expect(ratio(s, 'papierkorb', lead('psm'))).toBeCloseTo(1);
    expect(politicsScandalGainFactor(s)).toBeCloseTo(1.2);
  });

  it('BZD: IT ×2 ohne Genehmigung, Arbeitsunfälle ×2', () => {
    const s = stocked();
    s.politics.leadership = lead(null);
    expect(needsApproval(s, 'lizenzen')).toBe(true);
    expect(ratio(s, 'lizenzen', lead('bzd'))).toBeCloseTo(2);
    expect(politicsWaivesApproval(s, 'lizenzen')).toBe(true);
    expect(needsApproval(s, 'lizenzen')).toBe(false);
    expect(politicsAccidentFactor(s)).toBeCloseTo(2);
  });

  it('LHD: Prüfungen halbiert, Ansatz −20 %', () => {
    const s = stocked();
    s.politics.leadership = lead('lhd');
    expect(politicsAuditFactor(s)).toBeCloseTo(0.5);
    expect(politicsBudgetFactor(s)).toBeCloseTo(0.8);
  });

  it('LWS: Büro ×1,5, Klick ×2, Fortbildung und Dienstreise halbiert', () => {
    const s = stocked();
    const click = clickValue(s);
    expect(ratio(s, 'papierkorb', lead('lws'))).toBeCloseTo(1.5);
    expect(ratio(s, 'fortbildung', lead('lws'))).toBeCloseTo(0.5);
    expect(ratio(s, 'dienstreise', lead('lws'))).toBeCloseTo(0.5);
    expect(clickValue(s) / click).toBeCloseTo(2);
  });

  it('UdT: Tagungen ×2, Reisen ×1,5, Vorgänge −25 %', () => {
    const s = stocked();
    expect(ratio(s, 'fachtagung', lead('udt'))).toBeCloseTo(2);
    expect(ratio(s, 'messestand', lead('udt'))).toBeCloseTo(2);
    expect(ratio(s, 'dienstwagen', lead('udt'))).toBeCloseTo(1.5);
    expect(politicsFilesFactor(s)).toBeCloseTo(0.75);
    s.politics.leadership = lead(null);
    const files = filesRate(s);
    s.politics.leadership = lead('udt');
    expect(filesRate(s) / files).toBeCloseTo(0.75);
  });

  it('BNE: Skandal sinkt doppelt so schnell, keine Sondermittel, Berichte halb so wirksam', () => {
    const s = stocked();
    s.cash = 0;
    expect(specialFundsAvailable(s)).toBe(true);
    s.politics.leadership = lead('bne');
    expect(politicsScandalDecayFactor(s)).toBeCloseTo(2);
    expect(politicsReportFactor(s)).toBeCloseTo(0.5);
    expect(politicsBlocksSpecialFunds(s)).toBe(true);
    expect(specialFundsAvailable(s)).toBe(false);
  });

  it('Große Koalition: Faktoren zur Hälfte, Schalter entfallen', () => {
    expect(halveFactor(2)).toBe(1.5);
    expect(halveFactor(0.5)).toBe(0.75);
    expect(halveFactor(0.8)).toBeCloseTo(0.9);
    const s = stocked();
    const groko = lead('bzd', 'bne');
    expect(ratio(s, 'lizenzen', groko)).toBeCloseTo(1.5);
    expect(politicsWaivesApproval(s, 'lizenzen')).toBe(false);
    expect(politicsAccidentFactor(s)).toBeCloseTo(1.5);
    expect(politicsScandalDecayFactor(s)).toBeCloseTo(1.5);
    expect(politicsReportFactor(s)).toBeCloseTo(0.75);
    expect(politicsBlocksSpecialFunds(s)).toBe(false);
    s.politics.leadership = lead('psm', 'lhd');
    expect(politicsScandalGainFactor(s)).toBeCloseTo(1.1);
    expect(politicsBudgetFactor(s)).toBeCloseTo(0.9);
  });

  it('Wahlkampf verdoppelt den Skandalanstieg (zusätzlich zur Partei)', () => {
    const s = quietState();
    s.year = 2030;
    s.elapsedInYear = 7 * MONTH;
    expect(politicsScandalGainFactor(s)).toBe(ELECTION.campaignScandalFactor);
    s.politics.leadership = lead('psm');
    expect(politicsScandalGainFactor(s)).toBeCloseTo(2.4);
  });

  it('meldet den Wahlkampfauftakt im Ticker', () => {
    const s = quietState();
    s.year = 2030;
    s.elapsedInYear = ELECTION.campaignFromMonth * MONTH - 0.05;
    s.playTime = 400;
    advance(s, 0.1);
    expect(s.headlines.recent).toContainEqual(expect.stringMatching(/^wahlkampf-/));
  });
});

describe('Haushaltsrundschreiben', () => {
  it('vorläufige Haushaltsführung nur nach Wahlen, Nachtrag nur ab Rang 2', () => {
    const s = quietState(3);
    s.year = 2031;
    const counts = { provisional: 0, supplementary: 0 };
    for (let i = 0; i < 400; i++) {
      const list = rollModifiers(s, false);
      if (list.includes('provisional')) counts.provisional++;
      if (list.includes('supplementary')) counts.supplementary++;
    }
    expect(counts).toEqual({ provisional: 0, supplementary: 0 });
    s.rank = 2;
    let provisional = 0;
    let supplementary = 0;
    for (let i = 0; i < 400; i++) {
      const list = rollModifiers(s, true);
      if (list.includes('provisional')) provisional++;
      if (list.includes('supplementary')) supplementary++;
    }
    expect(provisional / 400).toBeCloseTo(YEAR_MODIFIERS.provisional.chance, 1);
    expect(supplementary / 400).toBeCloseTo(YEAR_MODIFIERS.supplementary.chance, 1);
  });

  it('Schuldenbremse: nicht früh, nicht mit Nachtrag oder Jubiläum, nicht zweimal in Folge, unter LHD öfter', () => {
    const s = quietState(5);
    s.rank = 2;
    const brakes = (year: number, l: Leadership = lead(null)): number => {
      s.year = year;
      s.politics.leadership = l;
      let n = 0;
      for (let i = 0; i < 2000; i++) {
        const list = rollModifiers(s, false);
        if (list.includes('debtBrake')) {
          n++;
          expect(list).not.toContain('supplementary');
        }
      }
      return n;
    };
    expect(brakes(BALANCE.firstYear)).toBe(0);
    expect(brakes(2032)).toBe(0); // 2033 ist Jubiläumsjahr
    const normal = brakes(2035);
    expect(normal).toBeGreaterThan(0);
    expect(brakes(2035, lead('lhd'))).toBeGreaterThan(normal * 1.5);
    withModifiers(s, 'debtBrake');
    expect(brakes(s.year)).toBe(0);
  });

  it('immer gleich viele Würfe: Rang ändert die übrigen Ergebnisse nicht', () => {
    const a = quietState(7);
    const b = quietState(7);
    a.year = b.year = 2034;
    b.rank = 3;
    rollModifiers(a, true);
    rollModifiers(b, true);
    expect(a.politics.rng).toBe(b.politics.rng);
  });

  it('Jubiläum steht im Rundschreiben für 2033', () => {
    const s = quietState();
    s.year = 2032;
    expect(rollModifiers(s, false)).toContain('jubilee');
  });

  it('wird zu Jahresbeginn gesetzt und hält die Uhr an, bis es abgezeichnet ist', () => {
    const s = quietState(2);
    s.year = 2032;
    closeYear(s);
    expect(s.politics.modifierYear).toBe(2033);
    expect(needsCircular(s)).toBe(false); // noch im Jahresabschluss
    startNextYear(s);
    expect(needsCircular(s)).toBe(true);
    expect(s.politics.log.at(-1)).toMatchObject({ kind: 'jubilee', year: 2033 });
    expect(s.headlines.recent).toContainEqual(expect.stringMatching(/^jubilaeum-/));
    acknowledgeCircular(s);
    expect(needsCircular(s)).toBe(false);
  });

  it('GameController: Uhr steht, solange das Rundschreiben offen ist', () => {
    const game = new GameController({ storage: null, now: () => 0, seed: () => 3 });
    withModifiers(game.state, 'jubilee');
    const t = game.state.playTime;
    game.update(500);
    expect(game.state.playTime).toBe(t);
    game.acknowledgeCircular();
    game.update(500);
    expect(game.state.playTime).toBeGreaterThan(t);
  });
});

describe('Vorläufige Haushaltsführung', () => {
  it('sperrt neue Kanäle und Anträge, halbiert laufende Kanäle und endet Ende Februar', () => {
    const s = quietState();
    s.cash = s.budget = 1e9;
    s.files = 1e6;
    s.owned.kanonenofen = 1;
    withModifiers(s, 'provisional');
    startYearPolitics(s);
    expect(isProvisional(s)).toBe(true);
    expect(s.politics.provisionalUntil).toBe(s.playTime + YEAR_MODIFIERS.provisional.seconds);
    expect(canBuy(s, 'papierkorb')).toBe('frozen');
    expect(canBuy(s, 'kanonenofen')).toBe('ok');
    expect(canBuyUpgrade(s, 'grosseScheine')).toBe('frozen');
    expect(politicsChannelFactor(s, 'kanonenofen')).toBe(YEAR_MODIFIERS.provisional.rateFactor);
    advanceTicks(s, YEAR_MODIFIERS.provisional.seconds + 1);
    expect(isProvisional(s)).toBe(false);
    expect(canBuy(s, 'papierkorb')).toBe('ok');
    expect(canBuyUpgrade(s, 'grosseScheine')).toBe('ok');
    expect(s.headlines.recent.some((id) => id.startsWith('vorlaeufig-ende'))).toBe(true);
  });
});

describe('Nachtragshaushalt', () => {
  it('ab Juli einmal abrufbar, erhöht Ansatz und Kasse', () => {
    const s = withModifiers(quietState(), 'supplementary');
    s.rank = 2;
    s.budget = 1_000_000;
    s.cash = 400_000;
    s.elapsedInYear = YEAR_MODIFIERS.supplementary.month * MONTH - 1;
    expect(supplementaryAvailable(s)).toBe(false);
    expect(callSupplementary(s)).toBe(0);
    s.elapsedInYear += 2;
    expect(supplementaryAvailable(s)).toBe(true);
    expect(supplementaryAmount(s)).toBe(250_000);
    expect(callSupplementary(s)).toBe(250_000);
    expect(s.budget).toBe(1_250_000);
    expect(s.cash).toBe(650_000);
    expect(s.politics.supplementaryPaid).toBe(250_000);
    expect(supplementaryAvailable(s)).toBe(false);
    expect(callSupplementary(s)).toBe(0);
    expect(s.politics.log.at(-1)).toMatchObject({ kind: 'supplementary', amount: 250_000 });
  });

  it('nicht ohne Rundschreiben und nicht im Jahresabschluss', () => {
    const s = quietState();
    s.elapsedInYear = 8 * MONTH;
    expect(supplementaryAvailable(s)).toBe(false);
    withModifiers(s, 'supplementary');
    closeYear(s);
    expect(supplementaryAvailable(s)).toBe(false);
  });
});

describe('Schuldenbremse', () => {
  it('Belohnung: eine Seilschaft je 10 % Rest, höchstens zwei', () => {
    expect(debtBrakeReward(1000, 0)).toBe(0);
    expect(debtBrakeReward(1000, 99)).toBe(0);
    expect(debtBrakeReward(1000, 100)).toBe(1);
    expect(debtBrakeReward(1000, 250)).toBe(2);
    expect(debtBrakeReward(1000, 900)).toBe(YEAR_MODIFIERS.debtBrake.maxSeilschaften);
    expect(debtBrakeReward(0, 100)).toBe(0);
  });

  it('kürzt den Ansatz zu Jahresbeginn, nicht nach dem ersten Abfluss', () => {
    const s = withModifiers(quietState(), 'debtBrake');
    s.budget = s.cash = 1000;
    applyBudgetPolicy(s);
    expect(s.budget).toBe(800);
    expect(s.cash).toBe(800);
    expect(s.politics.budgetCut).toEqual({ year: s.year, before: 1000, after: 800 });
    s.spentThisYear = 1;
    s.budget = s.cash = 1000;
    applyBudgetPolicy(s);
    expect(s.budget).toBe(1000);
    expect(s.politics.budgetCut).toBeNull();
  });

  it('LHD und Schuldenbremse multiplizieren sich', () => {
    const s = withModifiers(quietState(), 'debtBrake');
    s.politics.leadership = lead('lhd');
    expect(politicsBudgetFactor(s)).toBeCloseTo(0.64);
  });

  it('rechnet am 31.12. ab: Rest bringt Seilschaften', () => {
    const s = quietState();
    s.year = 2031;
    withModifiers(s, 'debtBrake');
    s.budget = 1000;
    s.cash = 250;
    const before = s.seilschaften;
    const earned = s.seilschaftenEarned;
    closeYearPolitics(s);
    expect(s.seilschaften).toBe(before + 2);
    expect(s.seilschaftenEarned).toBe(earned + 2);
    expect(s.politics.log.at(-1)).toMatchObject({ kind: 'debtBrakeReward', amount: 2 });
  });

  it('Beförderung: Kürzung gilt auch für den neuen Startansatz', () => {
    const s = quietState();
    s.politics.leadership = lead('lhd');
    s.rankSpent = rankDef(1).appraisal[1];
    closeYear(s);
    const expected = Math.round(promotionBudget(s) * 0.8);
    expect(promote(s)).not.toBeNull();
    expect(s.budget).toBe(expected);
    expect(s.cash).toBe(expected);
    expect(s.politics.budgetCut?.after).toBe(expected);
  });
});

describe('Haushaltssperre', () => {
  function tense(): GameState {
    const s = quietState(6);
    s.scandal = 0.7;
    s.playTime = 1000;
    s.elapsedInYear = 2 * MONTH;
    s.owned.papierkorb = 1;
    s.cash = s.budget = 1e9;
    s.files = 1e6;
    return s;
  }

  function tickFor(s: GameState, seconds: number, offline = false): void {
    for (let i = 0; i < seconds; i++) {
      s.playTime += 1;
      tickPolitics(s, 1, 2, offline);
    }
  }

  it('kommt bei hohem Skandal, sperrt Käufe zwei Monate, höchstens einmal im Jahr', () => {
    const s = tense();
    let t = 0;
    while (!isFrozen(s) && t < 20_000) {
      tickFor(s, 1);
      t++;
    }
    expect(isFrozen(s)).toBe(true);
    expect(s.politics.freezeUntil - s.playTime).toBe(BUDGET_FREEZE.seconds);
    expect(canBuy(s, 'papierkorb')).toBe('frozen');
    expect(canBuyUpgrade(s, 'grosseScheine')).toBe('frozen');
    expect(s.politics.log.at(-1)?.kind).toBe('freeze');
    tickFor(s, BUDGET_FREEZE.seconds);
    expect(isFrozen(s)).toBe(false);
    expect(canBuy(s, 'papierkorb')).toBe('ok');
    tickFor(s, 5000);
    expect(isFrozen(s)).toBe(false);
    expect(s.politics.log.filter((e) => e.kind === 'freeze')).toHaveLength(1);
  });

  it('nicht bei wenig Skandal, nicht im Dienstschluss, nicht nach September', () => {
    const low = tense();
    low.scandal = BUDGET_FREEZE.minScandal - 0.01;
    tickFor(low, 5000);
    expect(low.politics.freezeYear).toBe(0);

    const offline = tense();
    tickFor(offline, 5000, true);
    expect(offline.politics.freezeYear).toBe(0);

    const late = tense();
    late.elapsedInYear = (BUDGET_FREEZE.lastMonth + 1) * MONTH;
    tickFor(late, 5000);
    expect(late.politics.freezeYear).toBe(0);
  });
});

describe('Jubiläum', () => {
  function jubilee(): GameState {
    const s = quietState();
    s.year = 2033;
    withModifiers(s, 'jubilee');
    s.budget = s.cash = 1_000_000;
    s.files = 100;
    return s;
  }

  it('Festschrift und Festakt einmalig, zählen als Mittelabfluss', () => {
    const s = jubilee();
    expect(jubileePrice(s, 'festschrift')).toBe(150_000);
    expect(buyJubileeItem(s, 'festschrift')).toBe('ok');
    expect(s.spentThisYear).toBe(150_000);
    expect(s.cash).toBe(850_000);
    expect(s.files).toBe(100 - JUBILEE_BY_ID.festschrift.files);
    expect(canBuyJubilee(s, 'festschrift')).toBe('bought');
    expect(s.scandal).toBe(0);
    expect(buyJubileeItem(s, 'festakt')).toBe('ok');
    expect(s.scandal).toBeCloseTo(JUBILEE_BY_ID.festakt.scandal);
    expect(s.politics.jubilee).toEqual(['festschrift', 'festakt']);
  });

  it('Gründe, warum es nicht geht', () => {
    const s = jubilee();
    s.files = 0;
    expect(canBuyJubilee(s, 'festschrift')).toBe('not-enough-files');
    s.files = 100;
    s.cash = 10;
    expect(canBuyJubilee(s, 'festakt')).toBe('too-expensive');
    s.cash = 1_000_000;
    s.politics.freezeUntil = s.playTime + 10;
    expect(canBuyJubilee(s, 'festakt')).toBe('frozen');
    const other = quietState();
    expect(canBuyJubilee(other, 'festakt')).toBe('no-jubilee');
  });

  it('neues Jahr setzt Jubiläum, Nachtrag und Sperre zurück', () => {
    const s = jubilee();
    buyJubileeItem(s, 'festschrift');
    s.politics.supplementaryPaid = 5;
    s.politics.freezeUntil = s.playTime + 10;
    startYearPolitics(s);
    expect(s.politics.jubilee).toEqual([]);
    expect(s.politics.supplementaryPaid).toBe(0);
    expect(isFrozen(s)).toBe(false);
  });
});

describe('Spielstand', () => {
  it('überlebt Speichern und Laden', () => {
    const s = quietState(21);
    runYears(s, 9, 0.5);
    s.politics.freezeUntil = s.playTime + 30;
    const loaded = deserialize(serialize(s, 0)).state;
    expect(loaded.politics).toEqual(s.politics);
  });

  it('alte Spielstände ohne Politik laden kommissarisch', () => {
    const s = quietState(21);
    s.year = 2035;
    const raw = JSON.parse(serialize(s, 0)) as { state: Record<string, unknown> };
    delete raw.state.politics;
    const loaded = deserialize(JSON.stringify(raw)).state;
    expect(loaded.politics.leadership.party).toBeNull();
    expect(loaded.politics.modifiers).toEqual([]);
    expect(needsCircular(loaded)).toBe(false);
    expect(nextElectionYear(loaded.year)).toBe(2038);
    // Weiterspielen bis zur nächsten Wahl funktioniert.
    runYears(loaded, 4);
    expect(loaded.politics.lastElection?.year).toBe(2038);
  });

  it('bereinigt Unsinn', () => {
    const base = createPoliticsState(1);
    expect(sanitizePolitics('kaputt', base)).toBe(base);
    expect(sanitizePolitics(null, base)).toBe(base);
    const clean = sanitizePolitics(
      {
        rng: 'x',
        leadership: { party: 'psm', partner: 'psm', since: 2031 },
        lastElection: { party: 'echte-partei', shares: {} },
        electionSeen: -4,
        modifierYear: 2031,
        modifiers: ['provisional', 'unbekannt', 'provisional', 7],
        circularSeen: 'gestern',
        provisionalUntil: -1,
        freezeUntil: 'Infinity',
        freezeYear: 2031.7,
        supplementaryPaid: Number.NaN,
        budgetCut: { year: 2031, before: 'viel', after: 1 },
        jubilee: ['festakt', 'freibier', 'festakt'],
        log: [
          { year: 2030, month: 99, kind: 'election', party: 'bne', partner: 'nope' },
          { kind: 'putsch' },
          'text',
          { year: 2031, month: 2, kind: 'supplementary', amount: -5 },
        ],
      },
      base,
    );
    expect(clean.rng).toBe(base.rng);
    expect(clean.leadership).toEqual({ party: 'psm', partner: null, since: 2031 });
    expect(clean.lastElection).toBeNull();
    expect(clean.electionSeen).toBe(0);
    expect(clean.modifiers).toEqual(['provisional']);
    expect(clean.circularSeen).toBe(0);
    expect(clean.provisionalUntil).toBe(0);
    expect(clean.freezeUntil).toBe(Number.POSITIVE_INFINITY);
    expect(clean.freezeYear).toBe(2031);
    expect(clean.supplementaryPaid).toBe(0);
    expect(clean.budgetCut).toBeNull();
    expect(clean.jubilee).toEqual(['festakt']);
    expect(clean.log).toEqual([
      { year: 2030, month: 11, kind: 'election', party: 'bne', partner: null },
      { year: 2031, month: 2, kind: 'supplementary', amount: 0 },
    ]);
  });

  it('kürzt eine zu lange Chronik', () => {
    const base = createPoliticsState(1);
    const log = Array.from({ length: MAX_POLITICS_LOG + 50 }, (_, i) => ({
      year: 2027 + i,
      month: 0,
      kind: 'freeze',
    }));
    const clean = sanitizePolitics({ log }, base);
    expect(clean.log).toHaveLength(MAX_POLITICS_LOG);
    expect(clean.log[0]?.year).toBe(2027 + 50);
  });
});

describe('Dienstanweisung: Kapitel 2a', () => {
  const chapter = HELP_BY_ID.politik;
  const text = [
    chapter.intro,
    ...chapter.sections.flatMap((s) => [
      s.title,
      ...s.text,
      ...(s.facts ?? []).map((f) => `${f.label} ${f.value}`),
      s.note ?? '',
    ]),
  ].join('\n');

  it('nennt die Zahlen aus den Konstanten', () => {
    expect(text).toContain(`31.12.${FIRST_ELECTION_YEAR}`);
    expect(text).toContain(`alle ${formatNumber(ELECTION.termYears)} Haushaltsjahre`);
    expect(text).toContain(formatPercent(ELECTION.coalitionThreshold, 0));
    expect(text).toContain(`zu ${formatPercent(YEAR_MODIFIERS.provisional.chance, 0)}`);
    expect(text).toContain(`Ab Rang ${formatNumber(YEAR_MODIFIERS.supplementary.minRank)}`);
    expect(text).toContain(`+${formatPercent(YEAR_MODIFIERS.supplementary.budgetShare, 0)}`);
    expect(text).toContain(`höchstens ${formatNumber(YEAR_MODIFIERS.debtBrake.maxSeilschaften)}`);
    expect(text).toContain(String(FIRST_JUBILEE_YEAR));
    expect(text).toContain(`Ab ${formatPercent(BUDGET_FREEZE.minScandal, 0)} Skandal`);
    for (const p of PARTIES) expect(text).toContain(`${p.name} (${p.abbr})`);
  });

  it('Stand-Fakten zeigen Hausleitung und nächste Wahl', () => {
    const s = quietState();
    s.politics.leadership = lead('lws');
    const live = chapter.live?.(s) ?? [];
    expect(live.find((f) => f.label === 'Hausleitung')?.value).toBe('Liste Warme Stube (LWS)');
    expect(live.find((f) => f.label === 'Nächste Wahl')?.value).toBe('31.12.2030');
  });

  it('Umlaufzettel zur ersten Wahl verweist auf das Kapitel', () => {
    expect(HINTS.wahl.chapter).toBe('politik');
    expect(HINTS.wahl.text).toContain(`${formatNumber(ELECTION.campaignScandalFactor)}-mal`);
  });
});
