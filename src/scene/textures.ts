/**
 * Programmatische Pixel-Art für die Iso-Szene: keine externen Assets.
 * Jedes Objekt gibt es normal und grau (Effizienz-Unfall: kalt, kaputt).
 */
import type Phaser from 'phaser';
import { isoToScreen, TILE_H, TILE_W } from './iso';
import {
  PARTITION_HEIGHT,
  ROOM_SIZE,
  WALL_HEIGHT,
  layoutScreenBounds,
  type BuildingLayout,
  type ObjectKind,
  type Room,
  type RoomKind,
} from './layout';
import { makeCanvas, PAL, Painter, seeded, type BoxColors } from './pixels';

const PAD = 2;

/** Zusätzliche Kunst neben den Layout-Objekten. */
export type ExtraKind = 'van' | 'photographer' | 'tvcamera';
export type ArtKind = ObjectKind | ExtraKind;

interface Art {
  readonly w: number;
  readonly d: number;
  /** Höchster Punkt über dem Boden in Pixeln. */
  readonly h: number;
  readonly variants: number;
  readonly frames?: number;
  paint(p: Painter, variant: number, frame: number): void;
}

const IRON: BoxColors = { top: PAL.ironLight, left: PAL.iron, right: PAL.ironDark };
const WOOD: BoxColors = { top: PAL.woodLight, left: PAL.wood, right: PAL.woodDark };
const PAPER: BoxColors = { top: PAL.paper, left: PAL.paperLine, right: 0xb8a988 };
const SHIRTS = [PAL.folderGreen, PAL.inkBlue, 0x7a5a3a, 0x6b2a2a] as const;

function shade(color: number, f: number): number {
  const r = Math.min(255, Math.round(((color >> 16) & 0xff) * f));
  const g = Math.min(255, Math.round(((color >> 8) & 0xff) * f));
  const b = Math.min(255, Math.round((color & 0xff) * f));
  return (r << 16) | (g << 8) | b;
}

function solid(color: number): BoxColors {
  return { top: shade(color, 1.2), left: color, right: shade(color, 0.75) };
}

/** Sitzende oder stehende Figur mit Grundfläche um (x, y). */
function person(p: Painter, x: number, y: number, shirt: number, z = 0, tall = 14): void {
  p.box(x, y, 0.36, 0.3, tall, solid(shirt), z);
  p.box(
    x + 0.06,
    y + 0.04,
    0.24,
    0.22,
    6,
    { top: PAL.hair, left: PAL.skin, right: PAL.skinDark },
    z + tall,
  );
  p.box(x + 0.06, y + 0.04, 0.24, 0.12, 2, solid(PAL.hair), z + tall + 6);
}

