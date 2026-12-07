/**
 * Pixel-Art der Umgebung (Hintergrund-Isometrie): Boden, Bäume, Hecken, Zaun, Pforte, Haltestelle, Autos,
 * Altbauflügel, Nachbarämter. Alles programmatisch mit dem Painter, Farben je Jahreszeit.
 *
 * Gemalt wird zweimal: das Füllmuster (eine nahtlos wiederholbare Textur, aus der ein Blitter den ganzen
 * sichtbaren Bereich kachelt) und die Liegenschaft ums Gebäude (in Kacheln zu 512 px gebacken).
 */
import type Phaser from 'phaser';
import { isoToScreen, TILE_H, TILE_W } from './iso';
import { makeCanvas, PAL, Painter, seeded, type BoxColors } from './pixels';
import {
  hash2,
  PATTERN,
  PATTERN_PX,
  regionScreenRect,
  screenRectInside,
  screenRectTouches,
  sortForPainting,
  type GroundPatch,
  type Season,
  type SurroundItem,
} from './surroundingsLayout';
import type { TileRect } from './layout';

function shade(color: number, f: number): number {
  const r = Math.min(255, Math.round(((color >> 16) & 0xff) * f));
  const g = Math.min(255, Math.round(((color >> 8) & 0xff) * f));
  const b = Math.min(255, Math.round((color & 0xff) * f));
  return (r << 16) | (g << 8) | b;
}

function solid(color: number): BoxColors {
  return { top: shade(color, 1.2), left: color, right: shade(color, 0.75) };
}

/* ------------------------------------------------------------------ Farben je Jahreszeit */

interface SeasonPalette {
  readonly lawn: readonly [number, number];
  readonly lawnSpecks: readonly number[];
  /** Kronen je Variante: dunkel, hell. Leer = kahl. */
  readonly crowns: readonly (readonly [number, number])[];
  readonly blossom: number | null;
  readonly hedge: number;
  readonly conifer: number;
  readonly snow: boolean;
}

const SNOW = 0xc4ccd6;
const SNOW_LIGHT = 0xdde3ea;
const LIGHTS = [0xffcf3f, 0xfff3c0, 0xff8a3a, 0xd7263d] as const;

const PALETTES: Readonly<Record<Season, SeasonPalette>> = {
  winter: {
    lawn: [0x40433a, 0x3d4037],
    lawnSpecks: [0x52554a, 0x34372f, 0x6a6a5e],
    crowns: [],
    blossom: null,
    hedge: 0x34442f,
    conifer: 0x22402e,
    snow: false,
  },
  fruehling: {
    lawn: [0x37502f, 0x344c2d],
    lawnSpecks: [0x4d7140, 0x2c4227, 0xd8d0c0, 0xc9a227],
    crowns: [
      [0x3a6a36, 0x5a8a48],
      [0x8a5a74, 0xd89ab0],
      [0x346a40, 0x56884e],
    ],
    blossom: 0xe8c0cc,
    hedge: 0x3a5a32,
    conifer: 0x24442f,
    snow: false,
  },
  sommer: {
    lawn: [0x32472d, 0x2f432a],
    lawnSpecks: [0x40603a, 0x283a24],
    crowns: [
      [0x2c5030, 0x3b683d],
      [0x335a2c, 0x476f38],
      [0x284834, 0x376044],
    ],
    blossom: null,
    hedge: 0x2f4c2c,
    conifer: 0x22402e,
    snow: false,
  },
  herbst: {
    lawn: [0x3b432f, 0x38402c],
    lawnSpecks: [0x8a4a22, 0xb86a2a, 0xc9a227, 0x4a5633],
    crowns: [
      [0x8a421c, 0xc06a28],
      [0x9a7a26, 0xd2a83c],
      [0x70341e, 0xa8522a],
    ],
    blossom: null,
    hedge: 0x3e4a2a,
    conifer: 0x24402c,
    snow: false,
  },
  dezember: {
    lawn: [SNOW, 0xbec6d0],
    lawnSpecks: [SNOW_LIGHT, 0xa4aeba, 0xb0b9c4],
    crowns: [],
    blossom: null,
    hedge: 0x2c3c2a,
    conifer: 0x20392a,
    snow: true,
  },
};

const IRON: BoxColors = { top: 0x4a4c50, left: 0x36383c, right: 0x2a2c30 };
const STEEL: BoxColors = solid(0x6a6d72);
const WOOD: BoxColors = { top: PAL.woodLight, left: PAL.wood, right: PAL.woodDark };
const TRUNK: BoxColors = { top: 0x4a3626, left: 0x3e2c1e, right: 0x2e2016 };
const CAR_COLORS = [0x6a2a2a, 0x2a3a5a, 0x5a5c60, 0x7a6a3a, 0x2f4a3a, 0x9a9ca0] as const;
const GLASS = 0x1c2430;
const WARM = 0xd9b860;

/* ------------------------------------------------------------------ Boden */

const tileCache = new Map<string, HTMLCanvasElement>();

