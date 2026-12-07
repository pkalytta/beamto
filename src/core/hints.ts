import { HINT_IDS, type HintId } from '../content/help';

/*
 * Erstkontakt-Hinweise („Umlaufzettel“): Welche Hinweise schon gelesen sind und ob sie überhaupt erscheinen.
 * Bewusst nicht im Spielstand, sondern in einem eigenen Speicher-Eintrag (wie die Audio-Einstellungen):
 * Export, Import und „Behörde auflösen“ fassen sie nicht an, zurücksetzen geht in der Systemsteuerung.
 */

export const HINT_SETTINGS_KEY = 'amt-fuer-mittelabfluss/hinweise';

export interface HintSettings {
  /** Umlaufzettel beim ersten Kontakt zeigen? */
  readonly enabled: boolean;
  /** Bereits gelesene (abgezeichnete) Hinweise. */
  readonly seen: readonly HintId[];
}

export const DEFAULT_HINT_SETTINGS: HintSettings = { enabled: true, seen: [] };

export interface HintStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function isHintId(value: unknown): value is HintId {
  return typeof value === 'string' && (HINT_IDS as readonly string[]).includes(value);
}

/** Prüft gelesene Werte; Unbekanntes fällt weg, Fehlendes kommt aus den Standardwerten. */
export function parseHintSettings(raw: string | null): HintSettings {
  if (!raw) return DEFAULT_HINT_SETTINGS;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return DEFAULT_HINT_SETTINGS;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return DEFAULT_HINT_SETTINGS;
  }
  const d = data as Record<string, unknown>;
  const seen = Array.isArray(d.seen) ? d.seen.filter(isHintId) : [];
  return {
    enabled: typeof d.enabled === 'boolean' ? d.enabled : DEFAULT_HINT_SETTINGS.enabled,
    seen: [...new Set(seen)],
  };
}

export function loadHintSettings(storage: HintStorage | null): HintSettings {
  try {
    return parseHintSettings(storage?.getItem(HINT_SETTINGS_KEY) ?? null);
  } catch {
    return DEFAULT_HINT_SETTINGS;
  }
}

/** Speichert die Einstellungen. Liefert false, wenn kein Speicher verfügbar oder er voll ist. */
export function saveHintSettings(storage: HintStorage | null, settings: HintSettings): boolean {
  if (!storage) return false;
  try {
    storage.setItem(HINT_SETTINGS_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

/** Soll der Hinweis erscheinen (eingeschaltet und noch nicht gelesen)? */
export function shouldShowHint(settings: HintSettings, id: HintId): boolean {
  return settings.enabled && !settings.seen.includes(id);
}

export function markHintSeen(settings: HintSettings, id: HintId): HintSettings {
  return settings.seen.includes(id) ? settings : { ...settings, seen: [...settings.seen, id] };
}
