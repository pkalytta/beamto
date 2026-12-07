import type Phaser from 'phaser';
import type { GameState } from '../core/state';
import { isoDepth, isoToScreen, TILE_H, TILE_W } from './iso';
import { ROOM_PITCH, type BuildingLayout, type TileRect } from './layout';
import { artKey, artOrigin } from './textures';
import { labelScaleFor, PixelLabel } from './pixelLabel';
import { PAL, Painter, seeded, type BoxColors } from './pixels';
import {
  projectSiteLayout,
  siteKey,
  siteSummary,
  withProjectGrounds,
  type ProjectSiteLayout,
  type SiteSummary,
} from './projectLayout';

/*
 * Projekte in der Szene (GDD 4.3, 4.3a): Racks mit blinkenden LEDs und Schild je IT-Projekt („PILOT“ im
 * Pilotbetrieb), der Keller mit gestapelten Altsystemen und ab Rang 2 Baustellen mit Bauzaun, Kran und
 * wachsendem Rohbau. Eigene Klasse, damit OfficeScene nur ein paar Haken braucht.
 *
 * Bewegung: Der Kranhaken fährt auf und ab, die Mischmaschine rüttelt und staubt, im Keller flackern die
 * Bildschirme der Altsysteme. Nur, was im Bild ist (wie in ambient.ts), und nicht bei „Bewegung reduzieren“.
 */

const PAD = 2;
const LABEL_DEPTH = 1_000_000 - 6;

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

const CONCRETE = solid(0x8a8580);
const YELLOW = solid(0xe0b020);
const KELLER_RIM = solid(0x6a6660);

/** Texturen: Schlüssel und Footprint. */
const TEX = {
  keller: { w: 7, d: 4, h: 6 },
  legacy0: { w: 1, d: 1, h: 12 },
  legacy1: { w: 1, d: 1, h: 12 },
  legacy2: { w: 1, d: 1, h: 12 },
  fenceBack: { w: ROOM_PITCH, d: ROOM_PITCH, h: 12 },
  fenceFront: { w: ROOM_PITCH, d: ROOM_PITCH, h: 12 },
  crane: { w: 7, d: 1, h: 96 },
  hook: { w: 1, d: 1, h: 6 },
  rope: { w: 1, d: 1, h: 2 },
  mixer: { w: 1, d: 1, h: 16 },
  legacy0dim: { w: 1, d: 1, h: 12 },
  legacy1dim: { w: 1, d: 1, h: 12 },
  rohbau0: { w: 5, d: 5, h: 64 },
  rohbau1: { w: 5, d: 5, h: 64 },
  rohbau2: { w: 5, d: 5, h: 64 },
  rohbau3: { w: 5, d: 5, h: 64 },
} as const satisfies Record<string, Footprint>;

type TexId = keyof typeof TEX;

const key = (id: TexId): string => `project-${id}`;

/** Bauzaun: rot-weiße Baken mit Füßen entlang einer Kante. */
function fenceX(p: Painter, x0: number, x1: number, y: number): void {
  for (let x = x0; x < x1; x += 1) {
    p.box(x + 0.05, y - 0.05, 0.9, 0.1, 0, solid(0x3a3a3a));
    p.quad(x + 0.05, y, x + 0.95, y, 2, 10, Math.floor(x) % 2 === 0 ? 0xc83a2a : 0xe8e2d0);
    p.quad(x + 0.05, y, x + 0.95, y, 5, 6, 0x3a3a3a);
  }
}

function fenceY(p: Painter, y0: number, y1: number, x: number): void {
  for (let y = y0; y < y1; y += 1) {
    p.box(x - 0.05, y + 0.05, 0.1, 0.9, 0, solid(0x3a3a3a));
    p.quad(x, y + 0.05, x, y + 0.95, 2, 10, Math.floor(y) % 2 === 0 ? 0xc83a2a : 0xe8e2d0);
    p.quad(x, y + 0.05, x, y + 0.95, 5, 6, 0x3a3a3a);
  }
}