/** Bodenfliese mit Fuge an der hinteren Kante (wie die Böden im Gebäude). */
function paverTile(color: number, line: number): HTMLCanvasElement {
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

interface GroundStyle {
  readonly base: number;
  readonly alt?: number;
  readonly line?: number;
  readonly specks?: readonly number[];
  /** Sprenkel je Kachel. */
  readonly density?: number;
}

function groundStyle(kind: GroundPatch['kind'], season: Season): GroundStyle {
  const pal = PALETTES[season];
  const snow = pal.snow;
  switch (kind) {
    case 'lawn':
      return { base: pal.lawn[0], alt: pal.lawn[1], specks: pal.lawnSpecks, density: 2 };
    case 'bed':
      return snow
        ? { base: 0xb4bcc6, specks: [SNOW_LIGHT], density: 2 }
        : { base: 0x3a2c22, specks: [0x4a3a2c, 0x2e231a], density: 3 };
    case 'cobble':
      return {
        base: 0x46433f,
        alt: 0x423f3b,
        line: 0x363431,
        specks: snow ? [SNOW, SNOW_LIGHT, SNOW] : [0x524e49, 0x3a3835],
        density: snow ? 3 : 1,
      };
    case 'paving':
      return {
        base: 0x55524c,
        alt: 0x524f49,
        line: 0x45423d,
        specks: snow ? [SNOW, SNOW_LIGHT] : [],
        density: snow ? 2 : 0,
      };
    case 'sidewalk':
      return {
        base: 0x4e4f53,
        alt: 0x4b4c50,
        line: 0x3f4044,
        specks: snow ? [SNOW, SNOW_LIGHT] : [],
        density: snow ? 2 : 0,
      };
    case 'road':
      return { base: 0x2a2c30, specks: snow ? [0x8a929c, 0x6a7078] : [0x323438], density: 1 };
    case 'asphalt':
      return { base: 0x303236, specks: snow ? [0x9aa2ac] : [0x383a3e], density: 1 };
    case 'gravel':
      return {
        base: 0x5e5446,
        specks: snow ? [SNOW, SNOW_LIGHT] : [0x6e6454, 0x4e4538],
        density: 3,
      };
    case 'water':
      return snow
        ? { base: 0x8aa0b4, specks: [0xb4c6d6], density: 1 }
        : { base: 0x1f3346, specks: [0x2e4a64, 0x3a5a78], density: 1 };
    case 'marking':
      return { base: snow ? 0xb8bcc0 : 0x9a9482 };
    case 'bay':
      return { base: 0x7a766a };
    case 'curb':
      return { base: snow ? 0x9aa2ac : 0x5e6064 };
  }
}

/**
 * Malt eine Bodenfläche. `org` ist der Rasterursprung: Sprenkel hängen nur von der Lage im Muster ab,
 * damit Liegenschaft und Füllmuster gleich aussehen.
 */
function paintGround(
  ctx: CanvasRenderingContext2D,
  p: Painter,
  g: GroundPatch,
  season: Season,
  org: { readonly x: number; readonly y: number },
  bounds: { readonly w: number; readonly h: number },
  hidden: TileRect | null = null,
): void {
  const st = groundStyle(g.kind, season);
  if (g.kind === 'curb') {
    p.box(g.x, g.y, g.w, g.d, 2, solid(st.base));
    return;
  }
  if (g.kind === 'marking' || g.kind === 'bay') {
    p.box(g.x, g.y, g.w, g.d, 0, solid(st.base));
    return;
  }
  const x0 = g.x;
  const y0 = g.y;
  const x1 = g.x + g.w;
  const y1 = g.y + g.d;
  // Nur Kacheln im Bild (das Füllmuster malt Kopien, die weit über den Rand ragen), nicht unter dem Gebäude
  const visible = (x: number, y: number): boolean => {
    if (
      hidden &&
      x >= hidden.x &&
      y >= hidden.y &&
      x + 1 <= hidden.x + hidden.w &&
      y + 1 <= hidden.y + hidden.d
    ) {
      return false;
    }
    const s = p.at(x, y);
    return s.x > -TILE_W && s.x < bounds.w + TILE_W && s.y > -TILE_H && s.y < bounds.h + TILE_H;
  };
  if (st.line !== undefined || st.alt !== undefined) {
    if (st.line === undefined)
      p.box(x0, y0, g.w, g.d, 0, { top: st.base, left: st.base, right: st.base });
    for (let x = x0; x < x1; x++) {
      for (let y = y0; y < y1; y++) {
        if (!visible(x, y)) continue;
        const mx = (((x - org.x) % PATTERN) + PATTERN) % PATTERN;
        const my = (((y - org.y) % PATTERN) + PATTERN) % PATTERN;
        const even = hash2(mx, my, 21) < 0.5;
        if (st.line === undefined && even) continue;
        const tile =
          st.line !== undefined
            ? paverTile((mx + my) % 2 === 0 ? st.base : (st.alt ?? st.base), st.line)
            : paverTile(st.alt!, st.alt!);
        const s = p.at(x, y);
        ctx.drawImage(tile, s.x - TILE_W / 2, s.y);
      }
    }
  } else {
    p.box(x0, y0, g.w, g.d, 0, { top: st.base, left: st.base, right: st.base });
  }
  const specks = st.specks ?? [];
  const density = st.density ?? 0;
  if (specks.length === 0 || density === 0) return;
  for (let x = x0; x < x1; x++) {
    for (let y = y0; y < y1; y++) {
      if (!visible(x, y)) continue;
      const mx = (((x - org.x) % PATTERN) + PATTERN) % PATTERN;
      const my = (((y - org.y) % PATTERN) + PATTERN) % PATTERN;
      for (let k = 0; k < density; k++) {
        const u = 0.12 + hash2(mx, my, 31 + k) * 0.76;
        const v = 0.12 + hash2(mx, my, 47 + k) * 0.76;
        const c = specks[Math.floor(hash2(mx, my, 63 + k) * specks.length)]!;
        const s = p.at(x + u, y + v);
        p.rect(Math.floor(s.x), Math.floor(s.y), g.kind === 'lawn' ? 1 : 2, 1, c);
      }
    }
  }
}

/* ------------------------------------------------------------------ Objekte */

function lightChain(p: Painter, x0: number, y0: number, x1: number, y1: number, z: number): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(1, Math.round(len / 0.25));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const s = p.at(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z + (i % 2));
    p.rect(Math.round(s.x), Math.round(s.y), 1, 1, LIGHTS[i % LIGHTS.length]!);
  }
}

