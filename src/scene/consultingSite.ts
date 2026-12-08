import type Phaser from 'phaser';
import { KOMET_TEAM } from '../content/consulting';
import { isRareFirm } from '../core/consulting';
import { firmOf } from '../core/consultingState';
import type { GameState } from '../core/state';
import { isoDepth, isoToScreen, TILE_H, TILE_W } from './iso';
import type { BuildingLayout, Room } from './layout';
import { projectRoom } from './consultingRoom';
import { labelScaleFor, PixelLabel } from './pixelLabel';
import { PAL, Painter, type BoxColors } from './pixels';

/*
 * Beratung in der Szene (GDD 14, Beratungsfirmen): Solange Beraterverträge laufen, zieht in den ersten
 * Leerstand ein gläserner „Projektraum“ mit Besprechungstisch, Flipchart „SYNERGIEN“ und je Vertrag einer
 * Berater:in im Anzug mit Laptop. Rein additiv: liest nur das fertige Layout, ändert es nicht. Eigene Klasse,
 * damit OfficeScene nur zwei Haken braucht.
 */

const PAD = 2;
const LABEL_DEPTH = 1_000_000 - 6;
/** Höchstens so viele Figuren der üblichen Häuser (mehr gibt es nicht). */
const MAX_FIGURES = 5;
/** Kennung der Komet-Figuren: `komet:<id>` (Namensschild und Flurfunk, nameTexts.ts und chatter.ts). */
export const KOMET_FIGURE_PREFIX = 'komet:';

interface Footprint {
  readonly w: number;
  readonly d: number;
  readonly h: number;
}

function size(f: Footprint): { width: number; height: number; ax: number; ay: number } {
  return {
    width: (f.w + f.d) * (TILE_W / 2) + PAD * 2,
    height: (f.w + f.d) * (TILE_H / 2) + f.h + PAD * 2,
    ax: f.d * (TILE_W / 2) + PAD,
    ay: f.h + PAD,
  };
}

function shade(color: number, f: number): number {
  const r = Math.min(255, Math.round(((color >> 16) & 0xff) * f));
  const g = Math.min(255, Math.round(((color >> 8) & 0xff) * f));
  const b = Math.min(255, Math.round((color & 0xff) * f));
  return (r << 16) | (g << 8) | b;
}

function solid(color: number): BoxColors {
  return { top: shade(color, 1.2), left: color, right: shade(color, 0.75) };
}

/** Glaskasten: 6 × 5 Kacheln, Wände 28 px hoch. */
const BOX = { w: 6, d: 5, h: 28 } as const;
const GLASS = 0x9fd4e8;
const FRAME = 0x5e6062;
/** Anzugfarben der Häuser (Reihenfolge wie in den Verträgen). */
const SUITS = [0x2a3448, 0x3a3a3a, 0x24408e, 0x4a3a5a, 0x2a4a36] as const;

const TEX = {
  glassBack: { w: BOX.w, d: BOX.d, h: BOX.h },
  glassFront: { w: BOX.w, d: BOX.d, h: BOX.h },
  table: { w: 3, d: 1.4, h: 10 },
  flip: { w: 1, d: 1, h: 30 },
  laptop: { w: 1, d: 1, h: 6 },
  suit0: { w: 1, d: 1, h: 26 },
  suit1: { w: 1, d: 1, h: 26 },
  suit2: { w: 1, d: 1, h: 26 },
  suit3: { w: 1, d: 1, h: 26 },
  suit4: { w: 1, d: 1, h: 26 },
  komet0: { w: 1, d: 1, h: 26 },
  komet1: { w: 1, d: 1, h: 26 },
  komet2: { w: 1, d: 1, h: 26 },
  komet3: { w: 1, d: 1, h: 26 },
  komet4: { w: 1, d: 1, h: 26 },
} as const satisfies Record<string, Footprint>;

type TexId = keyof typeof TEX;

const key = (id: TexId): string => `consulting-${id}`;

/** Glasscheibe mit Rahmen entlang einer Bodenlinie. */
function pane(p: Painter, x0: number, y0: number, x1: number, y1: number): void {
  p.ctx.globalAlpha = 0.32;
  p.quad(x0, y0, x1, y1, 1, BOX.h - 1, GLASS);
  p.ctx.globalAlpha = 0.55;
  // Milchglasstreifen in Augenhöhe („Diskretion“)
  p.quad(x0, y0, x1, y1, 12, 16, 0xe8f4f8);
  p.ctx.globalAlpha = 1;
  p.quad(x0, y0, x1, y1, BOX.h - 1, BOX.h, FRAME);
  p.quad(x0, y0, x1, y1, 0, 1, FRAME);
}