const ART: Readonly<Record<ArtKind, Art>> = {
  stove: {
    w: 1,
    d: 1,
    h: 44,
    variants: 1,
    paint(p) {
      p.box(0.22, 0.22, 0.56, 0.56, 3, IRON);
      p.box(0.26, 0.26, 0.48, 0.48, 15, { ...IRON, edge: PAL.ironLight }, 3);
      p.box(0.18, 0.18, 0.64, 0.64, 3, { top: PAL.iron, left: PAL.ironDark, right: PAL.soot }, 18);
      // Ofenklappe auf der linken Vorderseite, darin die Glut
      p.quad(0.34, 0.74, 0.66, 0.74, 4, 13, PAL.soot);
      p.quad(0.38, 0.74, 0.62, 0.74, 5, 8, PAL.emberDeep);
      // Ofenrohr
      p.box(0.42, 0.42, 0.16, 0.16, 22, { top: PAL.soot, left: PAL.iron, right: PAL.ironDark }, 21);
    },
  },
  bin: {
    w: 1,
    d: 1,
    h: 12,
    variants: 1,
    paint(p) {
      p.box(0.3, 0.3, 0.4, 0.4, 10, { top: PAL.soot, left: PAL.steel, right: PAL.steelDark });
      // Drahtgeflecht
      for (const t of [0.4, 0.5, 0.6]) {
        p.quad(t, 0.7, t + 0.02, 0.7, 1, 9, PAL.steelDark);
        p.quad(0.7, t, 0.7, t + 0.02, 1, 9, 0x474949);
      }
      p.box(0.36, 0.36, 0.28, 0.28, 0, { top: PAL.emberDeep, left: 0, right: 0 }, 10);
    },
  },
  desk: {
    w: 2,
    d: 2,
    h: 26,
    variants: SHIRTS.length,
    paint(p, v) {
      p.box(0.75, 0.25, 0.5, 0.12, 16, solid(0x2e2e30));
      person(p, 0.82, 0.45, SHIRTS[v % SHIRTS.length]!, 4);
      p.box(0.2, 1.0, 1.6, 0.8, 11, { ...WOOD, edge: PAL.woodLight });
      p.box(0.55, 1.1, 0.55, 0.14, 10, solid(PAL.pcFace), 11);
      p.quad(0.6, 1.24, 1.05, 1.24, 13, 19, v % 2 ? PAL.termGreen : 0x1e3a6e);
      p.box(1.3, 1.35, 0.32, 0.28, 3 + v, PAPER, 11);
      p.box(1.66, 1.62, 0.1, 0.1, 3, solid(PAL.stampRed), 11);
    },
  },
  chefdesk: {
    w: 2,
    d: 2,
    h: 28,
    variants: 1,
    paint(p) {
      p.box(0.7, 0.2, 0.6, 0.14, 20, solid(0x3a1e1a));
      person(p, 0.82, 0.45, 0xd9d4c8, 4);
      p.box(0.98, 0.72, 0.04, 0.04, 8, solid(PAL.stampRed), 8);
      p.box(0.1, 1.0, 1.8, 0.85, 12, {
        top: 0x6b3f28,
        left: 0x4f2d1c,
        right: 0x3a2014,
        edge: 0x8a5a3a,
      });
      p.box(0.3, 1.2, 0.5, 0.4, 2, solid(PAL.folderGreen), 12);
      p.box(0.34, 1.24, 0.42, 0.3, 3, PAPER, 14);
      p.box(1.45, 1.15, 0.12, 0.12, 9, solid(PAL.folderGreenDark), 12);
      p.box(1.35, 1.05, 0.3, 0.3, 3, solid(PAL.folderGreen), 21);
      p.quad(0.8, 1.85, 1.2, 1.85, 6, 9, PAL.ember);
    },
  },
  cabinet: {
    w: 1,
    d: 1,
    h: 30,
    variants: 1,
    paint(p) {
      p.box(0.15, 0.25, 0.7, 0.55, 28, solid(0x4a564a));
      for (const z of [9, 18]) p.quad(0.15, 0.8, 0.85, 0.8, z, z + 1, 0x2e362e);
      for (const z of [5, 14, 23]) p.quad(0.42, 0.8, 0.58, 0.8, z, z + 1, PAL.paperLine);
      p.box(0.25, 0.35, 0.3, 0.3, 4, solid(PAL.files), 28);
    },
  },
  counter: {
    w: 3,
    d: 1,
    h: 26,
    variants: 1,
    paint(p) {
      p.box(0.1, 0.2, 2.8, 0.6, 13, { ...WOOD, edge: PAL.woodLight });
      p.quad(0.3, 0.8, 2.7, 0.8, 4, 9, PAL.inkBlue);
      p.box(0.4, 0.3, 0.35, 0.3, 12, solid(PAL.stampRed), 13);
      p.box(1.6, 0.3, 0.5, 0.14, 9, solid(PAL.pcFace), 13);
      p.box(2.3, 0.35, 0.3, 0.3, 4, PAPER, 13);
    },
  },
  suitcase: {
    w: 1,
    d: 1,
    h: 14,
    variants: 3,
    paint(p, v) {
      const color = [0x5a3a24, 0x6b2a2a, 0x2a3a6e][v % 3]!;
      p.box(0.22, 0.35, 0.56, 0.3, 10, { ...solid(color), edge: shade(color, 1.4) });
      p.box(0.42, 0.45, 0.16, 0.1, 3, solid(PAL.ink), 10);
      // ICE-Ticket am Griff
      p.quad(0.3, 0.65, 0.45, 0.65, 4, 8, PAL.paper);
      p.quad(0.3, 0.65, 0.45, 0.65, 6, 7, PAL.stampRed);
    },
  },
  chair: {
    w: 1,
    d: 1,
    h: 18,
    variants: 3,
    paint(p, v) {
      const color = [0x7a2a2a, 0x2e3e5a, 0x3f4f3f][v % 3]!;
      p.box(0.3, 0.32, 0.4, 0.4, 6, {
        top: shade(color, 1.2),
        left: PAL.ironDark,
        right: PAL.soot,
      });
      p.box(0.3, 0.32, 0.4, 0.4, 2, solid(color), 6);
      p.box(0.3, 0.28, 0.4, 0.08, 10, solid(color), 8);
    },
  },
  flipchart: {
    w: 1,
    d: 1,
    h: 34,
    variants: 1,
    paint(p) {
      p.box(0.3, 0.3, 0.06, 0.06, 16, solid(PAL.ironDark));
      p.box(0.3, 0.64, 0.06, 0.06, 16, solid(PAL.ironDark));
      p.box(
        0.32,
        0.2,
        0.08,
        0.6,
        18,
        { top: PAL.paperLine, left: PAL.paperLine, right: PAL.paper },
        14,
      );
      // Diagramm: Es geht aufwärts
      const pts: [number, number][] = [
        [0.3, 18],
        [0.4, 21],
        [0.5, 20],
        [0.6, 25],
        [0.7, 29],
      ];
      for (const [y, z] of pts) p.quad(0.4, y, 0.4, y + 0.06, z, z + 2, PAL.stampRed);
      p.quad(0.4, 0.25, 0.4, 0.75, 30, 31, PAL.inkBlue);
    },
  },
  report: {
    w: 1,
    d: 1,
    h: 24,
    variants: 3,
    paint(p, v) {
      const layers = 3 + v * 2;
      for (let i = 0; i < layers; i++) {
        const colors = i % 2 ? PAPER : solid(i % 3 ? PAL.folder : PAL.folderGreen);
        const shift = (i % 3) * 0.02;
        p.box(0.22 + shift, 0.25, 0.56, 0.5, 3, colors, i * 3);
      }
      p.quad(0.25, 0.75, 0.75, 0.75, layers * 3 - 2, layers * 3 - 1, PAL.stampRed);
    },
  },
  table: {
    w: 4,
    d: 2,
    h: 16,
    variants: 1,
    paint(p) {
      p.box(0.2, 0.25, 3.6, 1.5, 10, {
        top: 0x3e2a1c,
        left: 0x2e1f14,
        right: 0x22170f,
        edge: 0x5a3e2a,
      });
      for (const x of [0.6, 1.4, 2.2, 3.0]) {
        p.box(x, 0.5, 0.12, 0.12, 6, solid(0x6a8aa8), 10);
        p.box(x + 0.3, 1.2, 0.2, 0.15, 1, PAPER, 10);
      }
      p.box(1.7, 0.8, 0.6, 0.4, 3, solid(PAL.ember), 10);
    },
  },
  screen: {
    w: 2,
    d: 1,
    h: 40,
    variants: 1,
    paint(p) {
      p.box(0.1, 0.05, 1.8, 0.08, 28, { top: PAL.ironDark, left: 0xe8e2d0, right: 0xc8c2b0 }, 10);
      p.quad(0.3, 0.13, 1.7, 0.13, 30, 34, PAL.inkBlue);
      p.quad(0.3, 0.13, 0.9, 0.13, 14, 26, PAL.fire);
      p.quad(1.1, 0.13, 1.7, 0.13, 18, 26, PAL.money);
    },
  },
  rack: {
    w: 1,
    d: 1,
    h: 34,
    variants: 1,
    frames: 2,
    paint(p, _v, frame) {
      p.box(0.15, 0.2, 0.7, 0.6, 32, {
        top: 0x30343a,
        left: 0x1c1e22,
        right: 0x15171a,
        edge: 0x3a3f46,
      });
      const rand = seeded(7 + frame * 31);
      for (let z = 4; z < 30; z += 4) {
        p.quad(0.2, 0.8, 0.8, 0.8, z, z + 1, 0x2a2e34);
        for (const x of [0.25, 0.35, 0.45]) {
          const r = rand();
          const led = r < 0.5 ? PAL.termGreen : r < 0.7 ? PAL.ember : 0x0e140f;
          p.quad(x, 0.8, x + 0.04, 0.8, z + 2, z + 3, led);
        }
      }
    },
  },
  van: {
    w: 3,
    d: 2,
    h: 34,
    variants: 1,
    paint(p) {
      p.box(
        0.2,
        0.3,
        2.6,
        1.3,
        20,
        { top: 0xd8d8d8, left: PAL.pcFace, right: 0x9a9a9a, edge: 0xffffff },
        4,
      );
      p.box(0.4, 0.5, 0.3, 0.3, 4, solid(0x5a5a5a));
      p.box(2.2, 0.5, 0.3, 0.3, 4, solid(0x5a5a5a));
      p.quad(0.3, 1.6, 2.7, 1.6, 11, 15, PAL.scandal);
      p.quad(2.3, 1.6, 2.75, 1.6, 15, 22, 0x2a3440);
      // Satellitenschüssel
      p.box(1.0, 0.8, 0.12, 0.12, 4, solid(PAL.steel), 24);
      p.box(0.8, 0.6, 0.5, 0.5, 2, solid(PAL.paper), 28);
    },
  },
  photographer: {
    w: 1,
    d: 1,
    h: 26,
    variants: 3,
    paint(p, v) {
      const coat = [0x3a3a3a, 0x5a4a3a, 0x2a3a4a][v % 3]!;
      person(p, 0.32, 0.35, coat, 0, 15);
      p.box(0.2, 0.5, 0.2, 0.16, 5, solid(0x161616), 14);
    },
  },
  tvcamera: {
    w: 1,
    d: 1,
    h: 30,
    variants: 1,
    paint(p) {
      p.box(0.45, 0.45, 0.08, 0.08, 18, solid(PAL.ironDark));
      p.box(0.25, 0.35, 0.5, 0.3, 9, solid(0x202020), 18);
      p.box(0.2, 0.42, 0.06, 0.16, 5, solid(PAL.scandal), 20);
    },
  },
};