function paintTree(p: Painter, it: SurroundItem, pal: SeasonPalette): void {
  const { x, y } = it;
  const s = [0.82, 0.92, 1][it.variant % 3]!;
  const bare = pal.crowns.length === 0;
  p.box(x + 0.44, y + 0.44, 0.12, 0.12, bare ? 26 : 14, TRUNK);
  if (bare) {
    const branch = solid(0x3a2c20);
    const twig = solid(0x4a3a2c);
    p.box(x + 0.2, y + 0.47, 0.6 * s, 0.06, 1, branch, 15);
    p.box(x + 0.47, y + 0.18, 0.06, 0.62 * s, 1, branch, 19);
    p.box(x + 0.28, y + 0.3, 0.44 * s, 0.06, 1, branch, 23);
    p.box(x + 0.3, y + 0.62, 0.4 * s, 0.06, 1, branch, 27);
    p.box(x + 0.47, y + 0.47, 0.06, 0.06, 8, branch, 26);
    // Zweige als lockere Krone
    const rand = seeded(Math.floor(hash2(x * 5, y * 5, 4) * 1e6) + 1);
    for (let i = 0; i < 9; i++) {
      const u = 0.12 + rand() * 0.76 * s;
      const v = 0.12 + rand() * 0.76 * s;
      p.box(
        x + u,
        y + v,
        0.06,
        0.06,
        2 + Math.floor(rand() * 3),
        twig,
        16 + Math.floor(rand() * 16),
      );
    }
    if (pal.snow) {
      const sn = solid(SNOW_LIGHT);
      p.box(x + 0.25, y + 0.47, 0.4 * s, 0.06, 0, sn, 16);
      p.box(x + 0.47, y + 0.25, 0.06, 0.4 * s, 0, sn, 20);
      p.box(x + 0.47, y + 0.47, 0.06, 0.06, 0, sn, 34);
    }
    return;
  }
  const [dark, light] = pal.crowns[it.variant % pal.crowns.length]!;
  const c0 = 0.5 - 0.42 * s;
  const c1 = 0.5 - 0.29 * s;
  const c2 = 0.5 - 0.15 * s;
  p.box(
    x + c0,
    y + c0,
    0.84 * s,
    0.84 * s,
    Math.round(14 * s),
    {
      top: light,
      left: dark,
      right: shade(dark, 0.78),
    },
    12,
  );
  p.box(
    x + c1,
    y + c1,
    0.58 * s,
    0.58 * s,
    Math.round(10 * s),
    {
      top: shade(light, 1.08),
      left: shade(dark, 1.08),
      right: shade(dark, 0.85),
    },
    12 + Math.round(14 * s),
  );
  p.box(x + c2, y + c2, 0.3 * s, 0.3 * s, 4, solid(light), 12 + Math.round(24 * s));
  // Blüten oder bunte Blätter als Tupfer auf der Krone
  const rand = seeded(Math.floor(hash2(x * 7, y * 7, 3) * 1e6) + 1);
  const dots = pal.blossom && it.variant % 3 === 1 ? 7 : 3;
  for (let i = 0; i < dots; i++) {
    const u = c0 + rand() * 0.84 * s;
    const v = c0 + rand() * 0.84 * s;
    const sp = p.at(x + u, y + v, 12 + Math.round(14 * s) + Math.round(rand() * 4));
    p.rect(Math.round(sp.x), Math.round(sp.y), 1, 1, pal.blossom ?? shade(light, 1.25));
  }
}

function paintConifer(p: Painter, it: SurroundItem, pal: SeasonPalette, scale = 1): void {
  const { x, y } = it;
  const k = it.w;
  const green = pal.conifer;
  const col: BoxColors = { top: shade(green, 1.35), left: green, right: shade(green, 0.75) };
  const snowCol: BoxColors = { top: SNOW_LIGHT, left: green, right: shade(green, 0.75) };
  p.box(x + k * 0.45, y + k * 0.45, k * 0.1, k * 0.1, 5, TRUNK);
  const tiers: [number, number, number][] = [
    [0.06, 12, 4],
    [0.17, 11, 15],
    [0.28, 10, 25],
    [0.39, 8, 34],
  ];
  for (const [inset, h, z] of tiers) {
    const w = k * (1 - 2 * inset);
    p.box(
      x + k * inset,
      y + k * inset,
      w,
      w,
      Math.round(h * scale),
      pal.snow ? snowCol : col,
      Math.round(z * scale),
    );
  }
}

function paintXmasTree(p: Painter, it: SurroundItem, pal: SeasonPalette): void {
  paintConifer(p, it, { ...pal, snow: false, conifer: 0x234a30 }, 1.3);
  const { x, y, w } = it;
  const rand = seeded(17);
  // Lichter auf den Vorderkanten der Etagen
  for (const [inset, z] of [
    [0.06, 6],
    [0.17, 20],
    [0.28, 33],
    [0.39, 45],
  ] as const) {
    const a = x + w * inset;
    const b = x + w * (1 - inset);
    const yy = y + w * (1 - inset);
    for (let i = 0; i < 6; i++) {
      const t = rand();
      const s1 = p.at(a + (b - a) * t, yy, z);
      p.rect(Math.round(s1.x), Math.round(s1.y), 1, 1, LIGHTS[i % LIGHTS.length]!);
      const s2 = p.at(b, y + w * inset + (yy - y - w * inset) * rand(), z);
      p.rect(Math.round(s2.x), Math.round(s2.y), 1, 1, LIGHTS[(i + 2) % LIGHTS.length]!);
    }
  }
  p.box(x + w * 0.44, y + w * 0.44, w * 0.12, w * 0.12, 4, solid(PAL.ember), 54);
}

function paintFence(p: Painter, it: SurroundItem): void {
  const alongY = it.d > it.w;
  const len = alongY ? it.d : it.w;
  const bar = it.variant === 1 ? solid(0x4a4d52) : IRON;
  p.box(it.x, it.y, it.w, it.d, 1, bar, 10);
  p.box(it.x, it.y, it.w, it.d, 1, bar, 2);
  for (let t = 0; t < len - 0.01; t += it.variant === 1 ? 0.5 : 0.25) {
    if (alongY) p.box(it.x, it.y + t, it.w, 0.05, 11, bar);
    else p.box(it.x + t, it.y, 0.05, it.d, 11, bar);
  }
  if (it.lights) {
    if (alongY) lightChain(p, it.x, it.y, it.x, it.y + it.d, 11);
    else lightChain(p, it.x, it.y, it.x + it.w, it.y, 11);
  }
}

function paintBarrier(p: Painter, it: SurroundItem): void {
  const white = solid(0xd8d4c8);
  const red = solid(PAL.stampRed);
  p.box(it.x - 0.05, it.y - 0.1, 0.22, 0.22, 10, solid(0x5a5c60));
  for (let t = 0, i = 0; t < it.d - 0.01; t += 0.5, i++) {
    p.box(it.x, it.y + t, 0.12, Math.min(0.5, it.d - t), 2, i % 2 === 0 ? red : white, 7);
  }
  if (it.lights) lightChain(p, it.x, it.y, it.x, it.y + it.d, 9);
}

