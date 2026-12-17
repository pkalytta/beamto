import { SHIP_HULL_PHASE } from '../content/affairs';
import type { AffairsState } from '../core/affairsState';
import type { BuildingLayout } from './layout';

/*
 * Sichtbare Spuren der Affären auf dem Vorplatz (GDD 14), ohne Phaser (testbar): das Segelschulschiff auf
 * Pallungen, der Schützenpanzer mit Warnkegel und die Kisten mit Schutzausrüstung. Alles steht im freien
 * vorderen rechten Teil des Vorplatzes: Presse und Ü-Wagen stehen hinten links, das Behördenschild hinten
 * rechts, der Weihnachtsbaum vorn links.
 */

export type AffairDecorKind = 'schiff' | 'schiffNeu' | 'panzer' | 'kisten';

export interface AffairDecorItem {
  readonly kind: AffairDecorKind;
  /** Textur-Variante (Kisten: Stapelhöhe 1 bis 3). */
  readonly variant: number;
  /** Kachelposition der hinteren Ecke und Grundfläche. */
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly d: number;
}

/** Grundflächen in Kacheln (x nach rechts unten, y nach links unten). */
export const AFFAIR_DECOR_SIZE: Readonly<Record<AffairDecorKind, { w: number; d: number }>> = {
  schiff: { w: 1.2, d: 4 },
  schiffNeu: { w: 1.2, d: 4 },
  panzer: { w: 2.2, d: 1.4 },
  kisten: { w: 1, d: 1 },
};

/** Lage auf dem Vorplatz (relativ zur hinteren Ecke). */
const SPOTS: Readonly<Record<'schiff' | 'panzer' | 'kisten', { x: number; y: number }>> = {
  schiff: { x: 6.2, y: 3 },
  panzer: { x: 5, y: 7.4 },
  kisten: { x: 8, y: 6.6 },
};

/** Der Vorplatz braucht mindestens diese Kantenlänge (ab Rang 2: 9 × 9 Kacheln). */
const MIN_PLAZA = 9;

/** Was gerade auf dem Vorplatz steht. Leer bei kleinem Vorplatz (Rang 1). */
export function affairDecorItems(layout: BuildingLayout, affairs: AffairsState): AffairDecorItem[] {
  const { plaza } = layout;
  if (plaza.w < MIN_PLAZA || plaza.d < MIN_PLAZA) return [];
  const out: AffairDecorItem[] = [];
  const put = (kind: AffairDecorKind, spot: keyof typeof SPOTS, variant = 0): void => {
    const size = AFFAIR_DECOR_SIZE[kind];
    out.push({
      kind,
      variant,
      x: plaza.x + SPOTS[spot].x,
      y: plaza.y + SPOTS[spot].y,
      w: size.w,
      d: size.d,
    });
  };
  const ship = affairs.schiff;
  if (ship && !ship.done) put(ship.phase >= SHIP_HULL_PHASE ? 'schiffNeu' : 'schiff', 'schiff');
  if (affairs.panzer && affairs.panzer.status !== 'ausgemustert') put('panzer', 'panzer');
  const crates = affairs.masks.batches.length;
  if (crates > 0) put('kisten', 'kisten', Math.min(3, crates));
  return out;
}

/** Schlüssel für den Neuaufbau (ändert sich nur, wenn etwas dazukommt, wegfällt oder umgebaut wird). */
export function affairDecorKey(items: readonly AffairDecorItem[]): string {
  return items.map((i) => `${i.kind}${i.variant}@${i.x},${i.y}`).join('|');
}
