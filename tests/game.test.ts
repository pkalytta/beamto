import { describe, expect, it } from 'vitest';
import { OFFLINE } from '../src/content/balance';
import { SAVE_KEY, serialize, type SaveStorage } from '../src/core/save';
import { createInitialState } from '../src/core/state';
import { GameController } from '../src/game';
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

function setup(start = 1_000_000) {
  const storage = new MemoryStorage();
  const clock = { t: start };
  const make = () => new GameController({ storage, now: () => clock.t, seed: () => 77 });
  return { storage, clock, make };
}

describe('GameController: Spielstand', () => {
  it('beginnt ohne Spielstand neu und speichert mit Zeitstempel', () => {
    const { storage, make } = setup();
    const game = make();
    expect(game.state).toEqual(createInitialState(77));
    expect(game.offlineReport.value).toBeNull();
    expect(game.save()).toBe(true);
    expect(storage.getItem(SAVE_KEY)).toContain('"lastSeen":1000000');
    expect(game.lastSavedAt.value).toBe(1_000_000);
  });

  it('lädt beim Start und rechnet lange Abwesenheit als Dienstschluss an', () => {
    const { storage, clock, make } = setup();
    const s = quietState();
    s.owned.papierkorb = 3;
    storage.setItem(SAVE_KEY, serialize(s, clock.t));
    clock.t += 400_000; // 400 s weg

    const game = make();
    const report = game.offlineReport.value;
    expect(report).not.toBeNull();
    expect(report?.seconds).toBe(400);
    expect(game.state.elapsedInYear).toBeCloseTo(400 * OFFLINE.efficiency, 6);
    expect(game.state.owned.papierkorb).toBe(3);

    game.dismissOfflineReport();
    expect(game.offlineReport.value).toBeNull();
  });

  it('simuliert kurze Pausen normal nach, ohne Bericht', () => {
    const { storage, clock, make } = setup();
    storage.setItem(SAVE_KEY, serialize(quietState(), clock.t));
    clock.t += 10_000;
    const game = make();
    expect(game.offlineReport.value).toBeNull();
    expect(game.state.elapsedInYear).toBeCloseTo(10, 6);
  });

  it('startet bei beschädigtem Spielstand neu', () => {
    const { storage, make } = setup();
    storage.setItem(SAVE_KEY, 'Kaffeefleck');
    const game = make();
    expect(game.state.year).toBe(createInitialState().year);
    expect(game.state.news[0]).toContain('beschädigt');
  });

  it('rechnet die Zeit im Hintergrund beim Zurückkehren an', () => {
    const { clock, make } = setup();
    const game = make();
    game.handleHidden();
    clock.t += 2 * 60 * 60 * 1000;
    game.handleVisible();
    expect(game.offlineReport.value?.seconds).toBe(7200);
  });

  it('exportiert und importiert, ohne Offline-Zeit gutzuschreiben', () => {
    const { clock, make } = setup();
    const a = make();
    a.clickBurn();
    a.update(500);
    const code = a.exportSave();

    clock.t += 10 * 60 * 60 * 1000;
    const b = new GameController({ storage: null, now: () => clock.t, seed: () => 1 });
    expect(b.importSave(code)).toEqual({ ok: true });
    expect(b.state).toEqual(a.state);
    expect(b.offlineReport.value).toBeNull();

    const before = structuredClone(b.state);
    const bad = b.importSave('kein-code!');
    expect(bad.ok).toBe(false);
    expect(b.state).toEqual(before);
  });

  it('setzt nach reset() ein neues Spiel auf und speichert es', () => {
    const { storage, make } = setup();
    const game = make();
    game.clickBurn();
    game.reset();
    expect(game.state).toEqual(createInitialState(77));
    expect(storage.getItem(SAVE_KEY)).not.toBeNull();
    expect(make().state).toEqual(createInitialState(77));
  });
});