/** Ankerpunkt (Bodenpunkt der Kachel x, y) im Canvas eines Objekts. */
function artSize(art: Art): { width: number; height: number; ax: number; ay: number } {
  return {
    width: (art.w + art.d) * (TILE_W / 2) + PAD * 2,
    height: (art.w + art.d) * (TILE_H / 2) + art.h + PAD * 2,
    ax: art.d * (TILE_W / 2) + PAD,
    ay: art.h + PAD,
  };
}

export function artKey(kind: ArtKind, variant: number, grey = false): string {
  const art = ART[kind];
  return `art-${kind}-${variant % art.variants}${grey ? '-grey' : ''}`;
}

export function artFrames(kind: ArtKind): number {
  return ART[kind].frames ?? 1;
}

/** Ursprung (0 bis 1) für Sprites dieser Kunst, damit die Position der Kachelecke entspricht. */
export function artOrigin(kind: ArtKind): { x: number; y: number } {
  const s = artSize(ART[kind]);
  return { x: s.ax / s.width, y: s.ay / s.height };
}

/** Wo das Feuer sitzt und der Rauch austritt, relativ zur Kachelecke des Objekts (Weltpixel). */
export const FIRE_POINT = {
  stove: isoToScreen(0.5, 0.74, 4),
  bin: isoToScreen(0.5, 0.5, 9),
} as const;
export const SMOKE_POINT = {
  stove: isoToScreen(0.5, 0.5, 44),
  bin: isoToScreen(0.5, 0.5, 18),
} as const;

