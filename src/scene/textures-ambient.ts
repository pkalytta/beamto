/**
 * Pixel-Art für die belebte Szene (ambient.ts): Überlagerungen mit Animationsphasen für die
 * Kanal-Objekte, kleine Figuren und die Teile, die bei Ausgabe-Ereignissen durch die Luft fliegen.
 *
 * Eine Überlagerung liegt deckungsgleich über der Objekt-Kunst aus textures.ts (gleicher Ankerpunkt
 * an der hinteren Kachelecke). Sie malt nur, was sich bewegt, und danach noch einmal, was im Bild
 * davor steht (z. B. den Bildschirm vor den tippenden Händen). Wer die Kunst eines Objekts in
 * textures.ts ändert, prüft bitte die passende Überlagerung hier.
 */
import type Phaser from 'phaser';
import type { FigureRole } from './figures';
import { TILE_H, TILE_W } from './iso';
import type { ObjectKind } from './layout';
import { PAL, Painter, type BoxColors } from './pixels';

/** Rand um jedes Bild (wie in textures.ts); `pad` an der Kunst, wenn mehr übersteht. */
const PAD = 2;

function shade(color: number, f: number): number {
  const r = Math.min(255, Math.round(((color >> 16) & 0xff) * f));
  const g = Math.min(255, Math.round(((color >> 8) & 0xff) * f));
  const b = Math.min(255, Math.round((color & 0xff) * f));
  return (r << 16) | (g << 8) | b;
}

function solid(color: number): BoxColors {
  return { top: shade(color, 1.2), left: color, right: shade(color, 0.75) };
}

const PAPER: BoxColors = { top: PAL.paper, left: PAL.paperLine, right: 0xb8a988 };
const HAND: BoxColors = { top: PAL.skin, left: PAL.skin, right: PAL.skinDark };
const FOLDER: BoxColors = {
  top: PAL.files,
  left: shade(PAL.files, 0.8),
  right: shade(PAL.files, 0.65),
};
/** Wie in textures.ts: Hemdfarben der Schreibtisch-Kunst je Variante. */
const SHIRTS = [PAL.folderGreen, PAL.inkBlue, 0x7a5a3a, 0x6b2a2a] as const;
const CARDS = [0xffcf3f, 0x7faf5a, 0x6a9ad8, 0xe07a8a, 0xf07a22] as const;
const POSTITS = [0xffe04a, 0xff8fb0, 0x8fe08a, 0x7ac8f0] as const;
const GLOSS = [PAL.inkBlue, PAL.scandal, PAL.files] as const;
const AMBER = 0xffa020;

/* ------------------------------------------------------------ Überlagerungen */

interface OverlayArt {
  /** Grundfläche wie beim Objekt in layout.ts. */
  readonly w: number;
  readonly d: number;
  /** Höchster gemalter Punkt über dem Boden (darf über die Objekt-Kunst hinausragen). */
  readonly h: number;
  readonly variants: number;
  readonly frames: number;
  /** Bilder, die nichts malen: Dann bleibt die Überlagerung unsichtbar (spart Füllrate). */
  readonly empty?: readonly number[];
  /** Mehr Rand, wenn etwas über die Grundfläche hinausragt (Kühlschranktür). */
  readonly pad?: number;
  paint(p: Painter, variant: number, frame: number): void;
}

export interface AnimDef {
  readonly name: string;
  readonly frames: readonly number[];
  readonly rate: number;
  /** -1 = Endlosschleife. */
  readonly repeat: number;
}

/** Bildnummern der Schreibtisch-Überlagerung. */
export const DESK = { type: 0, stampUp: 3, stampDown: 4, hide: 5 } as const;
/** Bildnummern des Flipcharts: 0 = Ausgangsblatt aus textures.ts, 3 = neues Blatt. */
export const FLIP = { base: 0, page: 3 } as const;
export const MOD_CARDS = 6;
export const PIN_EXTRA = 3;

/** Sachbearbeitung: Arme mit Händen auf der Tastatur, z = Höhe der Hand. */
function deskArm(p: Painter, x: number, handZ: number, shirt: number): void {
  p.box(x, 0.72, 0.08, 0.24, 2, solid(shade(shirt, 0.8)), Math.min(handZ, 14));
  p.box(x - 0.01, 0.93, 0.1, 0.1, 2, HAND, handZ);
}

function deskFront(p: Painter, v: number, line: number): void {
  // Was vor den Händen steht, noch einmal (wie in textures.ts): Bildschirm, Ablage, Stempel.
  const screen = v % 2 ? PAL.termGreen : 0x1e3a6e;
  p.box(0.55, 1.1, 0.55, 0.14, 10, solid(PAL.pcFace), 11);
  p.quad(0.6, 1.24, 1.05, 1.24, 13, 19, screen);
  if (line > 0) {
    const ink = v % 2 ? 0x2a8a40 : 0x6a9ad8;
    p.quad(0.66, 1.24, 0.9, 1.24, line, line + 1, ink);
    p.quad(0.66, 1.24, 0.78, 1.24, line + 2, line + 3, ink);
  }
  p.box(1.3, 1.35, 0.32, 0.28, 3 + v, PAPER, 11);
  p.box(1.66, 1.62, 0.1, 0.1, 3, solid(PAL.stampRed), 11);
}