const PAINT: Readonly<Record<TexId, (p: Painter) => void>> = {
  keller(p) {
    // Grube: dunkler Boden, niedrige Betonkante, Kellertreppe hinten links.
    p.box(0, 0, 7, 4, 0, solid(0x1a1614));
    p.box(0, 0, 7, 0.25, 6, KELLER_RIM);
    p.box(0, 0.25, 0.25, 3.75, 6, KELLER_RIM);
    for (let i = 0; i < 4; i++) p.box(0.3 + i * 0.3, 0.3, 0.3, 0.8, 5 - i, solid(0x5a5650));
    p.box(6.75, 0.25, 0.25, 3.75, 2, KELLER_RIM);
    p.box(0.25, 3.75, 6.5, 0.25, 2, KELLER_RIM);
  },
  // Beige Tower mit Diskettenlaufwerk
  legacy0(p) {
    p.box(0.15, 0.2, 0.7, 0.6, 10, {
      top: 0xe8dcc0,
      left: 0xcfc2a2,
      right: 0xa89a7a,
      edge: 0xf3ebd8,
    });
    p.quad(0.25, 0.8, 0.6, 0.8, 6, 7, PAL.ink);
    p.quad(0.7, 0.8, 0.75, 0.8, 3, 4, PAL.termGreen);
  },
  // Röhrenmonitor mit grüner Schrift
  legacy1(p) {
    p.box(0.1, 0.1, 0.8, 0.8, 10, { top: 0xd8ccb0, left: 0xbfb292, right: 0x988a6a });
    p.quad(0.2, 0.9, 0.8, 0.9, 3, 8, 0x0e140f);
    p.quad(0.25, 0.9, 0.55, 0.9, 6, 7, PAL.termGreen);
    p.quad(0.25, 0.9, 0.45, 0.9, 4, 5, PAL.termGreen);
  },
  // Bandlaufwerk mit zwei Spulen
  legacy2(p) {
    p.box(0.1, 0.25, 0.8, 0.5, 10, { top: 0x9aa0a6, left: 0x7d838a, right: 0x5e6268 });
    p.quad(0.2, 0.75, 0.4, 0.75, 4, 8, PAL.ink);
    p.quad(0.55, 0.75, 0.75, 0.75, 4, 8, PAL.ink);
  },
  fenceBack(p) {
    fenceX(p, 0, ROOM_PITCH, 0.1);
    fenceY(p, 0, ROOM_PITCH, 0.1);
  },
  fenceFront(p) {
    fenceX(p, 0, ROOM_PITCH, ROOM_PITCH - 0.1);
    fenceY(p, 0, ROOM_PITCH, ROOM_PITCH - 0.1);
  },
  crane(p) {
    // Turm aus Gitter, Ausleger entlang x, Gegengewicht, Haken.
    for (let z = 0; z < 84; z += 6) {
      p.box(0.3, 0.3, 0.4, 0.4, 6, YELLOW, z);
      p.box(0.38, 0.38, 0.24, 0.24, 0, solid(0x3a3a3a), z + 6);
    }
    p.box(0.1, 0.3, 6.8, 0.4, 3, YELLOW, 84);
    p.box(0.1, 0.3, 0.9, 0.4, 6, solid(0x5a5650), 80);
    p.box(0.3, 0.3, 0.5, 0.4, 5, solid(0x2a4a6a), 87);
    // Laufkatze; Seil und Haken sind eigene Bilder und fahren auf und ab
    p.box(5.4, 0.35, 0.2, 0.3, 2, solid(0x3a3a3a), 82);
  },
  hook(p) {
    // um die Kachelecke zentriert: Der Ursprung sitzt am Seilende
    p.box(-0.15, -0.15, 0.3, 0.3, 3, solid(0x3a3a3a), 0);
    p.box(-0.05, -0.05, 0.1, 0.1, 3, YELLOW, 3);
  },
  rope(p) {
    // Ein Stück Seil an der Kachelecke, wird senkrecht gestreckt
    p.quad(0, 0, 0.05, 0, 0, 2, 0x3a3a3a);
  },
  mixer(p) {
    // Betonmischer auf Rädern, Trommel schräg
    p.box(0.2, 0.25, 0.6, 0.5, 3, solid(0x3a3a3a), 0);
    p.box(0.25, 0.3, 0.5, 0.4, 9, { ...solid(0xd84a2a), edge: 0xf06a4a }, 3);
    p.box(0.35, 0.38, 0.3, 0.24, 3, solid(0x5a5650), 12);
    p.quad(0.25, 0.7, 0.75, 0.7, 6, 7, PAL.paper);
  },
  legacy0dim(p) {
    PAINT.legacy0(p);
    p.quad(0.7, 0.8, 0.75, 0.8, 3, 4, 0x1e3a24);
  },
  legacy1dim(p) {
    PAINT.legacy1(p);
    p.quad(0.2, 0.9, 0.8, 0.9, 3, 8, 0x0e140f);
    p.quad(0.25, 0.9, 0.35, 0.9, 6, 7, PAL.termGreen);
  },
  rohbau0: (p) => paintRohbau(p, 0),
  rohbau1: (p) => paintRohbau(p, 1),
  rohbau2: (p) => paintRohbau(p, 2),
  rohbau3: (p) => paintRohbau(p, 3),
};

