import type Phaser from 'phaser';
import type { AffairsState } from '../core/affairsState';
import { isoDepth, isoToScreen, TILE_H, TILE_W } from './iso';
import type { BuildingLayout } from './layout';
import {
  AFFAIR_DECOR_SIZE,
  affairDecorItems,
  affairDecorKey,
  type AffairDecorKind,
} from './affairLayout';
import { PAL, Painter, type BoxColors } from './pixels';

/*
 * Spuren der Affären auf dem Vorplatz (GDD 14): Segelschulschiff „Albatros“ auf Pallungen (bis zur Rumpfsanierung
 * in Grundierung mit Gerüst, danach „schöner als neu“), Schützenpanzer „Igel“ mit Warnkegel vor der Kette und
 * Kisten mit Schutzausrüstung. Gemalt mit dem Iso-Maler, einmal beim ersten Bedarf. Leistung: Der Zustand wird
 * höchstens alle `SYNC_MS` verglichen, neu gebaut wird nur bei Änderungen.
 */

const SYNC_MS = 500;
/** Höchste Höhe je Motiv in Pixeln (Masten, Turm, Stapel). */
const HEIGHT: Readonly<Record<AffairDecorKind, number>> = {
  schiff: 48,
  schiffNeu: 48,
  panzer: 20,
  kisten: 22,
};

function shade(color: number, f: number): number {
  const r = Math.min(255, Math.round(((color >> 16) & 0xff) * f));
  const g = Math.min(255, Math.round(((color >> 8) & 0xff) * f));
  const b = Math.min(255, Math.round((color & 0xff) * f));
  return (r << 16) | (g << 8) | b;
}

function solid(color: number): BoxColors {
  return { top: shade(color, 1.2), left: color, right: shade(color, 0.78) };
}

const OLIVE = 0x5a6440;
const PRIMER = 0x8f5a44;
const HULL_WHITE = 0xe9e6dc;
const SCAFFOLD = 0x9a9ca0;
const CONE = 0xf07a22;
const CARDBOARD = 0xc49a62;

export function affairTextureKey(kind: AffairDecorKind, variant: number): string {
  return `affair-${kind}-${variant}`;
}

/** Größe der Textur und Lage der Kachelecke (0, 0) im Bild. */
export function affairTextureSize(kind: AffairDecorKind): {
  width: number;
  height: number;
  ax: number;
  ay: number;
} {
  const { w, d } = AFFAIR_DECOR_SIZE[kind];
  const ay = HEIGHT[kind] + 2;
  return {
    width: Math.ceil((w + d) * (TILE_W / 2)) + 2,
    height: ay + Math.ceil((w + d) * (TILE_H / 2)) + 1,
    ax: Math.ceil(d * (TILE_W / 2)) + 1,
    ay,
  };
}

/** Segelschulschiff auf Pallungen, Bug vorn (große y). */
function paintShip(p: Painter, fresh: boolean): void {
  const hull = fresh ? HULL_WHITE : PRIMER;
  for (const y of [0.5, 1.8, 3.1]) p.box(0.35, y, 0.5, 0.3, 4, solid(PAL.woodDark));
  // Rumpf: Kiel, Bauch, Schanzkleid; zum Bug hin schmaler
  p.box(0.25, 0.2, 0.7, 3.2, 9, solid(hull), 4);
  p.box(0.4, 3.4, 0.4, 0.4, 7, solid(hull), 6);
  if (fresh) {
    p.box(0.25, 0.2, 0.7, 3.2, 1, solid(PAL.folderGreenDark), 11);
    p.box(0.25, 0.2, 0.7, 3.2, 1, solid(PAL.stampRed), 4);
  }
  p.box(0.3, 0.25, 0.6, 3.1, 1, solid(PAL.woodLight), 13);
  // Masten mit Rahen
  const masts: [number, number][] = [
    [0.9, 30],
    [1.9, 34],
    [2.9, 28],
  ];
  for (const [y, h] of masts) {
    p.box(0.56, y, 0.08, 0.08, h, solid(PAL.woodDark), 14);
    for (const z of [14 + h * 0.45, 14 + h * 0.75]) {
      p.box(0.25, y, 0.7, 0.06, 1, solid(PAL.woodDark), Math.round(z));
    }
  }
  // Bugspriet
  p.box(0.56, 3.7, 0.08, 0.3, 1, solid(PAL.woodDark), 13);
  if (!fresh) {
    // Gerüst an der linken Bordwand
    for (const y of [0.3, 1.3, 2.3, 3.2]) p.box(0.05, y, 0.06, 0.06, 18, solid(SCAFFOLD));
    for (const z of [6, 12, 18]) p.box(0.05, 0.3, 0.06, 2.96, 1, solid(SCAFFOLD), z);
  }
}