/** Kartenplätze an der Moderationswand, von oben links nach unten rechts. */
const MOD_SLOTS: readonly (readonly [y: number, z: number])[] = [
  [0.24, 26],
  [0.42, 26],
  [0.6, 26],
  [0.24, 21],
  [0.42, 21],
  [0.6, 21],
];
/** Zusätzliche Post-its an der Pinnwand. */
const PIN_SLOTS: readonly (readonly [y: number, z: number])[] = [
  [0.2, 24],
  [0.6, 14],
  [0.44, 19],
];

export function modCardColor(variant: number, i: number): number {
  return CARDS[(variant * 2 + i * 3) % CARDS.length]!;
}
export function pinColor(variant: number, i: number): number {
  return POSTITS[(variant + i * 3 + 1) % POSTITS.length]!;
}
export { MOD_SLOTS, PIN_SLOTS };

/** Pixelschrift 3×5 für die Folie „DANKE“ (Spalten von links, Bit 0 = oberste Zeile). */
const GLYPHS: Readonly<Record<string, readonly number[]>> = {
  D: [0b11111, 0b10001, 0b01110],
  A: [0b11110, 0b00101, 0b11110],
  N: [0b11111, 0b00010, 0b11111],
  K: [0b11111, 0b00100, 0b11011],
  E: [0b11111, 0b10101, 0b10001],
};

function slideText(
  p: Painter,
  text: string,
  x0: number,
  y: number,
  zTop: number,
  color: number,
): void {
  let col = 0;
  for (const ch of text) {
    for (const bits of GLYPHS[ch] ?? []) {
      const x = x0 + col / 16;
      for (let r = 0; r < 5; r++) {
        if (bits & (1 << r)) p.quad(x, y, x + 1 / 16, y, zTop - r - 1, zTop - r, color);
      }
      col++;
    }
    col++;
  }
}

