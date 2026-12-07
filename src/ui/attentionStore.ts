import { signal } from '@preact/signals';
import type { GameState } from '../core/state';
import {
  attentionGameId,
  attentionItems,
  DEFAULT_ATTENTION_SETTINGS,
  markSeen,
  parseAttentionSettings,
  scopeMatcher,
  SEEN_DETAIL,
  syncAttentionGame,
  unseenItems,
  type AttentionItem,
  type AttentionScope,
  type AttentionSettings,
  type SeenLevel,
} from './attention';

/*
 * Hinweis-Punkte: Gesehen-Speicher je Gerät. Wie die Umlaufzettel (`amt-fuer-mittelabfluss/hinweise`) bewusst nicht
 * im Spielstand, sondern unter eigenem Schlüssel: Export, Import und „Behörde auflösen“ fassen ihn nicht an.
 */

export const ATTENTION_SETTINGS_KEY = 'amt-fuer-mittelabfluss/hinweis-punkte';

/** Ausschnitt von localStorage, in Tests austauschbar. */
export interface AttentionStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadAttentionSettings(storage: AttentionStorage | null): AttentionSettings {
  try {
    return parseAttentionSettings(storage?.getItem(ATTENTION_SETTINGS_KEY) ?? null);
  } catch {
    return DEFAULT_ATTENTION_SETTINGS;
  }
}

/** Speichert die Einstellungen. Liefert false, wenn kein Speicher verfügbar oder er voll ist. */
export function saveAttentionSettings(
  storage: AttentionStorage | null,
  settings: AttentionSettings,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(ATTENTION_SETTINGS_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

/** Was die Hinweis-Punkte vom Spiel brauchen: Zustand und Versionszähler (für den Zwischenspeicher). */
export interface AttentionGame {
  readonly state: GameState;
  readonly version: { peek(): number };
}

/** Gesehen-Zustand als Signal, dazu ein Zwischenspeicher der abgeleiteten Dinge je Spielstand-Version. */
export class AttentionStore {
  readonly settings = signal<AttentionSettings>(DEFAULT_ATTENTION_SETTINGS);
  private cache: { state: GameState; version: number; items: AttentionItem[] } | null = null;

  constructor(private readonly storage: AttentionStorage | null) {
    this.settings.value = loadAttentionSettings(storage);
  }

  /** Alle bemerkenswerten Dinge des laufenden Spiels (einmal je UI-Aktualisierung berechnet). */
  items(game: AttentionGame): AttentionItem[] {
    const version = game.version.peek();
    const c = this.cache;
    if (c && c.state === game.state && c.version === version) return c.items;
    const items = attentionItems(game.state);
    this.cache = { state: game.state, version, items };
    return items;
  }

  /** Ungesehene Dinge für eine Anzeige der Stufe `level` (abonniert die Einstellungen). */
  unseen(
    game: AttentionGame,
    scopes: readonly AttentionScope[],
    level: SeenLevel,
    ref?: string,
  ): AttentionItem[] {
    const settings = this.settings.value;
    if (!settings.enabled) return [];
    return unseenItems(
      settings,
      attentionGameId(game.state),
      this.items(game),
      scopeMatcher(scopes, ref),
      level,
    );
  }

  /** Passende Dinge bis Stufe `level` als gesehen merken. */
  markSeen(
    game: AttentionGame,
    scopes: readonly AttentionScope[],
    level: SeenLevel,
    ref?: string,
  ): void {
    const current = this.sync(game);
    this.update(markSeen(current, this.items(game), scopeMatcher(scopes, ref), level));
  }

  /** Mit dem laufenden Spiel abgleichen (erster Start, neues oder importiertes Spiel). */
  sync(game: AttentionGame): AttentionSettings {
    const current = this.settings.peek();
    const next = syncAttentionGame(current, attentionGameId(game.state), this.items(game));
    this.update(next);
    return next;
  }

  /** Ein- oder ausschalten. Beim Einschalten gilt alles Vorhandene als gesehen (keine Punkte-Flut). */
  setEnabled(game: AttentionGame, enabled: boolean): void {
    const current = this.settings.peek();
    if (current.enabled === enabled) return;
    const base = { ...current, enabled };
    this.update(enabled ? markSeen(base, this.items(game), () => true, SEEN_DETAIL) : base);
  }

  private update(next: AttentionSettings): void {
    if (next === this.settings.peek()) return;
    this.settings.value = next;
    saveAttentionSettings(this.storage, next);
  }
}

/** localStorage, falls erreichbar (in privaten Fenstern oder Sandbox-iframes kann der Zugriff werfen). */
function browserStorage(): AttentionStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Der Speicher der Oberfläche. */
export const attention = new AttentionStore(browserStorage());
