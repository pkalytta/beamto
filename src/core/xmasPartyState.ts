import type { GameState } from './state';

/** Teilzustand der Weihnachtsfeier (Regeln in xmasParty.ts), ohne Abhängigkeiten für state.ts und economy.ts. */
export interface XmasPartyState {
  /** Haushaltsjahr der letzten Feier (0 = noch nie gefeiert). */
  year: number;
  /** Glühweinrausch aktiv bis zu dieser Spielzeit. */
  boostUntil: number;
  /** Gefeierte Weihnachtsfeiern insgesamt. */
  held: number;
  /** Davon mit Fotos in der Presse. */
  leaks: number;
  /** Die letzte Feier landete in der Presse. */
  leaked: boolean;
}

export function createXmasPartyState(): XmasPartyState {
  return { year: 0, boostUntil: 0, held: 0, leaks: 0, leaked: false };
}

/** Läuft gerade der Glühweinrausch? */
export function isXmasBoostActive(state: GameState): boolean {
  return state.playTime < state.xmasParty.boostUntil;
}

function nonNegative(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

/** Teilzustand aus einem Spielstand lesen (alte Stände kennen ihn nicht: noch nie gefeiert). */
export function sanitizeXmasParty(value: unknown): XmasPartyState {
  const base = createXmasPartyState();
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return base;
  const raw = value as Record<string, unknown>;
  const held = Math.floor(nonNegative(raw.held, 0));
  return {
    year: Math.floor(nonNegative(raw.year, 0)),
    boostUntil: nonNegative(raw.boostUntil, 0),
    held,
    leaks: Math.min(Math.floor(nonNegative(raw.leaks, 0)), held),
    leaked: raw.leaked === true,
  };
}
