import { describe, expect, it } from 'vitest';
import { YEAR_SECONDS } from '../src/content/balance';
import { CHANNEL_BY_ID } from '../src/content/channels';
import { ORG, ORG_UNIT_TYPES } from '../src/content/org';
import { rankDef, SEILSCHAFTEN } from '../src/content/ranks';
import {
  appraisal,
  canPromote,
  promote,
  promotionBudget,
  seilschaftenForPromotion,
} from '../src/core/career';
import { burnRate, filesRate, globalMultiplier, nextPrice } from '../src/core/economy';
import { canUnlockNode, seilschaftMultiplier, unlockNode } from '../src/core/network';
import {
  attachUnit,
  canAttachUnit,
  heritageMultiplier,
  restaffPrice,
  restaffUnit,
  responsibilityFactor,
  unitPrice,
} from '../src/core/org';
import { deserialize, serialize } from '../src/core/save';
import { advanceTicks, buyChannel, canBuy, closeYear, startNextYear } from '../src/core/simulation';
import { quietState } from './helpers';

function rank2State() {
  const s = quietState();
  s.rankSpent = rankDef(1).appraisal[1];
  closeYear(s);
  promote(s);
  return s;
}

describe('Dienstliche Beurteilung', () => {
  it('steigt mit dem Mittelabfluss im Rang', () => {
    const s = quietState();
    expect(appraisal(s)).toBe(0);
    s.rankSpent = rankDef(1).appraisal[0];
    expect(appraisal(s)).toBe(1);
    s.rankSpent = rankDef(1).appraisal[1];
    expect(appraisal(s)).toBe(2);
  });

  it('zählt Käufe und Verbrennung mit', () => {
    const s = quietState();
    s.files = 10;
    buyChannel(s, 'papierkorb');
    expect(s.rankSpent).toBe(CHANNEL_BY_ID.papierkorb.basePrice);
  });
});

describe('Beförderung', () => {
  it('ist nur zum Jahreswechsel und ab „übertrifft“ möglich', () => {
    const s = quietState();
    s.rankSpent = rankDef(1).appraisal[0];
    expect(canPromote(s)).toBe('not-year-end');
    closeYear(s);
    expect(canPromote(s)).toBe('ok');
    s.rankSpent = 0;
    expect(canPromote(s)).toBe('appraisal-too-low');
  });

  it('gibt Seilschaften nach Abfluss, mit Prämie bei „herausragend“', () => {
    const s = quietState();
    s.rankSpent = rankDef(1).appraisal[1];
    const base = Math.floor(Math.sqrt(s.rankSpent / SEILSCHAFTEN.divisor));
    expect(seilschaftenForPromotion(s)).toBe(base + SEILSCHAFTEN.outstandingBonus);
  });

  it('setzt Kanäle, Anträge und Budget zurück, das Organigramm bleibt unbesetzt', () => {
    const s = quietState();
    s.owned.papierkorb = 5;
    s.approved.gutachten = true;
    s.upgrades[Object.keys(s.upgrades)[0] as keyof typeof s.upgrades] = true;
    s.rankSpent = rankDef(1).appraisal[1];
    s.scandal = 0.5;
    closeYear(s);
    const year = s.year;
    const record = promote(s)!;
    expect(record.toRank).toBe(2);
    expect(s.rank).toBe(2);
    expect(s.year).toBe(year + 1);
    expect(s.yearEnd).toBeNull();
    expect(s.owned.papierkorb).toBe(0);
    expect(s.approved.gutachten).toBe(false);
    expect(Object.values(s.upgrades).some(Boolean)).toBe(false);
    expect(s.budget).toBe(rankDef(2).startBudget);
    expect(s.cash).toBe(s.budget);
    expect(s.scandal).toBe(0);
    expect(s.rankSpent).toBe(0);
    expect(s.seilschaften).toBe(record.seilschaften);
    expect(s.promotions).toHaveLength(1);
  });

  it('befördert von Rang 2 zur Abteilungsleitung, weiter ins Vizepräsidium und endet vorerst bei Rang 4', () => {
    const s = rank2State();
    s.rankSpent = rankDef(2).appraisal[1];
    closeYear(s);
    expect(canPromote(s)).toBe('ok');
    promote(s);
    expect(s.rank).toBe(3);
    expect(s.budget).toBeGreaterThan(rankDef(2).startBudget);
    s.rankSpent = rankDef(3).appraisal[1];
    closeYear(s);
    expect(canPromote(s)).toBe('ok');
    promote(s);
    expect(s.rank).toBe(4);
    s.rankSpent = rankDef(4).appraisal[1];
    closeYear(s);
    expect(canPromote(s)).toBe('max-rank');
  });

  it('schaltet die Kanäle des neuen Rangs frei', () => {
    const s = quietState();
    expect(canBuy(s, 'moderation')).toBe('locked');
    const r2 = rank2State();
    r2.files = 100;
    expect(buyChannel(r2, 'moderation')).toBe('ok');
  });
});

