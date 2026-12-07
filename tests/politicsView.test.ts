import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/content/balance';
import { CARETAKER, PARTY_IDS, YEAR_MODIFIERS, type PartyId } from '../src/content/politics';
import { holdElection } from '../src/core/politics';
import { formatPercent } from '../src/core/format';
import type { ElectionResult, PoliticsLogEntry } from '../src/core/politicsEffects';
import { closeYear } from '../src/core/simulation';
import type { GameState } from '../src/core/state';
import {
  chronicle,
  chronicleRow,
  circularItems,
  contractView,
  dateIn,
  electionOrder,
  electionStages,
  electionVerdict,
  jubileeOffers,
  leadershipView,
  modifierChips,
  othersShare,
  policyCutText,
} from '../src/ui/politicsView';
import { quietState } from './helpers';

const MONTH = BALANCE.monthSeconds;

function result(overrides: Partial<ElectionResult> = {}): ElectionResult {
  const shares: Record<PartyId, number> = {
    psm: 0.3,
    bzd: 0.15,
    lhd: 0.14,
    lws: 0.16,
    udt: 0.12,
    bne: 0.09,
  };
  return {
    year: 2030,
    shares,
    party: 'psm',
    partner: null,
    recount: false,
    scandal: 0.1,
    ...overrides,
  };
}

function withModifiers(s: GameState, ...ids: GameState['politics']['modifiers']): GameState {
  s.politics.modifierYear = s.year;
  s.politics.modifiers = ids;
  return s;
}

describe('Datum', () => {
  it('rechnet Spielzeit in Kalenderdaten um', () => {
    expect(dateIn(2027, 0)).toBe('01.01.');
    expect(dateIn(2027, 2 * MONTH - 1e-3)).toBe('28.02.');
    expect(dateIn(2028, 2 * MONTH - 1e-3)).toBe('29.02.');
    expect(dateIn(2027, 12 * MONTH)).toBe('31.12.');
  });
});

describe('Hausleitung', () => {
  it('kommissarisch bis zur ersten Wahl', () => {
    const v = leadershipView(quietState());
    expect(v.abbr).toBe(CARETAKER.abbr);
    expect(v.color).toBeNull();
    expect(v.nextElection).toBe(2030);
  });

  it('Große Koalition mit beiden Farben', () => {
    const s = quietState();
    s.politics.leadership = { party: 'psm', partner: 'udt', since: 2031 };
    s.year = 2031;
    const v = leadershipView(s);
    expect(v.abbr).toBe('PSM + UdT');
    expect(v.coalition).toBe(true);
    expect(v.partnerColor).not.toBeNull();
    expect(v.minister).toBe('Dr. Helga Ausgewogen');
    expect(v.nextElection).toBe(2034);
  });

  it('im Jahresabschluss des Wahljahrs zählt schon die nächste Wahl', () => {
    const s = quietState();
    s.year = 2030;
    closeYear(s);
    expect(leadershipView(s).nextElection).toBe(2034);
  });
});

