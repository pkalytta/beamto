import { describe, expect, it } from 'vitest';
import { AUDIT, BALANCE, OFFLINE, SCANDAL, SPECIAL_FUNDS } from '../src/content/balance';
import {
  HELP_BY_ID,
  HELP_CHAPTERS,
  HINT_IDS,
  HINTS,
  SACHGEBIET_PRICES,
  gameTime,
  seilschaftenFor,
  type HelpChapter,
  type HelpChapterId,
} from '../src/content/help';
import { NETWORK_NODES } from '../src/content/network';
import { ORG, ORG_UNIT_TYPES } from '../src/content/org';
import { RANKS, SEILSCHAFTEN } from '../src/content/ranks';
import {
  formatFactor,
  formatMoney,
  formatNumber,
  formatPercent,
  formatRate,
} from '../src/core/format';
import { DEFAULT_HINT_SETTINGS, HINT_SETTINGS_KEY, parseHintSettings } from '../src/core/hints';
import { SAVE_KEY, serialize, type SaveStorage } from '../src/core/save';
import { createInitialState } from '../src/core/state';
import { GameController } from '../src/game';
import { quietState } from './helpers';

/** Gesamter Text eines Kapitels (ohne „Ihr Stand“). */
function chapterText(chapter: HelpChapter): string {
  return [
    chapter.title,
    chapter.intro,
    ...chapter.sections.flatMap((s) => [
      s.title,
      ...s.text,
      ...(s.facts ?? []).flatMap((f) => [f.label, f.value]),
      s.note ?? '',
    ]),
  ].join('\n');
}

function text(id: HelpChapterId): string {
  return chapterText(HELP_BY_ID[id]);
}