describe('Netzwerk-Baum', () => {
  it('braucht Seilschaften und Vorgänger-Knoten', () => {
    const s = quietState();
    expect(canUnlockNode(s, 'parteibuch')).toBe('too-expensive');
    s.seilschaften = 10;
    expect(canUnlockNode(s, 'stammtisch')).toBe('locked');
    expect(unlockNode(s, 'parteibuch')).toBe('ok');
    expect(s.seilschaften).toBe(9);
    expect(unlockNode(s, 'stammtisch')).toBe('ok');
    expect(unlockNode(s, 'stammtisch')).toBe('owned');
  });

  it('Parteibuch erhöht den Startansatz des nächsten Rangs', () => {
    const s = quietState();
    s.network.parteibuch = true;
    expect(promotionBudget(s)).toBe(Math.round(rankDef(2).startBudget * 1.1));
  });

  it('Golfclub senkt die Preise der Beratung', () => {
    const s = quietState();
    const before = nextPrice(s, 'gutachten');
    s.network.golfclub = true;
    expect(nextPrice(s, 'gutachten')).toBe(Math.ceil(before * 0.8));
  });

  it('jede je erhaltene Seilschaft gibt +2 % auf alle Raten', () => {
    const s = quietState();
    s.owned.kanonenofen = 1;
    const before = burnRate(s);
    s.seilschaftenEarned = 5;
    expect(seilschaftMultiplier(s)).toBeCloseTo(1.1);
    expect(burnRate(s)).toBeCloseTo(before * 1.1);
  });

  it('Ausgabereste: ein Teil des Rests verfällt nicht', () => {
    const s = quietState();
    s.network.ausgabereste = true;
    advanceTicks(s, YEAR_SECONDS); // nichts ausgegeben
    const rest = s.yearEnd!.rest;
    const next = s.yearEnd!.nextBudget;
    startNextYear(s);
    expect(s.budget).toBe(next + Math.round(rest * 0.25));
  });

  it('Vetternwirtschaft: Stellen bleiben bei der Beförderung besetzt', () => {
    const unit = {
      id: 1,
      type: 'sachgebiet' as const,
      code: 'SG 1',
      lead: 'N. N.',
      responsibility: null,
      staffed: true,
      rank: 1,
    };
    for (const keep of [false, true]) {
      const s = quietState();
      s.org.units = [{ ...unit }];
      if (keep) s.network.vetternwirtschaft = true;
      s.rankSpent = rankDef(1).appraisal[0];
      closeYear(s);
      promote(s);
      expect(s.org.units[0]!.staffed).toBe(keep);
    }
  });
});