const OVERLAYS: Partial<Record<ObjectKind, OverlayArt>> = {
  desk: {
    w: 2,
    d: 2,
    h: 30,
    variants: SHIRTS.length,
    frames: 6,
    paint(p, v, f) {
      const shirtColor = SHIRTS[v % SHIRTS.length]!;
      const shirt = solid(shirtColor);
      if (f === DESK.hide) {
        // Die Presse ist da: Aktendeckel vors Gesicht.
        p.box(0.84, 0.72, 0.07, 0.1, 2, shirt, 15);
        p.box(1.11, 0.72, 0.07, 0.1, 2, shirt, 15);
        p.quad(0.78, 0.84, 1.22, 0.84, 14, 27, PAL.files);
        p.quad(0.78, 0.84, 1.22, 0.84, 26, 27, shade(PAL.files, 0.7));
        p.quad(0.78, 0.84, 0.82, 0.84, 18, 21, PAL.skin);
        p.quad(1.18, 0.84, 1.22, 0.84, 18, 21, PAL.skin);
        deskFront(p, v, 0);
        return;
      }
      const left = f === 1 ? 16 : 12;
      const right = f === 2 ? 16 : f === DESK.stampUp ? 20 : f === DESK.stampDown ? 14 : 12;
      deskArm(p, 0.84, left, shirtColor);
      deskArm(p, 1.1, right, shirtColor);
      if (f === DESK.stampUp) p.box(1.11, 0.94, 0.08, 0.08, 3, solid(PAL.stampRed), 17);
      if (f === DESK.stampDown) p.box(1.11, 0.94, 0.08, 0.08, 3, solid(PAL.stampRed), 11);
      deskFront(p, v, f === 1 ? 16 : f === 2 ? 14 : 0);
    },
  },
  cabinet: {
    w: 1,
    d: 1,
    h: 30,
    variants: 1,
    frames: 2,
    empty: [0],
    paint(p, _v, f) {
      if (f === 0) return;
      // Mittlere Schublade ausgezogen, voller Hängeregister
      p.box(0.2, 0.8, 0.6, 0.24, 7, { ...solid(0x4a564a), edge: 0x6a786a }, 10);
      for (const x of [0.26, 0.4, 0.54, 0.66]) {
        p.box(x, 0.84, 0.08, 0.14, 2, solid(x === 0.54 ? PAL.stampRed : PAL.files), 17);
      }
      p.quad(0.44, 1.04, 0.56, 1.04, 13, 14, PAL.paperLine);
    },
  },
  flipchart: {
    w: 1,
    d: 1,
    h: 38,
    variants: 1,
    frames: 5,
    empty: [FLIP.base],
    paint(p, _v, f) {
      const blank = (): void => p.quad(0.4, 0.21, 0.4, 0.79, 15, 32, PAL.paper);
      const scribble = (): void => {
        // „Synergien heben“: Stichpunkte in Kuli, unterstrichen in Rot
        for (const [z, len] of [
          [28, 0.36],
          [25, 0.28],
          [22, 0.32],
          [19, 0.2],
        ] as const) {
          p.quad(0.4, 0.28, 0.4, 0.28 + 0.04, z, z + 1, PAL.inkBlue);
          p.quad(0.4, 0.36, 0.4, 0.36 + len, z, z + 1, PAL.inkBlue);
        }
        p.quad(0.4, 0.36, 0.4, 0.72, 17, 18, PAL.stampRed);
      };
      const bunched = (): void => {
        p.quad(0.37, 0.2, 0.37, 0.8, 32, 35, PAL.paperLine);
        p.quad(0.37, 0.22, 0.37, 0.78, 34, 35, PAL.paper);
      };
      if (f === 1) {
        // Blatt wird angehoben: Rückseite oben sichtbar
        p.quad(0.4, 0.21, 0.4, 0.79, 25, 33, PAL.paperLine);
        p.quad(0.4, 0.23, 0.4, 0.77, 33, 36, PAL.paper);
      } else if (f === 2) {
        blank();
        scribble();
        bunched();
      } else if (f === 3) {
        blank();
        scribble();
      } else if (f === 4) {
        bunched();
      }
    },
  },
  screen: {
    w: 2,
    d: 1,
    h: 40,
    variants: 1,
    frames: 4,
    paint(p, _v, f) {
      if (f === 0) return;
      p.quad(0.3, 0.13, 1.7, 0.13, 12, 29, 0xe8e2d0);
      if (f === 1) {
        // „Kostenentwicklung“: eine Treppe, die nur eine Richtung kennt
        p.quad(0.35, 0.13, 1.65, 0.13, 13, 14, PAL.ink);
        for (let i = 0; i < 6; i++) {
          const x = 0.4 + i * 0.2;
          const z = 15 + i * 2;
          p.quad(x, 0.13, x + 0.2, 0.13, z, z + 2, PAL.stampRed);
        }
      } else if (f === 2) {
        slideText(p, 'DANKE', 0.36, 0.13, 25, PAL.inkBlue);
        p.quad(0.36, 0.13, 1.5, 0.13, 17, 18, PAL.fire);
      } else {
        // Organigramm: Kästchen, alle zuständig
        p.quad(0.85, 0.13, 1.15, 0.13, 23, 27, PAL.folderGreen);
        p.quad(0.98, 0.13, 1.02, 0.13, 19, 23, PAL.ink);
        p.quad(0.5, 0.13, 1.5, 0.13, 19, 20, PAL.ink);
        for (const x of [0.4, 0.85, 1.3]) p.quad(x, 0.13, x + 0.3, 0.13, 14, 18, PAL.inkBlue);
      }
    },
  },
  fridge: {
    w: 1,
    d: 1,
    h: 32,
    variants: 1,
    frames: 2,
    empty: [0],
    pad: 12,
    paint(p, _v, f) {
      if (f === 0) return;
      // Innenraum mit Licht und einem einsamen, beschrifteten Joghurt
      p.quad(0.17, 0.8, 0.83, 0.8, 2, 29, 0xfff3c0);
      for (const z of [10, 19]) p.quad(0.17, 0.8, 0.83, 0.8, z, z + 1, 0xc8c0a0);
      p.quad(0.5, 0.8, 0.6, 0.8, 11, 15, PAL.paper);
      p.quad(0.5, 0.8, 0.6, 0.8, 13, 14, PAL.stampRed);
      p.quad(0.25, 0.8, 0.4, 0.8, 20, 25, 0x7a5a3a);
      // Tür nach vorn aufgeschwenkt
      p.quad(0.15, 0.8, 0.15, 1.4, 0, 30, 0xd8d4c6);
      p.quad(0.15, 0.86, 0.15, 1.34, 4, 5, 0xb8b4a6);
      p.quad(0.15, 0.86, 0.15, 1.34, 14, 15, 0xb8b4a6);
    },
  },
  modchart: {
    w: 1,
    d: 1,
    h: 36,
    variants: 3,
    frames: MOD_CARDS + 1,
    paint(p, v, f) {
      // Leere Wand, dann so viele Karten wie die Bildnummer
      p.quad(0.4, 0.2, 0.4, 0.8, 14, 32, PAL.paper);
      p.quad(0.4, 0.24, 0.4, 0.76, 30, 31, PAL.inkBlue);
      for (let i = 0; i < f; i++) {
        const [y, z] = MOD_SLOTS[i]!;
        p.quad(0.4, y, 0.4, y + 0.14, z - 3, z, modCardColor(v, i));
      }
    },
  },
  pinboard: {
    w: 1,
    d: 1,
    h: 34,
    variants: 3,
    frames: PIN_EXTRA + 1,
    empty: [0],
    paint(p, v, f) {
      for (let i = 0; i < f; i++) {
        const [y, z] = PIN_SLOTS[i]!;
        p.quad(0.42, y, 0.42, y + 0.1, z, z + 3, pinColor(v, i));
      }
    },
  },
  filmcam: {
    w: 1,
    d: 1,
    h: 40,
    variants: 3,
    frames: 2,
    paint(p, v, f) {
      if (v === 0) {
        // Aufnahmelicht aus (Bild 0), an ist die Kunst aus textures.ts
        if (f === 0) p.box(0.34, 0.38, 0.08, 0.08, 2, solid(0x4a1a1a), 31);
        return;
      }
      if (f === 0) return;
      // Rotoren in Bewegung: dunkler, quer verwischt
      for (const [x, y] of [
        [0.1, 0.42],
        [0.74, 0.42],
        [0.42, 0.1],
        [0.42, 0.74],
      ] as const) {
        p.box(x, y, 0.16, 0.16, 0, solid(0x6a6a6a), 30);
        p.box(x + 0.06, y - 0.02, 0.04, 0.2, 0, solid(0xd8d8d8), 30);
      }
    },
  },
  booth: {
    w: 2,
    d: 2,
    h: 56,
    variants: 3,
    frames: 4,
    paint(p, _v, f) {
      const turned = f % 2 === 1;
      const sway = f >= 2 ? 0.05 : 0;
      if (turned) {
        // Glücksrad eine Speiche weiter: Farben getauscht
        const profile = [2, 4, 5, 6, 6, 6, 6, 5, 4, 2];
        profile.forEach((half, i) => {
          const x = 1.05 + i * 0.07;
          p.quad(x, 0.16, x + 0.07, 0.16, 17, 17 + half, i % 2 ? PAL.paper : PAL.stampRed);
          p.quad(x, 0.16, x + 0.07, 0.16, 17 - half, 17, i % 2 ? PAL.stampRed : PAL.paper);
        });
        p.quad(1.37, 0.17, 1.44, 0.17, 16, 18, PAL.ember);
        p.quad(1.37, 0.17, 1.44, 0.17, 23, 26, PAL.ink);
      }
      // Luftballons an der Ecke der Rückwand, eckig
      const balloons = [
        [0.3, 44, PAL.scandal],
        [0.5, 48, PAL.ember],
        [0.7, 45, PAL.inkBlue],
      ] as const;
      for (const [x, z, color] of balloons) {
        const bx = x + (x === 0.5 ? -sway : sway);
        p.quad(0.12, bx + 0.05, 0.12, bx + 0.07, 36, z, 0x9a948a);
        p.box(0.08, bx, 0.12, 0.12, 6, { ...solid(color), edge: shade(color, 1.4) }, z);
      }
    },
  },
  limo: {
    w: 1,
    d: 2,
    h: 20,
    variants: 3,
    frames: 2,
    empty: [0],
    paint(p, _v, f) {
      if (f === 0) return;
      p.quad(0.18, 1.9, 0.26, 1.9, 6, 8, AMBER);
      p.quad(0.74, 1.9, 0.82, 1.9, 6, 8, AMBER);
      p.quad(0.82, 1.7, 0.82, 1.82, 8, 9, AMBER);
      p.quad(0.82, 0.14, 0.82, 0.24, 8, 9, AMBER);
    },
  },
};