function paintGatehouse(p: Painter, it: SurroundItem, pal: SeasonPalette): void {
  const { x, y, w, d } = it;
  p.box(x, y, w, d, 22, { top: 0x5a5650, left: 0xa89e8a, right: 0x878070 });
  p.quad(x + w, y + 0.25, x + w, y + d - 0.25, 9, 18, GLASS);
  p.quad(x + 0.25, y + d, x + w - 0.9, y + d, 9, 18, GLASS);
  p.quad(x + w - 0.7, y + d, x + w - 0.2, y + d, 0, 17, 0x3a2a1c);
  p.quad(x + w, y + 0.5, x + w, y + 0.8, 11, 15, WARM);
  p.quad(x + w, y + d - 0.4, x + w, y + d - 0.25, 9, 18, 0x2a2c30);
  // Schiebefenster und Tresen
  p.box(x + w, y + 0.2, 0.25, d - 0.4, 1, solid(0x6a6458), 8);
  const roof: BoxColors = pal.snow
    ? { top: SNOW_LIGHT, left: 0x3a3c40, right: 0x2e3034 }
    : { top: 0x3e4044, left: 0x34363a, right: 0x2a2c30 };
  p.box(x - 0.15, y - 0.15, w + 0.3, d + 0.3, 3, roof, 22);
  if (it.lights) {
    lightChain(p, x - 0.15, y + d + 0.15, x + w + 0.15, y + d + 0.15, 22);
    lightChain(p, x + w + 0.15, y - 0.15, x + w + 0.15, y + d + 0.15, 22);
  }
}

/** Flamme als Wappen der Banner: Glut statt Hoheitszeichen. */
function flame(p: Painter, x: number, y: number, z: number, light: boolean): void {
  p.quad(x + 0.3, y, x + 0.36, y, z, z + 6, light ? PAL.fire : PAL.stampRed);
  p.quad(x + 0.36, y, x + 0.44, y, z, z + 10, light ? PAL.ember : PAL.fire);
  p.quad(x + 0.44, y, x + 0.5, y, z, z + 7, light ? PAL.fire : PAL.stampRed);
  p.quad(x + 0.38, y, x + 0.42, y, z, z + 4, 0xfff3c0);
}

function paintFlagpole(p: Painter, it: SurroundItem): void {
  const { x, y } = it;
  p.box(x + 0.05, y + 0.05, 0.1, 0.1, 62, STEEL);
  p.box(x + 0.03, y + 0.03, 0.14, 0.14, 2, solid(0xb8b8b0), 62);
  const bgs = [0x2b2420, PAL.paper, 0x3a4766] as const;
  const bg = bgs[it.variant % bgs.length]!;
  p.quad(x + 0.16, y + 0.15, x + 1.02, y + 0.15, 34, 58, bg);
  p.quad(x + 0.16, y + 0.15, x + 1.02, y + 0.15, 34, 35, shade(bg, 0.7));
  flame(p, x + 0.2, y + 0.15, 40, it.variant !== 1);
}

function paintBusstop(p: Painter, it: SurroundItem, pal: SeasonPalette): void {
  const { x, y, w, d } = it;
  for (const [px, py] of [
    [x, y],
    [x, y + d - 0.08],
    [x + w - 0.08, y],
    [x + w - 0.08, y + d - 0.08],
  ] as const) {
    p.box(px, py, 0.08, 0.08, 24, STEEL);
  }
  p.quad(x + 0.04, y, x + 0.04, y + d, 3, 22, 0x3e4c5a);
  p.quad(x + 0.04, y + 0.2, x + 0.04, y + 1.1, 6, 20, 0x8a6a3a);
  p.quad(x + 0.04, y + 0.25, x + 0.04, y + 1.05, 8, 18, 0xd8c8a0);
  p.box(x + 0.1, y + 0.5, 0.3, d - 1, 1, WOOD, 6);
  const roof: BoxColors = pal.snow
    ? { top: SNOW_LIGHT, left: 0x5a5c60, right: 0x46484c }
    : { top: 0x6a6c70, left: 0x5a5c60, right: 0x46484c };
  p.box(x - 0.05, y - 0.1, w + 0.15, d + 0.2, 2, roof, 24);
  // Haltestellenschild (Name als Pixelschrift-Schild darüber)
  p.box(x + 0.45, y + d + 0.05, 0.08, 0.08, 34, STEEL);
  p.quad(x + 0.3, y + d + 0.1, x + 0.68, y + d + 0.1, 27, 34, 0x2e6b3f);
  p.quad(x + 0.42, y + d + 0.1, x + 0.44, y + d + 0.1, 28, 33, 0xffd23f);
  p.quad(x + 0.54, y + d + 0.1, x + 0.56, y + d + 0.1, 28, 33, 0xffd23f);
  p.quad(x + 0.44, y + d + 0.1, x + 0.54, y + d + 0.1, 30, 31, 0xffd23f);
  if (it.lights) lightChain(p, x + w + 0.1, y - 0.1, x + w + 0.1, y + d + 0.1, 24);
}

function paintCar(p: Painter, it: SurroundItem, pal: SeasonPalette, front: 1 | -1 = 1): void {
  const c = CAR_COLORS[it.variant % CAR_COLORS.length]!;
  const alongY = it.d >= it.w;
  const body: BoxColors = { top: shade(c, 1.25), left: c, right: shade(c, 0.72) };
  const cabinTop = pal.snow ? SNOW_LIGHT : shade(c, 1.15);
  const cabin: BoxColors = { top: cabinTop, left: 0x2a3440, right: 0x222a34 };
  const tyre = solid(0x111111);
  const { x, y } = it;
  if (alongY) {
    for (const [wx, wy] of [
      [0.14, 0.3],
      [0.74, 0.3],
      [0.14, 1.45],
      [0.74, 1.45],
    ] as const) {
      p.box(x + wx, y + wy, 0.12, 0.26, 4, tyre);
    }
    p.box(x + 0.16, y + 0.12, 0.68, 1.76, 6, body, 3);
    p.box(x + 0.22, y + 0.55, 0.56, 0.8, 5, cabin, 9);
    const fy = y + 1.88;
    const lamp = front === 1 ? 0xfff3c0 : PAL.scandal;
    p.quad(x + 0.22, fy, x + 0.32, fy, 5, 7, lamp);
    p.quad(x + 0.68, fy, x + 0.78, fy, 5, 7, lamp);
  } else {
    for (const [wx, wy] of [
      [0.3, 0.14],
      [0.3, 0.74],
      [1.45, 0.14],
      [1.45, 0.74],
    ] as const) {
      p.box(x + wx, y + wy, 0.26, 0.12, 4, tyre);
    }
    p.box(x + 0.12, y + 0.16, 1.76, 0.68, 6, body, 3);
    p.box(x + 0.55, y + 0.22, 0.8, 0.56, 5, cabin, 9);
    const fx = x + 1.88;
    p.quad(fx, y + 0.22, fx, y + 0.32, 5, 7, 0xfff3c0);
    p.quad(fx, y + 0.68, fx, y + 0.78, 5, 7, 0xfff3c0);
  }
}

