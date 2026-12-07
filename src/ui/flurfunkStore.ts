import { signal } from '@preact/signals';

/*
 * Flurfunk (Sprechblasen des Personals in der Szene) an oder aus. Wie Umlaufzettel und Hinweis-Punkte je Gerät
 * unter eigenem Schlüssel, nicht im Spielstand: Export, Import und „Behörde auflösen“ fassen ihn nicht an.
 */

export const FLURFUNK_SETTINGS_KEY = 'amt-fuer-mittelabfluss/flurfunk';

export interface FlurfunkSettings {
  /** Sagen die Figuren ab und zu etwas? */
  readonly enabled: boolean;
}

export const DEFAULT_FLURFUNK_SETTINGS: FlurfunkSettings = { enabled: true };

/** Ausschnitt von localStorage, in Tests austauschbar. */
export interface FlurfunkStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Prüft gelesene Werte; Unbekanntes oder Kaputtes ergibt die Standardwerte. */
export function parseFlurfunkSettings(raw: string | null): FlurfunkSettings {
  if (!raw) return DEFAULT_FLURFUNK_SETTINGS;
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data === 'object' && data !== null && !Array.isArray(data)) {
      const enabled = (data as Record<string, unknown>).enabled;
      if (typeof enabled === 'boolean') return { enabled };
    }
  } catch {
    // kaputter Eintrag: Standard
  }
  return DEFAULT_FLURFUNK_SETTINGS;
}

export class FlurfunkStore {
  readonly settings = signal<FlurfunkSettings>(DEFAULT_FLURFUNK_SETTINGS);

  constructor(private readonly storage: FlurfunkStorage | null) {
    try {
      this.settings.value = parseFlurfunkSettings(storage?.getItem(FLURFUNK_SETTINGS_KEY) ?? null);
    } catch {
      this.settings.value = DEFAULT_FLURFUNK_SETTINGS;
    }
  }

  /** Ein- oder ausschalten und speichern. Liefert false, wenn nicht gespeichert werden konnte. */
  setEnabled(enabled: boolean): boolean {
    this.settings.value = { enabled };
    if (!this.storage) return false;
    try {
      this.storage.setItem(FLURFUNK_SETTINGS_KEY, JSON.stringify(this.settings.peek()));
      return true;
    } catch {
      return false;
    }
  }
}

/** localStorage, falls erreichbar (in privaten Fenstern oder Sandbox-iframes kann der Zugriff werfen). */
function browserStorage(): FlurfunkStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Der Speicher der Oberfläche (die Szene liest ihn jedes Bild). */
export const flurfunk = new FlurfunkStore(browserStorage());