describe('Anzeige-Chips', () => {
  it('leer ohne Ereignisse und im Jahresabschluss', () => {
    const s = withModifiers(quietState(), 'jubilee');
    expect(modifierChips(quietState())).toEqual([]);
    closeYear(s);
    expect(modifierChips(s)).toEqual([]);
  });

  it('Wahlkampf und Haushaltssperre mit Enddatum', () => {
    const s = quietState();
    s.year = 2030;
    s.elapsedInYear = 7 * MONTH;
    s.politics.freezeUntil = s.playTime + 2 * MONTH;
    const chips = modifierChips(s);
    expect(chips.map((c) => c.id)).toEqual(['campaign', 'freeze']);
    expect(chips[1]?.detail).toContain('bis 30.09.');
    expect(chips[1]?.tone).toBe('bad');
  });

  it('vorläufige Haushaltsführung nur, solange sie läuft', () => {
    const s = withModifiers(quietState(), 'provisional');
    expect(modifierChips(s)).toEqual([]);
    s.politics.provisionalUntil = s.playTime + 2 * MONTH;
    const chip = modifierChips(s)[0];
    expect(chip?.label).toBe(YEAR_MODIFIERS.provisional.name);
    expect(chip?.detail).toContain('Bis 28.02.');
  });

  it('Nachtrag: angekündigt, abrufbar, abgerufen', () => {
    const s = withModifiers(quietState(), 'supplementary');
    s.budget = 1_000_000;
    expect(modifierChips(s)[0]?.detail).toMatch(/^Ab Juli/);
    s.elapsedInYear = 6 * MONTH + 1;
    expect(modifierChips(s)[0]?.detail).toMatch(/^Abrufbar: \+250/);
    s.politics.supplementaryPaid = 250_000;
    expect(modifierChips(s)[0]?.detail).toContain('abgerufen');
  });

  it('Schuldenbremse und Jubiläum', () => {
    const s = quietState();
    s.year = 2033;
    withModifiers(s, 'debtBrake', 'jubilee');
    const chips = modifierChips(s);
    expect(chips.map((c) => c.id)).toEqual(['debtBrake', 'jubilee']);
    expect(chips[1]?.label).toContain('75 Jahre');
  });
});

describe('Jubiläumsangebote', () => {
  it('nur im Jubiläumsjahr, mit Preis und Status', () => {
    const s = quietState();
    expect(jubileeOffers(s)).toEqual([]);
    s.year = 2033;
    withModifiers(s, 'jubilee');
    s.budget = s.cash = 1000;
    s.files = 30;
    const offers = jubileeOffers(s);
    expect(offers.map((o) => [o.id, o.price, o.status])).toEqual([
      ['festschrift', 150, 'ok'],
      ['festakt', 300, 'not-enough-files'],
    ]);
  });
});

describe('Wahlabend', () => {
  it('drei Stufen, die letzte ist das Ergebnis, alle mit gleicher Summe', () => {
    const r = result();
    const stages = electionStages(r);
    expect(stages.map((st) => st.time)).toEqual(['18:00', '20:15', '23:59']);
    expect(stages[2]?.shares).toEqual(r.shares);
    const total = PARTY_IDS.reduce((sum, id) => sum + r.shares[id], 0);
    for (const st of stages) {
      expect(PARTY_IDS.reduce((sum, id) => sum + st.shares[id], 0)).toBeCloseTo(total);
    }
    expect(stages[0]?.shares).not.toEqual(r.shares);
    expect(electionStages(r)).toEqual(stages);
  });

  it('Sonstige, Reihenfolge und Urteil', () => {
    const r = result();
    expect(othersShare(r)).toBeCloseTo(0.04);
    expect(electionOrder(r)[0]).toBe('psm');
    expect(electionOrder(r).at(-1)).toBe('bne');
    expect(electionVerdict(r)).toHaveLength(1);
    expect(electionVerdict(r)[0]).toContain('allein');

    const groko = result({
      party: 'lws',
      partner: 'psm',
      recount: true,
      scandal: 0.6,
      shares: { psm: 0.2, bzd: 0.15, lhd: 0.14, lws: 0.21, udt: 0.15, bne: 0.11 },
    });
    const lines = electionVerdict(groko);
    expect(lines[0]).toContain('Große Koalition aus LWS');
    expect(lines[0]).toContain(formatPercent(0.21, 1));
    expect(lines[1]).toContain('Parteibuch');
    expect(lines[2]).toContain(formatPercent(0.6, 0));
  });

  it('funktioniert mit einer echten Wahl', () => {
    const s = quietState(13);
    s.year = 2030;
    const r = holdElection(s);
    expect(electionStages(r)).toHaveLength(3);
    expect(electionVerdict(r).length).toBeGreaterThan(0);
  });
});

