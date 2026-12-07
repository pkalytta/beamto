/**
 * Pixel-Maler für die programmatischen Texturen der Iso-Szene.
 *
 * Alles wird spaltenweise mit ganzzahligen Rechtecken in einen Canvas gemalt: So entstehen die
 * typischen 2:1-Treppenkanten ohne Kantenglättung und ohne runde Formen.
 */
import { TILE_H, TILE_W } from './iso';

const HALF_W = TILE_W / 2;
const HALF_H = TILE_H / 2;

/** Palette: dunkel, mit Glut-Akzenten (STITCH.md). */
export const PAL = {
  night: 0x23262b,
  ink: 0x2b2420,
  paper: 0xf3ebd8,
  paperLine: 0xcdbf9f,
  folder: 0xd9c49a,
  folderGreen: 0x3f6b4f,
  folderGreenDark: 0x2a4a36,
  inkBlue: 0x24408e,
  stampRed: 0xb8322a,
  wood: 0x6b4a2f,
  woodLight: 0x8a6440,
  woodDark: 0x4a3220,
  fire: 0xf07a22,
  ember: 0xffcf3f,
  emberDeep: 0x7a2a10,
  scandal: 0xd7263d,
  ironLight: 0x5a5654,
  iron: 0x3e3b3a,
  ironDark: 0x2a2827,
  soot: 0x1a1614,
  steel: 0x7d7f80,
  steelDark: 0x5e6062,
  pcFace: 0xc3c3c3,
  pcShadow: 0x808080,
  skin: 0xd9a77a,
  skinDark: 0xb8875e,
  hair: 0x3a2a1e,
  termGreen: 0x46e06a,
  smoke: 0x86817c,
  money: 0x7faf5a,
  files: 0xc9a227,
} as const;

export interface BoxColors {
  readonly top: number;
  readonly left: number;
  readonly right: number;
  /** Optionale Lichtkante an der Vorderseite der Deckfläche. */
  readonly edge?: number;
}

/** Entsättigt und verdunkelt eine Farbe (kaputte oder kalte Objekte). */
export function greyOf(color: number): number {
  const r = (color >> 16) & 0xff;
  const g = (color >> 8) & 0xff;
  const b = color & 0xff;
  const l = Math.round((r * 0.3 + g * 0.59 + b * 0.11) * 0.7 + 18);
  const v = Math.min(255, l);
  return (v << 16) | (v << 8) | v;
}

function css(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

/**
 * Malt in einen 2D-Kontext. `ox/oy` ist die Canvas-Position der Kachel (0, 0) am Boden.
 * Mit `grey` werden alle Farben durch `greyOf` geschickt.
 */
export class Painter {
  constructor(
    readonly ctx: CanvasRenderingContext2D,
    readonly ox: number,
    readonly oy: number,
    readonly grey = false,
  ) {}

  /** Canvas-Position eines Bodenpunkts (Kachelkoordinaten, Höhe z in Pixeln). */
  at(x: number, y: number, z = 0): { x: number; y: number } {
    return { x: this.ox + (x - y) * HALF_W, y: this.oy + (x + y) * HALF_H - z };
  }

  rect(x: number, y: number, w: number, h: number, color: number): void {
    if (w <= 0 || h <= 0) return;
    this.ctx.fillStyle = css(this.grey ? greyOf(color) : color);
    this.ctx.fillRect(x, y, w, h);
  }

  /** Iso-Quader mit Grundfläche w×d Kacheln ab (x, y), Höhe h und Sockelhöhe z in Pixeln. */
  box(x: number, y: number, w: number, d: number, h: number, c: BoxColors, z = 0): void {
    const a = this.at(x, y, z);
    const ex = a.x - d * HALF_W;
    const bx = a.x + w * HALF_W;
    const cx = a.x + (w - d) * HALF_W;
    for (let col = Math.floor(ex); col < Math.ceil(bx); col++) {
      const u = col + 0.5;
      if (u < ex || u > bx) continue;
      const top = a.y + Math.abs(u - a.x) / 2;
      const bottom =
        u <= cx ? a.y + d * HALF_H + (u - ex) / 2 : a.y + (w + d) * HALF_H - (u - cx) / 2;
      const t0 = Math.round(top - h);
      const t1 = Math.round(bottom - h);
      const s1 = Math.round(bottom);
      this.rect(col, t0, 1, t1 - t0, c.top);
      if (h > 0) {
        this.rect(col, t1, 1, s1 - t1, u < cx ? c.left : c.right);
        if (c.edge !== undefined) this.rect(col, t1 - 1, 1, 1, c.edge);
      }
    }
  }

  /**
   * Senkrechte Fläche über einer achsparallelen Bodenlinie von (x0, y0) nach (x1, y1),
   * zwischen den Höhen z0 und z1 (Fenster, Türen, Schilder, Klappen).
   */
  quad(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    z0: number,
    z1: number,
    color: number,
  ): void {
    const p = this.at(x0, y0);
    const q = this.at(x1, y1);
    const [l, r] = p.x <= q.x ? [p, q] : [q, p];
    if (r.x === l.x) return;
    for (let col = Math.floor(l.x); col < Math.ceil(r.x); col++) {
      const u = col + 0.5;
      const base = l.y + ((u - l.x) / (r.x - l.x)) * (r.y - l.y);
      const t = Math.round(base - z1);
      this.rect(col, t, 1, Math.round(base - z0) - t, color);
    }
  }
}

/** Erzeugt einen Offscreen-Canvas. */
export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w));
  canvas.height = Math.max(1, Math.ceil(h));
  return canvas;
}

/** Deterministischer Zufall für Texturen (Flammen, Flecken). */
export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 2 ** 32;
  };
}