/** Rang 3: kleine Grundschleifen für die Kanalobjekte der Abteilung. */
const RANK3_OVERLAYS: Partial<Record<ObjectKind, OverlayArt>> = {
  terminal: {
    // Blinkender Cursor im leeren Antragsformular
    w: 1,
    d: 1,
    h: 32,
    variants: 2,
    frames: 2,
    empty: [0],
    paint(p, _v, f) {
      if (f === 1) p.quad(0.56, 0.66, 0.6, 0.66, 24, 27, PAL.paper);
    },
  },
  canvas: {
    // Der Pfeil im Leitbild pulsiert: Aufbruch, aber in Grenzen
    w: 1,
    d: 1,
    h: 38,
    variants: 3,
    frames: 2,
    empty: [0],
    paint(p, _v, f) {
      if (f === 1) p.quad(0.66, 0.47, 0.74, 0.47, 21, 25, PAL.ember);
    },
  },
  stehtisch: {
    // Perlage im Sektglas
    w: 1,
    d: 1,
    h: 26,
    variants: 3,
    frames: 3,
    empty: [0],
    paint(p, _v, f) {
      if (f > 0) p.quad(0.34, 0.42, 0.36, 0.42, 21 + f, 22 + f, 0xfff3c0);
    },
  },
  modell: {
    // Positionslicht auf dem Modell-Funkturm, Ampel an der Modellstraße
    w: 1,
    d: 1,
    h: 28,
    variants: 3,
    frames: 2,
    paint(p, v, f) {
      if (v === 1) p.box(0.7, 0.24, 0.04, 0.04, 1, solid(f ? PAL.scandal : 0x5a1a1a), 25);
      else p.box(0.5, 0.58, 0.04, 0.04, 2, solid(f ? PAL.termGreen : PAL.stampRed), 13);
    },
  },
  container: {
    // Klimagerät auf dem Containerdach: Lüfter dreht sich
    w: 2,
    d: 1,
    h: 26,
    variants: 3,
    frames: 2,
    paint(p, _v, f) {
      p.box(1.32, 0.38, 0.16, 0.14, 0, solid(0x3a3a3a), 24);
      if (f === 0) p.box(1.38, 0.38, 0.04, 0.14, 0, solid(PAL.pcFace), 24);
      else p.box(1.32, 0.43, 0.16, 0.04, 0, solid(PAL.pcFace), 24);
    },
  },
};
Object.assign(OVERLAYS, RANK3_OVERLAYS);