describe('Dienstanweisung: Kapitel', () => {
  it('hat eindeutige Kapitel mit Einleitung und Abschnitten', () => {
    const ids = HELP_CHAPTERS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of HELP_CHAPTERS) {
      expect(c.intro.length).toBeGreaterThan(20);
      expect(c.sections.length).toBeGreaterThan(0);
      expect(HELP_BY_ID[c.id]).toBe(c);
    }
  });

  it('deckt alle Spielsysteme ab', () => {
    const titles = HELP_CHAPTERS.map((c) => c.title).join(' | ');
    for (const word of [
      'Quote',
      'Ausgabenkanäle',
      'Vergabevermerk',
      'Dezemberfieber',
      'Untersuchungsausschuss',
      'Rechnungshof',
      'Effizienz-Unfälle',
      'Fördermittelbescheid',
      'Sondermittel',
      'Anträge',
      'Verdienstorden',
      'Dienstschluss',
      'Beförderung',
      'Netzwerk-Baum',
      'Organigramm',
      'Glossar',
    ]) {
      expect(titles).toContain(word);
    }
    expect(text('organigramm')).toContain('Parkinson');
    expect(text('organigramm')).toContain('Erbhof');
    expect(text('organigramm')).toContain('Stelle ausschreiben');
  });

  it('erklärt die Haushaltsbegriffe im Glossar', () => {
    const terms = HELP_BY_ID.glossar.sections.map((s) => s.title).join(' | ');
    for (const term of [
      'Haushaltsansatz',
      'Kassenbestand',
      'Mittelabfluss',
      'Mittelabflussquote',
      'Haushaltsrest',
      'Sondermittel',
      'Vergabevermerk',
      'Bedarfsanmeldung',
      'Haushaltssperre',
      'Titel',
      'Titelgruppe',
    ]) {
      expect(terms).toContain(term);
    }
  });

  it('nennt die aktuellen Werte aus den Balancing-Konstanten', () => {
    const haushalt = text('haushalt');
    expect(haushalt).toContain(formatFactor(BALANCE.budgetGrowth));
    expect(haushalt).toContain(formatFactor(BALANCE.capacityBudgetFactor));
    expect(haushalt).toContain(formatPercent(BALANCE.budgetFloorShare, 0));
    expect(haushalt).toContain(formatPercent(AUDIT.reprimandBudgetCut, 0));

    const vorgaenge = text('vorgaenge');
    expect(vorgaenge).toContain(formatMoney(BALANCE.eurosPerFile));
    expect(vorgaenge).toContain(`höchstens ${formatNumber(BALANCE.filesCarryCap)}`);

    const skandal = text('skandal');
    expect(skandal).toContain(formatPercent(SCANDAL.levelThresholds[0], 0));
    expect(skandal).toContain(formatPercent(SCANDAL.levelThresholds[1], 0));
    expect(skandal).toContain(gameTime(SCANDAL.inquirySeconds));
    expect(skandal).toContain(`${formatNumber(SCANDAL.memoryGapFiles)} Vorgänge`);

    expect(text('rechnungshof')).toContain(gameTime(AUDIT.deadlineSeconds));
    expect(text('sondermittel')).toContain(formatPercent(SPECIAL_FUNDS.availableBelowShare, 0));
    expect(text('dienstschluss')).toContain(formatPercent(OFFLINE.efficiency, 0));
    expect(text('dezember')).toContain(formatFactor(BALANCE.decemberMultiplier));

    const org = text('organigramm');
    const sg = ORG_UNIT_TYPES.sachgebiet;
    expect(org).toContain(formatMoney(sg.basePrice));
    expect(org).toContain(formatRate(sg.rate));
    expect(org).toContain(formatPercent(ORG.parkinsonPerUnit, 0));
    expect(org).toContain(formatPercent(ORG.responsibilityBonus, 0));
    expect(org).toContain(formatPercent(ORG.duplicateBonus, 0));
    expect(org).toContain(formatPercent(ORG.duplicateBonusEarly, 0));
    expect(SACHGEBIET_PRICES).toEqual(
      Array.from({ length: sg.slots }, (_, i) => Math.ceil(sg.basePrice * sg.priceGrowth ** i)),
    );
    for (const price of SACHGEBIET_PRICES) expect(org).toContain(formatMoney(price));

    const career = text('befoerderung');
    for (const r of RANKS.filter((r) => r.playable)) {
      expect(career).toContain(formatMoney(r.appraisal[0]));
      expect(career).toContain(formatMoney(r.appraisal[1]));
      expect(career).toContain(formatMoney(r.startBudget));
    }
    expect(career).toContain(formatMoney(SEILSCHAFTEN.divisor));

    const network = text('netzwerk');
    expect(network).toContain(formatPercent(SEILSCHAFTEN.ratePerSeilschaft, 0));
    for (const node of NETWORK_NODES) expect(network).toContain(node.summary);
  });

  it('rechnet Seilschaften wie die Beförderung', () => {
    expect(seilschaftenFor(SEILSCHAFTEN.divisor * 9)).toBe(3);
    expect(seilschaftenFor(SEILSCHAFTEN.divisor * 15.9)).toBe(3);
  });

  it('zeigt „Ihr Stand“ für jeden Spielstand ohne Fehler', () => {
    const rank1 = createInitialState(3);
    const rank2 = createInitialState(3);
    rank2.rank = 2;
    rank2.org.units.push({
      id: 1,
      type: 'sachgebiet',
      code: 'SG Z 4.1',
      lead: 'N. N.',
      responsibility: 'buero',
      staffed: true,
      rank: 2,
    });
    for (const state of [rank1, rank2]) {
      for (const c of HELP_CHAPTERS) {
        for (const fact of c.live?.(state) ?? []) {
          expect(fact.label).not.toBe('');
          expect(fact.value).not.toContain('NaN');
        }
      }
    }
    const org = HELP_BY_ID.organigramm.live?.(rank2) ?? [];
    expect(org.map((f) => f.value)).toContain(`1 von ${ORG_UNIT_TYPES.sachgebiet.slots}`);
  });
});