export type FireSize = 's' | 'm' | 'l';
export const FIRE_FRAMES = 4;
const FIRE_DIMS: Record<FireSize, [number, number]> = { s: [8, 9], m: [10, 14], l: [16, 24] };

function paintFlame(p: Painter, ox: number, w: number, h: number, frame: number): void {
  const rand = seeded(w * 1000 + frame * 17 + 3);
  const mid = (w - 1) / 2;
  for (let c = 0; c < w; c++) {
    const t = 1 - Math.abs(c - mid) / (mid + 1);
    const hc = Math.max(1, Math.round(h * t ** 0.9 * (0.55 + 0.45 * rand())));
    const mid1 = Math.round(hc * 0.75);
    const core = Math.round(hc * 0.45);
    p.rect(ox + c, h - hc, 1, hc, PAL.stampRed);
    p.rect(ox + c, h - mid1, 1, mid1, PAL.fire);
    if (t > 0.3) p.rect(ox + c, h - core, 1, core, PAL.ember);
  }
  for (let i = 0; i < 2; i++) {
    p.rect(ox + Math.floor(rand() * w), Math.floor(rand() * (h / 3)), 1, 1, PAL.ember);
  }
}

function createCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
): Phaser.Textures.CanvasTexture {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, width, height);
  if (!tex) throw new Error(`Textur ${key} konnte nicht erzeugt werden`);
  return tex;
}

