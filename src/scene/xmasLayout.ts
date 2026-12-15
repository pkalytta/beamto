import type { BuildingLayout } from './layout';

/** Weihnachtsbaum vor dem Amt (GDD 14, echtes Datum): Wuchsstufen und Standort, ohne Phaser (testbar). */

/** Grundfläche (Kacheln) und Höhe (Pixel) je Wuchsstufe. */
export const TREE_STAGES = {
  1: { k: 0.6, h: 30 },
  2: { k: 1, h: 52 },
  3: { k: 2, h: 100 },
  4: { k: 3, h: 156 },
} as const;

export type TreeStage = keyof typeof TREE_STAGES;

/**
 * Kachelposition des Baums: linke vordere Ecke des Vorplatzes, neben dem Eingang. Dort stehen weder Presse noch
 * Übertragungswagen, und das Behördenschild (hinten rechts) verdeckt ihn auch in weiten Zoomstufen nicht.
 */
export function treeTile(layout: BuildingLayout, stage: TreeStage): { x: number; y: number } {
  const { k } = TREE_STAGES[stage];
  const { plaza } = layout;
  return { x: plaza.x + 0.3, y: plaza.y + plaza.d - k - 0.3 };
}