/** Animationen je Überlagerung (Name, Bildfolge, Bilder je Sekunde). */
const OVERLAY_ANIMS: Partial<Record<ObjectKind, (variant: number) => readonly AnimDef[]>> = {
  desk: () => [
    { name: 'type', frames: [0, 1, 0, 2, 0, 0, 1, 2], rate: 6, repeat: -1 },
    { name: 'stamp', frames: [3, 3, 4, 4, 4, 0], rate: 10, repeat: 0 },
  ],
  flipchart: () => [
    { name: 'flip', frames: [1, 2, 3], rate: 7, repeat: 0 },
    { name: 'back', frames: [1, 4, 0], rate: 7, repeat: 0 },
  ],
  screen: () => [{ name: 'slides', frames: [0, 1, 2, 3], rate: 0.35, repeat: -1 }],
  filmcam: (v) =>
    v === 0
      ? [{ name: 'idle', frames: [0, 1], rate: 1.2, repeat: -1 }]
      : [{ name: 'idle', frames: [0, 1], rate: 12, repeat: -1 }],
  booth: () => [{ name: 'idle', frames: [0, 1, 2, 3], rate: 2.5, repeat: -1 }],
  limo: () => [{ name: 'blink', frames: [1, 0], rate: 3, repeat: 5 }],
  terminal: () => [{ name: 'idle', frames: [0, 1], rate: 1.6, repeat: -1 }],
  canvas: () => [{ name: 'idle', frames: [0, 0, 1, 0], rate: 2, repeat: -1 }],
  stehtisch: () => [{ name: 'idle', frames: [0, 1, 2, 0, 0], rate: 4, repeat: -1 }],
  modell: () => [{ name: 'idle', frames: [0, 1], rate: 1.2, repeat: -1 }],
  container: () => [{ name: 'idle', frames: [0, 1], rate: 8, repeat: -1 }],
};

function geometry(
  w: number,
  d: number,
  h: number,
  pad = PAD,
): { width: number; height: number; ax: number; ay: number } {
  return {
    width: (w + d) * (TILE_W / 2) + pad * 2,
    height: (w + d) * (TILE_H / 2) + h + pad * 2,
    ax: d * (TILE_W / 2) + pad,
    ay: h + pad,
  };
}

/** Malt dieses Bild der Überlagerung nichts? */
export function overlayEmpty(kind: ObjectKind, frame: number): boolean {
  return OVERLAYS[kind]?.empty?.includes(frame) ?? false;
}

export function hasOverlay(kind: ObjectKind): boolean {
  return OVERLAYS[kind] !== undefined;
}

export function overlayKey(kind: ObjectKind, variant: number): string {
  const art = OVERLAYS[kind];
  return `amb-${kind}-${art ? variant % art.variants : 0}`;
}

export function overlayOrigin(kind: ObjectKind): { x: number; y: number } {
  const art = OVERLAYS[kind];
  if (!art) return { x: 0.5, y: 1 };
  const g = geometry(art.w, art.d, art.h, art.pad);
  return { x: g.ax / g.width, y: g.ay / g.height };
}

/** Schlüssel der Animation `name` einer Überlagerung, oder null, wenn es sie nicht gibt. */
export function overlayAnim(kind: ObjectKind, variant: number, name: string): string | null {
  const defs = OVERLAY_ANIMS[kind]?.(variantOf(kind, variant)) ?? [];
  return defs.some((d) => d.name === name) ? `${overlayKey(kind, variant)}-${name}` : null;
}

function variantOf(kind: ObjectKind, variant: number): number {
  const art = OVERLAYS[kind];
  return art ? variant % art.variants : 0;
}

/* --------------------------------------------------------------- Figuren */

interface Look {
  readonly skin: number;
  readonly hair: number;
  readonly long: boolean;
  readonly shirt: number;
  readonly legs: number;
}

/** Bildnummern der Figuren. */
export const POSE = { idle: 0, act: 1, duck: 2 } as const;