/** Legt alle Objekt-, Feuer- und Partikeltexturen sowie die Animationen an. */
export function createTextures(scene: Phaser.Scene): void {
  for (const kind of Object.keys(ART) as ArtKind[]) {
    const art = ART[kind];
    const size = artSize(art);
    const frames = art.frames ?? 1;
    for (let v = 0; v < art.variants; v++) {
      for (const grey of [false, true]) {
        const tex = createCanvasTexture(
          scene,
          artKey(kind, v, grey),
          size.width * frames,
          size.height,
        );
        const ctx = tex.getContext();
        for (let f = 0; f < frames; f++) {
          art.paint(new Painter(ctx, size.ax + f * size.width, size.ay, grey), v, f);
          tex.add(f, 0, f * size.width, 0, size.width, size.height);
        }
        tex.refresh();
      }
    }
  }

  for (const [size, [w, h]] of Object.entries(FIRE_DIMS) as [FireSize, [number, number]][]) {
    const key = `fire-${size}`;
    const tex = createCanvasTexture(scene, key, w * FIRE_FRAMES, h);
    const p = new Painter(tex.getContext(), 0, 0);
    for (let f = 0; f < FIRE_FRAMES; f++) {
      paintFlame(p, f * w, w, h, f);
      tex.add(f, 0, f * w, 0, w, h);
    }
    tex.refresh();
    if (!scene.anims.exists(key)) {
      scene.anims.create({
        key,
        frames: scene.anims.generateFrameNumbers(key, { start: 0, end: FIRE_FRAMES - 1 }),
        frameRate: size === 'l' ? 12 : 9,
        repeat: -1,
      });
    }
  }

  const rackKey = artKey('rack', 0);
  if (!scene.anims.exists('rack-blink')) {
    scene.anims.create({
      key: 'rack-blink',
      frames: scene.anims.generateFrameNumbers(rackKey, { start: 0, end: 1 }),
      frameRate: 2,
      repeat: -1,
    });
  }

  const smoke = createCanvasTexture(scene, 'smoke', 3, 3);
  const sp = new Painter(smoke.getContext(), 0, 0);
  sp.rect(0, 0, 3, 3, PAL.smoke);
  sp.rect(0, 0, 1, 1, 0xa8a29c);
  smoke.refresh();

  const flash = createCanvasTexture(scene, 'flash', 7, 7);
  const fp = new Painter(flash.getContext(), 0, 0);
  fp.rect(3, 0, 1, 7, 0xffffff);
  fp.rect(0, 3, 7, 1, 0xffffff);
  fp.rect(2, 2, 3, 3, 0xfff3c0);
  flash.refresh();
}

