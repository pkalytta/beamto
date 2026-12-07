import { signal } from '@preact/signals';
import { describe, expect, it } from 'vitest';
import { ORDER_IDS } from '../src/content/achievements';
import { CHANNEL_BY_ID, channelsForRank } from '../src/content/channels';
import { CONSULTING, CONSULTING_FIRM_BY_ID, CONSULTING_FIRM_IDS } from '../src/content/consulting';
import {
  PHASE_AUSSCHREIBUNG,
  PROJECT_BY_ID,
  PROJECT_IDS,
  VENDOR_IDS,
} from '../src/content/projects';
import { LOBBY_OFFER_IDS } from '../src/content/lobby';
import { commissionConsulting } from '../src/core/consulting';
import { commissionProject } from '../src/core/projects';
import type { GameState } from '../src/core/state';
import {
  attentionGameId,
  attentionItems,
  DEFAULT_ATTENTION_SETTINGS,
  inScope,
  markSeen,
  MAX_SEEN,
  parseAttentionSettings,
  scopeMatcher,
  SEEN_DETAIL,
  SEEN_ENTRY,
  SEEN_TAB,
  syncAttentionGame,
  unseenItems,
  type AttentionScope,
  type AttentionSettings,
} from '../src/ui/attention';
import {
  ATTENTION_SETTINGS_KEY,
  AttentionStore,
  loadAttentionSettings,
  saveAttentionSettings,
  type AttentionStorage,
} from '../src/ui/attentionStore';
import { quietState } from './helpers';

function keys(state: GameState, scope?: AttentionScope): string[] {
  return attentionItems(state)
    .filter((i) => !scope || inScope(i.area, [scope]))
    .map((i) => i.key);
}

/** Einfacher Speicher wie localStorage. */
class MemoryStorage implements AttentionStorage {
  readonly data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
}

/** Spiel-Attrappe für den Speicher: Zustand und Versionszähler. */
function fakeGame(state: GameState) {
  return { state, version: signal(0) };
}

function rich(state: GameState): GameState {
  state.cash = 1e15;
  state.budget = 1e15;
  state.files = 1e9;
  return state;
}