/** Rohbau nach Bauabschnitt: Betongeschosse, oben Gerüst und Bewehrungseisen. */
function paintRohbau(p: Painter, section: number): void {
  const floors = section + 1;
  p.box(0, 0, 5, 5, 2, solid(0x6a6660));
  for (let f = 0; f < floors; f++) {
    const z = 2 + f * 14;
    p.box(0.3, 0.3, 4.4, 4.4, 12, CONCRETE, z);
    p.box(0.2, 0.2, 4.6, 4.6, 2, solid(0x9a958f), z + 12);
    // Fensteröffnungen
    for (const x of [0.8, 2.1, 3.4]) p.quad(x, 4.7, x + 0.7, 4.7, z + 4, z + 9, 0x2b2420);
    for (const y of [0.8, 2.1, 3.4]) p.quad(4.7, y, 4.7, y + 0.7, z + 4, z + 9, 0x2b2420);
  }
  const top = 2 + floors * 14;
  const rand = seeded(17 + section);
  for (let i = 0; i < 6; i++) {
    const x = 0.5 + rand() * 4;
    p.quad(x, 4.6, x + 0.05, 4.6, top, top + 6, 0x7a2a10);
  }
  // Gerüst an der Vorderseite
  for (let z = 4; z < top; z += 7) p.quad(0, 4.9, 5, 4.9, z, z + 1, 0xb8915a);
  for (const x of [0.1, 2.5, 4.9]) p.quad(x, 4.9, x + 0.08, 4.9, 2, top, 0x8a8580);
}

interface Spot {
  readonly x: number;
  readonly y: number;
}

/** Länge des Kranseils in Pixeln: zwischen ganz oben und knapp über dem Rohbau. */
const ROPE_MIN = 10;
const ROPE_MAX = 44;
/** Jib-Höhe der Laufkatze (wie in der Kran-Kunst). */
const JIB_Z = 82;
/** Ein Hub (auf und ab) dauert so lange (ms). */
const HOOK_CYCLE = 7000;
const CULL_MARGIN = 64;

interface Crane {
  readonly at: Spot;
  readonly rope: Phaser.GameObjects.Image;
  readonly hook: Phaser.GameObjects.Image;
  readonly phase: number;
  length: number;
}

interface Mixer {
  readonly img: Phaser.GameObjects.Image;
  readonly home: { x: number; y: number };
  next: number;
}

interface Screen {
  readonly img: Phaser.GameObjects.Image;
  readonly on: string;
  readonly off: string;
  readonly home: { x: number; y: number };
}

function label(scene: Phaser.Scene, text: string, color: number, background: number): PixelLabel {
  return new PixelLabel(scene, 0, 0, text, { color, background })
    .setOrigin(0.5, 1)
    .setDepth(LABEL_DEPTH);
}

export class ProjectSite {
  private base: BuildingLayout | null = null;
  private site: ProjectSiteLayout | null = null;
  private renderKey = '';
  private objects: Phaser.GameObjects.GameObject[] = [];
  private readonly texts = new Map<string, PixelLabel>();
  private labelScale = 0;
  /** Racks der IT-Projekte (Kachelecke, Störung), für die Scheine im Lüftungsschlitz (ambient.ts). */
  racks: readonly { readonly x: number; readonly y: number; readonly halted: boolean }[] = [];
  private cranes: Crane[] = [];
  private mixers: Mixer[] = [];
  private screens: Screen[] = [];
  private clock = 0;
  private flickerIn = 0;
  private dust: Phaser.GameObjects.Particles.ParticleEmitter | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly reduced = false,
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