/* ---------------------------------------------------------------- Gebäude */

interface FloorStyle {
  readonly a: number;
  readonly b: number;
  readonly line: number;
}

const FLOORS: Readonly<Record<RoomKind | 'flur' | 'platz', FloorStyle>> = {
  dienstzimmer: { a: 0x4d5449, b: 0x474e43, line: 0x363c33 },
  buero: { a: 0x4a4f48, b: 0x444941, line: 0x343832 },
  heizraum: { a: 0x403b37, b: 0x3a3532, line: 0x2b2725 },
  reisestelle: { a: 0x3e4456, b: 0x3a4051, line: 0x2c3140 },
  seminarraum: { a: 0x4f4636, b: 0x494030, line: 0x383024 },
  registratur: { a: 0x4a463e, b: 0x45413a, line: 0x35322c },
  konferenzsaal: { a: 0x5a2e2a, b: 0x532a26, line: 0x3e1e1b },
  serverraum: { a: 0x55595e, b: 0x4e5257, line: 0x34373b },
  flur: { a: 0x5a4632, b: 0x54412e, line: 0x3e3022 },
  platz: { a: 0x34363a, b: 0x303236, line: 0x2a2c30 },
};

const WALL_OUTER: BoxColors = { top: 0x4a3626, left: 0x8f7f62, right: 0x75674f };
const WALL_INNER: BoxColors = { top: 0x5a4430, left: 0x7a6c52, right: 0x655942 };

const tileCache = new Map<string, HTMLCanvasElement>();

function floorTile(color: number, line: number): HTMLCanvasElement {
  const key = `${color}-${line}`;
  const cached = tileCache.get(key);
  if (cached) return cached;
  const canvas = makeCanvas(TILE_W, TILE_H);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D fehlt');
  const p = new Painter(ctx, TILE_W / 2, 0);
  p.box(0, 0, 1, 1, 0, { top: color, left: color, right: color });
  for (let col = 0; col < TILE_W; col++) {
    const u = col + 0.5 - TILE_W / 2;
    p.rect(col, Math.round(Math.abs(u) / 2), 1, 1, line);
  }
  tileCache.set(key, canvas);
  return canvas;
}

function drawTiles(
  ctx: CanvasRenderingContext2D,
  p: Painter,
  x0: number,
  y0: number,
  w: number,
  d: number,
  style: FloorStyle,
): void {
  for (let x = x0; x < x0 + w; x++) {
    for (let y = y0; y < y0 + d; y++) {
      const tile = floorTile((x + y) % 2 === 0 ? style.a : style.b, style.line);
      const s = p.at(x, y);
      ctx.drawImage(tile, s.x - TILE_W / 2, s.y);
    }
  }
}

function drawWindowX(p: Painter, x: number, y: number, a: number, b: number): void {
  p.quad(x + a, y, x + b, y, 11, 31, 0x3a2a1c);
  p.quad(x + a + 0.12, y, x + b - 0.12, y, 13, 29, 0x161b26);
  p.quad(x + (a + b) / 2 - 0.03, y, x + (a + b) / 2 + 0.03, y, 13, 29, 0x3a2a1c);
  p.quad(x + a + 0.2, y, x + a + 0.3, y, 25, 27, PAL.ember);
}