/** Erfundene, bewusst gewöhnliche Leute; Hauttöne und Frisuren gemischt. */
const LOOKS: Readonly<Record<FigureRole, Look>> = {
  clerk: { skin: 0xa8764e, hair: 0x1a1614, long: false, shirt: 0x2a3a6e, legs: 0x2a2a30 },
  referent: { skin: PAL.skin, hair: 0x9a9a9a, long: false, shirt: 0x4a4a52, legs: 0x2e2e34 },
  speaker: { skin: 0x7a5236, hair: 0x1a1614, long: true, shirt: 0x6b2a2a, legs: 0x2a2a30 },
  moderatorin: { skin: 0xe8c09a, hair: 0xc9a050, long: true, shirt: 0x7a2a5a, legs: 0x2a2a30 },
  presenter: { skin: PAL.skin, hair: 0x6b3a1e, long: true, shirt: PAL.stampRed, legs: 0x1e1e22 },
  camera: { skin: 0xa8764e, hair: PAL.hair, long: false, shirt: 0x2e2e30, legs: 0x3a3a40 },
  coffee: { skin: 0xd9a77a, hair: 0x8a8a8a, long: false, shirt: PAL.folderGreen, legs: 0x4a3a2a },
};

const FIGURE_H = 32;

/** Stehende Figur mit Fußpunkt (0,5 | 0,5), gleicher Bauplan wie die Person in textures.ts. */
function paintFigure(p: Painter, role: FigureRole, pose: number): void {
  const look = LOOKS[role];
  const x = 0.32;
  const y = 0.36;
  const shirt = solid(look.shirt);
  const head: BoxColors = { top: look.hair, left: look.skin, right: shade(look.skin, 0.85) };
  const skin = solid(look.skin);

  if (pose === POSE.duck) {
    // In Deckung: hocken, Aktendeckel über dem Kopf
    p.box(x + 0.02, y + 0.02, 0.32, 0.24, 4, solid(look.legs));
    p.box(x, y, 0.36, 0.28, 7, shirt, 4);
    p.box(x + 0.06, y + 0.03, 0.24, 0.22, 5, head, 11);
    p.box(x - 0.02, y + 0.26, 0.06, 0.06, 5, skin, 12);
    p.box(x + 0.34, y - 0.02, 0.06, 0.06, 5, skin, 12);
    p.box(x - 0.08, y - 0.06, 0.52, 0.4, 1, FOLDER, 17);
    return;
  }

  p.box(x + 0.04, y + 0.05, 0.12, 0.2, 8, solid(look.legs));
  p.box(x + 0.2, y + 0.05, 0.12, 0.2, 8, solid(look.legs));
  if (look.long) p.box(x + 0.05, y + 0.01, 0.26, 0.08, 9, solid(look.hair), 13);
  p.box(x, y, 0.36, 0.28, 9, shirt, 8);
  // Arme als Kanten links und rechts, Hände in Hauttönen
  p.quad(x, y + 0.28, x + 0.06, y + 0.28, 9, 17, shade(look.shirt, 0.8));
  p.quad(x, y + 0.28, x + 0.06, y + 0.28, 8, 10, look.skin);
  const raised = pose === POSE.act && role !== 'coffee' && role !== 'camera';
  if (!raised) {
    p.quad(x + 0.36, y, x + 0.36, y + 0.06, 9, 17, shade(look.shirt, 0.6));
    p.quad(x + 0.36, y, x + 0.36, y + 0.06, 8, 10, shade(look.skin, 0.85));
  }
  p.box(x + 0.06, y + 0.03, 0.24, 0.22, 6, head, 17);
  p.box(x + 0.06, y + 0.03, 0.24, 0.12, 2, solid(look.hair), 23);
  if (look.long) p.quad(x + 0.3, y + 0.03, x + 0.3, y + 0.13, 15, 23, look.hair);

  if (raised) {
    // Arm hoch: zeigen, winken, stempeln, Karte anheften
    p.box(x + 0.34, y - 0.04, 0.07, 0.07, 9, shirt, 15);
    p.box(x + 0.34, y - 0.04, 0.07, 0.07, 2, skin, 24);
    if (role === 'clerk') p.box(x + 0.33, y - 0.05, 0.09, 0.09, 3, solid(PAL.stampRed), 26);
    if (role === 'moderatorin') p.quad(x + 0.32, y + 0.03, x + 0.48, y + 0.03, 23, 27, CARDS[0]);
  }
  if (role === 'coffee') {
    // Tasse „Ich bin nicht zuständig“, beim Schluck vor dem Gesicht
    const z = pose === POSE.act ? 18 : 10;
    p.box(x + 0.36, y + 0.04, 0.08, 0.08, 4, solid(PAL.paper), z);
    p.box(x + 0.36, y + 0.04, 0.08, 0.08, 0, solid(0x5a3a24), z + 4);
  }
  if (role === 'camera') {
    // Schulterkamera, Objektiv Richtung Greenscreen; Rotlicht beim Drehen
    p.box(x + 0.2, y - 0.22, 0.16, 0.42, 6, { ...solid(0x1e1e1e), edge: 0x3a3a3a }, 19);
    p.box(x + 0.22, y - 0.3, 0.12, 0.08, 4, solid(0x3a5a8a), 20);
    if (pose === POSE.act) p.box(x + 0.24, y + 0.1, 0.06, 0.06, 1, solid(PAL.scandal), 25);
  }
}