describe('Hinweis-Punkte: Modell', () => {
  it('liefert im Startzustand die Kanäle und den Katalog von Rang 1, sonst nichts Dringendes', () => {
    const s = quietState();
    const k = keys(s);
    for (const id of channelsForRank(1)) expect(k).toContain(`kanal:${id}`);
    expect(keys(s, 'projekte.katalog').length).toBeGreaterThan(0);
    expect(keys(s, 'netzwerk')).toEqual([]);
    expect(keys(s, 'organigramm')).toEqual([]);
    expect(keys(s, 'beratung')).toEqual([]);
    expect(keys(s, 'akte')).toEqual([]);
    expect(keys(s, 'lobby')).toEqual([]);
  });

  it('hat eindeutige Schlüssel', () => {
    const s = rich(quietState());
    s.rank = 3;
    const k = keys(s);
    expect(new Set(k).size).toBe(k.length);
  });

  it('ist rein: der Zustand bleibt unverändert', () => {
    const s = rich(quietState());
    s.rank = 3;
    const before = JSON.stringify(s);
    attentionItems(s);
    expect(JSON.stringify(s)).toBe(before);
  });

  it('meldet neue Kanäle nach der Beförderung', () => {
    const s = quietState();
    const before = new Set(keys(s, 'kanaele'));
    s.rank = 2;
    const fresh = keys(s, 'kanaele').filter((k) => !before.has(k));
    const newChannels = channelsForRank(2).filter((id) => !channelsForRank(1).includes(id));
    expect(newChannels.length).toBeGreaterThan(0);
    for (const id of newChannels) expect(fresh).toContain(`kanal:${id}`);
  });

  it('meldet bezahlbare Genehmigungen und Anträge einmal je Rang', () => {
    const s = rich(quietState());
    const approval = channelsForRank(1).find((id) => (CHANNEL_BY_ID[id].approvalFiles ?? 0) > 0);
    expect(approval).toBeDefined();
    expect(keys(s, 'kanaele')).toContain(`kanal:genehmigung:${approval}:1`);
    expect(keys(s, 'antraege').every((k) => k.endsWith(':1'))).toBe(true);
    expect(keys(s, 'antraege').length).toBeGreaterThan(0);
    s.files = 0;
    s.cash = 0;
    expect(keys(s, 'antraege')).toEqual([]);
  });

  it('meldet Seilschaften nur, wenn ein Knoten bezahlbar ist, mit den erhaltenen im Schlüssel', () => {
    const s = quietState();
    s.seilschaften = 1;
    s.seilschaftenEarned = 1;
    expect(keys(s, 'netzwerk')).toEqual(['netzwerk:1']);
    s.seilschaften = 0;
    expect(keys(s, 'netzwerk')).toEqual([]);
  });

  it('meldet freie Plätze im Organigramm erst ab Rang 2 und wenn bezahlbar', () => {
    const s = quietState();
    s.cash = 1e12;
    expect(keys(s, 'organigramm')).toEqual([]);
    s.rank = 2;
    // Dazu der Stellenplan: freie, bezahlbare Planstelle am eigenen Knoten.
    expect(keys(s, 'organigramm')).toEqual([`org:frei:2:${s.org.nextId}`, 'org:stelle:2:0:0']);
    s.cash = 0;
    expect(keys(s, 'organigramm')).toEqual([]);
  });

  it('meldet Orden, Beförderung und Vermerke in der Personalakte', () => {
    const s = quietState();
    const order = ORDER_IDS[0]!;
    s.orders[order] = s.year;
    s.rankSpent = 1e12;
    s.notes = [
      { year: 2027, month: 3, kind: 'graubuch', memoryGap: false },
      { year: 2027, month: 3, kind: 'graubuch', memoryGap: false },
    ];
    expect(keys(s, 'akte.orden')).toEqual([`akte:orden:${order}`]);
    expect(keys(s, 'akte.beurteilungen')).toEqual(['akte:beurteilung:1:2']);
    expect(keys(s, 'akte.vermerke')).toEqual([
      'akte:vermerk:2027-3-graubuch-1',
      'akte:vermerk:2027-3-graubuch-2',
    ]);
  });

  it('meldet Projekte: Go-Live ins Altsystem, abgebrochene nicht', () => {
    const s = rich(quietState());
    const def = PROJECT_IDS[0]!;
    s.projects.legacy.push(
      { uid: 5, def, vendor: null, since: 2027, aborted: false, orphaned: false, rate: 1 },
      { uid: 6, def, vendor: null, since: 2027, aborted: true, orphaned: false, rate: 1 },
    );
    expect(keys(s, 'projekte.keller')).toEqual(['projekte:live:5']);
  });

  it('meldet offene Zuschläge laufender Projekte', () => {
    const s = rich(quietState());
    const id = PROJECT_IDS.find(
      (p) => PROJECT_BY_ID[p].type === 'it' && PROJECT_BY_ID[p].minRank === 1,
    );
    expect(id).toBeDefined();
    expect(commissionProject(s, id!)).toBe('ok');
    const p = s.projects.active[0]!;
    expect(p.type).toBe('it');
    expect(keys(s, 'projekte.laufend')).toEqual([]);
    if (p.type !== 'it') return;
    p.phase = PHASE_AUSSCHREIBUNG;
    p.elapsed = 1e9;
    expect(keys(s, 'projekte.laufend')).toEqual([`projekte:zuschlag:${p.uid}`]);
    p.vendor = VENDOR_IDS[0]!;
    expect(keys(s, 'projekte.laufend')).toEqual([]);
  });

  it('meldet Beratung: neues Haus und nahende Kündigungsfrist', () => {
    const s = rich(quietState());
    expect(keys(s, 'beratung')).toEqual([]);
    s.rank = 2;
    const firms = keys(s, 'beratung');
    expect(firms.length).toBeGreaterThan(0);
    expect(firms.every((k) => k.startsWith('beratung:haus:'))).toBe(true);
    const firm = CONSULTING_FIRM_IDS[0]!;
    expect(commissionConsulting(s, firm)).toBe('ok');
    const e = s.consulting.engagements[0]!;
    const frist = (): string[] =>
      keys(s, 'beratung').filter((k) => k.startsWith('beratung:frist:'));
    expect(frist()).toEqual([]);
    // 15 s bevor die Kündigungsfrist (30 s vor Laufzeitende) abläuft.
    e.elapsed = CONSULTING_FIRM_BY_ID[firm].seconds - CONSULTING.noticeSeconds - 15;
    expect(frist()).toEqual([`beratung:frist:${e.uid}:0`]);
    e.cancelled = true;
    expect(frist()).toEqual([]);
    e.cancelled = false;
    e.elapsed = CONSULTING_FIRM_BY_ID[firm].seconds - 10;
    expect(frist()).toEqual([]);
  });

  it('meldet ein Lobby-Angebot, solange es am Empfang liegt', () => {
    const s = quietState();
    const id = LOBBY_OFFER_IDS[0]!;
    s.lobby.offer = { id, expiresAt: 120 };
    expect(keys(s, 'lobby')).toEqual([`lobby:angebot:${id}:120`]);
    s.lobby.offer = null;
    expect(keys(s, 'lobby')).toEqual([]);
  });

  it('ordnet Oberbereiche zu', () => {
    expect(inScope('projekte.keller', ['projekte'])).toBe(true);
    expect(inScope('akte.orden', ['akte'])).toBe(true);
    expect(inScope('akte.orden', ['akte.vermerke'])).toBe(false);
    expect(inScope('kanaele', ['projekte', 'kanaele'])).toBe(true);
  });
});