/** Fensterreihen auf den beiden sichtbaren Seiten eines Gebäudes. */
function windows(
  p: Painter,
  it: SurroundItem,
  floorH: number,
  pitch: number,
  width: number,
  base: number,
  winH: number,
): void {
  const { x, y, w, d, h } = it;
  const floors = Math.floor((h - base) / floorH);
  for (let f = 0; f < floors; f++) {
    const z0 = base + f * floorH;
    for (let t = 0.35; t + width < d - 0.2; t += pitch) {
      const lit = hash2(x + w + t * 10, y + f, 77) < 0.18;
      p.quad(x + w, y + t, x + w, y + t + width, z0, z0 + winH, lit ? WARM : GLASS);
    }
    for (let t = 0.35; t + width < w - 0.2; t += pitch) {
      const lit = hash2(x + t * 10, y + d + f, 78) < 0.18;
      p.quad(x + t, y + d, x + t + width, y + d, z0, z0 + winH, lit ? WARM : GLASS);
    }
  }
}

function paintWing(p: Painter, it: SurroundItem, pal: SeasonPalette): void {
  const facade = it.variant === 1 ? 0x7a7464 : 0x8a7656;
  const roofTop = pal.snow ? SNOW : 0x4a3a32;
  p.box(it.x, it.y, it.w, it.d, it.h, {
    top: roofTop,
    left: facade,
    right: shade(facade, 0.78),
  });
  windows(p, it, 17, 1.25, 0.5, 10, 10);
  // Gesims unter dem Dach
  const { x, y, w, d, h } = it;
  p.quad(x + w, y, x + w, y + d, h - 3, h, shade(facade, 0.6));
  p.quad(x, y + d, x + w, y + d, h - 3, h, shade(facade, 0.7));
  p.quad(x + w, y, x + w, y + d, 0, 3, shade(facade, 0.6));
  p.quad(x, y + d, x + w, y + d, 0, 3, shade(facade, 0.7));
  // Dachfirst und Schornsteine
  const ridge = solid(pal.snow ? SNOW_LIGHT : 0x5a463a);
  const chimney: BoxColors = {
    top: pal.snow ? SNOW_LIGHT : 0x3a2a22,
    left: 0x6a3a2e,
    right: 0x4e2a22,
  };
  if (w >= d) {
    p.box(x + 0.3, y + d / 2 - 0.12, w - 0.6, 0.24, 0, ridge, h);
    for (let t = 2; t < w - 1; t += 5.5) p.box(x + t, y + d * 0.3, 0.5, 0.5, 9, chimney, h);
  } else {
    p.box(x + w / 2 - 0.12, y + 0.3, 0.24, d - 0.6, 0, ridge, h);
    for (let t = 2; t < d - 1; t += 5.5) p.box(x + w * 0.3, y + t, 0.5, 0.5, 9, chimney, h);
  }
  if (it.arch) {
    const ym = y + d / 2;
    p.quad(x + w, ym - 1.2, x + w, ym + 1.2, 0, 24, 0x3a3026);
    p.quad(x + w, ym - 1, x + w, ym + 1, 0, 22, 0x14161a);
  }
}

function paintOffice(p: Painter, it: SurroundItem, pal: SeasonPalette): void {
  const { x, y, w, d, h } = it;
  const brick = it.variant === 1;
  const left = brick ? 0x74443a : 0x767a80;
  const top = pal.snow ? SNOW : brick ? 0x45403c : 0x4c4e52;
  p.box(x, y, w, d, h, { top, left, right: shade(left, 0.78) });
  if (brick) {
    windows(p, it, 16, 1, 0.45, 6, 9);
  } else {
    // Fensterbänder mit Pfosten
    const floors = Math.floor((h - 4) / 16);
    for (let f = 0; f < floors; f++) {
      const z0 = 6 + f * 16;
      p.quad(x + w, y + 0.2, x + w, y + d - 0.2, z0, z0 + 8, GLASS);
      p.quad(x + 0.2, y + d, x + w - 0.2, y + d, z0, z0 + 8, GLASS);
      for (let t = 0.2; t < d - 0.2; t += 0.6) {
        const lit = hash2(x + t * 10, y + f, 79) < 0.15;
        if (lit) p.quad(x + w, y + t + 0.06, x + w, y + t + 0.54, z0 + 1, z0 + 7, WARM);
        p.quad(x + w, y + t, x + w, y + t + 0.06, z0, z0 + 8, 0x8a8d92);
      }
      for (let t = 0.2; t < w - 0.2; t += 0.6) {
        const lit = hash2(x + t * 10, y + d + f, 80) < 0.15;
        if (lit) p.quad(x + t + 0.06, y + d, x + t + 0.54, y + d, z0 + 1, z0 + 7, WARM);
        p.quad(x + t, y + d, x + t + 0.06, y + d, z0, z0 + 8, 0x8a8d92);
      }
    }
    // Dachaufbauten und Vordach über dem Eingang
    p.box(x + 2, y + 2, 2, 3, 6, solid(0x55585c), h);
    p.box(x + w - 5, y + 3, 1.5, 1.5, 4, solid(0x606368), h);
    const ym = y + d / 2;
    p.quad(x + w, ym - 1.2, x + w, ym + 1.2, 0, 12, 0x2a3440);
    p.box(x + w, ym - 1.6, 0.9, 3.2, 2, solid(0x5a5c60), 14);
  }
}