/** Schützenpanzer: Wanne, Ketten, Turm, Rohr nach vorn rechts; davor ein Warnkegel. */
function paintTank(p: Painter): void {
  p.box(0.1, 0.1, 1.7, 0.3, 6, solid(PAL.ironDark));
  p.box(0.1, 0.95, 1.7, 0.3, 6, solid(PAL.ironDark));
  p.box(0.05, 0.25, 1.85, 0.9, 8, solid(OLIVE), 3);
  p.box(0.55, 0.4, 0.75, 0.6, 6, solid(shade(OLIVE, 1.08)), 11);
  p.box(1.3, 0.66, 0.6, 0.08, 2, solid(shade(OLIVE, 0.9)), 14);
  // Mängelliste an der Wanne (weißer Zettel)
  const tag = p.at(0.9, 1.15, 7);
  p.rect(Math.round(tag.x), Math.round(tag.y), 3, 3, PAL.paper);
  p.rect(Math.round(tag.x) + 1, Math.round(tag.y) + 1, 1, 1, PAL.stampRed);
  // Warnkegel vor der Kette
  p.box(2.0, 0.55, 0.16, 0.16, 1, solid(PAL.ink));
  p.box(2.03, 0.58, 0.1, 0.1, 5, solid(CONE), 1);
  p.box(2.03, 0.58, 0.1, 0.1, 1, solid(PAL.paper), 3);
}

/** Kisten mit Schutzausrüstung, `n` Lagen hoch, mit rotem Klebeband. */
function paintCrates(p: Painter, n: number): void {
  const boxes: [number, number, number][] = [
    [0.05, 0.05, 0],
    [0.5, 0.1, 0],
    [0.1, 0.5, 0],
    [0.52, 0.52, 0],
  ];
  for (let layer = 0; layer < n; layer++) {
    for (const [x, y] of boxes.slice(0, layer === n - 1 && n > 1 ? 2 : 4)) {
      const z = layer * 7;
      p.box(x, y, 0.42, 0.42, 7, solid(CARDBOARD), z);
      p.box(x + 0.17, y, 0.08, 0.42, 1, solid(PAL.stampRed), z + 6);
    }
  }
}

function ensureTexture(scene: Phaser.Scene, kind: AffairDecorKind, variant: number): string {
  const key = affairTextureKey(kind, variant);
  if (scene.textures.exists(key)) return key;
  const size = affairTextureSize(kind);
  const tex = scene.textures.createCanvas(key, size.width, size.height);
  if (!tex) return key;
  const p = new Painter(tex.getContext(), size.ax, size.ay);
  if (kind === 'schiff' || kind === 'schiffNeu') paintShip(p, kind === 'schiffNeu');
  else if (kind === 'panzer') paintTank(p);
  else paintCrates(p, variant);
  tex.refresh();
  return key;
}

export class AffairDecor {
  private syncIn = 0;
  private key = '';
  private images: Phaser.GameObjects.Image[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  update(delta: number, layout: BuildingLayout | null, affairs: AffairsState): void {
    this.syncIn -= delta;
    if (this.syncIn > 0) return;
    this.syncIn = SYNC_MS;
    const items = layout ? affairDecorItems(layout, affairs) : [];
    const key = affairDecorKey(items);
    if (key === this.key) return;
    this.key = key;
    this.clear();
    for (const item of items) {
      const texture = ensureTexture(this.scene, item.kind, item.variant);
      const size = affairTextureSize(item.kind);
      const pos = isoToScreen(item.x, item.y);
      const image = this.scene.add
        .image(pos.x, pos.y, texture)
        .setOrigin(size.ax / size.width, size.ay / size.height)
        .setDepth(isoDepth(item.x + item.w / 2, item.y + item.d / 2, 2));
      image.setData('affairDecor', item.kind);
      this.images.push(image);
    }
  }

  /** Was gerade steht (für Tests im Browser). */
  get kinds(): string[] {
    return this.images.map((i) => String(i.getData('affairDecor')));
  }

  private clear(): void {
    for (const image of this.images) image.destroy();
    this.images = [];
  }

  destroy(): void {
    this.clear();
  }
}
