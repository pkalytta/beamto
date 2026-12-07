import { describe, expect, it } from 'vitest';
import {
  BACKUP_KEY,
  decodeExport,
  deserialize,
  encodeExport,
  exportSave,
  importSave,
  loadGame,
  migrate,
  SAVE_KEY,
  SAVE_VERSION,
  saveGame,
  SaveError,
  serialize,
  type SaveStorage,
} from '../src/core/save';
import { advanceTicks, buyChannel } from '../src/core/simulation';
import { createInitialState } from '../src/core/state';
import { quietState } from './helpers';

class MemoryStorage implements SaveStorage {
  readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

/** Ein Spielstand mit etwas Geschichte: Käufe, Vorgänge, Ereignisse. */
function playedState() {
  const s = createInitialState(42);
  buyChannel(s, 'papierkorb');
  buyChannel(s, 'papierkorb');
  buyChannel(s, 'kanonenofen');
  advanceTicks(s, 200);
  return s;
}

describe('Spielstand speichern und laden', () => {
  it('übersteht einen Rundlauf unverändert', () => {
    const s = playedState();
    const loaded = deserialize(serialize(s, 1_700_000_000_000));
    expect(loaded.state).toEqual(s);
    expect(loaded.lastSeen).toBe(1_700_000_000_000);
  });

  it('schreibt die Version aus state.version in den Umschlag', () => {
    const s = createInitialState(1);
    const json = JSON.parse(serialize(s, 0)) as { version: number; state: { version: number } };
    expect(json.version).toBe(SAVE_VERSION);
    expect(json.state.version).toBe(SAVE_VERSION);
  });

  it('bewahrt unendliche Cooldowns (JSON kennt kein Infinity)', () => {
    const s = quietState();
    const loaded = deserialize(serialize(s, 0)).state;
    expect(loaded.auditCooldownUntil).toBe(Number.POSITIVE_INFINITY);
    expect(loaded).toEqual(s);
  });

  it('läuft nach dem Laden identisch weiter (Zufall steckt im Spielstand)', () => {
    const a = playedState();
    const b = deserialize(serialize(a, 0)).state;
    advanceTicks(a, 300);
    advanceTicks(b, 300);
    expect(b).toEqual(a);
  });

  it('ergänzt fehlende Felder und korrigiert Unsinn', () => {
    const s = createInitialState(7);
    const raw = JSON.parse(serialize(s, 5)) as { state: Record<string, unknown> };
    delete raw.state.files;
    raw.state.scandal = 17;
    raw.state.cash = 'viel';
    raw.state.owned = { papierkorb: 3, gibtsnicht: 9 };
    raw.state.audit = { target: 'unbekannt', deadline: 3 };
    const loaded = deserialize(JSON.stringify(raw)).state;
    expect(loaded.files).toBe(0);
    expect(loaded.scandal).toBe(1);
    expect(loaded.cash).toBe(loaded.budget);
    expect(loaded.owned.papierkorb).toBe(3);
    expect(loaded.owned).not.toHaveProperty('gibtsnicht');
    expect(loaded.audit).toBeNull();
  });

  it.each([
    ['kein JSON', '{kaputt'],
    ['fremdes JSON', '{"hallo":"welt"}'],
    ['ohne Zustand', '{"format":"amt-fuer-mittelabfluss","version":1}'],
    ['neuere Version', '{"format":"amt-fuer-mittelabfluss","version":99,"state":{"version":99}}'],
    ['ohne Version', '{"format":"amt-fuer-mittelabfluss","state":{}}'],
  ])('lehnt beschädigte Daten ab: %s', (_name, text) => {
    expect(() => deserialize(text)).toThrow(SaveError);
  });
});

describe('Migrationen', () => {
  it('wendet die Schritte der Reihe nach an', () => {
    const migrations = {
      1: (s: Record<string, unknown>) => ({ ...s, a: 1 }),
      2: (s: Record<string, unknown>) => ({ ...s, b: (s.a as number) + 1 }),
    };
    expect(migrate({}, 1, 3, migrations)).toEqual({ a: 1, b: 2 });
  });

  it('meldet fehlende Überleitungsvorschriften', () => {
    expect(() => migrate({}, 1, 2, {})).toThrow(SaveError);
  });

  it('lässt aktuelle Stände unverändert', () => {
    expect(migrate({ x: 1 }, SAVE_VERSION)).toEqual({ x: 1 });
  });
});

describe('Export-Code', () => {
  it('ist Base64 und übersteht den Rundlauf (auch mit Umlauten)', () => {
    const s = playedState();
    s.news = ['Prüfung: Größte Übung – „Fördermittel“ €'];
    const code = exportSave(s, 123);
    expect(code).toMatch(/^[A-Za-z0-9+/]+=*$/);
    const loaded = importSave(code);
    expect(loaded.state).toEqual(s);
    expect(loaded.lastSeen).toBe(123);
  });

  it('ignoriert Leerzeichen und Zeilenumbrüche beim Einfügen', () => {
    const code = encodeExport('{"a":1}');
    expect(decodeExport(` ${code.slice(0, 4)}\n${code.slice(4)} `)).toBe('{"a":1}');
  });

  it.each(['', 'äöü', 'Zm9v!', btoa('kein json'), btoa('{"format":"x"}')])(
    'lehnt ungültige Codes ab: %j',
    (code) => {
      expect(() => importSave(code)).toThrow(SaveError);
    },
  );
});

describe('Speicher', () => {
  it('beginnt ohne Spielstand ein neues Spiel', () => {
    const result = loadGame(new MemoryStorage(), 99);
    expect(result.status).toBe('new');
    expect(result.state).toEqual(createInitialState(99));
    expect(result.lastSeen).toBe(0);
  });

  it('speichert und lädt über den übergebenen Speicher', () => {
    const storage = new MemoryStorage();
    const s = playedState();
    expect(saveGame(storage, s, 1000)).toBe(true);
    expect(storage.items.has(SAVE_KEY)).toBe(true);
    const result = loadGame(storage, 1);
    expect(result.status).toBe('loaded');
    expect(result.state).toEqual(s);
    expect(result.lastSeen).toBe(1000);
  });

  it('fällt bei beschädigtem Spielstand auf ein neues Spiel zurück und sichert die Rohdaten', () => {
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, '{"format":"amt-fuer-mittelabfluss",');
    const result = loadGame(storage, 5);
    expect(result.status).toBe('corrupt');
    expect(result.error).toBeTruthy();
    expect(result.state).toEqual(createInitialState(5));
    expect(storage.getItem(BACKUP_KEY)).toBe('{"format":"amt-fuer-mittelabfluss",');
  });

  it('übersteht Speicher, die werfen oder fehlen', () => {
    const broken: SaveStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(loadGame(broken, 3).status).toBe('new');
    expect(saveGame(broken, createInitialState(), 0)).toBe(false);
    expect(saveGame(null, createInitialState(), 0)).toBe(false);
  });
});