function paintItem(p: Painter, it: SurroundItem, season: Season): void {
  const pal = PALETTES[season];
  switch (it.kind) {
    case 'tree':
      paintTree(p, it, pal);
      return;
    case 'conifer':
      paintConifer(p, it, pal);
      return;
    case 'xmastree':
      paintXmasTree(p, it, pal);
      return;
    case 'hedge': {
      const top = pal.snow ? SNOW_LIGHT : shade(pal.hedge, 1.3);
      p.box(it.x, it.y, it.w, it.d, it.h, { top, left: pal.hedge, right: shade(pal.hedge, 0.75) });
      return;
    }
    case 'lantern':
      p.box(it.x + 0.1, it.y + 0.1, 0.1, 0.1, 33, IRON);
      p.box(it.x, it.y, 0.3, 0.3, 5, { top: 0x3a3c40, left: 0xffe08a, right: 0xd9b860 }, 32);
      p.box(it.x - 0.03, it.y - 0.03, 0.36, 0.36, 2, IRON, 37);
      if (it.lights) p.box(it.x + 0.05, it.y + 0.05, 0.2, 0.2, 1, solid(PAL.stampRed), 28);
      return;
    case 'bench': {
      const alongX = it.w >= it.d;
      p.box(it.x, it.y, it.w, it.d, 2, WOOD, 4);
      if (alongX) p.quad(it.x, it.y, it.x + it.w, it.y, 6, 10, PAL.woodDark);
      else p.quad(it.x, it.y, it.x, it.y + it.d, 6, 10, PAL.woodDark);
      return;
    }
    case 'bikerack': {
      p.box(it.x, it.y + it.d / 2 - 0.03, it.w, 0.06, 6, STEEL);
      const colors = [0x6b2a2a, 0x2a4a7a, 0x3a5a3a, 0x8a7a2a] as const;
      for (let k = 0; k * 0.7 + 0.3 < it.w; k++) {
        const bx = it.x + 0.25 + k * 0.7;
        const c = colors[(k + it.variant) % colors.length]!;
        p.box(bx, it.y + 0.02, 0.05, 0.26, 6, solid(0x1a1a1a));
        p.box(bx, it.y + it.d - 0.28, 0.05, 0.26, 6, solid(0x1a1a1a));
        p.box(bx, it.y + 0.2, 0.05, it.d - 0.4, 2, solid(c), 6);
        p.box(bx - 0.04, it.y + 0.3, 0.13, 0.12, 1, solid(0x222222), 9);
      }
      return;
    }
    case 'fence':
      paintFence(p, it);
      return;
    case 'barrier':
      paintBarrier(p, it);
      return;
    case 'gatehouse':
      paintGatehouse(p, it, pal);
      return;
    case 'flagpole':
      paintFlagpole(p, it);
      return;
    case 'busstop':
      paintBusstop(p, it, pal);
      return;
    case 'car':
      paintCar(p, it, pal);
      return;
    case 'wing':
      paintWing(p, it, pal);
      return;
    case 'office':
      paintOffice(p, it, pal);
      return;
    case 'bins': {
      const lids = [0x3a3c40, 0x2a4a7a, 0x8a7a2a] as const;
      for (let k = 0; k * 0.8 < it.d - 0.1; k++) {
        const c = lids[(k + it.variant) % lids.length]!;
        p.box(it.x + 0.05, it.y + 0.05 + k * 0.8, 0.7, 0.7, 9, solid(0x4a4c50));
        p.box(it.x + 0.03, it.y + 0.03 + k * 0.8, 0.74, 0.74, 1, solid(c), 9);
      }
      return;
    }
    case 'snowman': {
      const white: BoxColors = { top: SNOW_LIGHT, left: 0xc8d0d8, right: 0xa8b0ba };
      p.box(it.x + 0.05, it.y + 0.05, 0.7, 0.7, 7, white);
      p.box(it.x + 0.15, it.y + 0.15, 0.5, 0.5, 5, white, 7);
      p.box(it.x + 0.23, it.y + 0.23, 0.34, 0.34, 4, white, 12);
      p.box(it.x + 0.57, it.y + 0.38, 0.12, 0.06, 1, solid(PAL.fire), 14);
      p.box(it.x + 0.22, it.y + 0.22, 0.36, 0.36, 2, solid(0x222222), 16);
      return;
    }
  }
}

/* ------------------------------------------------------------------ Backen */

/** Verkleinerungen für weite Zoomstufen (½ und ¼): ein Texel je Bildschirmpixel statt Sprüngen im Speicher. */
export const LODS = [2, 4] as const;
export type Lod = 1 | (typeof LODS)[number];

/** Legt eine nächstgelegene (pixelgenaue) Verkleinerung von `source` als Textur `key` an. */
function bakeLod(
  scene: Phaser.Scene,
  key: string,
  source: CanvasImageSource,
  width: number,
  height: number,
  lod: number,
): Phaser.Textures.CanvasTexture | null {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const w = Math.max(1, Math.floor(width / lod));
  const h = Math.max(1, Math.floor(height / lod));
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return null;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(source, 0, 0, w * lod, h * lod, 0, 0, w, h);
  tex.refresh();
  return tex;
}

/** Schlüssel der Verkleinerung einer Textur. */
export function lodKey(key: string, lod: number): string {
  return `${key}-l${lod}`;
}

function itemScreenBox(it: SurroundItem): { x0: number; x1: number; y0: number; y1: number } {
  const l = isoToScreen(it.x, it.y + it.d);
  const r = isoToScreen(it.x + it.w, it.y);
  return {
    x0: l.x - 2,
    x1: r.x + 2,
    y0: isoToScreen(it.x, it.y).y - it.h - 4,
    y1: isoToScreen(it.x + it.w, it.y + it.d).y + 2,
  };
}

function shiftItem(it: SurroundItem, dx: number, dy: number): SurroundItem {
  return { ...it, x: it.x + dx, y: it.y + dy };
}

/** Höchstes Objekt des Füllmusters (Überstand der Kopien nach oben). */
const PATTERN_ABOVE = 96;

/**
 * Malt das Füllmuster in eine Textur von PATTERN_PX (Kachel 0, 0 des Musters liegt bei Pixel 0, 0) und legt
 * Rahmen `f{i}_{j}` zu je `frame` Pixeln an. Damit die Textur nahtlos kachelt, werden alle Kopien des
 * Musterfelds gemalt, die ins Bild ragen (zuerst alle Böden, dann alle Objekte in gemeinsamer Reihenfolge).
 */