function post(p: Painter, x: number, y: number): void {
  p.box(x - 0.05, y - 0.05, 0.1, 0.1, BOX.h, solid(FRAME));
}

function paintSuit(p: Painter, suit: number): void {
  const dark = shade(suit, 0.7);
  // Beine, Sakko, Hemd mit Krawatte, Kopf, Haare
  p.box(0.35, 0.4, 0.12, 0.2, 9, solid(dark));
  p.box(0.53, 0.4, 0.12, 0.2, 9, solid(dark));
  p.box(0.3, 0.35, 0.4, 0.3, 9, solid(suit), 9);
  p.quad(0.45, 0.65, 0.55, 0.65, 12, 18, 0xf3ebd8);
  p.quad(0.48, 0.65, 0.52, 0.65, 12, 17, PAL.stampRed);
  p.box(0.38, 0.4, 0.24, 0.22, 6, { top: PAL.skin, left: PAL.skin, right: PAL.skinDark }, 18);
  p.box(0.38, 0.4, 0.24, 0.22, 2, solid(PAL.hair), 24);
}

/** Komet: Pullover statt Anzug, ohne Krawatte, dafür mit Kometen-Anstecker (Pullover, Haare). */
const KOMET_LOOKS: readonly (readonly [number, number])[] = [
  [0x2f7a44, 0x4a3a2a],
  [0x6b2a2a, 0xd9c49a],
  [0x24408e, 0x2b2420],
  [0x5e6062, 0x8a5a3a],
  [0x3f6b4f, 0xb8b8b8],
];

function paintKomet(p: Painter, look: readonly [number, number]): void {
  const [sweater, hair] = look;
  const jeans = 0x34466e;
  p.box(0.35, 0.4, 0.12, 0.2, 9, solid(jeans));
  p.box(0.53, 0.4, 0.12, 0.2, 9, solid(jeans));
  p.box(0.3, 0.35, 0.4, 0.3, 9, solid(sweater), 9);
  // Kometen-Anstecker: gelber Punkt mit Schweif
  p.quad(0.56, 0.65, 0.62, 0.65, 15, 17, 0xffcf3f);
  p.quad(0.5, 0.65, 0.56, 0.65, 16, 17, 0xf07a22);
  p.box(0.38, 0.4, 0.24, 0.22, 6, { top: PAL.skin, left: PAL.skin, right: PAL.skinDark }, 18);
  p.box(0.38, 0.4, 0.24, 0.22, 2, solid(hair), 24);
}

const PAINT: Readonly<Record<TexId, (p: Painter) => void>> = {
  glassBack(p) {
    p.box(0, 0, BOX.w, BOX.d, 0, solid(0x3a4048));
    pane(p, 0, 0, BOX.w, 0);
    pane(p, 0, 0, 0, BOX.d);
    for (let x = 0; x <= BOX.w; x += 2) post(p, x, 0);
    for (let y = 2; y <= BOX.d; y += 2) post(p, 0, y);
  },
  glassFront(p) {
    pane(p, 0, BOX.d, BOX.w, BOX.d);
    pane(p, BOX.w, 0, BOX.w, BOX.d);
    for (let x = 2; x <= BOX.w; x += 2) post(p, x, BOX.d);
    for (let y = 0; y < BOX.d; y += 2) post(p, BOX.w, y);
  },
  table(p) {
    for (const [x, y] of [
      [0.1, 0.1],
      [2.8, 0.1],
      [0.1, 1.2],
      [2.8, 1.2],
    ] as const) {
      p.box(x, y, 0.1, 0.1, 8, solid(FRAME));
    }
    p.box(0, 0, 3, 1.4, 2, { top: 0xe8e2d0, left: 0xcfc8b4, right: 0xa8a290, edge: 0xffffff }, 8);
  },
  flip(p) {
    // Dreibein, Papier mit Pfeil nach oben rechts
    p.box(0.2, 0.45, 0.08, 0.08, 18, solid(FRAME));
    p.box(0.75, 0.45, 0.08, 0.08, 18, solid(FRAME));
    p.quad(0.1, 0.55, 0.9, 0.55, 14, 30, 0xf3ebd8);
    p.quad(0.1, 0.55, 0.9, 0.55, 29, 30, FRAME);
    for (let i = 0; i < 5; i++) {
      const x = 0.2 + i * 0.13;
      p.quad(x, 0.56, x + 0.1, 0.56, 16 + i * 2, 18 + i * 2, PAL.stampRed);
    }
    p.quad(0.72, 0.56, 0.82, 0.56, 24, 27, PAL.stampRed);
    p.quad(0.2, 0.56, 0.8, 0.56, 15, 16, PAL.inkBlue);
  },
  laptop(p) {
    p.box(0.25, 0.3, 0.5, 0.35, 1, solid(0x5e6062));
    p.quad(0.25, 0.3, 0.75, 0.3, 1, 6, 0x2a2827);
    p.quad(0.3, 0.3, 0.7, 0.3, 2, 5, PAL.termGreen);
  },
  suit0: (p) => paintSuit(p, SUITS[0]),
  suit1: (p) => paintSuit(p, SUITS[1]),
  suit2: (p) => paintSuit(p, SUITS[2]),
  suit3: (p) => paintSuit(p, SUITS[3]),
  suit4: (p) => paintSuit(p, SUITS[4]),
  komet0: (p) => paintKomet(p, KOMET_LOOKS[0]!),
  komet1: (p) => paintKomet(p, KOMET_LOOKS[1]!),
  komet2: (p) => paintKomet(p, KOMET_LOOKS[2]!),
  komet3: (p) => paintKomet(p, KOMET_LOOKS[3]!),
  komet4: (p) => paintKomet(p, KOMET_LOOKS[4]!),
};

