import type { BuildingLayout, Room } from './layout';

/** Erster freier Leerstand im Haus (null ab Rang 1 oder wenn alles belegt ist). Ohne Phaser, damit testbar. */
export function projectRoom(layout: BuildingLayout): Room | null {
  return layout.vacant.find((r) => r.kind === 'leerstand') ?? null;
}