describe('Umlaufzettel', () => {
  it('verweist auf vorhandene Kapitel und nennt echte Zahlen', () => {
    for (const id of HINT_IDS) expect(HELP_BY_ID[HINTS[id].chapter]).toBeDefined();
    expect(HINTS.rechnungshof.text).toContain(gameTime(AUDIT.deadlineSeconds));
    expect(HINTS.organigramm.text).toContain(formatMoney(ORG_UNIT_TYPES.sachgebiet.basePrice));
    expect(HINTS.rang2.text).toContain(formatMoney(RANKS[1]!.appraisal[0]));
  });

  it('liest Einstellungen tolerant', () => {
    expect(parseHintSettings(null)).toEqual(DEFAULT_HINT_SETTINGS);
    expect(parseHintSettings('{kaputt')).toEqual(DEFAULT_HINT_SETTINGS);
    expect(parseHintSettings('[1,2]')).toEqual(DEFAULT_HINT_SETTINGS);
    expect(
      parseHintSettings(
        JSON.stringify({ enabled: false, seen: ['netzwerk', 'quatsch', 'netzwerk', 3] }),
      ),
    ).toEqual({ enabled: false, seen: ['netzwerk'] });
  });
});

class MemoryStorage implements SaveStorage {
  readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

describe('GameController: Hilfe und Umlaufzettel', () => {
  const make = (storage: MemoryStorage) =>
    new GameController({ storage, now: () => 1_000, seed: () => 5 });

  it('öffnet die Dienstanweisung, auf Wunsch bei einem Kapitel', () => {
    const game = make(new MemoryStorage());
    expect(game.helpOpen.value).toBe(false);
    game.openHelp('skandal');
    expect(game.helpOpen.value).toBe(true);
    expect(game.helpChapter.value).toBe('skandal');
    expect(game.helpDeepLink.value).toBe(true);
    game.closeHelp();
    game.openHelp();
    expect(game.helpChapter.value).toBe('skandal');
    expect(game.helpDeepLink.value).toBe(false);
  });

  it('zeigt jeden Umlaufzettel nur einmal, auch nach Neustart', () => {
    const storage = new MemoryStorage();
    const game = make(storage);
    game.openNetwork();
    expect(game.hintQueue.value).toEqual(['netzwerk']);
    game.openNetwork();
    expect(game.hintQueue.value).toEqual(['netzwerk']);
    game.dismissHint();
    expect(game.hintQueue.value).toEqual([]);
    expect(storage.getItem(HINT_SETTINGS_KEY)).toContain('netzwerk');

    const again = make(storage);
    again.openNetwork();
    expect(again.hintQueue.value).toEqual([]);
  });

  it('meldet Rang 2 beim Laden und lässt sich abschalten und zurücksetzen', () => {
    const storage = new MemoryStorage();
    const s = quietState();
    s.rank = 2;
    storage.setItem(SAVE_KEY, serialize(s, 1_000));
    const game = make(storage);
    game.update(200);
    expect(game.hintQueue.value).toContain('rang2');

    game.setHintsEnabled(false);
    expect(game.hintQueue.value).toEqual([]);
    game.openOrgPlan();
    expect(game.hintQueue.value).toEqual([]);

    game.setHintsEnabled(true);
    expect(game.hintQueue.value).toEqual(['rang2', 'organigramm', 'stellenplan']);
    game.dismissHint();
    game.dismissHint();
    game.dismissHint();
    expect(game.hintSettings.value.seen).toEqual(['rang2', 'organigramm', 'stellenplan']);
    game.closeOrgPlan();
    game.resetHints();
    expect(game.hintSettings.value.seen).toEqual([]);
    expect(game.hintQueue.value).toEqual(['rang2']);
  });

  it('gehört nicht zum Spielstand', () => {
    const storage = new MemoryStorage();
    const game = make(storage);
    game.openNetwork();
    game.dismissHint();
    game.reset();
    expect(game.hintSettings.value.seen).toEqual(['netzwerk']);
    expect(storage.getItem(SAVE_KEY)).not.toContain('netzwerk');
  });
});