  /** Teil des Layout-Schlüssels der Szene: ändert sich, wenn Flächen dazukommen oder wegfallen. */
  key(state: GameState): string {
    return siteKey(siteSummary(state));
  }

  /** Projektflächen in den Bebauungsplan einfügen und für die Darstellung merken. */
  attach(layout: BuildingLayout, state: GameState): BuildingLayout {
    this.base = layout;
    this.site = projectSiteLayout(layout, siteSummary(state));
    this.renderKey = '';
    return withProjectGrounds(layout, this.site);
  }

  /** Jedes Bild: Objekte bei Strukturänderungen neu aufbauen, sonst nur Schilder, Tönung und Bewegung. */
  update(state: GameState, delta = 0): void {
    if (!this.base || !this.site) return;
    const summary = siteSummary(state);
    const rk = renderKey(summary);
    if (rk !== this.renderKey) {
      this.renderKey = rk;
      this.site = projectSiteLayout(this.base, summary);
      this.rebuild(this.site, summary);
    }
    this.syncTexts(this.site, summary);
    this.syncLabelScale();
    if (!this.reduced && delta > 0) this.animate(delta, summary);
  }

  /** Kachelposition eines laufenden Projekts (Rack bzw. Mitte der Baustelle), für Sprechblasen in der Nähe. */
  anchorOf(uid: number): { x: number; y: number } | null {
    const site = this.site;
    if (!site) return null;
    const rack = site.racks.find((r) => r.uid === uid);
    if (rack) return { x: rack.x + 0.5, y: rack.y + 0.5 };
    const bau = site.bau.find((b) => b.uid === uid);
    if (bau) return { x: bau.rect.x + bau.rect.w / 2, y: bau.rect.y + bau.rect.d / 2 };
    return site.itArea
      ? { x: site.itArea.x + site.itArea.w / 2, y: site.itArea.y + site.itArea.d / 2 }
      : null;
  }

  /** Kranhaken, Mischmaschine und Keller-Bildschirme; was außerhalb der Kamera liegt, ruht. */
  private animate(delta: number, summary: SiteSummary): void {
    this.clock += delta;
    const view = this.scene.cameras.main.worldView;
    const visible = (x: number, y: number): boolean =>
      x > view.x - CULL_MARGIN &&
      x < view.right + CULL_MARGIN &&
      y > view.y - CULL_MARGIN * 2 &&
      y < view.bottom + CULL_MARGIN;

    this.cranes.forEach((c, i) => {
      if (summary.bau[i]?.halted || !visible(c.hook.x, c.hook.y)) return;
      const t = ((this.clock / HOOK_CYCLE + c.phase) % 1) * Math.PI * 2;
      const length = Math.round(ROPE_MIN + ((ROPE_MAX - ROPE_MIN) * (1 - Math.cos(t))) / 2);
      if (length === c.length) return;
      c.length = length;
      this.placeHook(c);
    });

    this.mixers.forEach((m, i) => {
      if (summary.bau[i]?.halted || !visible(m.home.x, m.home.y)) {
        m.img.setPosition(m.home.x, m.home.y);
        return;
      }
      // Rütteln im Takt der Trommel
      const shake = Math.floor(this.clock / 120) % 2;
      m.img.setPosition(m.home.x + shake, m.home.y);
      m.next -= delta;
      if (m.next > 0) return;
      m.next = 900 + Math.random() * 900;
      this.emitDust(m.home.x + 2, m.home.y - 10);
    });

    this.flickerIn -= delta;
    if (this.flickerIn > 0 || this.screens.length === 0) return;
    this.flickerIn = 140;
    // Ein paar Bildschirme im Keller flackern: Röhrenmonitore aus dem letzten Jahrtausend
    for (const sc of this.screens) {
      if (!visible(sc.home.x, sc.home.y)) continue;
      const on = sc.img.texture.key === sc.on;
      if (on ? Math.random() < 0.08 : Math.random() < 0.5) sc.img.setTexture(on ? sc.off : sc.on);
    }
  }

  private placeHook(c: Crane): void {
    const top = isoToScreen(c.at.x, c.at.y, JIB_Z);
    c.rope.setPosition(top.x, top.y).setScale(1, c.length / 2);
    c.hook.setPosition(top.x, top.y + c.length);
  }