describe('Hinweis-Punkte: Gesehen-Logik', () => {
  const all = (): boolean => true;

  function baseline(state: GameState): AttentionSettings {
    return syncAttentionGame(
      DEFAULT_ATTENTION_SETTINGS,
      attentionGameId(state),
      attentionItems(state),
    );
  }

  it('zeigt beim ersten Start nichts für Bestehendes', () => {
    const s = rich(quietState());
    const settings = baseline(s);
    expect(settings.game).toBe(attentionGameId(s));
    expect(unseenItems(settings, attentionGameId(s), attentionItems(s), all, SEEN_TAB)).toEqual([]);
  });

  it('zeigt nichts, solange das Spiel nicht abgeglichen ist oder die Punkte aus sind', () => {
    const s = quietState();
    const items = attentionItems(s);
    expect(
      unseenItems(DEFAULT_ATTENTION_SETTINGS, attentionGameId(s), items, all, SEEN_DETAIL),
    ).toEqual([]);
    const off = { ...baseline(s), enabled: false, seen: {} };
    expect(unseenItems(off, attentionGameId(s), items, all, SEEN_DETAIL)).toEqual([]);
  });

  it('löst Stufe für Stufe auf: Reiter, Einstieg, Inhalt', () => {
    const s = quietState();
    let settings = baseline(s);
    s.seilschaften = 1;
    s.seilschaftenEarned = 1;
    const id = attentionGameId(s);
    const items = attentionItems(s);
    const net = scopeMatcher(['netzwerk']);
    expect(unseenItems(settings, id, items, net, SEEN_TAB)).toHaveLength(1);

    settings = markSeen(settings, items, net, SEEN_TAB);
    expect(unseenItems(settings, id, items, net, SEEN_TAB)).toEqual([]);
    expect(unseenItems(settings, id, items, net, SEEN_ENTRY)).toHaveLength(1);

    settings = markSeen(settings, items, net, SEEN_DETAIL);
    expect(unseenItems(settings, id, items, net, SEEN_ENTRY)).toEqual([]);
    expect(unseenItems(settings, id, items, net, SEEN_DETAIL)).toEqual([]);
    // Eine niedrigere Stufe setzt nichts zurück.
    expect(markSeen(settings, items, net, SEEN_TAB)).toBe(settings);
  });

  it('lässt dauerhafte Zustände nicht wiederkommen, erst bei echter Änderung', () => {
    const s = quietState();
    let settings = baseline(s);
    const id = attentionGameId(s);
    s.seilschaften = 1;
    s.seilschaftenEarned = 1;
    settings = markSeen(settings, attentionItems(s), all, SEEN_DETAIL);
    // Ausgegeben, später wieder genug (z. B. Rückerstattung): gleicher Schlüssel, kein Punkt.
    s.seilschaften = 0;
    expect(unseenItems(settings, id, attentionItems(s), all, SEEN_DETAIL)).toEqual([]);
    s.seilschaften = 1;
    expect(unseenItems(settings, id, attentionItems(s), all, SEEN_DETAIL)).toEqual([]);
    // Neue Seilschaften bei der Beförderung: neuer Schlüssel, neuer Punkt.
    s.seilschaften = 3;
    s.seilschaftenEarned = 3;
    expect(
      unseenItems(settings, id, attentionItems(s), all, SEEN_DETAIL).map((i) => i.key),
    ).toEqual(['netzwerk:3']);
  });

  it('markiert nur passende Bereiche und Bezüge', () => {
    const s = quietState();
    let settings = baseline(s);
    const id = attentionGameId(s);
    s.rank = 2;
    const items = attentionItems(s);
    const fresh = unseenItems(settings, id, items, scopeMatcher(['kanaele']), SEEN_DETAIL);
    expect(fresh.length).toBeGreaterThan(1);
    const first = fresh[0]!;
    settings = markSeen(settings, items, scopeMatcher(['kanaele'], first.ref), SEEN_DETAIL);
    const rest = unseenItems(settings, id, items, scopeMatcher(['kanaele']), SEEN_DETAIL);
    expect(rest).toHaveLength(fresh.length - 1);
    expect(rest.some((i) => i.ref === first.ref)).toBe(false);
  });

  it('beginnt ein anderes Spiel ohne Punkte', () => {
    const a = quietState(1);
    const b = quietState(2);
    expect(attentionGameId(a)).not.toBe(attentionGameId(b));
    const settings = baseline(a);
    const synced = syncAttentionGame(settings, attentionGameId(b), attentionItems(b));
    expect(synced.game).toBe(attentionGameId(b));
    expect(unseenItems(synced, attentionGameId(b), attentionItems(b), all, SEEN_DETAIL)).toEqual(
      [],
    );
    expect(syncAttentionGame(synced, attentionGameId(b), attentionItems(b))).toBe(synced);
  });

  it('liest kaputte Werte robust', () => {
    expect(parseAttentionSettings(null)).toEqual(DEFAULT_ATTENTION_SETTINGS);
    expect(parseAttentionSettings('{kaputt')).toEqual(DEFAULT_ATTENTION_SETTINGS);
    expect(parseAttentionSettings('[1,2]')).toEqual(DEFAULT_ATTENTION_SETTINGS);
    expect(parseAttentionSettings('"text"')).toEqual(DEFAULT_ATTENTION_SETTINGS);
    const parsed = parseAttentionSettings(
      JSON.stringify({
        enabled: 'ja',
        game: 'x',
        seen: { a: 2, b: 'drei', c: 99, d: -1, e: 1.7, '': 3 },
      }),
    );
    expect(parsed).toEqual({ enabled: true, game: null, seen: { a: 2, c: 3, e: 1 } });
    expect(parseAttentionSettings(JSON.stringify({ enabled: false, game: 7, seen: [] }))).toEqual({
      enabled: false,
      game: 7,
      seen: {},
    });
  });

  it('kürzt die Liste und behält die zuletzt gesehenen', () => {
    const seen = Object.fromEntries(Array.from({ length: MAX_SEEN + 50 }, (_, i) => [`k${i}`, 3]));
    const parsed = parseAttentionSettings(JSON.stringify({ enabled: true, game: 1, seen }));
    const k = Object.keys(parsed.seen);
    expect(k).toHaveLength(MAX_SEEN);
    expect(k[0]).toBe('k50');
    expect(k.at(-1)).toBe(`k${MAX_SEEN + 49}`);
  });
});