describe('Koalitionsvertrag', () => {
  it('keiner bei kommissarischer Hausleitung', () => {
    expect(contractView({ party: null, partner: null, since: 2027 })).toBeNull();
  });

  it('Alleinregierung: volle Wirkungen, nichts entfällt', () => {
    const c = contractView({ party: 'bne', partner: null, since: 2031 })!;
    expect(c.term).toBe('2031–2034');
    expect(c.title).toBe('Koalitionsvertrag');
    expect(c.minister.name).toBe('Ole Offenherz');
    expect(c.parties).toHaveLength(1);
    expect(c.parties[0]?.halved).toBe(false);
    expect(c.parties[0]?.drawbacks.map((d) => d.label)).toContain('Sondermittel gesperrt');
    expect(c.parties[0]?.dropped).toEqual([]);
  });

  it('Große Koalition: halbiert, Schalter entfallen', () => {
    const c = contractView({ party: 'bzd', partner: 'bne', since: 2035 })!;
    expect(c.title).toBe('Koalitionsvertrag der Großen Koalition');
    expect(c.ministerParty).toBe('BZD');
    expect(c.parties.map((p) => p.id)).toEqual(['bzd', 'bne']);
    const [bzd, bne] = c.parties;
    expect(bzd?.halved).toBe(true);
    expect(bzd?.boosts.map((b) => b.value)).toEqual(['×1,5']);
    expect(bzd?.dropped.map((d) => d.label)).toEqual(['IT und Lizenzen ohne Genehmigung']);
    expect(bne?.dropped.map((d) => d.label)).toEqual(['Sondermittel gesperrt']);
  });
});

describe('Haushaltsrundschreiben', () => {
  it('ein Punkt je Modifikator, mit gekürztem Ansatz', () => {
    const s = quietState();
    s.year = 2033;
    withModifiers(s, 'provisional', 'debtBrake', 'jubilee');
    s.politics.budgetCut = { year: 2033, before: 1000, after: 800 };
    const items = circularItems(s);
    expect(items.map((i) => i.id)).toEqual(['provisional', 'debtBrake', 'jubilee']);
    expect(items[1]?.text).toMatch(/gekürzt/);
    expect(items[2]?.title).toContain('75 Jahre');
    expect(policyCutText(s)).toBeNull();
  });

  it('Kürzung durch die Hausleitung ohne Schuldenbremse', () => {
    const s = quietState();
    s.politics.budgetCut = { year: s.year, before: 1000, after: 800 };
    expect(policyCutText(s)).toContain('Globale Minderausgabe');
    s.politics.budgetCut = { year: s.year - 1, before: 1000, after: 800 };
    expect(policyCutText(s)).toBeNull();
  });
});

describe('Chronik', () => {
  it('jede Art hat eine Zeile, neueste zuerst', () => {
    const entries: PoliticsLogEntry[] = [
      { year: 2030, month: 11, kind: 'election', party: 'psm', partner: 'udt' },
      { year: 2031, month: 0, kind: 'provisional' },
      { year: 2031, month: 6, kind: 'supplementary', amount: 1000 },
      { year: 2032, month: 0, kind: 'debtBrake' },
      { year: 2032, month: 11, kind: 'debtBrakeReward', amount: 1 },
      { year: 2032, month: 3, kind: 'freeze' },
      { year: 2033, month: 0, kind: 'jubilee' },
    ];
    for (const e of entries) {
      const row = chronicleRow(e);
      expect(row.year).toBe(e.year);
      expect(row.text.length).toBeGreaterThan(0);
    }
    expect(chronicleRow(entries[0]!).text).toBe('Wahl: Große Koalition PSM + UdT');
    expect(chronicleRow(entries[0]!).month).toBe('Dezember');
    expect(chronicleRow(entries[4]!).text).toContain('1 Seilschaft');
    expect(chronicleRow({ ...entries[4]!, amount: 2 }).text).toContain('2 Seilschaften');

    const s = quietState();
    s.politics.log = entries;
    const rows = chronicle(s);
    expect(rows[0]?.year).toBe(2033);
    expect(rows.at(-1)?.year).toBe(2030);
  });
});