const SUIT_IDS = ['suit0', 'suit1', 'suit2', 'suit3', 'suit4'] as const;
const KOMET_IDS = ['komet0', 'komet1', 'komet2', 'komet3', 'komet4'] as const;

/** Plätze der Figuren relativ zur hinteren Ecke des Glaskastens: hinter und vor dem Tisch. */
const SEATS: readonly (readonly [number, number])[] = [
  [1.6, 1.2],
  [2.8, 1.2],
  [4.0, 1.2],
  [2.0, 3.6],
  [3.4, 3.6],
];

/** Plätze des Komet-Teams: an den Stirnseiten des Tisches und vorne rechts (stehen, arbeiten). */
const KOMET_SEATS: readonly (readonly [number, number])[] = [
  [0.4, 2.0],
  [0.4, 3.1],
  [4.6, 2.2],
  [4.6, 3.3],
  [4.6, 4.2],
];

export { projectRoom } from './consultingRoom';

export class ConsultingSite {
  private objects: Phaser.GameObjects.GameObject[] = [];
  private texts: PixelLabel[] = [];
  /** Berater:innen im Glaskasten mit Kachelposition (Sprechblasen, speechBubbles.ts). */
  figures: {
    readonly id: string;
    readonly x: number;
    readonly y: number;
    readonly image: Phaser.GameObjects.Image;
  }[] = [];
  private renderKey = '';
  private labelScale = 0;
  /** Wird für jede neue Komet-Figur aufgerufen (Namensschild beim Antippen, nameplates.ts). */
  onKometFigure: ((id: string, image: Phaser.GameObjects.Image) => void) | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly reducedMotion = false,
  ) {}

  /** Texturen anlegen (einmal in create()). */
  create(): void {
    for (const id of Object.keys(TEX) as TexId[]) {
      const f = TEX[id];
      const s = size(f);
      const k = key(id);
      if (this.scene.textures.exists(k)) this.scene.textures.remove(k);
      const tex = this.scene.textures.createCanvas(k, s.width, s.height);
      if (!tex) continue;
      PAINT[id](new Painter(tex.getContext(), s.ax, s.ay));
      tex.refresh();
    }
  }

  /** Jedes Bild: bei geänderten Verträgen oder Grundriss neu aufbauen. */
  update(state: GameState, layout: BuildingLayout | null): void {
    const room = layout ? projectRoom(layout) : null;
    const list = state.consulting.engagements;
    const komet = list.some((e) => isRareFirm(e.firm));
    const firms = list
      .filter((e) => !isRareFirm(e.firm))
      .slice(0, MAX_FIGURES)
      .map((e) => firmOf(e).short);
    const any = firms.length > 0 || komet;
    const rk = room && any ? `${room.id}|${firms.join(',')}|${komet}` : '';
    if (rk !== this.renderKey) {
      this.renderKey = rk;
      this.clear();
      if (room && any) this.build(room, firms, komet);
    }
    this.syncLabelScale();
  }

  private clear(): void {
    this.scene.tweens.killTweensOf(this.objects);
    for (const o of this.objects) o.destroy();
    this.objects = [];
    for (const t of this.texts) t.destroy();
    this.texts = [];
    this.figures = [];
    this.labelScale = 0;
  }

  private image(id: TexId, x: number, y: number, depth: number, z = 0): Phaser.GameObjects.Image {
    const s = size(TEX[id]);
    const pos = isoToScreen(x, y, z);
    const img = this.scene.add
      .image(pos.x, pos.y, key(id))
      .setOrigin(s.ax / s.width, s.ay / s.height)
      .setDepth(depth);
    this.objects.push(img);
    return img;
  }

  private label(text: string, color: number, background: number): PixelLabel {
    const t = new PixelLabel(this.scene, 0, 0, text, { color, background })
      .setOrigin(0.5, 1)
      .setDepth(LABEL_DEPTH);
    this.texts.push(t);
    return t;
  }

  private build(room: Room, firms: readonly string[], komet: boolean): void {
    const bx = room.x + 1;
    const by = room.y + 1.5;
    this.image('glassBack', bx, by, isoDepth(bx, by, 1));
    this.image('flip', bx + 4.9, by + 0.3, isoDepth(bx + 5.4, by + 0.8));
    // Hintere Reihe vor dem Tisch zeichnen, vordere danach.
    const tx = bx + 1.4;
    const ty = by + 2;
    this.image('table', tx, ty, isoDepth(tx + 1.5, ty + 0.7));
    firms.forEach((_, i) => {
      const seat = SEATS[i];
      if (!seat) return;
      const x = bx + seat[0];
      const y = by + seat[1];
      const suit = SUIT_IDS[i] ?? 'suit0';
      const fig = this.image(suit, x, y, isoDepth(x + 0.5, y + 0.5));
      this.figures.push({ id: `berater:${firms[i]}:${i}`, x: x + 0.5, y: y + 0.5, image: fig });
      // Laptop auf dem Tisch vor der Figur (vorne: hinter der Figur, also Richtung Tisch).
      const ly = i < 3 ? ty + 0.1 : ty + 0.7;
      this.image('laptop', x, ly, isoDepth(tx + 1.5, ty + 0.8), 10);
      if (!this.reducedMotion) {
        this.scene.tweens.add({
          targets: fig,
          y: fig.y - 1,
          duration: 520 + i * 90,
          yoyo: true,
          repeat: -1,
          ease: 'Stepped',
        });
      }
    });
    if (komet) this.buildKomet(bx, by);
    this.image('glassFront', bx, by, isoDepth(bx + BOX.w, by + BOX.d, 2));

    // Arbeitet nur Komet im Raum, steht auf dem Flipchart ein Zeitplan, der eingehalten wird.
    const flipText = firms.length === 0 ? 'ZEITPLAN: OK' : 'SYNERGIEN';
    const flip = this.label(flipText, 0xb8322a, 0xf3ebd8);
    const fp = isoToScreen(bx + 5.4, by + 0.85, 32);
    flip.setPosition(fp.x, fp.y);
    const names = komet ? [...firms, 'KOMET'] : firms;
    const sign = this.label(`PROJEKTRAUM · ${names.join(' · ')}`, 0xf3ebd8, 0x2a3448);
    const sp = isoToScreen(bx + BOX.w / 2, by + BOX.d, 1);
    sign.setOrigin(0.5, 0).setPosition(sp.x, sp.y);
  }

  /** Das Komet-Team: fünf feste Figuren mit Namensschild (Easter Egg, GDD 14). */
  private buildKomet(bx: number, by: number): void {
    KOMET_TEAM.forEach((member, i) => {
      const seat = KOMET_SEATS[i];
      const tex = KOMET_IDS[i];
      if (!seat || !tex) return;
      const x = bx + seat[0];
      const y = by + seat[1];
      const fig = this.image(tex, x, y, isoDepth(x + 0.5, y + 0.5));
      const id = `${KOMET_FIGURE_PREFIX}${member.id}`;
      this.figures.push({ id, x: x + 0.5, y: y + 0.5, image: fig });
      this.onKometFigure?.(id, fig);
      if (!this.reducedMotion) {
        // Komet arbeitet sichtbar: kurzes, gleichmäßiges Nicken statt Wippen.
        this.scene.tweens.add({
          targets: fig,
          y: fig.y - 1,
          duration: 400 + i * 70,
          yoyo: true,
          repeat: -1,
          ease: 'Stepped',
        });
      }
    });
  }

  /** Schilder wie die Türschilder der Szene: feste, ganzzahlige Bildschirmgröße (pixelLabel.ts). */
  private syncLabelScale(): void {
    const scale = labelScaleFor(this.scene.cameras.main.zoom);
    if (scale === this.labelScale) return;
    this.labelScale = scale;
    for (const t of this.texts) t.setScale(scale);
  }
}