describe('Hinweis-Punkte: Speicher je Gerät', () => {
  it('speichert unter eigenem Schlüssel und lädt wieder', () => {
    const storage = new MemoryStorage();
    const s = quietState();
    const game = fakeGame(s);
    const store = new AttentionStore(storage);
    store.sync(game);
    expect(JSON.parse(storage.getItem(ATTENTION_SETTINGS_KEY) ?? '{}').game).toBe(
      attentionGameId(s),
    );

    s.rank = 2;
    game.version.value += 1;
    expect(store.unseen(game, ['kanaele'], SEEN_TAB).length).toBeGreaterThan(0);
    store.markSeen(game, ['kanaele'], SEEN_TAB);
    expect(store.unseen(game, ['kanaele'], SEEN_TAB)).toEqual([]);
    expect(store.unseen(game, ['kanaele'], SEEN_DETAIL).length).toBeGreaterThan(0);

    const again = new AttentionStore(storage);
    expect(again.unseen(game, ['kanaele'], SEEN_TAB)).toEqual([]);
    expect(again.unseen(game, ['kanaele'], SEEN_DETAIL).length).toBeGreaterThan(0);
  });

  it('rechnet die Dinge je Version nur einmal', () => {
    const s = quietState();
    const game = fakeGame(s);
    const store = new AttentionStore(null);
    const a = store.items(game);
    expect(store.items(game)).toBe(a);
    game.version.value += 1;
    expect(store.items(game)).not.toBe(a);
  });

  it('schaltet aus und beim Einschalten ohne Punkte-Flut wieder ein', () => {
    const storage = new MemoryStorage();
    const s = quietState();
    const game = fakeGame(s);
    const store = new AttentionStore(storage);
    store.sync(game);
    store.setEnabled(game, false);
    s.rank = 2;
    game.version.value += 1;
    expect(store.unseen(game, ['kanaele'], SEEN_TAB)).toEqual([]);
    expect(loadAttentionSettings(storage).enabled).toBe(false);
    store.setEnabled(game, true);
    expect(store.unseen(game, ['kanaele'], SEEN_TAB)).toEqual([]);
    expect(loadAttentionSettings(storage).enabled).toBe(true);
  });

  it('übersteht einen Speicher, der wirft', () => {
    const broken: AttentionStorage = {
      getItem: () => {
        throw new Error('gesperrt');
      },
      setItem: () => {
        throw new Error('voll');
      },
    };
    expect(loadAttentionSettings(broken)).toEqual(DEFAULT_ATTENTION_SETTINGS);
    expect(saveAttentionSettings(broken, DEFAULT_ATTENTION_SETTINGS)).toBe(false);
    expect(saveAttentionSettings(null, DEFAULT_ATTENTION_SETTINGS)).toBe(false);
    const store = new AttentionStore(broken);
    const game = fakeGame(quietState());
    expect(() => store.sync(game)).not.toThrow();
    expect(store.settings.value.game).toBe(attentionGameId(game.state));
  });

  it('nutzt nicht den Schlüssel der Umlaufzettel', () => {
    expect(ATTENTION_SETTINGS_KEY).toBe('amt-fuer-mittelabfluss/hinweis-punkte');
  });
});