  private emitDust(x: number, y: number): void {
    if (!this.scene.textures.exists('amb-puff')) return;
    this.dust ??= this.scene.add
      .particles(0, 0, 'amb-puff', {
        emitting: false,
        frame: 'dust',
        lifespan: { min: 350, max: 650 },
        speedX: { min: -12, max: 12 },
        speedY: { min: -10, max: -3 },
        alpha: { start: 0.9, end: 0 },
        maxParticles: 60,
      })
      .setDepth(LABEL_DEPTH - 1);
    this.dust.emitParticleAt(Math.round(x), Math.round(y), 3);
  }

  private clear(): void {
    for (const o of this.objects) o.destroy();
    this.objects = [];
    this.cranes = [];
    this.mixers = [];
    this.screens = [];
    for (const t of this.texts.values()) t.destroy();
    this.texts.clear();
    this.labelScale = 0;
  }

  private image(id: TexId, at: Spot, depth: number, z = 0): Phaser.GameObjects.Image {
    const s = size(TEX[id]);
    const pos = isoToScreen(at.x, at.y, z);
    const img = this.scene.add
      .image(pos.x, pos.y, key(id))
      .setOrigin(s.ax / s.width, s.ay / s.height)
      .setDepth(depth);
    this.objects.push(img);
    return img;
  }

  private rebuild(site: ProjectSiteLayout, summary: SiteSummary): void {
    this.clear();
    const scene = this.scene;
    this.racks = site.racks.flatMap((spot, i) => {
      const p = summary.it[i];
      return p ? [{ x: spot.x, y: spot.y, halted: p.halted }] : [];
    });

    site.racks.forEach((spot, i) => {
      const p = summary.it[i];
      if (!p) return;
      const pos = isoToScreen(spot.x, spot.y);
      const origin = artOrigin('rack');
      const rack = scene.add
        .sprite(pos.x, pos.y, artKey('rack', 0, p.halted), 0)
        .setOrigin(origin.x, origin.y)
        .setDepth(isoDepth(spot.x + 0.5, spot.y + 0.5));
      if (!p.halted) rack.anims.play({ key: 'rack-blink', startFrame: i % 2 });
      this.objects.push(rack);
      // Schild nur im Pilotbetrieb („PILOT“) und bei Störung, sonst wird es auf kleinem Zoom zu eng.
      if (!p.pilot && !p.halted) return;
      const sign = p.halted
        ? label(scene, p.sign, 0xf3ebd8, 0xd7263d)
        : label(scene, p.sign, 0xffcf3f, 0xb8322a);
      const at = isoToScreen(spot.x + 0.5, spot.y + 0.5, 36);
      sign.setPosition(at.x, at.y);
      this.texts.set(`rack-${p.uid}`, sign);
    });

    if (site.keller) {
      const k = site.keller;
      this.image('keller', k, isoDepth(k.x, k.y, 1));
      site.stack.forEach((spot, i) => {
        const l = summary.legacy[i];
        const variant =
          (['legacy0', 'legacy1', 'legacy2'] as const)[(l?.uid ?? i) % 3] ?? 'legacy0';
        const img = this.image(
          variant,
          spot,
          isoDepth(spot.x + 0.5, spot.y + 0.5, 2 + spot.z),
          spot.z,
        );
        if (l?.orphaned || l?.halted) img.setTint(l.halted ? 0xff7a6a : 0x9a9a9a);
        else if (variant !== 'legacy2' && i % 2 === 0) {
          const on = key(variant);
          const pos = isoToScreen(spot.x, spot.y, spot.z);
          this.screens.push({
            img,
            on,
            off: key(variant === 'legacy0' ? 'legacy0dim' : 'legacy1dim'),
            home: { x: pos.x, y: pos.y },
          });
        }
      });
      const plate = label(scene, '', 0xf3ebd8, 0x2b2420);
      const at = isoToScreen(k.x + k.w + 0.3, k.y + k.d / 2, 4);
      plate.setOrigin(0, 0.5).setPosition(at.x, at.y);
      this.texts.set('keller', plate);
    }

    site.bau.forEach((spot, i) => {
      const b = summary.bau[i];
      if (!b) return;
      const r: TileRect = spot.rect;
      this.image('fenceBack', r, isoDepth(r.x, r.y, 1));
      const rohbau =
        (['rohbau0', 'rohbau1', 'rohbau2', 'rohbau3'] as const)[b.section] ?? 'rohbau0';
      const body = this.image(rohbau, { x: r.x + 2, y: r.y + 2 }, isoDepth(r.x + 4.5, r.y + 4.5));
      if (b.halted) body.setTint(0x9a9a9a);
      // Kran an der linken Ecke: Turm neben dem Rohbau, Ausleger darüber.
      const craneAt = { x: r.x + 0.2, y: r.y + 7.2 };
      this.image('crane', craneAt, isoDepth(r.x + 1, r.y + 8));
      // Seil und Haken unter der Laufkatze (Kunst-Koordinaten 5.5 / 0.5 im Kran)
      const hookAt = { x: craneAt.x + 5.5, y: craneAt.y + 0.5 };
      const depth = isoDepth(r.x + 6, r.y + 8);
      const rope = this.scene.add
        .image(0, 0, key('rope'))
        .setOrigin(
          size(TEX.rope).ax / size(TEX.rope).width,
          (size(TEX.rope).ay - 2) / size(TEX.rope).height,
        )
        .setDepth(depth);
      const hookSize = size(TEX.hook);
      const hook = this.scene.add
        .image(0, 0, key('hook'))
        .setOrigin(hookSize.ax / hookSize.width, (hookSize.ay - 6) / hookSize.height)
        .setDepth(depth + 0.1);
      this.objects.push(rope, hook);
      const crane: Crane = { at: hookAt, rope, hook, phase: (b.uid % 7) / 7, length: 30 };
      this.placeHook(crane);
      this.cranes.push(crane);
      const mixerAt = { x: r.x + 7.4, y: r.y + 1.2 };
      const mixer = this.image('mixer', mixerAt, isoDepth(mixerAt.x + 0.5, mixerAt.y + 0.5));
      if (b.halted) mixer.setTint(0x9a9a9a);
      this.mixers.push({ img: mixer, home: { x: mixer.x, y: mixer.y }, next: Math.random() * 900 });
      this.image('fenceFront', r, isoDepth(r.x + r.w, r.y + r.d, 1));
      const plate = label(scene, '', 0x2b2420, 0xffcf3f);
      // Schild vorne mittig unter dem Bauzaun.
      const at = isoToScreen(r.x + r.w / 2, r.y + r.d, 2);
      plate.setOrigin(0.5, 0).setPosition(at.x, at.y);
      this.texts.set(`bau-${b.uid}`, plate);
    });
  }

