import type Phaser from 'phaser';
import { TILE_H, TILE_W } from './iso';
import { PAL, Painter, seeded, type BoxColors } from './pixels';
import { TREE_STAGES, type TreeStage } from './xmasLayout';

/*
 * Pixel-Kunst der Weihnachts-Gimmicks (GDD 14, echtes Datum): Weihnachtsbaum vor dem Amt in vier Wuchsstufen (Rang
 * 1 Topfpflanze mit Lametta … Rang 4 Riesenbaum) und eine Weihnachtsmütze als Überlage für Figuren. Gemalt wie
 * die übrigen Texturen mit dem Iso-Maler, einmal beim ersten Advent-Bild.
 */

const LAMETTA = [0xe8edf2, 0xb8c2cc, 0xffffff] as const;
const LIGHTS = [PAL.ember, PAL.stampRed, 0x6a9ad8, PAL.fire] as const;
const GREEN = 0x2a5a36;

function shade(color: number, f: number): number {
  const r = Math.min(255, Math.round(((color >> 16) & 0xff) * f));
  const g = Math.min(255, Math.round(((color >> 8) & 0xff) * f));
  const b = Math.min(255, Math.round((color & 0xff) * f));
  return (r << 16) | (g << 8) | b;
}

function solid(color: number): BoxColors {
  return { top: shade(color, 1.25), left: color, right: shade(color, 0.75) };
}

export function treeKey(stage: TreeStage): string {
  return `xmas-tree-${stage}`;
}

export const HAT_KEY = 'xmas-hat';

/** Größe der Baumtextur und Lage der Kachelecke (0, 0) im Bild. */
export function treeSize(stage: TreeStage): {
  width: number;
  height: number;
  ax: number;
  ay: number;
} {
  const { k, h } = TREE_STAGES[stage];
  const width = Math.ceil(2 * k * (TILE_W / 2)) + 2;
  const ay = h + 4;
  return { width, height: ay + Math.ceil(k * TILE_H) + 1, ax: Math.ceil(k * (TILE_W / 2)) + 1, ay };
}

/** Senkrechte Lametta-Fäden und Lichter an der Vorderkante einer Etage (Grundfläche a…b, Höhe z). */
function trim(
  p: Painter,
  x0: number,
  y0: number,
  w: number,
  z: number,
  rand: () => number,
  n: number,
): void {
  for (let i = 0; i < n; i++) {
    const t = rand();
    // abwechselnd linke und rechte Vorderkante
    const pt = i % 2 === 0 ? p.at(x0 + w * t, y0 + w, z) : p.at(x0 + w, y0 + w * t, z);
    const x = Math.round(pt.x);
    const y = Math.round(pt.y);
    if (i % 3 === 2) {
      p.rect(x, y - 1, 1, 1, LIGHTS[i % LIGHTS.length]!);
    } else {
      p.rect(x, y, 1, 2 + Math.floor(rand() * 4), LAMETTA[i % LAMETTA.length]!);
    }
  }
}

/** Stufe 1: Topfpflanze (Ficus aus dem Vorzimmer) mit Lametta und einem Stern aus Pappe. */
function paintPotPlant(p: Painter): void {
  const rand = seeded(24);
  p.box(0.12, 0.12, 0.36, 0.36, 7, solid(0xa0522d));
  p.box(0.1, 0.1, 0.4, 0.4, 1, solid(0x8a4526), 7);
  p.box(0.27, 0.27, 0.06, 0.06, 6, solid(PAL.woodDark), 8);
  const leaves: [number, number, number][] = [
    [0.1, 10, 12],
    [0.16, 8, 20],
  ];
  for (const [inset, h, z] of leaves) {
    const w = 0.6 - 2 * inset;
    p.box(inset, inset, w, w, h, solid(0x3f7a3a), z);
    trim(p, inset, inset, w, z + 1, rand, 7);
  }
  p.box(0.27, 0.27, 0.06, 0.06, 2, solid(PAL.ember), 28);
}

/** Stufen 2 bis 4: Tanne mit Etagen, Lichtern, Lametta, Stern und (ab Stufe 3) Geschenken. */
function paintConifer(p: Painter, stage: TreeStage): void {
  const { k, h } = TREE_STAGES[stage];
  const rand = seeded(100 + stage);
  const tiers = stage === 2 ? 4 : stage === 3 ? 5 : 6;
  const trunkH = Math.round(h * 0.1);
  p.box(k * 0.44, k * 0.44, k * 0.12, k * 0.12, trunkH, solid(PAL.woodDark));
  const crown = h - trunkH - 8;
  const tierH = crown / tiers;
  for (let i = 0; i < tiers; i++) {
    const inset = 0.04 + (0.4 * i) / tiers;
    const w = k * (1 - 2 * inset);
    const z = Math.round(trunkH + i * tierH * 0.92);
    const tierHeight = Math.round(tierH * 1.15);
    p.box(k * inset, k * inset, w, w, tierHeight, solid(shade(GREEN, 1 + 0.04 * i)), z);
    trim(p, k * inset, k * inset, w, z + 1, rand, Math.round(6 + w * 8));
  }
  // Stern: zwei gekreuzte Quader in Glutgelb
  const top = h - 8;
  const s = Math.max(0.08, k * 0.06);
  p.box(k * 0.5 - s, k * 0.5 - s / 3, 2 * s, (2 * s) / 3, 3, solid(PAL.ember), top + 2);
  p.box(k * 0.5 - s / 3, k * 0.5 - s / 3, (2 * s) / 3, (2 * s) / 3, 8, solid(PAL.ember), top);
  if (stage >= 3) {
    const gifts: [number, number, number, number][] = [
      [0.05, 0.62, 0.22, PAL.stampRed],
      [0.62, 0.08, 0.2, PAL.inkBlue],
      [0.7, 0.7, 0.18, PAL.folderGreen],
    ];
    for (const [gx, gy, size, color] of gifts) {
      const g = size * k;
      p.box(gx * k, gy * k, g, g, Math.round(g * 9), solid(color));
      p.box(gx * k + g * 0.42, gy * k, g * 0.16, g, Math.round(g * 9) + 1, solid(PAL.ember));
    }
  }
}

/** Weihnachtsmütze (8×6): rote Spitze nach rechts, Bommel und Krempe in Weiß. */
function paintHat(ctx: CanvasRenderingContext2D): void {
  const rows = ['......ww', '.....rww', '....rrr.', '...rrRr.', '.wwwwwww', 'wwwwwwww'];
  const colors: Record<string, string> = { r: '#c8322a', R: '#9a2620', w: '#f3f3f0' };
  rows.forEach((row, y) => {
    [...row].forEach((c, x) => {
      const color = colors[c];
      if (!color) return;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    });
  });
}

/** Legt Baumtexturen und Mütze an (einmal, beim ersten Advent-Bild). */
export function createXmasTextures(scene: Phaser.Scene): void {
  for (const stage of [1, 2, 3, 4] as const) {
    const key = treeKey(stage);
    if (scene.textures.exists(key)) continue;
    const size = treeSize(stage);
    const tex = scene.textures.createCanvas(key, size.width, size.height);
    if (!tex) continue;
    const p = new Painter(tex.getContext(), size.ax, size.ay);
    if (stage === 1) paintPotPlant(p);
    else paintConifer(p, stage);
    tex.refresh();
  }
  if (!scene.textures.exists(HAT_KEY)) {
    const tex = scene.textures.createCanvas(HAT_KEY, 8, 6);
    if (tex) {
      paintHat(tex.getContext());
      tex.refresh();
    }
  }
}
