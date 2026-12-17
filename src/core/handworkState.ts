import { HANDWORK } from '../content/balance';
import { GOLDEN_NOTES } from '../content/handwork';

/** Sonderschein, der gerade durch die Szene flattert (Regeln in handwork.ts). */
export interface GoldenNote {
  /** Laufende Nummer (Grundlage des Hashes für Art, Bahn und Wirkung). */
  readonly index: number;
  /** Index in `GOLDEN_NOTES` (Aufschrift). */
  readonly kind: number;
  /** Flughöhe in der Szene, 0 (oben) bis 1 (unten). */
  readonly lane: number;
  /** Spielzeit des Erscheinens und des Verschwindens. */
  readonly appearedAt: number;
  readonly expiresAt: number;
}

/** Teilzustand der Handarbeit am Ofen (src/core/handwork.ts), ohne Abhängigkeiten für state.ts. */
export interface HandworkState {
  /** Beschaffte Ausrüstungsstufen im aktuellen Rang (0 = von Hand). */
  gear: number;
  /** Kombo-Stapel zum Zeitpunkt `comboAt`. */
  combo: number;
  /** Spielzeit des letzten zählenden Klicks (null = noch keiner). */
  comboAt: number | null;
  /** Sichtbarer Sonderschein. */
  golden: GoldenNote | null;
  /** Spielzeit, zu der der nächste Sonderschein erscheint. */
  goldenNextAt: number;
  /** Bisher angesetzte Sonderscheine (laufende Nummer für den Hash). */
  goldenIndex: number;
  /** Eingesammelte Sonderscheine (Statistik). */
  goldenClaimed: number;
  /** Klickrausch aktiv bis zu dieser Spielzeit. */
  frenzyUntil: number;
}

export function createHandworkState(playTime = 0): HandworkState {
  return {
    gear: 0,
    combo: 0,
    comboAt: null,
    golden: null,
    goldenNextAt: playTime + HANDWORK.goldenFirstSeconds,
    goldenIndex: 0,
    goldenClaimed: 0,
    frenzyUntil: 0,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonNegative(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

function goldenNote(value: unknown): GoldenNote | null {
  if (!isRecord(value)) return null;
  const expiresAt = nonNegative(value.expiresAt, -1);
  if (expiresAt < 0) return null;
  return {
    index: Math.floor(nonNegative(value.index, 0)),
    kind: Math.min(Math.floor(nonNegative(value.kind, 0)), GOLDEN_NOTES.length - 1),
    lane: Math.min(nonNegative(value.lane, 0.5), 1),
    appearedAt: Math.min(nonNegative(value.appearedAt, 0), expiresAt),
    expiresAt,
  };
}

/**
 * Teilzustand aus einem Spielstand lesen. Alte Stände kennen ihn nicht: keine Ausrüstung, der erste Sonderschein
 * kommt nach `goldenFirstSeconds` ab dem geladenen Stand. `maxGear` = Stufen des Rangs.
 */
export function sanitizeHandwork(value: unknown, playTime: number, maxGear: number): HandworkState {
  const base = createHandworkState(playTime);
  if (!isRecord(value)) return base;
  const comboAt = nonNegative(value.comboAt, -1);
  return {
    gear: Math.min(Math.floor(nonNegative(value.gear, 0)), maxGear),
    combo: Math.min(nonNegative(value.combo, 0), HANDWORK.comboMaxStacks),
    comboAt: comboAt >= 0 ? comboAt : null,
    golden: goldenNote(value.golden),
    goldenNextAt: nonNegative(value.goldenNextAt, base.goldenNextAt),
    goldenIndex: Math.floor(nonNegative(value.goldenIndex, 0)),
    goldenClaimed: Math.floor(nonNegative(value.goldenClaimed, 0)),
    frenzyUntil: nonNegative(value.frenzyUntil, 0),
  };
}

/** Läuft gerade der Klickrausch eines Sonderscheins? */
export function isFrenzyActive(state: { playTime: number; handwork: HandworkState }): boolean {
  return state.playTime < state.handwork.frenzyUntil;
}