export function figureKey(role: FigureRole): string {
  return `amb-fig-${role}`;
}

export function figureOrigin(): { x: number; y: number } {
  const g = geometry(1, 1, FIGURE_H);
  return { x: g.ax / g.width, y: g.ay / g.height };
}

/* ------------------------------------------------------- Flugteile, Staub */

/** Teile, die bei Ausgabe-Ereignissen fliegen (Bildnamen im Atlas `amb-items`). */
export type ItemFrame =
  | 'folder'
  | 'ticket'
  | 'cert'
  | 'badge'
  | 'report'
  | 'note'
  | 'pen'
  | `brochure${0 | 1 | 2}`
  | `card${0 | 1 | 2 | 3 | 4}`
  | `postit${0 | 1 | 2 | 3}`;

type Sprite = (p: Painter) => void;

const ITEMS: readonly (readonly [ItemFrame, number, number, Sprite])[] = [
  [
    'folder',
    6,
    4,
    (p) => {
      // Vorgang: gelber Aktendeckel mit Reiter
      p.rect(0, 1, 6, 3, PAL.files);
      p.rect(0, 0, 2, 1, PAL.files);
      p.rect(0, 3, 6, 1, shade(PAL.files, 0.7));
      p.rect(2, 2, 3, 1, PAL.paper);
    },
  ],
  [
    'ticket',
    6,
    3,
    (p) => {
      p.rect(0, 0, 6, 3, PAL.paper);
      p.rect(0, 1, 6, 1, PAL.stampRed);
      p.rect(4, 0, 1, 3, PAL.paperLine);
    },
  ],
  [
    'cert',
    5,
    4,
    (p) => {
      // Teilnahmebescheinigung mit Siegel
      p.rect(0, 0, 5, 4, PAL.paper);
      p.rect(1, 1, 3, 1, PAL.paperLine);
      p.rect(3, 2, 2, 2, PAL.stampRed);
    },
  ],
  [
    'badge',
    4,
    3,
    (p) => {
      p.rect(0, 0, 4, 3, PAL.paper);
      p.rect(0, 0, 4, 1, PAL.inkBlue);
      p.rect(1, 2, 2, 1, PAL.paperLine);
    },
  ],
  [
    'report',
    8,
    5,
    (p) => {
      // Ein weiteres Gutachten, 400 Seiten, gebunden
      p.rect(0, 0, 8, 2, PAL.folderGreen);
      p.rect(0, 2, 8, 2, PAL.paper);
      p.rect(0, 4, 8, 1, PAL.folderGreenDark);
      p.rect(1, 2, 6, 1, PAL.paperLine);
      p.rect(6, 0, 1, 2, PAL.stampRed);
    },
  ],
  [
    'note',
    7,
    4,
    (p) => {
      p.rect(0, 0, 7, 4, PAL.folderGreenDark);
      p.rect(1, 0, 5, 4, PAL.money);
      p.rect(2, 1, 3, 2, 0xd8e8b0);
      p.rect(3, 1, 1, 2, PAL.folderGreen);
    },
  ],
  [
    'pen',
    5,
    1,
    (p) => {
      p.rect(0, 0, 4, 1, PAL.inkBlue);
      p.rect(4, 0, 1, 1, PAL.paper);
    },
  ],
  ...GLOSS.map(
    (c, i) =>
      [
        `brochure${i as 0 | 1 | 2}`,
        4,
        5,
        (p: Painter) => {
          p.rect(0, 0, 4, 5, c);
          p.rect(0, 2, 4, 1, PAL.paper);
          p.rect(3, 0, 1, 5, shade(c, 0.7));
        },
      ] as const,
  ),
  ...CARDS.map(
    (c, i) =>
      [
        `card${i as 0 | 1 | 2 | 3 | 4}`,
        3,
        2,
        (p: Painter) => {
          p.rect(0, 0, 3, 2, c);
          p.rect(0, 1, 3, 1, shade(c, 0.8));
        },
      ] as const,
  ),
  ...POSTITS.map(
    (c, i) => [`postit${i as 0 | 1 | 2 | 3}`, 2, 2, (p: Painter) => p.rect(0, 0, 2, 2, c)] as const,
  ),
];

export function cardFrame(color: number): ItemFrame {
  const i = Math.max(0, CARDS.indexOf(color as (typeof CARDS)[number]));
  return `card${i as 0 | 1 | 2 | 3 | 4}`;
}
export function postitFrame(color: number): ItemFrame {
  const i = Math.max(0, POSTITS.indexOf(color as (typeof POSTITS)[number]));
  return `postit${i as 0 | 1 | 2 | 3}`;
}

export type PuffFrame = 'dust' | 'steam' | 'paper' | 'exhaust';