export function bakeFiller(
  scene: Phaser.Scene,
  key: string,
  season: Season,
  ground: readonly GroundPatch[],
  items: readonly SurroundItem[],
  frame: { w: number; h: number },
): void {
  const { width, height } = PATTERN_PX;
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, width, height);
  if (!tex) throw new Error(`Textur ${key} konnte nicht erzeugt werden`);
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  const p = new Painter(ctx, 0, 0);
  const copies: [number, number][] = [];
  for (let a = -2; a <= 2; a++) {
    for (let b = -2; b <= 2; b++) {
      const dx = (a - b) * PATTERN * (TILE_W / 2);
      const dy = (a + b) * PATTERN * (TILE_H / 2);
      const x0 = dx - (PATTERN * TILE_W) / 2;
      const x1 = dx + (PATTERN * TILE_W) / 2;
      const y0 = dy - PATTERN_ABOVE;
      const y1 = dy + PATTERN * TILE_H;
      if (x1 <= 0 || x0 >= width || y1 <= 0 || y0 >= height) continue;
      copies.push([a * PATTERN, b * PATTERN]);
    }
  }
  for (const [sx, sy] of copies) {
    const q = new Painter(ctx, (sx - sy) * (TILE_W / 2), (sx + sy) * (TILE_H / 2));
    for (const g of ground) {
      // Böden nur, wenn sie die Textur berühren
      const rect = regionScreenRect({ x: g.x + sx, y: g.y + sy, w: g.w, d: g.d }, 2);
      if (
        rect.x >= width ||
        rect.x + rect.width <= 0 ||
        rect.y >= height ||
        rect.y + rect.height <= 0
      )
        continue;
      paintGround(ctx, q, g, season, { x: 0, y: 0 }, { w: width, h: height });
    }
  }
  const all: SurroundItem[] = [];
  for (const [sx, sy] of copies) {
    for (const it of items) {
      const s = shiftItem(it, sx, sy);
      const b = itemScreenBox(s);
      if (b.x1 <= 0 || b.x0 >= width || b.y1 <= 0 || b.y0 >= height) continue;
      all.push(s);
    }
  }
  for (const it of sortForPainting(all)) paintItem(p, it, season);
  tex.refresh();
  const source = tex.getSourceImage() as HTMLCanvasElement;
  const levels: [Phaser.Textures.CanvasTexture, number][] = [[tex, 1]];
  for (const lod of LODS) {
    const t = bakeLod(scene, lodKey(key, lod), source, width, height, lod);
    if (t) levels.push([t, lod]);
  }
  for (const [t, lod] of levels) {
    const fw = frame.w / lod;
    const fh = frame.h / lod;
    for (let fy = 0; fy * frame.h < height; fy++) {
      for (let fx = 0; fx * frame.w < width; fx++) {
        t.add(`f${fx}_${fy}`, 0, fx * fw, fy * fh, fw, fh);
      }
    }
  }
}

/** Eine Textur der Liegenschaft mit den Zellen, die gezeichnet werden müssen. */
export interface NearPage {
  readonly key: string;
  /** Weltposition der linken oberen Ecke. */
  readonly x: number;
  readonly y: number;
  /** Rahmenname und Lage (relativ zur Seite) jeder sichtbaren Zelle. */
  readonly cells: readonly { readonly frame: string; readonly x: number; readonly y: number }[];
}

/** Verkleinerte Liegenschaft: eine Textur, Zellen mit Weltposition. */
export interface NearLod {
  readonly lod: number;
  readonly key: string;
  readonly cells: readonly { readonly frame: string; readonly x: number; readonly y: number }[];
}

/** Kantenlänge der Texturseiten (sicher unter jeder WebGL-Höchstgröße). */
export const NEAR_PAGE = 1024;
/** Zellen, aus denen ein Blitter die Seite legt: Was ganz unter dem Gebäude liegt, entfällt. */
export const NEAR_CELL = 128;

/**
 * Gemalte Liegenschaft. Die Texturen je Zoomstufe entstehen erst, wenn die Stufe gebraucht wird: Das
 * Hochladen kostet beim Neubacken die meiste Zeit, und im Überblick reicht die kleinste Stufe.
 * Zellen ohne Inhalt oder ganz unter dem deckenden Gebäude (`hidden`) entfallen (spart Füllrate).
 */
export class NearBake {
  private canvas: HTMLCanvasElement | null;
  private pageList: NearPage[] | null = null;
  private readonly lodList = new Map<Lod, NearLod>();
  /** Alle angelegten Texturschlüssel (zum Abbauen). */
  readonly keys: string[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly prefix: string,
    canvas: HTMLCanvasElement,
    private readonly ox: number,
    private readonly oy: number,
    private readonly region: TileRect,
    private readonly above: number,
    private readonly hidden: TileRect | null,
  ) {
    this.canvas = canvas;
  }

  private wanted(wx: number, wy: number, w: number, h: number): boolean {
    if (!screenRectTouches(wx, wy, w, h, this.region, this.above)) return false;
    return !(this.hidden && screenRectInside(wx, wy, w, h, this.hidden));
  }

  /** Seiten in voller Auflösung (Zoom ≥ 1). */
  pages(): NearPage[] {
    if (this.pageList) return this.pageList;
    const canvas = this.canvas;
    const pages: NearPage[] = [];
    this.pageList = pages;
    if (!canvas) return pages;
    for (let py = 0; py < canvas.height; py += NEAR_PAGE) {
      for (let px = 0; px < canvas.width; px += NEAR_PAGE) {
        const pw = Math.min(NEAR_PAGE, canvas.width - px);
        const ph = Math.min(NEAR_PAGE, canvas.height - py);
        const cells: { frame: string; x: number; y: number }[] = [];
        for (let cy = 0; cy < ph; cy += NEAR_CELL) {
          for (let cx = 0; cx < pw; cx += NEAR_CELL) {
            const w = Math.min(NEAR_CELL, pw - cx);
            const h = Math.min(NEAR_CELL, ph - cy);
            if (this.wanted(this.ox + px + cx, this.oy + py + cy, w, h)) {
              cells.push({ frame: `c${cx}_${cy}`, x: cx, y: cy });
            }
          }
        }
        if (cells.length === 0) continue;
        const key = `${this.prefix}-${px}-${py}`;
        if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
        const tex = this.scene.textures.createCanvas(key, pw, ph);
        if (!tex) continue;
        tex.getContext().drawImage(canvas, px, py, pw, ph, 0, 0, pw, ph);
        tex.refresh();
        for (const c of cells) {
          tex.add(
            c.frame,
            0,
            c.x,
            c.y,
            Math.min(NEAR_CELL, pw - c.x),
            Math.min(NEAR_CELL, ph - c.y),
          );
        }
        this.keys.push(key);
        pages.push({ key, x: this.ox + px, y: this.oy + py, cells });
      }
    }
    this.release();
    return pages;
  }

  /** Verkleinerung: eine Textur, Zellen zu NEAR_CELL Texeln (also NEAR_CELL × Stufe in der Welt). */
  lod(lod: Exclude<Lod, 1>): NearLod {
    const done = this.lodList.get(lod);
    if (done) return done;
    const key = lodKey(this.prefix, lod);
    const cells: { frame: string; x: number; y: number }[] = [];
    const result: NearLod = { lod, key, cells };
    this.lodList.set(lod, result);
    const canvas = this.canvas;
    const t = canvas && bakeLod(this.scene, key, canvas, canvas.width, canvas.height, lod);
    if (!t) return result;
    this.keys.push(key);
    for (let cy = 0; cy < t.height; cy += NEAR_CELL) {
      for (let cx = 0; cx < t.width; cx += NEAR_CELL) {
        const w = Math.min(NEAR_CELL, t.width - cx);
        const h = Math.min(NEAR_CELL, t.height - cy);
        const wx = this.ox + cx * lod;
        const wy = this.oy + cy * lod;
        if (!this.wanted(wx, wy, w * lod, h * lod)) continue;
        const frame = `c${cx}_${cy}`;
        t.add(frame, 0, cx, cy, w, h);
        cells.push({ frame, x: wx, y: wy });
      }
    }
    this.release();
    return result;
  }

