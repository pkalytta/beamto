/**
 * Programmatische Pixel-Art für die Iso-Szene: keine externen Assets.
 * Jedes Objekt gibt es normal und grau (Effizienz-Unfall: kalt, kaputt).
 */
import type Phaser from 'phaser';
import { isoToScreen, TILE_H, TILE_W } from './iso';
import {
  LEVEL_SHIFT,
  PARTITION_HEIGHT,
  ROOM_PITCH,
  ROOM_SIZE,
  WALL_HEIGHT,
  layoutScreenBounds,
  type BuildingLayout,
  type ObjectKind,
  type Room,
  type RoomKind,
  type TileRect,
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
/** Moderationskarten und Post-its. */
const CARDS = [0xffcf3f, 0x7faf5a, 0x6a9ad8, 0xe07a8a, 0xf07a22] as const;
const POSTITS = [0xffe04a, 0xff8fb0, 0x8fe08a, 0x7ac8f0] as const;
/** Hochglanz-Umschläge der Broschüren. */
const GLOSS = [PAL.inkBlue, PAL.scandal, PAL.files] as const;
const BOOTH_COLORS = [PAL.inkBlue, PAL.folderGreen, 0x7a2a5a] as const;
const LIMO_COLORS = [0x18181a, 0x1e2a44, 0x7a7e84] as const;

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

  /* ---------------------------------------------------------- Rang 2 */

  emptydesk: {
    w: 2,
    d: 2,
    h: 24,
    variants: 4,
    paint(p, v) {
      // Verwaister Bürostuhl, Bildschirm aus, Absperrband: Wiederbesetzungssperre
      p.box(0.78, 0.3, 0.4, 0.36, 7, { top: 0x2e2e30, left: PAL.ironDark, right: PAL.soot });
      p.box(0.78, 0.26, 0.4, 0.08, 14, solid(0x2e2e30), 7);
      p.box(0.2, 1.0, 1.6, 0.8, 11, { ...WOOD, edge: PAL.woodLight });
      p.box(0.55, 1.1, 0.55, 0.14, 10, solid(PAL.pcFace), 11);
      p.quad(0.6, 1.24, 1.05, 1.24, 13, 19, 0x141414);
      p.box(1.3, 1.35, 0.32, 0.28, 2 + (v % 3) * 2, solid(PAL.folder), 11);
      for (let i = 0; i < 8; i++) {
        const x = 0.2 + i * 0.2;
        p.quad(x, 1.8, x + 0.2, 1.8, 6, 8, i % 2 ? PAL.soot : PAL.ember);
      }
    },
  },
  kitchen: {
    w: 3,
    d: 1,
    h: 28,
    variants: 1,
    paint(p) {
      const front = { top: 0xb8b0a0, left: 0xe0dccf, right: 0xb5ae9e, edge: 0xf3efe2 };
      p.box(0.05, 0.15, 2.9, 0.7, 13, front);
      for (const x of [0.75, 1.45, 2.15]) p.quad(x, 0.85, x + 0.04, 0.85, 1, 12, 0x9a9384);
      // Spüle mit Tassenbergen („Ich bin nicht zuständig“)
      p.box(0.25, 0.3, 0.6, 0.42, 0, solid(PAL.steelDark), 13);
      p.box(0.35, 0.38, 0.12, 0.12, 4, solid(PAL.paper), 12);
      p.box(0.55, 0.45, 0.12, 0.12, 4, solid(PAL.stampRed), 12);
      p.box(1.2, 0.45, 0.12, 0.12, 3, solid(PAL.paper), 13);
      // Kaffeemaschine mit Glaskanne
      p.box(2.15, 0.22, 0.5, 0.42, 13, solid(0x1e1e1e), 13);
      p.box(2.28, 0.5, 0.22, 0.2, 5, solid(0x5a3a24), 13);
      p.quad(2.52, 0.64, 2.58, 0.64, 22, 24, PAL.stampRed);
      // Kaffeekasse mit Zettel
      p.box(1.55, 0.3, 0.3, 0.25, 4, solid(PAL.files), 13);
      p.quad(1.6, 0.55, 1.8, 0.55, 14, 16, PAL.paper);
    },
  },
  fridge: {
    w: 1,
    d: 1,
    h: 32,
    variants: 1,
    paint(p) {
      p.box(0.15, 0.2, 0.7, 0.6, 30, {
        top: 0xdedad0,
        left: 0xf0ece2,
        right: 0xc8c4b8,
        edge: 0xffffff,
      });
      p.quad(0.15, 0.8, 0.85, 0.8, 20, 21, 0xa8a49a);
      p.quad(0.74, 0.8, 0.78, 0.8, 9, 17, PAL.steel);
      // Aushang: Kühlschrankordnung, 4 Seiten
      p.quad(0.25, 0.8, 0.52, 0.8, 8, 16, PAL.paper);
      p.quad(0.28, 0.8, 0.49, 0.8, 14, 15, PAL.inkBlue);
      p.quad(0.28, 0.8, 0.45, 0.8, 11, 12, PAL.paperLine);
    },
  },
  bistro: {
    w: 1,
    d: 1,
    h: 16,
    variants: 1,
    paint(p) {
      p.box(0.45, 0.45, 0.1, 0.1, 10, solid(PAL.ironDark));
      p.box(0.18, 0.18, 0.64, 0.64, 2, { ...WOOD, edge: PAL.woodLight }, 10);
      p.box(0.38, 0.4, 0.12, 0.12, 3, solid(PAL.paper), 12);
    },
  },
  modchart: {
    w: 1,
    d: 1,
    h: 36,
    variants: 3,
    paint(p, v) {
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
      // Moderationskarten in Clustern, darüber die Leitfrage
      const rand = seeded(11 + v * 7);
      for (const z of [17, 22, 27]) {
        for (const y of [0.24, 0.42, 0.6]) {
          if (rand() < 0.8) {
            p.quad(0.4, y, 0.4, y + 0.14, z, z + 3, CARDS[Math.floor(rand() * CARDS.length)]!);
          }
        }
      }
      p.quad(0.4, 0.24, 0.4, 0.76, 30, 31, PAL.inkBlue);
      // Moderationskoffer
      p.box(0.55, 0.42, 0.34, 0.24, 7, { ...solid(PAL.stampRed), edge: 0xe05a4a });
      p.box(0.66, 0.5, 0.12, 0.08, 2, solid(PAL.ink), 7);
    },
  },
  pinboard: {
    w: 1,
    d: 1,
    h: 34,
    variants: 3,
    paint(p, v) {
      p.box(0.3, 0.1, 0.2, 0.08, 2, solid(PAL.ironDark));
      p.box(0.3, 0.82, 0.2, 0.08, 2, solid(PAL.ironDark));
      p.box(0.38, 0.12, 0.04, 0.04, 10, solid(PAL.iron));
      p.box(0.38, 0.84, 0.04, 0.04, 10, solid(PAL.iron));
      p.box(0.36, 0.08, 0.06, 0.84, 22, { top: 0x6b4a2f, left: 0x8a6440, right: 0xb8895a }, 9);
      const rand = seeded(5 + v * 13);
      for (const z of [11, 15, 19, 23, 27]) {
        for (const y of [0.12, 0.26, 0.4, 0.54, 0.68, 0.8]) {
          if (rand() < 0.65) {
            p.quad(0.42, y, 0.42, y + 0.1, z, z + 3, POSTITS[Math.floor(rand() * POSTITS.length)]!);
          }
        }
      }
    },
  },
  pallet: {
    w: 1,
    d: 1,
    h: 28,
    variants: 3,
    paint(p, v) {
      p.box(0.12, 0.12, 0.76, 0.76, 3, { top: PAL.woodLight, left: PAL.wood, right: PAL.woodDark });
      p.quad(0.22, 0.88, 0.4, 0.88, 0, 2, PAL.soot);
      p.quad(0.6, 0.88, 0.78, 0.88, 0, 2, PAL.soot);
      // Broschüren-Bündel in Hochglanz, eingeschweißt
      const layers = 3 + v * 2;
      const gloss = GLOSS[v % GLOSS.length]!;
      for (let i = 0; i < layers; i++) {
        p.box(0.16, 0.16, 0.68, 0.68, 3, i % 2 ? PAPER : solid(gloss), 3 + i * 3);
      }
      const top = 3 + layers * 3;
      p.quad(0.47, 0.84, 0.53, 0.84, 3, top, PAL.ink);
      p.quad(0.84, 0.47, 0.84, 0.53, 3, top, PAL.ink);
      p.box(0.3, 0.3, 0.3, 0.3, 0, solid(PAL.paper), top);
    },
  },
  altpapier: {
    w: 2,
    d: 1,
    h: 26,
    variants: 1,
    paint(p) {
      p.box(0.1, 0.15, 1.8, 0.7, 14, {
        top: 0x1e3060,
        left: 0x2a4a9a,
        right: 0x203a7a,
        edge: 0x4a6aba,
      });
      p.box(0.25, 0.25, 0.5, 0.45, 4, solid(PAL.scandal), 14);
      p.box(0.7, 0.3, 0.5, 0.4, 6, PAPER, 14);
      p.box(1.2, 0.25, 0.5, 0.45, 3, solid(PAL.ember), 14);
      p.box(0.5, 0.35, 0.4, 0.3, 3, solid(PAL.inkBlue), 18);
      p.quad(0.7, 0.85, 1.3, 0.85, 5, 9, PAL.paper);
    },
  },
  filmcam: {
    w: 1,
    d: 1,
    h: 40,
    variants: 3,
    paint(p, v) {
      if (v === 0) {
        // Filmkamera auf dem Stativ
        for (const [x, y] of [
          [0.3, 0.3],
          [0.65, 0.35],
          [0.45, 0.65],
        ] as const) {
          p.box(x, y, 0.05, 0.05, 18, solid(PAL.ironDark));
        }
        p.box(0.42, 0.42, 0.16, 0.16, 3, solid(PAL.ironDark), 18);
        p.box(0.28, 0.34, 0.45, 0.32, 10, { ...solid(0x1e1e1e), edge: 0x3a3a3a }, 21);
        p.box(0.73, 0.42, 0.16, 0.16, 6, solid(0x2a2a2a), 23);
        p.quad(0.89, 0.44, 0.89, 0.56, 24, 28, 0x3a5a8a);
        p.box(0.34, 0.38, 0.08, 0.08, 2, solid(PAL.scandal), 31);
        return;
      }
      // Drohne für den Flug über den Parkplatz, mit Schatten am Boden
      const body = v === 1 ? 0xdedede : 0x2e2e2e;
      p.box(0.3, 0.3, 0.4, 0.4, 0, { top: 0x262626, left: 0, right: 0 });
      p.box(0.45, 0.45, 0.1, 0.1, 3, solid(0x1a1a1a), 23);
      p.box(0.38, 0.38, 0.24, 0.24, 4, solid(body), 26);
      p.box(0.18, 0.47, 0.64, 0.06, 1, solid(0x5a5a5a), 28);
      p.box(0.47, 0.18, 0.06, 0.64, 1, solid(0x5a5a5a), 28);
      for (const [x, y] of [
        [0.1, 0.42],
        [0.74, 0.42],
        [0.42, 0.1],
        [0.42, 0.74],
      ] as const) {
        p.box(x, y, 0.16, 0.16, 0, solid(0xa8a8a8), 30);
      }
      p.box(0.47, 0.47, 0.06, 0.06, 1, solid(PAL.scandal), 30);
    },
  },
  greenscreen: {
    w: 4,
    d: 1,
    h: 44,
    variants: 1,
    paint(p) {
      const green = 0x2fa84a;
      p.box(0.18, 0.38, 3.64, 0.55, 0, { top: green, left: green, right: green });
      p.box(0.1, 0.3, 0.08, 0.08, 40, solid(PAL.ironDark));
      p.box(3.82, 0.3, 0.08, 0.08, 40, solid(PAL.ironDark));
      p.box(0.1, 0.3, 3.8, 0.08, 2, solid(PAL.iron), 40);
      p.quad(0.18, 0.38, 3.82, 0.38, 0, 40, green);
      for (const x of [1.2, 2.6]) p.quad(x, 0.38, x + 0.05, 0.38, 0, 40, 0x27903e);
      // Scheinwerfer
      p.box(3.3, 0.6, 0.05, 0.05, 22, solid(PAL.ironDark));
      p.box(3.15, 0.5, 0.3, 0.25, 6, solid(0x1e1e1e), 22);
      p.quad(3.18, 0.75, 3.42, 0.75, 23, 27, 0xfff3c0);
    },
  },
  booth: {
    w: 2,
    d: 2,
    h: 42,
    variants: 3,
    paint(p, v) {
      const c = BOOTH_COLORS[v % BOOTH_COLORS.length]!;
      p.box(0.05, 0.05, 1.9, 1.9, 2, { top: 0x9a948a, left: 0x7a756c, right: 0x625e57 });
      // Rückwände mit Banner
      p.box(0.05, 0.05, 1.9, 0.1, 34, solid(0xe8e2d0), 2);
      p.box(0.05, 0.15, 0.1, 1.8, 34, solid(0xd8d2c0), 2);
      p.quad(0.15, 0.15, 1.95, 0.15, 28, 36, c);
      p.quad(0.15, 0.15, 0.15, 1.95, 28, 36, c);
      // Glücksrad: gestufte Scheibe in Rot und Weiß, oben der Zeiger
      const profile = [2, 4, 5, 6, 6, 6, 6, 5, 4, 2];
      profile.forEach((half, i) => {
        const x = 1.05 + i * 0.07;
        p.quad(x, 0.16, x + 0.07, 0.16, 17, 17 + half, i % 2 ? PAL.stampRed : PAL.paper);
        p.quad(x, 0.16, x + 0.07, 0.16, 17 - half, 17, i % 2 ? PAL.paper : PAL.stampRed);
      });
      p.quad(1.37, 0.17, 1.44, 0.17, 16, 18, PAL.ember);
      p.quad(1.37, 0.17, 1.44, 0.17, 23, 26, PAL.ink);
      // Prospektständer und Theke mit Kugelschreibern (Hauptpreis)
      p.box(0.3, 1.35, 0.3, 0.25, 16, solid(PAL.ironDark), 2);
      p.quad(0.3, 1.6, 0.6, 1.6, 10, 17, PAL.paper);
      person(p, 1.25, 0.85, SHIRTS[v % SHIRTS.length]!, 2);
      p.box(0.9, 1.3, 0.95, 0.5, 12, { top: PAL.paper, left: 0xe8e2d0, right: 0xc8c2b0 }, 2);
      p.quad(0.9, 1.8, 1.85, 1.8, 7, 10, c);
      p.box(1.0, 1.4, 0.3, 0.06, 1, solid(PAL.inkBlue), 14);
      p.box(1.4, 1.55, 0.3, 0.06, 1, solid(PAL.stampRed), 14);
    },
  },
  limo: {
    w: 1,
    d: 2,
    h: 20,
    variants: 3,
    paint(p, v) {
      const c = LIMO_COLORS[v % LIMO_COLORS.length]!;
      for (const [x, y] of [
        [0.14, 0.3],
        [0.74, 0.3],
        [0.14, 1.45],
        [0.74, 1.45],
      ] as const) {
        p.box(x, y, 0.12, 0.26, 4, solid(0x111111));
      }
      p.box(0.18, 0.1, 0.64, 1.8, 7, { ...solid(c), edge: shade(c, 1.8) }, 3);
      p.box(
        0.24,
        0.55,
        0.52,
        0.85,
        6,
        { top: shade(c, 1.25), left: 0x2a3440, right: 0x222a34 },
        10,
      );
      p.quad(0.26, 1.9, 0.36, 1.9, 6, 8, 0xfff3c0);
      p.quad(0.64, 1.9, 0.74, 1.9, 6, 8, 0xfff3c0);
      p.quad(0.42, 1.9, 0.58, 1.9, 4, 8, PAL.steel);
    },
  },

  // --- Rang 3 ---------------------------------------------------------------
  crate: {
    // Rahmenvertrag „Alles aus einer Hand“: Kartons, die niemand bestellt hat
    w: 1,
    d: 1,
    h: 32,
    variants: 3,
    paint(p, v) {
      const carton: BoxColors = { top: 0xb8915a, left: 0x9a7444, right: 0x7a5a34 };
      const tape = solid(0xc9b48a);
      for (let i = 0; i <= v; i++) {
        const o = i % 2 ? 0.05 : 0;
        p.box(0.14 + o, 0.14, 0.72, 0.72, 9, carton, i * 9);
        p.box(0.46 + o, 0.14, 0.08, 0.72, 0, tape, i * 9 + 9);
      }
      // Lieferschein und Pfeil „OBEN“
      p.quad(0.22, 0.86, 0.5, 0.86, 2, 6, PAL.paper);
      p.quad(0.86, 0.4, 0.86, 0.48, 3, 7, PAL.ink);
    },
  },
  stehtisch: {
    // Jahresempfang: Stehtisch mit Husse, Sekt und Serviette
    w: 1,
    d: 1,
    h: 24,
    variants: 3,
    paint(p, v) {
      p.box(0.4, 0.4, 0.2, 0.2, 1, solid(PAL.ironDark));
      p.box(0.46, 0.46, 0.08, 0.08, 12, solid(PAL.ironDark), 1);
      p.box(0.3, 0.3, 0.4, 0.4, 6, { top: PAL.paper, left: 0xe8e2d0, right: 0xc8c2b0 }, 10);
      p.box(0.24, 0.24, 0.52, 0.52, 2, { top: PAL.paper, left: 0xdcd6c4, right: 0xbcb6a4 }, 16);
      p.box(0.32, 0.36, 0.06, 0.06, 4, solid(0xf0d878), 18);
      if (v > 0) p.box(0.56, 0.5, 0.06, 0.06, 4, solid(0xf0d878), 18);
      if (v === 2) p.box(0.44, 0.6, 0.14, 0.1, 1, solid(PAL.stampRed), 18);
      p.box(0.5, 0.3, 0.12, 0.1, 1, solid(PAL.paper), 18);
    },
  },
  buffet: {
    w: 3,
    d: 1,
    h: 26,
    variants: 1,
    paint(p) {
      const cloth: BoxColors = { top: PAL.paper, left: 0xe8e2d0, right: 0xc8c2b0 };
      p.box(0.1, 0.15, 2.8, 0.7, 12, cloth);
      p.quad(0.1, 0.85, 2.9, 0.85, 1, 6, PAL.inkBlue);
      for (const x of [0.3, 1.1]) {
        p.box(x, 0.3, 0.55, 0.4, 1, solid(PAL.steel), 12);
        p.box(x + 0.1, 0.38, 0.1, 0.1, 2, solid(PAL.stampRed), 13);
        p.box(x + 0.3, 0.45, 0.1, 0.1, 2, solid(PAL.money), 13);
        p.box(x + 0.2, 0.55, 0.1, 0.08, 2, solid(PAL.ember), 13);
      }
      // Sektpyramide
      const sekt = solid(0xf0d878);
      p.box(2.2, 0.3, 0.4, 0.4, 4, sekt, 12);
      p.box(2.28, 0.38, 0.24, 0.24, 4, sekt, 16);
      p.box(2.35, 0.45, 0.1, 0.1, 4, sekt, 20);
    },
  },
  canvas: {
    // Strategieprozess „Leitbild 2040“: Leinwand auf der Staffelei, viel Pfeil, wenig Inhalt
    w: 1,
    d: 1,
    h: 38,
    variants: 3,
    paint(p, v) {
      p.box(0.26, 0.42, 0.05, 0.05, 30, solid(PAL.wood));
      p.box(0.69, 0.42, 0.05, 0.05, 30, solid(PAL.wood));
      p.box(0.48, 0.24, 0.05, 0.05, 32, solid(PAL.woodDark));
      p.box(0.2, 0.47, 0.6, 0.06, 2, solid(PAL.wood), 12);
      p.quad(0.18, 0.47, 0.82, 0.47, 14, 36, PAL.paper);
      const c = CARDS[v % CARDS.length]!;
      p.quad(0.24, 0.47, 0.46, 0.47, 27, 33, c);
      p.quad(0.52, 0.47, 0.76, 0.47, 31, 33, PAL.inkBlue);
      p.quad(0.52, 0.47, 0.7, 0.47, 27, 29, PAL.inkBlue);
      // Der Pfeil zeigt nach oben rechts. Wohin, ist Teil des Prozesses.
      p.quad(0.24, 0.47, 0.7, 0.47, 19, 21, PAL.stampRed);
      p.quad(0.66, 0.47, 0.74, 0.47, 18, 23, PAL.stampRed);
      p.quad(0.24, 0.47, 0.56, 0.47, 15, 17, PAL.pcShadow);
    },
  },
  terminal: {
    // Förderprogramm: Antragsterminal, an dem nie jemand steht
    w: 1,
    d: 1,
    h: 32,
    variants: 2,
    paint(p, v) {
      p.box(0.24, 0.24, 0.52, 0.44, 2, solid(PAL.pcShadow));
      p.box(0.32, 0.3, 0.36, 0.3, 18, { top: PAL.pcFace, left: 0xa8a8a8, right: 0x8a8a8a }, 2);
      p.box(0.28, 0.26, 0.44, 0.4, 9, { top: 0x2a2e36, left: PAL.pcFace, right: 0xa8a8a8 }, 20);
      p.quad(0.33, 0.66, 0.67, 0.66, 22, 28, v ? 0x1e3a6e : PAL.termGreen);
      // „0 Anträge“ als Strich auf dem Bildschirm
      p.quad(0.42, 0.66, 0.5, 0.66, 24, 26, v ? PAL.paper : 0x1e5a2a);
      p.quad(0.4, 0.6, 0.6, 0.6, 12, 14, PAL.ironDark);
    },
  },
  barrier: {
    // Leitsystem für die Warteschlange, die nie kam
    w: 4,
    d: 1,
    h: 18,
    variants: 1,
    paint(p) {
      for (const x of [0.2, 1.4, 2.6, 3.8]) {
        p.box(x - 0.08, 0.42, 0.16, 0.16, 1, solid(PAL.ironDark));
        p.box(x - 0.03, 0.47, 0.06, 0.06, 14, solid(PAL.steel), 1);
      }
      p.quad(0.2, 0.5, 3.8, 0.5, 11, 14, PAL.inkBlue);
      p.box(3.7, 0.4, 0.2, 0.04, 4, solid(PAL.paper), 13);
    },
  },
  modell: {
    // Pilotprojekt „Modellregion“: Architekturmodell unter Plexiglas
    w: 1,
    d: 1,
    h: 28,
    variants: 3,
    paint(p, v) {
      p.box(0.14, 0.14, 0.72, 0.72, 12, { top: PAL.paper, left: 0xe8e2d0, right: 0xc8c2b0 });
      p.box(0.17, 0.17, 0.66, 0.66, 1, solid(0x5a8a4a), 12);
      p.box(0.2, 0.46, 0.6, 0.08, 0, solid(PAL.ironDark), 13);
      const rand = seeded(11 + v * 7);
      for (let i = 0; i < 4; i++) {
        const x = 0.2 + rand() * 0.46;
        const y = i < 2 ? 0.2 + rand() * 0.18 : 0.58 + rand() * 0.16;
        const h = 2 + Math.floor(rand() * 5);
        p.box(x, y, 0.12, 0.1, h, solid(rand() < 0.5 ? PAL.paper : 0xd8b890), 13);
      }
      if (v === 1) p.box(0.7, 0.24, 0.04, 0.04, 12, solid(PAL.steel), 13);
      if (v === 2) p.box(0.3, 0.62, 0.14, 0.14, 1, solid(0x6a9ad8), 13);
    },
  },
  container: {
    // Interimsquartier: Bürocontainer, „vorübergehend“ seit Jahren
    w: 2,
    d: 1,
    h: 26,
    variants: 3,
    paint(p, v) {
      const c = [0xd8d2c0, 0x6a8aa8, 0xc8a050][v % 3]!;
      p.box(0.12, 0.14, 0.12, 0.12, 2, solid(PAL.ironDark));
      p.box(1.76, 0.74, 0.12, 0.12, 2, solid(PAL.ironDark));
      p.box(0.08, 0.1, 1.84, 0.8, 18, { ...solid(c), edge: shade(c, 1.3) }, 2);
      p.quad(0.3, 0.9, 0.7, 0.9, 9, 15, 0x161b26);
      p.quad(0.9, 0.9, 1.3, 0.9, 9, 15, 0x161b26);
      p.quad(1.52, 0.9, 1.8, 0.9, 2, 16, shade(c, 0.7));
      p.quad(1.92, 0.3, 1.92, 0.6, 9, 15, 0x161b26);
      p.box(1.2, 0.3, 0.4, 0.3, 4, solid(PAL.steel), 20);
    },
  },

  // --- Rang 4 ---------------------------------------------------------------
  ecar: {
    // E-Dienstwagen ohne Ladesäule: weiß, mit Stecker-Aufkleber und Ladekabel ins Leere
    w: 1,
    d: 2,
    h: 20,
    variants: 3,
    paint(p, v) {
      const c = [0xe8ecef, 0x9ac8e0, 0xc8d8c0][v % 3]!;
      for (const [x, y] of [
        [0.14, 0.3],
        [0.74, 0.3],
        [0.14, 1.45],
        [0.74, 1.45],
      ] as const) {
        p.box(x, y, 0.12, 0.26, 4, solid(0x111111));
      }
      p.box(0.18, 0.15, 0.64, 1.7, 7, { ...solid(c), edge: shade(c, 0.7) }, 3);
      p.box(0.24, 0.5, 0.52, 0.8, 6, { top: shade(c, 1.1), left: 0x2a3440, right: 0x222a34 }, 10);
      p.quad(0.82, 0.9, 0.82, 1.2, 5, 8, PAL.money);
      // Ladekabel, das nirgendwohin führt
      p.box(0.4, 1.85, 0.06, 0.4, 1, solid(PAL.ink), 0);
      p.box(0.36, 2.1, 0.14, 0.1, 2, solid(PAL.money), 0);
    },
  },
  bus: {
    // Pendelbus zur Außenstelle Klein-Pendelitz
    w: 1,
    d: 3,
    h: 30,
    variants: 2,
    paint(p, v) {
      const c = v ? 0xe0b030 : 0xd8d2c0;
      for (const [x, y] of [
        [0.1, 0.4],
        [0.78, 0.4],
        [0.1, 2.3],
        [0.78, 2.3],
      ] as const) {
        p.box(x, y, 0.12, 0.3, 5, solid(0x111111));
      }
      p.box(0.12, 0.1, 0.76, 2.8, 20, { ...solid(c), edge: shade(c, 0.7) }, 3);
      p.quad(0.88, 0.3, 0.88, 2.6, 13, 20, 0x2a3440);
      p.quad(0.12, 2.9, 0.88, 2.9, 12, 21, 0x2a3440);
      p.quad(0.2, 2.9, 0.8, 2.9, 19, 22, PAL.ink);
      p.quad(0.25, 2.9, 0.75, 2.9, 20, 21, PAL.ember);
      p.quad(0.88, 0.3, 0.88, 2.6, 6, 8, PAL.inkBlue);
    },
  },
  faxrack: {
    // Rechenzentrum nach der Cloud-Migration: ein Regal voller Faxgeräte
    w: 1,
    d: 1,
    h: 40,
    variants: 2,
    paint(p, v) {
      p.box(0.16, 0.2, 0.68, 0.6, 38, { top: PAL.ironLight, left: PAL.iron, right: PAL.ironDark });
      for (let i = 0; i < 4; i++) {
        const z = 3 + i * 9;
        p.box(0.2, 0.24, 0.6, 0.56, 5, { top: PAL.pcFace, left: 0xb0b0b0, right: 0x8a8a8a }, z);
        p.quad(0.2, 0.8, 0.5, 0.8, z + 5, z + 7, PAL.paper);
        p.quad(0.6, 0.8, 0.66, 0.8, z + 2, z + 3, (i + v) % 3 === 0 ? PAL.termGreen : PAL.stampRed);
      }
    },
  },
  logoboard: {
    // Corporate-Design-Relaunch: Aufsteller mit dem neuen Logo (ein Quadrat, diesmal etwas runder gedacht)
    w: 1,
    d: 1,
    h: 36,
    variants: 3,
    paint(p, v) {
      const c = [PAL.inkBlue, PAL.stampRed, PAL.folderGreen][v % 3]!;
      p.box(0.3, 0.42, 0.4, 0.16, 1, solid(PAL.ironDark));
      p.box(0.47, 0.47, 0.06, 0.06, 10, solid(PAL.steel), 1);
      p.quad(0.14, 0.5, 0.86, 0.5, 11, 34, PAL.paper);
      p.quad(0.3, 0.5, 0.56, 0.5, 18, 30, c);
      p.quad(0.6, 0.5, 0.72, 0.5, 26, 30, PAL.ember);
      p.quad(0.3, 0.5, 0.72, 0.5, 13, 15, PAL.pcShadow);
    },
  },
  vrdesk: {
    // Digitalisierungsoffensive: Stehpult mit Tablet und VR-Brille, Strom über das Verlängerungskabel
    w: 1,
    d: 1,
    h: 30,
    variants: 3,
    paint(p, v) {
      p.box(0.42, 0.42, 0.16, 0.16, 16, solid(PAL.steelDark));
      p.box(0.2, 0.25, 0.6, 0.5, 2, { top: PAL.paper, left: 0xdcd6c4, right: 0xbcb6a4 }, 16);
      p.box(0.3, 0.32, 0.36, 0.28, 1, solid(0x1a1c22), 18);
      p.quad(0.32, 0.6, 0.62, 0.6, 18, 19, [PAL.termGreen, 0x6a9ad8, PAL.ember][v % 3]!);
      p.box(0.62, 0.55, 0.14, 0.1, 3, solid(PAL.ink), 18);
      p.box(0.5, 0.5, 0.04, 0.6, 0, solid(PAL.ink), 0);
      person(p, 0.5, 0.9, SHIRTS[(v + 1) % SHIRTS.length]!);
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

/** Höchster Punkt der Kunst über dem Boden in Pixeln (für den Auswahlmarker). */
export function artHeight(kind: ArtKind): number {
  return ART[kind].h;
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
  // Kleine Flammen (Papierkorb) flackern stärker, sonst sieht man bei 8 px kaum Bewegung.
  const low = w <= 8 ? 0.3 : 0.55;
  // Die Flammenspitze wandert je Bild seitlich, damit das Feuer „züngelt“.
  const lean = w <= 8 ? (frame % 2 === 0 ? -1 : 1) * (frame % 3 === 0 ? 0 : 1) : 0;
  for (let c = 0; c < w; c++) {
    const t = 1 - Math.abs(c - mid - lean) / (mid + 1);
    const hc = Math.max(1, Math.round(h * Math.max(0.1, t) ** 0.9 * (low + (1 - low) * rand())));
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
        frameRate: size === 'l' ? 12 : size === 's' ? 11 : 9,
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

  // Geldschein-Partikel: 7×4 px, grüner Schein mit dunklen Schmalseiten und hellem Mittelfeld
  const note = createCanvasTexture(scene, 'note', 7, 4);
  const np = new Painter(note.getContext(), 0, 0);
  np.rect(0, 0, 7, 4, PAL.folderGreenDark);
  np.rect(1, 0, 5, 4, PAL.money);
  np.rect(2, 1, 3, 2, 0xd8e8b0);
  np.rect(3, 1, 1, 2, PAL.folderGreen);
  note.refresh();

  // Funke, wenn ein Schein im Feuer landet
  const spark = createCanvasTexture(scene, 'spark', 1, 1);
  new Painter(spark.getContext(), 0, 0).rect(0, 0, 1, 1, PAL.ember);
  spark.refresh();

  const flash = createCanvasTexture(scene, 'flash', 7, 7);
  const fp = new Painter(flash.getContext(), 0, 0);
  fp.rect(3, 0, 1, 7, 0xffffff);
  fp.rect(0, 3, 7, 1, 0xffffff);
  fp.rect(2, 2, 3, 3, 0xfff3c0);
  flash.refresh();

  // Auswahlmarker über einem angeklickten Kanal-Objekt: Pfeil nach unten
  const marker = createCanvasTexture(scene, 'marker', 9, 8);
  const mp = new Painter(marker.getContext(), 0, 0);
  mp.rect(0, 0, 9, 3, PAL.ink);
  mp.rect(1, 3, 7, 2, PAL.ink);
  mp.rect(2, 5, 5, 2, PAL.ink);
  mp.rect(3, 7, 3, 1, PAL.ink);
  mp.rect(1, 1, 7, 2, PAL.ember);
  mp.rect(2, 3, 5, 2, PAL.ember);
  mp.rect(3, 5, 3, 1, PAL.ember);
  mp.rect(4, 6, 1, 1, PAL.ember);
  marker.refresh();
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
  sachgebiet: { a: 0x4a4f48, b: 0x444941, line: 0x343832 },
  teekueche: { a: 0x5c5a52, b: 0x55534b, line: 0x3e3c36 },
  moderationsraum: { a: 0x47504f, b: 0x414a49, line: 0x323938 },
  workshopraum: { a: 0x52493a, b: 0x4c4334, line: 0x3a3328 },
  broschuerenlager: { a: 0x48484a, b: 0x424244, line: 0x323234 },
  filmstudio: { a: 0x2e2f33, b: 0x2a2b2f, line: 0x1f2023 },
  messegelaende: { a: 0x3a3c40, b: 0x36383c, line: 0x2c2e32 },
  parkplatz: { a: 0x4a4c50, b: 0x46484c, line: 0x3a3c40 },
  referatsleitung: { a: 0x4d5449, b: 0x474e43, line: 0x363c33 },
  abteilungsleitung: { a: 0x5a3a36, b: 0x543632, line: 0x3e2624 },
  vorzimmer: { a: 0x50544c, b: 0x4a4e46, line: 0x383b34 },
  agraum: { a: 0x47504f, b: 0x414a49, line: 0x323938 },
  kartonlager: { a: 0x4a4a48, b: 0x444442, line: 0x343432 },
  foyer: { a: 0x5e5a52, b: 0x58544c, line: 0x403d37 },
  strategieraum: { a: 0x4a4658, b: 0x444052, line: 0x34303f },
  antragsportal: { a: 0x55595e, b: 0x4e5257, line: 0x34373b },
  modellraum: { a: 0x4f4a40, b: 0x49443a, line: 0x38342c },
  containerdorf: { a: 0x45433e, b: 0x413f3a, line: 0x34322e },
  kantine: { a: 0x6a6658, b: 0x625e50, line: 0x4a473d },
  ladeplatz: { a: 0x4a4c50, b: 0x46484c, line: 0x3a3c40 },
  pendlerbus: { a: 0x44464a, b: 0x404246, line: 0x34363a },
  rechenzentrum: { a: 0x55595e, b: 0x4e5257, line: 0x34373b },
  digitallabor: { a: 0x3e4a5a, b: 0x3a4554, line: 0x2c3440 },
  markenbuero: { a: 0x5a4a5a, b: 0x544454, line: 0x3e323e },
  vizepraesidium: { a: 0x6a3a32, b: 0x62362e, line: 0x4a2822 },
  stabsflur: { a: 0x4d5449, b: 0x474e43, line: 0x363c33 },
  leerstand: { a: 0x3c3e3c, b: 0x383a38, line: 0x2c2e2c },
  freiflaeche: { a: 0x34363a, b: 0x303236, line: 0x2a2c30 },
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
  if (room.outdoor) return isoToScreen(room.x + 6.8, room.y + 0.15, 22);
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
  const kerb = solid(0x4a4c50);

  const { plaza } = layout;
  for (const g of layout.grounds) drawTiles(ctx, p, g.x, g.y, g.w, g.d, FLOORS.platz);
  drawTiles(ctx, p, plaza.x, plaza.y, plaza.w, plaza.d, FLOORS.platz);
  // Bordstein an der Hauskante (auch, wenn Projektflächen dazukommen, die den Vorplatz nicht einfassen)
  const plazaInGround = layout.grounds.some(
    (g) => g.x === plaza.x && g.y <= plaza.y && g.y + g.d >= plaza.y + plaza.d,
  );
  if (!plazaInGround) p.box(plaza.x - 0.25, plaza.y, 0.25, plaza.d, 2, kerb);
  for (const g of layout.grounds) p.box(g.x - 0.25, g.y, 0.25, g.d, 2, kerb);

  // Stockwerk für Stockwerk von unten nach oben: Obergeschosse liegen im Bild darüber und dahinter.
  const all = [...layout.rooms, ...layout.vacant];
  const levels = [...new Set(all.map((r) => r.level))].sort((a, b) => a - b);
  for (const level of levels) {
    const floor = layout.floors.find((f) => f.level === level);
    if (level > 0 && floor) drawSlab(p, floor.rect, level);
    const onLevel = all.filter((r) => r.level === level);
    for (const room of onLevel) {
      if (room.outdoor) {
        drawTiles(ctx, p, room.x, room.y, ROOM_PITCH, ROOM_PITCH, FLOORS[room.kind]);
        drawOutdoor(p, room);
        continue;
      }
      drawTiles(ctx, p, room.x, room.y, ROOM_SIZE, ROOM_SIZE, FLOORS[room.kind]);
      drawTiles(ctx, p, room.x + ROOM_SIZE, room.y, 1, ROOM_SIZE + 1, FLOORS.flur);
      drawTiles(ctx, p, room.x, room.y + ROOM_SIZE, ROOM_SIZE, 1, FLOORS.flur);
      if (room.kind === 'leerstand') drawVacantClutter(p, room);
    }
    const rect = floor?.rect;
    for (const corridor of layout.corridors) {
      const inside =
        !rect ||
        (corridor.x >= rect.x &&
          corridor.x < rect.x + rect.w &&
          corridor.y >= rect.y - 1 &&
          corridor.y < rect.y + rect.d);
      if (inside) drawRunner(p, corridor);
    }

    // Wände von hinten nach vorne
    const ordered = onLevel.filter((r) => !r.outdoor).sort((a, b) => a.gx + a.gy - (b.gx + b.gy));
    for (const room of ordered) drawRoomWalls(p, room);
    // Schilderpfosten im Außengelände
    for (const room of layout.rooms) {
      if (room.outdoor && room.level === level) {
        p.box(room.x + 6.75, room.y + 0.1, 0.1, 0.1, 18, solid(PAL.ironDark));
      }
    }
    // Stützen zum nächsten Stockwerk an den hinteren Gebäudekanten (verdecken so keinen Raum).
    const next = layout.floors.find((f) => f.level === level + 1);
    if (next) drawPillars(p, next.rect);
  }

  tex.refresh();
  return { x: bounds.x, y: bounds.y };
}

/** Geschossdecke unter einem Obergeschoss (ab Rang 4): Betonkante mit Fensterband-Andeutung. */
function drawSlab(p: Painter, r: TileRect, level: number): void {
  const concrete: BoxColors = { top: 0x5a5a58, left: 0x8a877e, right: 0x6e6b64 };
  p.box(r.x, r.y, r.w, r.d, 10, concrete, -10);
  // Stockwerksnummer als Streifen an der Stirnseite, je Geschoss einer mehr
  for (let i = 0; i < level; i++) {
    p.box(r.x + r.w - 0.2, r.y + 2 + i * 1.5, 0.2, 1, 4, solid(PAL.ember), -7);
  }
}

/**
 * Stützen vom Stockwerk darunter zum Obergeschoss `upper`: an der hinteren Ecke und entlang der hinteren
 * Außenkanten. Ein Punkt (x, y) im Obergeschoss liegt im Bild genau `LEVEL_SHIFT × 16` Pixel über (x + s, y + s).
 */
function drawPillars(p: Painter, upper: TileRect): void {
  const rise = LEVEL_SHIFT * (TILE_H / 2) * 2;
  const pillar: BoxColors = { top: 0x8a877e, left: 0x7a776e, right: 0x5e5b54 };
  const bx = upper.x + LEVEL_SHIFT;
  const by = upper.y + LEVEL_SHIFT;
  const spots: [number, number][] = [
    [bx, by],
    [bx + upper.w / 2, by],
    [bx + upper.w - 1, by],
    [bx, by + upper.d / 2],
    [bx, by + upper.d - 1],
  ];
  for (const [x, y] of spots) {
    p.box(x, y, 1, 1, rise - WALL_HEIGHT - 10, pillar, WALL_HEIGHT);
  }
}

/** Läufer im Referatsflur (ab Rang 2). */
function drawRunner(p: Painter, c: TileRect): void {
  p.box(c.x + 0.4, c.y + 0.12, c.w - 0.8, 0.76, 0, solid(0x8a6a2a));
  p.box(c.x + 0.5, c.y + 0.22, c.w - 1, 0.56, 0, solid(0x6b2a2a));
}

/** Leerstand: ein paar Umzugskartons, deterministisch je Rasterplatz. */
function drawVacantClutter(p: Painter, room: Room): void {
  const rand = seeded(room.gx * 31 + room.gy * 7 + 3);
  const carton: BoxColors = { top: 0xb8915a, left: 0x9a7444, right: 0x7a5a34 };
  const n = 1 + Math.floor(rand() * 3);
  for (let i = 0; i < n; i++) {
    const x = room.x + 1 + Math.floor(rand() * 5);
    const y = room.y + 4 + i;
    p.box(x + 0.1, y + 0.1, 0.8, 0.7, 7, carton);
    p.box(x + 0.45, y + 0.1, 0.1, 0.7, 0, solid(0xc9b48a), 7);
  }
}

/** Markierungen im Außengelände: Parkbuchten, Messeteppich. */
function drawOutdoor(p: Painter, room: Room): void {
  if (room.kind === 'parkplatz') {
    const line = solid(0xcdc6b4);
    for (const y of [1, 5]) {
      for (let x = 1; x <= 7; x++) p.box(room.x + x - 0.03, room.y + y, 0.06, 2, 0, line);
    }
  } else if (room.kind === 'ladeplatz') {
    // Parkbuchten mit grünem Stecker-Symbol, aber ohne Ladesäule
    const line = solid(0xcdc6b4);
    for (const y of [1, 5]) {
      for (let x = 1; x <= 7; x++) p.box(room.x + x - 0.03, room.y + y, 0.06, 2, 0, line);
    }
    for (let x = 1; x < 7; x++)
      p.box(room.x + x + 0.3, room.y + 3.3, 0.4, 0.4, 0, solid(PAL.money));
  } else if (room.kind === 'pendlerbus') {
    // Busspur mit gelber Markierung
    const yellow = solid(0xe0b030);
    p.box(room.x + 0.5, room.y + 0.2, 0.08, ROOM_SIZE - 0.4, 0, yellow);
    p.box(room.x + 7.4, room.y + 0.2, 0.08, ROOM_SIZE - 0.4, 0, yellow);
  } else if (room.kind === 'messegelaende') {
    p.box(room.x + 0.2, room.y + 0.2, ROOM_SIZE - 0.4, ROOM_SIZE - 0.4, 0, solid(0x4a3a5a));
  }
}