function drawWindowY(p: Painter, x: number, y: number, a: number, b: number): void {
  p.quad(x, y + a, x, y + b, 11, 31, 0x3a2a1c);
  p.quad(x, y + a + 0.12, x, y + b - 0.12, 13, 29, 0x161b26);
  p.quad(x, y + (a + b) / 2 - 0.03, x, y + (a + b) / 2 + 0.03, 13, 29, 0x3a2a1c);
  p.quad(x, y + b - 0.3, x, y + b - 0.2, 25, 27, PAL.ember);
}

function drawRoomWalls(p: Painter, room: Room): void {
  const { x, y } = room;
  const t = 0.25;
  // Wand entlang y (linke Rückwand im Bild)
  if (room.outerWallY) {
    p.box(x - t, y - t, t, ROOM_SIZE + t, WALL_HEIGHT, WALL_OUTER);
    drawWindowY(p, x, y, 1.5, 3.5);
    drawWindowY(p, x, y, 5, 7);
  } else {
    p.box(x - t, y - t, t, 3 + t, PARTITION_HEIGHT, WALL_INNER);
    p.box(x - t, y + 5, t, 3, PARTITION_HEIGHT, WALL_INNER);
  }
  // Wand entlang x (rechte Rückwand im Bild)
  if (room.outerWallX) {
    p.box(x, y - t, ROOM_SIZE, t, WALL_HEIGHT, WALL_OUTER);
    drawWindowX(p, x, y, 1, 3);
    drawWindowX(p, x, y, 4, 5.5);
  } else {
    p.box(x, y - t, 3, t, PARTITION_HEIGHT, WALL_INNER);
    p.box(x + 5, y - t, 3, t, PARTITION_HEIGHT, WALL_INNER);
  }
}

/** Weltposition des Türschilds eines Raums (Mitte des Schilds). */
export function signPosition(room: Room): { x: number; y: number } {
  const z = room.outerWallX ? 36 : PARTITION_HEIGHT + 6;
  return isoToScreen(room.x + 6.8, room.y, z);
}

/**
 * Malt Böden, Flure, Wände und Vorplatz des ganzen Gebäudes in eine Textur.
 * Gibt die Weltposition der linken oberen Ecke zurück.
 */
export function bakeBuilding(
  scene: Phaser.Scene,
  key: string,
  layout: BuildingLayout,
): { x: number; y: number } {
  const bounds = layoutScreenBounds(layout, 24);
  const tex = createCanvasTexture(scene, key, bounds.width, bounds.height);
  const ctx = tex.getContext();
  const p = new Painter(ctx, -bounds.x, -bounds.y);

  const { plaza } = layout;
  drawTiles(ctx, p, plaza.x, plaza.y, plaza.w, plaza.d, FLOORS.platz);
  // Bordstein an der Hauskante
  p.box(plaza.x - 0.25, plaza.y, 0.25, plaza.d, 2, solid(0x4a4c50));

  for (const room of layout.rooms) {
    drawTiles(ctx, p, room.x, room.y, ROOM_SIZE, ROOM_SIZE, FLOORS[room.kind]);
    drawTiles(ctx, p, room.x + ROOM_SIZE, room.y, 1, ROOM_SIZE + 1, FLOORS.flur);
    drawTiles(ctx, p, room.x, room.y + ROOM_SIZE, ROOM_SIZE, 1, FLOORS.flur);
  }
  // Wände von hinten nach vorne
  const ordered = [...layout.rooms].sort((a, b) => a.gx + a.gy - (b.gx + b.gy));
  for (const room of ordered) drawRoomWalls(p, room);

  tex.refresh();
  return { x: bounds.x, y: bounds.y };
}
