import { describe, expect, it } from 'vitest';
import { BALANCE, OFFLINE, SCANDAL } from '../src/content/balance';
import { CHANNEL_BY_ID, CHANNEL_IDS } from '../src/content/channels';
import {
  UPGRADE_BY_ID,
  UPGRADE_IDS,
  UPGRADE_LIST,
  UPGRADE_PREVIEW,
  type UpgradeId,
} from '../src/content/upgrades';
import {
  burnRate,
  channelRate,
  clickValue,
  filesRate,
  nextPrice,
  nextPurchaseFiles,
  purchaseFiles,
} from '../src/core/economy';
import { applyOffline, offlineCapSeconds } from '../src/core/offline';
import { deserialize, serialize, type SaveStorage } from '../src/core/save';
import { scandalForClick, scandalForSpending } from '../src/core/scandal';
import { advance, buyChannel, clickBurn, closeYear } from '../src/core/simulation';
import type { GameState } from '../src/core/state';
import {
  buyUpgrade,
  canBuyUpgrade,
  describeEffect,
  listUpgrades,
  upgradeUnlocked,
} from '../src/core/upgrades';
import { GameController } from '../src/game';
import { quietState } from './helpers';

/** Ruhiger Spielstand mit viel Geld und Vorgängen. */
function richState(): GameState {
  const s = quietState();
  s.budget = 10_000_000;
  s.cash = 10_000_000;
  s.files = 100_000;
  return s;
}

/** Setzt ein Upgrade direkt (ohne Kosten), für Tests der Modifikatoren. */
function grant(s: GameState, ...ids: UpgradeId[]): void {
  for (const id of ids) s.upgrades[id] = true;
}

describe('Upgrades: Inhalte', () => {
  it('hat 12 bis 18 Anträge mit eindeutigen IDs', () => {
    expect(UPGRADE_IDS.length).toBeGreaterThanOrEqual(12);
    expect(UPGRADE_IDS.length).toBeLessThanOrEqual(18);
    expect(new Set(UPGRADE_IDS).size).toBe(UPGRADE_IDS.length);
  });

  it.each(UPGRADE_LIST.map((u) => [u.id, u] as const))('%s ist vollständig', (_id, def) => {
    expect(def.name.length).toBeGreaterThan(0);
    expect(def.flavor.length).toBeGreaterThan(0);
    expect(def.euros + def.files).toBeGreaterThan(0);
    expect(def.euros).toBeGreaterThanOrEqual(0);
    expect(def.files).toBeGreaterThanOrEqual(0);
    expect(def.effects.length).toBeGreaterThan(0);
    if (def.requires !== undefined) {
      expect(UPGRADE_IDS).toContain(def.requires);
      // Die Voraussetzung ist billiger, sonst stünde der Ausblick verkehrt herum.
      expect(UPGRADE_BY_ID[def.requires as UpgradeId].euros).toBeLessThan(def.euros);
    }
    if (def.requiresChannel) expect(CHANNEL_IDS).toContain(def.requiresChannel.id);
    for (const e of def.effects) {
      if ('factor' in e) expect(e.factor).toBeGreaterThan(0);
      if ('channels' in e && e.channels) {
        for (const c of e.channels) expect(CHANNEL_IDS).toContain(c);
      }
      const text = describeEffect(e);
      expect(text.label.length).toBeGreaterThan(0);
      expect(text.value).toMatch(/\d/);
    }
  });

  it('beschreibt Wirkungen mit deutscher Zahl und Einheit', () => {
    expect(describeEffect({ kind: 'channelRate', factor: 1.25 })).toEqual({
      label: 'Alle Kanäle',
      value: '×1,25',
    });
    expect(describeEffect({ kind: 'scandalGain', factor: 0.7 }).value).toBe('−30\u00a0%');
    expect(describeEffect({ kind: 'offlineCap', seconds: 8 * 3600 }).value).toBe('+8\u00a0h');
    expect(
      describeEffect({ kind: 'channelRate', factor: 2, channels: ['kanonenofen'] }).label,
    ).toBe(CHANNEL_BY_ID.kanonenofen.name);
  });
});

