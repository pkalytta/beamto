/**
 * Isometrische Projektion (TECH.md Abschnitt 7).
 * Kachel-Footprint 32×16 px, Raute. x läuft nach rechts unten, y nach links unten, z nach oben.
 */

export const TILE_W = 32;
export const TILE_H = 16;

export interface ScreenPoint {
  x: number;
  y: number;
}

export function isoToScreen(x: number, y: number, z = 0): ScreenPoint {
  return {
    x: (x - y) * (TILE_W / 2),
    y: (x + y) * (TILE_H / 2) - z,
  };
}

export function screenToIso(sx: number, sy: number): { x: number; y: number } {
  const a = sx / (TILE_W / 2);
  const b = sy / (TILE_H / 2);
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

/** Tiefenwert für die Sortierung: weiter vorne (größeres x + y) wird später gezeichnet. */
export function isoDepth(x: number, y: number, layer = 0): number {
  return (x + y) * 10 + layer;
}

/** Größter ganzzahliger Zoom, bei dem `content` (in Pixeln) in den Viewport passt. Mindestens 1. */
export function integerZoom(
  viewportW: number,
  viewportH: number,
  contentW: number,
  contentH: number,
): number {
  const z = Math.floor(Math.min(viewportW / contentW, viewportH / contentH));
  return Math.max(1, z);
}