const PUFFS: readonly (readonly [PuffFrame, number])[] = [
  ['dust', 0x9a9284],
  ['steam', 0xe8e4dc],
  ['paper', PAL.paper],
  ['exhaust', 0x6a6662],
];

/* ------------------------------------------------------------- Erzeugen */

function canvasTexture(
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

function anim(
  scene: Phaser.Scene,
  key: string,
  texture: string,
  frames: readonly number[],
  rate: number,
  repeat: number,
): void {
  if (scene.anims.exists(key)) scene.anims.remove(key);
  scene.anims.create({
    key,
    frames: frames.map((frame) => ({ key: texture, frame })),
    frameRate: rate,
    repeat,
  });
}

/** Legt alle Texturen und Animationen der belebten Szene an. */
export function createAmbientTextures(scene: Phaser.Scene): void {
  for (const kind of Object.keys(OVERLAYS) as ObjectKind[]) {
    const art = OVERLAYS[kind]!;
    const g = geometry(art.w, art.d, art.h, art.pad);
    for (let v = 0; v < art.variants; v++) {
      const key = overlayKey(kind, v);
      const tex = canvasTexture(scene, key, g.width * art.frames, g.height);
      const ctx = tex.getContext();
      for (let f = 0; f < art.frames; f++) {
        art.paint(new Painter(ctx, g.ax + f * g.width, g.ay), v, f);
        tex.add(f, 0, f * g.width, 0, g.width, g.height);
      }
      tex.refresh();
      for (const def of OVERLAY_ANIMS[kind]?.(v) ?? []) {
        anim(scene, `${key}-${def.name}`, key, def.frames, def.rate, def.repeat);
      }
    }
  }

  const fg = geometry(1, 1, FIGURE_H);
  for (const role of Object.keys(LOOKS) as FigureRole[]) {
    const key = figureKey(role);
    const tex = canvasTexture(scene, key, fg.width * 3, fg.height);
    const ctx = tex.getContext();
    for (let f = 0; f < 3; f++) {
      paintFigure(new Painter(ctx, fg.ax + f * fg.width, fg.ay), role, f);
      tex.add(f, 0, f * fg.width, 0, fg.width, fg.height);
    }
    tex.refresh();
    anim(scene, `${key}-act`, key, [1, 1, 1, 1, 0], 4, 0);
  }

  // Atlas der Flugteile
  const itemsW = ITEMS.reduce((s, [, w]) => s + w + 1, 0);
  const items = canvasTexture(scene, 'amb-items', itemsW, 5);
  let ix = 0;
  const ictx = items.getContext();
  for (const [name, w, h, paint] of ITEMS) {
    // Painter.rect malt absolut: verschieben statt Ursprung
    ictx.save();
    ictx.translate(ix, 0);
    paint(new Painter(ictx, 0, 0));
    ictx.restore();
    items.add(name, 0, ix, 0, w, h);
    ix += w + 1;
  }
  items.refresh();

  const puffs = canvasTexture(scene, 'amb-puff', PUFFS.length * 2, 1);
  PUFFS.forEach(([name, color], i) => {
    new Painter(puffs.getContext(), 0, 0).rect(i * 2, 0, 1, 1, color);
    puffs.add(name, 0, i * 2, 0, 1, 1);
  });
  puffs.refresh();

  // Wollmaus unter verwaisten Schreibtischen: zwei Rollphasen
  const bunny = canvasTexture(scene, 'amb-bunny', 10, 3);
  const bp = new Painter(bunny.getContext(), 0, 0);
  for (let f = 0; f < 2; f++) {
    const ox = f * 5;
    bp.rect(ox + 1, 0, 2, 1, 0x8a847a);
    bp.rect(ox, 1, 4, 1, 0x8a847a);
    bp.rect(ox + 1, 2, 2, 1, 0x6a645c);
    bp.rect(ox + (f ? 2 : 1), 1, 1, 1, 0xb0aa9e);
    bunny.add(f, 0, ox, 0, 5, 3);
  }
  bunny.refresh();
  anim(scene, 'amb-bunny-roll', 'amb-bunny', [0, 1], 6, -1);

  // Filmklappe: offen, dann zu
  const clap = canvasTexture(scene, 'amb-clap', 18, 8);
  const cp = new Painter(clap.getContext(), 0, 0);
  for (let f = 0; f < 2; f++) {
    const ox = f * 9;
    cp.rect(ox, 3, 8, 5, 0x1e1e1e);
    cp.rect(ox + 1, 5, 6, 1, PAL.paper);
    for (let c = 0; c < 8; c++) {
      const top = f === 0 ? (c < 4 ? 1 : 0) : 2;
      cp.rect(ox + c, top, 1, 1, c % 2 ? PAL.paper : 0x1e1e1e);
    }
    clap.add(f, 0, ox, 0, 8, 8);
  }
  clap.refresh();
  anim(scene, 'amb-clap', 'amb-clap', [0, 0, 0, 1, 1, 1, 1], 9, 0);
}