describe('Upgrades: Bewilligen', () => {
  it('ist zu Spielbeginn nichts bewilligt', () => {
    const s = quietState();
    expect(UPGRADE_IDS.every((id) => !s.upgrades[id])).toBe(true);
  });

  it('zählt den Preis als Mittelabfluss und verbraucht Vorgänge', () => {
    const s = richState();
    const def = UPGRADE_BY_ID.sonstiges;
    expect(canBuyUpgrade(s, 'sonstiges')).toBe('ok');
    expect(buyUpgrade(s, 'sonstiges')).toBe('ok');
    expect(s.upgrades.sonstiges).toBe(true);
    expect(s.cash).toBe(10_000_000 - def.euros);
    expect(s.spentThisYear).toBe(def.euros);
    expect(s.lifetimeSpent).toBe(def.euros);
    expect(s.files).toBe(100_000 - def.files);
    expect(s.news[0]).toContain(def.name);
  });

  it('bewilligt jeden Antrag nur einmal', () => {
    const s = richState();
    buyUpgrade(s, 'grosseScheine');
    const cash = s.cash;
    expect(buyUpgrade(s, 'grosseScheine')).toBe('granted');
    expect(s.cash).toBe(cash);
  });

  it('prüft Voraussetzungen: vorheriger Antrag', () => {
    const s = richState();
    expect(upgradeUnlocked(s, 'zweihand')).toBe(false);
    expect(buyUpgrade(s, 'zweihand')).toBe('locked');
    buyUpgrade(s, 'grosseScheine');
    expect(buyUpgrade(s, 'zweihand')).toBe('ok');
  });

  it('prüft Voraussetzungen: Kanalbestand', () => {
    const s = richState();
    const need = UPGRADE_BY_ID.brennstoffverordnung.requiresChannel?.owned ?? 0;
    s.owned.kanonenofen = need - 1;
    expect(canBuyUpgrade(s, 'brennstoffverordnung')).toBe('locked');
    s.owned.kanonenofen = need;
    expect(canBuyUpgrade(s, 'brennstoffverordnung')).toBe('ok');
  });

  it('lehnt ab, wenn Geld oder Vorgänge fehlen oder das Jahr abgeschlossen ist', () => {
    const s = quietState();
    s.cash = UPGRADE_BY_ID.sonstiges.euros - 1;
    s.files = 1_000;
    expect(buyUpgrade(s, 'sonstiges')).toBe('too-expensive');
    s.cash = 1_000_000;
    s.files = UPGRADE_BY_ID.sonstiges.files - 1;
    expect(buyUpgrade(s, 'sonstiges')).toBe('not-enough-files');
    s.files = 1_000;
    closeYear(s);
    expect(buyUpgrade(s, 'sonstiges')).toBe('year-closed');
    expect(s.upgrades.sonstiges).toBe(false);
  });

  it('bleibt über den Jahreswechsel bewilligt und übersteht Speichern und Laden', () => {
    const s = richState();
    buyUpgrade(s, 'durchschlag');
    const loaded = deserialize(serialize(s, 0)).state;
    expect(loaded).toEqual(s);
    expect(loaded.upgrades.durchschlag).toBe(true);
  });

  it('ergänzt beim Laden fehlende oder ungültige Einträge', () => {
    const s = richState();
    const raw = JSON.parse(serialize(s, 0)) as { state: Record<string, unknown> };
    delete raw.state.upgrades;
    expect(deserialize(JSON.stringify(raw)).state.upgrades).toEqual(quietState().upgrades);

    raw.state.upgrades = { durchschlag: true, sonstiges: 'ja', gibtsnicht: true };
    const loaded = deserialize(JSON.stringify(raw)).state.upgrades;
    expect(loaded.durchschlag).toBe(true);
    expect(loaded.sonstiges).toBe(false);
    expect(loaded).not.toHaveProperty('gibtsnicht');
    expect(Object.keys(loaded).sort()).toEqual([...UPGRADE_IDS].sort());
  });
});