  /** Gibt die Vorlage frei, sobald alle Stufen angelegt sind. */
  private release(): void {
    if (this.pageList && LODS.every((l) => this.lodList.has(l))) this.dispose();
  }

  /** Vorlage freigeben (die angelegten Texturen bleiben, bis `keys` entfernt werden). */
  dispose(): void {
    if (!this.canvas) return;
    this.canvas.width = 0;
    this.canvas.height = 0;
    this.canvas = null;
  }
}

/**
 * Malt die Liegenschaft (Boden der Fläche `region`, dann alle Objekte). Boden ganz unter dem deckenden
 * Gebäude (`hidden`) bleibt ungemalt. Die Texturen legt die zurückgegebene NearBake bei Bedarf an.
 */
export function bakeNear(
  scene: Phaser.Scene,
  keyPrefix: string,
  season: Season,
  region: TileRect,
  org: { readonly x: number; readonly y: number },
  ground: readonly GroundPatch[],
  items: readonly SurroundItem[],
  hidden: TileRect | null,
): NearBake {
  const above = Math.max(8, ...items.map((it) => it.h)) + 8;
  const rect = regionScreenRect(region, above);
  const ox = Math.floor(rect.x);
  const oy = Math.floor(rect.y);
  const canvas = makeCanvas(rect.width + 2, rect.height + 2);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D fehlt');
  ctx.imageSmoothingEnabled = false;
  const p = new Painter(ctx, -ox, -oy);
  const bounds = { w: canvas.width, h: canvas.height };
  for (const g of ground) paintGround(ctx, p, g, season, org, bounds, hidden);
  for (const it of items) paintItem(p, it, season);
  return new NearBake(scene, keyPrefix, canvas, ox, oy, region, above, hidden);
}

/* ------------------------------------------------------------------ Bewegte Kleinigkeiten */

const PAD = 2;

/** Auto-Sprite für die Fahrspur (entlang y): Ursprung an der hinteren Ecke der Grundfläche. */
export function carOrigin(): { x: number; y: number; width: number; height: number } {
  const w = 1;
  const d = 2;
  const h = 18;
  const width = (w + d) * (TILE_W / 2) + PAD * 2;
  const height = (w + d) * (TILE_H / 2) + h + PAD * 2;
  return { x: (d * (TILE_W / 2) + PAD) / width, y: (h + PAD) / height, width, height };
}

export const CAR_VARIANTS = CAR_COLORS.length;

/** Autos (beide Fahrtrichtungen, je Farbe und Jahreszeit mit/ohne Schnee), Tauben, Blätter, Flocken. */
export function createSurroundingsTextures(scene: Phaser.Scene): void {
  const o = carOrigin();
  for (const snow of [false, true]) {
    for (const dir of [1, -1] as const) {
      for (let v = 0; v < CAR_COLORS.length; v++) {
        const key = carKey(dir, v, snow);
        if (scene.textures.exists(key)) continue;
        const tex = scene.textures.createCanvas(key, o.width, o.height);
        if (!tex) continue;
        const p = new Painter(tex.getContext(), o.x * o.width, o.y * o.height);
        const car: SurroundItem = {
          kind: 'car',
          x: 0,
          y: 0,
          w: 1,
          d: 2,
          h: 18,
          variant: v,
          lights: false,
          arch: false,
        };
        paintCar(p, car, PALETTES[snow ? 'dezember' : 'sommer'], dir);
        tex.refresh();
      }
    }
  }
  if (!scene.textures.exists('surr-pigeon')) {
    // Zwei Bilder: stehend, pickend
    const tex = scene.textures.createCanvas('surr-pigeon', 12, 5);
    if (tex) {
      const ctx = tex.getContext();
      const px = (x: number, y: number, c: number): void => {
        ctx.fillStyle = `#${c.toString(16).padStart(6, '0')}`;
        ctx.fillRect(x, y, 1, 1);
      };
      for (const [ox, peck] of [
        [0, false],
        [6, true],
      ] as const) {
        for (let x = 1; x <= 4; x++) px(ox + x, 2, 0x8a8c94);
        for (let x = 1; x <= 3; x++) px(ox + x, 3, 0x6e7078);
        px(ox + 0, 2, 0x5e6068);
        px(ox + 2, 4, 0xb86a5a);
        px(ox + 3, 4, 0xb86a5a);
        if (peck) {
          px(ox + 5, 3, 0x5a6a70);
          px(ox + 5, 4, 0xc9a227);
        } else {
          px(ox + 4, 1, 0x5a6a70);
          px(ox + 5, 1, 0x5a6a70);
          px(ox + 5, 2, 0xc9a227);
        }
      }
      tex.refresh();
      tex.add(0, 0, 0, 0, 6, 5);
      tex.add(1, 0, 6, 0, 6, 5);
    }
  }
  if (!scene.textures.exists('surr-leaf')) {
    const tex = scene.textures.createCanvas('surr-leaf', 8, 2);
    if (tex) {
      const ctx = tex.getContext();
      [0xc06a28, 0xd2a83c, 0xa8522a, 0x8a421c].forEach((c, i) => {
        ctx.fillStyle = `#${c.toString(16).padStart(6, '0')}`;
        ctx.fillRect(i * 2, 0, 2, 1);
        ctx.fillRect(i * 2 + 1, 1, 1, 1);
        tex.add(i, 0, i * 2, 0, 2, 2);
      });
      tex.refresh();
    }
  }
  if (!scene.textures.exists('surr-flake')) {
    const tex = scene.textures.createCanvas('surr-flake', 2, 2);
    if (tex) {
      const ctx = tex.getContext();
      ctx.fillStyle = '#eef2f6';
      ctx.fillRect(0, 0, 2, 2);
      tex.refresh();
    }
  }
}

export function carKey(dir: 1 | -1, variant: number, snow: boolean): string {
  return `surr-car-${dir === 1 ? 'p' : 'm'}-${variant % CAR_COLORS.length}${snow ? '-s' : ''}`;
}