  private syncTexts(site: ProjectSiteLayout, summary: SiteSummary): void {
    const keller = this.texts.get('keller');
    if (keller) {
      const n = summary.legacy.length;
      const text = n === 0 ? 'KELLER (leer)' : `KELLER · ${n} Altsystem${n === 1 ? '' : 'e'}`;
      if (keller.text !== text) keller.setText(text);
    }
    site.bau.forEach((_, i) => {
      const b = summary.bau[i];
      if (!b) return;
      const plate = this.texts.get(`bau-${b.uid}`);
      const text = `${b.short} ${Math.floor(b.progress * 100)} %`;
      if (plate && plate.text !== text) plate.setText(text);
    });
  }

  /** Schilder wie die Türschilder der Szene: feste, ganzzahlige Bildschirmgröße (pixelLabel.ts). */
  private syncLabelScale(): void {
    const scale = labelScaleFor(this.scene.cameras.main.zoom);
    if (scale === this.labelScale) return;
    this.labelScale = scale;
    for (const t of this.texts.values()) t.setScale(scale);
  }
}

/** Was eine Neuzeichnung der Objekte auslöst (nicht der Baufortschritt in Prozent). */
function renderKey(s: SiteSummary): string {
  return [
    s.it.map((p) => `${p.uid}:${p.sign}`).join(','),
    s.legacy.map((l) => `${l.uid}:${l.orphaned ? 1 : 0}${l.halted ? 1 : 0}`).join(','),
    s.bau.map((b) => `${b.uid}:${b.section}:${b.halted ? 1 : 0}`).join(','),
  ].join('|');
}