describe('Upgrades: Antragsliste', () => {
  it('zeigt alle bezahlbaren und die nächsten zu teuren Anträge, keine gesperrten', () => {
    const s = quietState();
    s.cash = 1_000;
    s.files = 1_000;
    const { offers, granted } = listUpgrades(s);
    expect(granted).toEqual([]);
    const affordable = offers.filter((id) => canBuyUpgrade(s, id) === 'ok');
    expect(affordable).toEqual(['grosseScheine']);
    expect(offers).toHaveLength(1 + UPGRADE_PREVIEW);
    for (const id of offers) expect(upgradeUnlocked(s, id)).toBe(true);
    // Nach Preis sortiert
    const prices = offers.map((id) => UPGRADE_BY_ID[id].euros);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  it('führt Bewilligtes getrennt und schaltet Folgeanträge frei', () => {
    const s = richState();
    expect(listUpgrades(s).offers).not.toContain('zweihand');
    buyUpgrade(s, 'grosseScheine');
    const { offers, granted } = listUpgrades(s);
    expect(granted).toEqual(['grosseScheine']);
    expect(offers).not.toContain('grosseScheine');
    expect(offers).toContain('zweihand');
  });
});

describe('Upgrades: Modifikatoren', () => {
  it('vervielfacht nur den betroffenen Kanal', () => {
    const s = quietState();
    s.owned.papierkorb = 5;
    s.owned.kanonenofen = 2;
    const tonne = channelRate(s, 'papierkorb');
    const ofen = channelRate(s, 'kanonenofen');
    grant(s, 'normPapierkorb');
    expect(channelRate(s, 'papierkorb')).toBeCloseTo(tonne * 2);
    expect(channelRate(s, 'kanonenofen')).toBeCloseTo(ofen);
  });

  it('multipliziert globale und kanalbezogene Faktoren', () => {
    const s = quietState();
    s.owned.papierkorb = 5;
    const before = burnRate(s);
    grant(s, 'normPapierkorb', 'deckungsfaehig', 'stabsstelle');
    expect(burnRate(s)).toBeCloseTo(before * 2 * 1.25 * 1.5);
  });

  it('erhöht den Klickwert, Skandal wächst mit dem Betrag', () => {
    const s = quietState();
    const scandalBefore = scandalForClick(s);
    grant(s, 'grosseScheine', 'zweihand');
    expect(clickValue(s)).toBe(BALANCE.clickValue * 4);
    expect(scandalForClick(s)).toBeCloseTo(scandalBefore * 4);
    expect(clickBurn(s)).toBe(BALANCE.clickValue * 4);
    expect(s.spentThisYear).toBe(BALANCE.clickValue * 4);
  });

  it('vervielfacht die Vorgänge (Durchschlag × dreifach = ×3)', () => {
    const s = quietState();
    s.owned.sachbearbeitung = 4;
    const before = filesRate(s);
    grant(s, 'durchschlag', 'dreifach');
    expect(filesRate(s)).toBeCloseTo(before * 3);
    const files = s.files;
    advance(s, 10);
    expect(s.files - files).toBeCloseTo(before * 3 * 10);
  });

  it('dämpft oder verstärkt den Skandal-Anstieg', () => {
    const s = quietState();
    const base = scandalForSpending(s, 1_000, 1);
    grant(s, 'sonstiges');
    expect(scandalForSpending(s, 1_000, 1)).toBeCloseTo(base * 0.7);
    grant(s, 'freihaendig');
    expect(scandalForSpending(s, 1_000, 1)).toBeCloseTo(base * 0.7 * 1.15);
    expect(scandalForClick(s)).toBeCloseTo(
      scandalForSpending(s, BALANCE.clickValue, SCANDAL.visibilityWeight[3]),
    );
  });

  it('gewährt Nachlass auf Kanalpreise, auch beim Vergabevermerk', () => {
    const s = richState();
    s.owned.dienstreise = 3;
    const price = nextPrice(s, 'dienstreise');
    grant(s, 'rahmenvertrag');
    const discounted = nextPrice(s, 'dienstreise');
    expect(discounted).toBe(Math.ceil(CHANNEL_BY_ID.dienstreise.basePrice * 1.15 ** 3 * 0.9));
    expect(discounted).toBeLessThan(price);
    expect(nextPurchaseFiles(s, 'dienstreise')).toBe(purchaseFiles(discounted));
    const cash = s.cash;
    expect(buyChannel(s, 'dienstreise')).toBe('ok');
    expect(cash - s.cash).toBe(discounted);
  });

  it('senkt die Vorgänge je Kauf (freihändige Vergabe)', () => {
    const s = richState();
    s.owned.fortbildung = 4;
    const full = nextPurchaseFiles(s, 'fortbildung');
    grant(s, 'freihaendig');
    const reduced = nextPurchaseFiles(s, 'fortbildung');
    expect(reduced).toBe(Math.ceil((nextPrice(s, 'fortbildung') * 0.6) / BALANCE.eurosPerFile));
    expect(reduced).toBeLessThan(full);
    const files = s.files;
    buyChannel(s, 'fortbildung');
    expect(files - s.files).toBe(reduced);
  });

  it('verstärkt das Dezemberfieber', () => {
    const s = quietState();
    s.owned.papierkorb = 1;
    s.elapsedInYear = 11 * BALANCE.monthSeconds + 1;
    const rate = CHANNEL_BY_ID.papierkorb.ratePerUnit;
    expect(burnRate(s)).toBeCloseTo(rate * BALANCE.decemberMultiplier);
    grant(s, 'viertesQuartal');
    expect(burnRate(s)).toBeCloseTo(rate * (BALANCE.decemberMultiplier + 1));
    s.elapsedInYear = 0;
    expect(burnRate(s)).toBeCloseTo(rate);
  });

  it('verlängert den Dienstschluss (Vertrauensarbeitszeit)', () => {
    const a = quietState();
    const b = quietState();
    grant(b, 'vertrauensarbeitszeit');
    expect(offlineCapSeconds(a)).toBe(OFFLINE.maxSeconds);
    expect(offlineCapSeconds(b)).toBe(OFFLINE.maxSeconds + 8 * 3600);
    const away = OFFLINE.maxSeconds + 4 * 3600;
    expect(applyOffline(a, away).capped).toBe(true);
    const r = applyOffline(b, away);
    expect(r.capped).toBe(false);
    expect(r.seconds).toBe(away);
  });

  it('ändert ohne bewilligte Anträge nichts', () => {
    const s = quietState();
    s.owned.papierkorb = 3;
    expect(channelRate(s, 'papierkorb')).toBeCloseTo(3 * CHANNEL_BY_ID.papierkorb.ratePerUnit);
    expect(clickValue(s)).toBe(BALANCE.clickValue);
    expect(nextPrice(s, 'papierkorb')).toBe(Math.ceil(50 * 1.15 ** 3));
  });
});

describe('GameController.buyUpgrade', () => {
  it('bewilligt über den Controller und meldet die Änderung', () => {
    const storage: SaveStorage = { getItem: () => null, setItem: () => undefined };
    const game = new GameController({ storage, now: () => 0, seed: () => 5 });
    game.state.files = 100;
    const version = game.version.value;
    expect(game.buyUpgrade('grosseScheine')).toBe('ok');
    expect(game.state.upgrades.grosseScheine).toBe(true);
    expect(game.state.spentThisYear).toBe(UPGRADE_BY_ID.grosseScheine.euros);
    expect(game.version.value).toBeGreaterThan(version);
    expect(game.buyUpgrade('grosseScheine')).toBe('granted');
  });
});