describe('Organigramm', () => {
  it('gibt es erst ab Rang 2', () => {
    const s = quietState();
    expect(canAttachUnit(s)).toBe('not-available');
    const r2 = rank2State();
    expect(canAttachUnit(r2)).toBe('ok');
  });

  it('Sachgebiete verbrennen, erzeugen Vorgänge und machen weitere OEs teurer', () => {
    const s = rank2State();
    s.cash = 1e9;
    const rate0 = burnRate(s);
    const files0 = filesRate(s);
    const price0 = unitPrice(s);
    expect(attachUnit(s, null)).toBe('ok');
    expect(unitPrice(s)).toBeGreaterThan(price0);
    // Sachgebiet plus Parkinson-Effekt auf den Leitungsaufwand
    const expected = ORG_UNIT_TYPES.sachgebiet.rate + ORG.leadRate * ORG.parkinsonPerUnit;
    expect(burnRate(s) - rate0).toBeCloseTo(expected * globalMultiplier(s));
    expect(filesRate(s)).toBeGreaterThan(files0);
  });

  it('ist durch die Leitungsspanne begrenzt', () => {
    const s = rank2State();
    s.cash = 1e12;
    for (let i = 0; i < ORG_UNIT_TYPES.sachgebiet.slots; i++) expect(attachUnit(s)).toBe('ok');
    expect(canAttachUnit(s)).toBe('no-slot');
  });

  it('Zuständigkeit: +25 %, Doppelzuständigkeit noch einmal +50 %', () => {
    const s = rank2State();
    s.cash = 1e9;
    expect(responsibilityFactor(s, 'oeffentlichkeit')).toBe(1);
    attachUnit(s, 'oeffentlichkeit');
    expect(responsibilityFactor(s, 'oeffentlichkeit')).toBeCloseTo(1.25);
    attachUnit(s, 'oeffentlichkeit');
    expect(responsibilityFactor(s, 'oeffentlichkeit')).toBeCloseTo(1.75);
  });

  it('unbesetzte OEs verbrennen nichts und lassen sich günstiger wiederbesetzen', () => {
    const s = rank2State();
    s.cash = 1e9;
    attachUnit(s);
    const unit = s.org.units[0]!;
    unit.staffed = false;
    expect(restaffPrice(s, unit.id)).toBe(
      Math.ceil(ORG_UNIT_TYPES.sachgebiet.basePrice * ORG.restaffShare),
    );
    const cash = s.cash;
    expect(restaffUnit(s, unit.id)).toBe('ok');
    expect(unit.staffed).toBe(true);
    expect(cash - s.cash).toBe(restaffPrice(s, unit.id));
  });

  it('Erbhof: erhaltene OEs aus früheren Rängen geben +1 % je OE', () => {
    const s = rank2State();
    s.cash = 1e9;
    attachUnit(s);
    expect(heritageMultiplier(s)).toBe(1);
    s.rank = 3;
    expect(heritageMultiplier(s)).toBeCloseTo(1 + ORG.heritagePerUnit);
  });
});

describe('Spielstand mit Laufbahn', () => {
  it('überlebt Speichern und Laden', () => {
    const s = rank2State();
    s.cash = 1e9;
    attachUnit(s, 'reisen');
    s.network.parteibuch = true;
    const loaded = deserialize(serialize(s, 0)).state;
    expect(loaded.rank).toBe(2);
    expect(loaded.seilschaften).toBe(s.seilschaften);
    expect(loaded.network.parteibuch).toBe(true);
    expect(loaded.org.units).toEqual(s.org.units);
    expect(loaded.promotions).toEqual(s.promotions);
  });

  it('ergänzt alte Spielstände: Rang 1, Abfluss zählt zur Beurteilung', () => {
    const s = quietState();
    s.lifetimeSpent = 12345;
    const raw = JSON.parse(serialize(s, 0));
    for (const key of [
      'rank',
      'rankSpent',
      'seilschaften',
      'seilschaftenEarned',
      'network',
      'org',
      'promotions',
    ]) {
      delete raw.state[key];
    }
    const loaded = deserialize(JSON.stringify(raw)).state;
    expect(loaded.rank).toBe(1);
    expect(loaded.rankSpent).toBe(12345);
    expect(loaded.org.units).toEqual([]);
  });
});
