/**
 * Belebte Szene: Jedes Kanal-Objekt verbraucht sichtbar Geld, auf seine eigene Art.
 *
 * Grammatik je Objekt:
 *  - Grundbetrieb: eine kleine Schleife aus 2 bis 4 Bildern (Tippen, Folienwechsel, Rotoren …),
 *  - Ausgabe-Ereignis: alle paar Sekunden ein kurzer Effekt (Stempel und Vorgang, Flugticket,
 *    Broschüre ins Altpapier …). Je mehr Einheiten im Kanal, desto öfter, im Dezember und im
 *    Abfluss-Rausch doppelt so oft. Ohne Geld in der Kasse keine Ausgaben,
 *  - Effizienz-Unfall: grau und still (die graue Kunst setzt OfficeScene, hier ruht alles).
 *
 * Dazu kleine Figuren (figures.ts), die in Deckung gehen, solange die Presse vor dem Haus steht.
 * Mit „Bewegung reduzieren“ bleibt alles still. Die Szene ruft nur `add`, `remove`,
 * `syncFigures`, `update` und `trigger` auf.
 */
import Phaser from 'phaser';
import type { ChannelId } from '../content/channels';
import { placeFigures, type FigurePlacement } from './figures';
import { isoDepth, isoToScreen } from './iso';
import type { BuildingLayout, ObjectKind, PlacedObject } from './layout';
import {
  cardFrame,
  createAmbientTextures,
  DESK,
  figureKey,
  figureOrigin,
  FLIP,
  hasOverlay,
  MOD_CARDS,
  MOD_SLOTS,
  modCardColor,
  overlayAnim,
  overlayEmpty,
  overlayKey,
  overlayOrigin,
  PIN_EXTRA,
  PIN_SLOTS,
  pinColor,
  POSE,
  postitFrame,
  type ItemFrame,
  type PuffFrame,
} from './textures-ambient';

/** Was die Szene ohnehin über den Spielstand weiß (siehe `Visuals` in OfficeScene). */
export interface AmbientVisuals {
  readonly accident: ChannelId | null;
  readonly big: boolean;
  readonly scandal: number;
  readonly flowing: boolean;
}

/** Mittlerer Abstand zwischen zwei Ausgabe-Ereignissen je Objekt (ms), vor Kanal- und Dezember-Faktor. */
const INTERVAL: Partial<Record<ObjectKind, number>> = {
  desk: 5200,
  counter: 4200,
  suitcase: 9000,
  flipchart: 7000,
  chair: 9000,
  report: 6500,
  cabinet: 13000,
  table: 2800,
  rack: 3800,
  kitchen: 1600,
  fridge: 15000,
  bistro: 3400,
  modchart: 2600,
  pinboard: 3400,
  pallet: 6000,
  filmcam: 6500,
  booth: 8000,
  limo: 9000,
  emptydesk: 9000,
  // Rang 3
  crate: 7000,
  stehtisch: 6000,
  buffet: 3200,
  canvas: 5200,
  terminal: 4600,
  modell: 6500,
  container: 8000,
};
/** Farben der Leitbild-Karten (wie die Moderationskarten). */
const CARD_COLORS = [0xffcf3f, 0x7faf5a, 0x6a9ad8, 0xe07a8a, 0xf07a22] as const;
/** Höchstens so viel schneller werden Ereignisse durch viele Einheiten (vor dem Dezember). */
const MAX_RATE = 3;
/** Fallbeschleunigung der geworfenen Teile (px/s²). */
const ARC_GRAVITY = 160;
const OVERLAY_DEPTH = 1_000_000;
/** Bildschirmrand (Weltpixel), ab dem außerhalb der Kamera nichts mehr passiert. */
const CULL_MARGIN = 48;

// Merkmale eines Flugteils
const FLUTTER = 1;
const FADE_IN = 2;
const FADE_OUT = 4;
const LAND_DUST = 8;
const LAND_PAPER = 16;

const PUFF_SPEC: Readonly<
  Record<PuffFrame, { life: [number, number]; vx: number; vy: [number, number] }>
> = {
  dust: { life: [250, 450], vx: 14, vy: [-8, -2] },
  steam: { life: [1100, 1700], vx: 2, vy: [-10, -6] },
  paper: { life: [300, 550], vx: 12, vy: [-16, -6] },
  exhaust: { life: [500, 900], vx: 5, vy: [-7, -3] },
};

interface Point {
  x: number;
  y: number;
}

interface Entry {
  readonly obj: PlacedObject;
  readonly base: Phaser.GameObjects.Sprite;
  /** Ruheposition des Objekts (für Rütteln und Ausparken). */
  readonly home: { x: number; y: number; depth: number };
  readonly overlay: Phaser.GameObjects.Sprite | null;
  /** Hat eigene Ausgabe-Ereignisse. */
  readonly timed: boolean;
  /** Tempo der Grundschleife, leicht gestreut, damit nichts im Gleichschritt läuft. */
  readonly speed: number;
  next: number;
  /** Karten an der Wand, Post-its, Flipchart-Blatt … je nach Objekt. */
  count: number;
  grey: boolean;
  ducked: boolean;
  duckIn: number;
  /** Fährt gerade eine Runde (Dienstwagen). */
  busy: boolean;
  /** Wollmaus oder Filmklappe, bei Bedarf angelegt. */
  extra: Phaser.GameObjects.Sprite | null;
  removed: boolean;
}

/** Rack eines IT-Projekts (projectSite.ts): kein Kanal-Objekt, verbrennt aber genauso. */
export interface ProjectRack {
  readonly x: number;
  readonly y: number;
  readonly halted: boolean;
}

interface FigureView {
  readonly place: FigurePlacement;
  readonly sprite: Phaser.GameObjects.Sprite;
  grey: boolean;
  ducked: boolean;
  duckIn: number;
}

export class AmbientController {
  private readonly entries = new Map<string, Entry>();
  private readonly figures = new Map<string, FigureView>();
  /** Sichtbare Einheiten je Kanal (für den Kanal-Faktor). */
  private readonly units = new Map<ChannelId, number>();
  /** Nächstes Ereignis je Projekt-Rack, Schlüssel = Kachelposition. */
  private readonly projectRacks = new Map<string, number>();
  private owned: Readonly<Partial<Record<ChannelId, number>>> = {};
  private vis: AmbientVisuals = { accident: null, big: false, scandal: 0, flowing: false };
  private readonly arc: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly float: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly puffs: Phaser.GameObjects.Particles.ParticleEmitter;
  /** Ziel, Flugzeit und Merkmale des nächsten Teils; die Emitter-Callbacks lesen sie beim Ausstoßen. */
  private flight = { dx: 0, dy: 0, ms: 800, flags: 0 };
  private readonly flags = new WeakMap<Phaser.GameObjects.Particles.Particle, number>();
  private puffKind: PuffFrame = 'dust';
  /** Wird für jede neu aufgestellte Figur aufgerufen (Namensschilder, nameplates.ts). */
  onFigure: ((place: FigurePlacement, sprite: Phaser.GameObjects.Sprite) => void) | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly reduced: boolean,
  ) {
    createAmbientTextures(scene);
    const flight = (): { dx: number; dy: number; ms: number; flags: number } => this.flight;
    const flagsOf = (p: Phaser.GameObjects.Particles.Particle): number => this.flags.get(p) ?? 0;
    const flutter = (p: Phaser.GameObjects.Particles.Particle, t: number): number => {
      if (!(flagsOf(p) & FLUTTER)) return 1;
      // Kippen um die Längsachse statt Drehen: Die Pixel bleiben scharf (wie die Geldscheine).
      const phase = Math.cos((t * 3 + (p.life % 100) / 100) * Math.PI * 2);
      return Math.max(1 / 3, Math.round(Math.abs(phase) * 3) / 3);
    };
    const alpha = (p: Phaser.GameObjects.Particles.Particle, t: number): number => {
      const f = flagsOf(p);
      let a = 1;
      if (f & FADE_IN && t < 0.12) a = t / 0.12;
      if (f & FADE_OUT && t > 0.65) a = Math.min(a, (1 - t) / 0.35);
      return a;
    };
    const common = {
      emitting: false,
      frame: 'note',
      lifespan: { onEmit: () => flight().ms },
      speedX: { onEmit: () => (flight().dx / flight().ms) * 1000 },
      scaleY: {
        onEmit: (p?: Phaser.GameObjects.Particles.Particle) => {
          if (p) this.flags.set(p, flight().flags);
          return 1;
        },
        onUpdate: (p: Phaser.GameObjects.Particles.Particle, _k: string, t: number) =>
          flutter(p, t),
      },
      alpha: {
        onEmit: () => (flight().flags & FADE_IN ? 0 : 1),
        onUpdate: (p: Phaser.GameObjects.Particles.Particle, _k: string, t: number) => alpha(p, t),
      },
    };

    // Geworfene Teile: Wurfbogen genau ins Ziel (wie die Geldscheine in OfficeScene).
    this.arc = scene.add.particles(0, 0, 'amb-items', {
      ...common,
      gravityY: ARC_GRAVITY,
      speedY: {
        onEmit: () => {
          const { dy, ms } = flight();
          const t = ms / 1000;
          return (dy - 0.5 * ARC_GRAVITY * t * t) / t;
        },
      },
      maxParticles: 120,
      deathCallback: (p: Phaser.GameObjects.Particles.Particle) => this.landed(p),
    });
    // Aufsteigende Teile: geradlinig, ohne Schwerkraft (Vorgang, Bescheinigung, Ticket).
    this.float = scene.add.particles(0, 0, 'amb-items', {
      ...common,
      speedY: { onEmit: () => (flight().dy / flight().ms) * 1000 },
      maxParticles: 60,
    });
    this.puffs = scene.add.particles(0, 0, 'amb-puff', {
      emitting: false,
      frame: 'dust',
      lifespan: { onEmit: () => Phaser.Math.Between(...PUFF_SPEC[this.puffKind].life) },
      speedX: {
        onEmit: () => {
          const v = PUFF_SPEC[this.puffKind].vx;
          return Phaser.Math.FloatBetween(-v, v);
        },
      },
      speedY: { onEmit: () => Phaser.Math.FloatBetween(...PUFF_SPEC[this.puffKind].vy) },
      alpha: { start: 0.9, end: 0 },
      maxParticles: 200,
    });
    for (const e of [this.arc, this.float, this.puffs]) e.setDepth(OVERLAY_DEPTH - 3);
  }

  /* ------------------------------------------------------------ Objekte */

  /** Ein Objekt der Szene ist neu entstanden. */
  add(obj: PlacedObject, base: Phaser.GameObjects.Sprite): void {
    this.remove(obj.id);
    let overlay: Phaser.GameObjects.Sprite | null = null;
    if (hasOverlay(obj.kind)) {
      const o = overlayOrigin(obj.kind);
      overlay = this.scene.add
        .sprite(base.x, base.y, overlayKey(obj.kind, obj.variant), 0)
        .setOrigin(o.x, o.y)
        .setDepth(base.depth + 0.5);
    }
    const timed =
      INTERVAL[obj.kind] !== undefined &&
      (obj.kind !== 'chair' ||
        (obj.unit >= 0 && (obj.channel === 'fortbildung' || obj.channel === 'fachtagung')));
    const e: Entry = {
      obj,
      base,
      home: { x: base.x, y: base.y, depth: base.depth },
      overlay,
      timed,
      speed: 0.85 + Math.random() * 0.3,
      next: Math.random() * (INTERVAL[obj.kind] ?? 0),
      count:
        obj.kind === 'modchart'
          ? Phaser.Math.Between(0, MOD_CARDS - 1)
          : obj.kind === 'pinboard'
            ? Phaser.Math.Between(0, PIN_EXTRA - 1)
            : 0,
      grey: obj.channel !== null && obj.channel === this.vis.accident,
      ducked: false,
      duckIn: Math.random() * 3000,
      busy: false,
      extra: null,
      removed: false,
    };
    overlay?.on(Phaser.Animations.Events.ANIMATION_COMPLETE, (a: Phaser.Animations.Animation) =>
      this.animDone(e, a),
    );
    this.entries.set(obj.id, e);
    if (obj.channel && obj.unit >= 0) {
      this.units.set(obj.channel, (this.units.get(obj.channel) ?? 0) + 1);
    }
    this.applyState(e);
  }

  /** Ein Objekt ist verschwunden (die Szene hat sein Sprite schon abgebaut). */
  remove(id: string): void {
    const e = this.entries.get(id);
    if (!e) return;
    e.removed = true;
    this.scene.tweens.killTweensOf(e.base);
    if (e.overlay) {
      this.scene.tweens.killTweensOf(e.overlay);
      e.overlay.destroy();
    }
    if (e.extra) {
      this.scene.tweens.killTweensOf(e.extra);
      e.extra.destroy();
    }
    const ch = e.obj.channel;
    if (ch && e.obj.unit >= 0) this.units.set(ch, Math.max(0, (this.units.get(ch) ?? 1) - 1));
    this.entries.delete(id);
  }

  /** Figuren an den Bebauungsplan anpassen (nach jedem Umbau). */
  syncFigures(layout: BuildingLayout): void {
    const wanted = placeFigures(layout);
    const ids = new Set(wanted.map((f) => f.id));
    for (const [id, f] of this.figures) {
      if (!ids.has(id)) {
        f.sprite.destroy();
        this.figures.delete(id);
      }
    }
    const origin = figureOrigin();
    for (const place of wanted) {
      if (this.figures.has(place.id)) continue;
      const pos = isoToScreen(place.x - 0.5, place.y - 0.5);
      const sprite = this.scene.add
        .sprite(Math.round(pos.x), Math.round(pos.y), figureKey(place.role), POSE.idle)
        .setOrigin(origin.x, origin.y)
        .setDepth(isoDepth(place.x, place.y));
      this.figures.set(place.id, {
        place,
        sprite,
        grey: place.channel !== null && place.channel === this.vis.accident,
        ducked: false,
        duckIn: Math.random() * 3000,
      });
      this.onFigure?.(place, sprite);
    }
  }

  /** Alle stehenden Figuren mit Sprite (Sprechblasen, speechBubbles.ts). */
  figureList(): { readonly place: FigurePlacement; readonly sprite: Phaser.GameObjects.Sprite }[] {
    return [...this.figures.values()];
  }

  /** Klick auf ein Objekt: sein Ausgabe-Ereignis einmal abspielen (ohne Wirkung aufs Spiel). */
  trigger(id: string): void {
    const e = this.entries.get(id);
    if (!e || this.reduced || e.grey || e.busy || e.ducked || INTERVAL[e.obj.kind] === undefined) {
      return;
    }
    this.fire(e);
  }

  /* -------------------------------------------------------------- Takt */

  update(
    delta: number,
    vis: AmbientVisuals,
    owned: Readonly<Partial<Record<ChannelId, number>>>,
    racks: readonly ProjectRack[] = [],
  ): void {
    this.owned = owned;
    if (
      vis.accident !== this.vis.accident ||
      vis.big !== this.vis.big ||
      vis.flowing !== this.vis.flowing
    ) {
      this.vis = { ...vis };
      for (const e of this.entries.values()) this.applyState(e);
      for (const f of this.figures.values()) {
        f.grey = f.place.channel !== null && f.place.channel === vis.accident;
      }
    } else {
      this.vis = vis;
    }
    if (this.reduced) return;

    const press = vis.scandal > 0;
    const view = this.scene.cameras.main.worldView;
    for (const e of this.entries.values()) {
      if (e.obj.kind === 'desk' && e.overlay && !e.grey) this.duckDesk(e, delta, press);
      if (!e.timed) continue;
      e.next -= delta;
      if (e.next > 0) continue;
      e.next = this.interval(e);
      if (e.grey || e.ducked || e.busy) continue;
      if (e.obj.channel !== null && !vis.flowing) continue;
      if (!this.inView(e.home, view)) continue;
      this.fire(e);
    }
    for (const f of this.figures.values()) this.duckFigure(f, delta, press);
    this.updateProjectRacks(delta, racks, view);
  }

  /** IT-Projekte: auch ihre Racks schlucken Scheine, außer bei Störung. */
  private updateProjectRacks(
    delta: number,
    racks: readonly ProjectRack[],
    view: Phaser.Geom.Rectangle,
  ): void {
    if (racks.length === 0) {
      this.projectRacks.clear();
      return;
    }
    const base = (INTERVAL.rack ?? 4000) / (this.vis.big ? 2 : 1);
    for (const r of racks) {
      const k = `${r.x},${r.y}`;
      const next = (this.projectRacks.get(k) ?? Math.random() * base) - delta;
      if (next > 0) {
        this.projectRacks.set(k, next);
        continue;
      }
      this.projectRacks.set(k, base * (0.6 + Math.random() * 0.8));
      const home = isoToScreen(r.x, r.y);
      if (r.halted || !this.vis.flowing || !this.inView(home, view)) continue;
      this.noteIntoRack(r.x, r.y);
    }
  }

  private interval(e: Entry): number {
    const { obj } = e;
    let f = 1;
    if (obj.channel) {
      const owned = this.owned[obj.channel] ?? 0;
      f =
        obj.unit >= 0
          ? owned / Math.max(1, this.units.get(obj.channel) ?? 1)
          : 1 + Math.max(0, owned - 1) / 6;
      f = Phaser.Math.Clamp(f, 1, MAX_RATE);
    } else if (obj.kind === 'desk') {
      // Sachgebiete stempeln seltener: Sie sind ja nur zuständig.
      f = 0.5;
    }
    if (this.vis.big) f *= 2;
    return ((INTERVAL[obj.kind] ?? 5000) / f) * (0.6 + Math.random() * 0.8);
  }

  private inView(p: Point, view: Phaser.Geom.Rectangle): boolean {
    return (
      p.x > view.x - CULL_MARGIN &&
      p.x < view.right + CULL_MARGIN &&
      p.y > view.y - CULL_MARGIN &&
      p.y < view.bottom + CULL_MARGIN * 2
    );
  }

  /* --------------------------------------------------------- Zustände */

  /** Grau (Unfall) oder in Betrieb; Tempo der Grundschleife nach Dezember. */
  private applyState(e: Entry): void {
    e.grey = e.obj.channel !== null && e.obj.channel === this.vis.accident;
    const o = e.overlay;
    if (e.grey) {
      this.park(e);
      if (o) {
        o.anims.stop();
        o.setVisible(false);
      }
      e.extra?.setVisible(false);
      return;
    }
    if (!o) return;
    o.anims.timeScale = e.speed * (this.vis.big ? 2 : 1);
    this.startIdle(e);
  }

  /** Grundschleife bzw. Ruhebild der Überlagerung. */
  private startIdle(e: Entry): void {
    this.idle(e);
    this.syncVisible(e);
  }

  /** Leere Bilder nicht zeichnen (spart Füllrate bei über hundert Objekten). */
  private syncVisible(e: Entry): void {
    const o = e.overlay;
    if (!o) return;
    const frame = Number(o.frame.name);
    o.setVisible(!e.grey && (o.anims.isPlaying || !overlayEmpty(e.obj.kind, frame)));
  }

  private idle(e: Entry): void {
    const o = e.overlay;
    if (!o) return;
    const { kind, variant } = e.obj;
    switch (kind) {
      case 'desk':
        if (e.ducked) {
          o.anims.stop();
          o.setFrame(DESK.hide);
        } else {
          this.loop(o, overlayAnim(kind, variant, 'type'), DESK.type);
        }
        return;
      case 'terminal':
      case 'canvas':
      case 'stehtisch':
      case 'modell':
      case 'container':
        this.loop(o, overlayAnim(kind, variant, 'idle'), 0);
        return;
      case 'screen':
      case 'filmcam':
      case 'booth': {
        const name = kind === 'screen' ? 'slides' : 'idle';
        // Ohne Bewegung: Aufnahmelicht an, erste Folie
        this.loop(
          o,
          overlayAnim(kind, variant, name),
          kind === 'filmcam' && variant % 3 === 0 ? 1 : 0,
        );
        return;
      }
      case 'modchart':
      case 'pinboard':
        o.setFrame(e.count);
        return;
      case 'flipchart':
        o.setFrame(e.count ? FLIP.page : FLIP.base);
        return;
      default:
        o.setFrame(0);
    }
  }

  private loop(o: Phaser.GameObjects.Sprite, key: string | null, still: number): void {
    // Kasse leer: Alle legen die Arbeit nieder (Ruhebild statt Grundschleife).
    if (!key || this.reduced || !this.vis.flowing) {
      o.anims.stop();
      o.setFrame(still);
      return;
    }
    const frames = this.scene.anims.get(key)?.frames.length ?? 1;
    o.anims.play({ key, startFrame: Math.floor(Math.random() * frames) });
  }

  private animDone(e: Entry, a: Phaser.Animations.Animation): void {
    if (e.removed || e.grey) return;
    if (a.key.endsWith('-stamp')) this.startIdle(e);
    else if (a.key.endsWith('-blink')) e.overlay?.setFrame(0);
    this.syncVisible(e);
  }

  /** Ausparken abbrechen: Objekt zurück an seinen Platz. */
  private park(e: Entry): void {
    if (!e.busy) return;
    this.scene.tweens.killTweensOf(e.base);
    e.base.setPosition(e.home.x, e.home.y).setDepth(e.home.depth);
    if (e.overlay) {
      this.scene.tweens.killTweensOf(e.overlay);
      e.overlay.setPosition(e.home.x, e.home.y).setDepth(e.home.depth + 0.5);
    }
    e.busy = false;
  }

  /** Presse vor dem Haus: Sachbearbeitung geht immer wieder hinter dem Aktendeckel in Deckung. */
  private duckDesk(e: Entry, delta: number, press: boolean): void {
    if (!press) {
      if (e.ducked) {
        e.ducked = false;
        this.startIdle(e);
      }
      return;
    }
    e.duckIn -= delta;
    if (e.duckIn > 0) return;
    e.ducked = !e.ducked;
    e.duckIn = e.ducked ? Phaser.Math.Between(1500, 4000) : Phaser.Math.Between(2000, 6000);
    this.startIdle(e);
  }

  private duckFigure(f: FigureView, delta: number, press: boolean): void {
    if (!press) {
      if (f.ducked) {
        f.ducked = false;
        f.sprite.setFrame(POSE.idle);
      }
      return;
    }
    f.duckIn -= delta;
    if (f.duckIn > 0) return;
    f.ducked = !f.ducked;
    f.duckIn = f.ducked ? Phaser.Math.Between(1500, 4000) : Phaser.Math.Between(2000, 6000);
    f.sprite.anims.stop();
    f.sprite.setFrame(f.ducked ? POSE.duck : POSE.idle);
  }

  /** Figuren im Raum reagieren auf ein Ereignis (zeigen, winken, stempeln). */
  private gesture(room: string, chance = 1): void {
    for (const f of this.figures.values()) {
      if (f.place.room !== room || f.ducked || f.grey || Math.random() > chance) continue;
      f.sprite.anims.play(`${figureKey(f.place.role)}-act`);
    }
  }

  /* --------------------------------------------------------- Ereignisse */

  /** Weltpunkt relativ zur hinteren Ecke eines Objekts. */
  private at(e: Entry, lx: number, ly: number, z: number): Point {
    const p = isoToScreen(e.obj.x + lx, e.obj.y + ly, z);
    return { x: Math.round(p.x), y: Math.round(p.y) };
  }

  private fire(e: Entry): void {
    const { obj } = e;
    const v = obj.variant;
    switch (obj.kind) {
      case 'desk':
        return this.stamp(e);
      case 'counter':
        // Flugticket flattert davon
        this.send(this.float, 'ticket', this.at(e, 2.45, 0.5, 18), {
          dx: Phaser.Math.Between(16, 26),
          dy: -Phaser.Math.Between(14, 22),
          ms: 1500,
          flags: FLUTTER | FADE_OUT,
        });
        return this.gesture(obj.room);
      case 'suitcase':
        return this.rattle(e);
      case 'flipchart': {
        const key = overlayAnim('flipchart', v, e.count ? 'back' : 'flip');
        if (key) e.overlay?.anims.play(key);
        this.syncVisible(e);
        e.count = e.count ? 0 : 1;
        return this.gesture(obj.room);
      }
      case 'chair':
        if (obj.channel === 'fortbildung') {
          // Teilnahmebescheinigung steigt auf
          this.send(this.float, 'cert', this.at(e, 0.5, 0.5, 14), {
            dx: Phaser.Math.Between(-3, 3),
            dy: -18,
            ms: 1500,
            flags: FLUTTER | FADE_OUT,
          });
        } else {
          this.send(this.float, 'badge', this.at(e, 0.5, 0.5, 12), {
            dx: 0,
            dy: -9,
            ms: 900,
            flags: FADE_OUT,
          });
        }
        return;
      case 'report': {
        // Noch ein Gutachten plumpst auf den Stapel
        const top = this.at(e, 0.5, 0.5, (3 + v * 2) * 3);
        this.send(
          this.arc,
          'report',
          { x: top.x, y: top.y - 22 },
          {
            dx: 0,
            dy: 22,
            ms: 380,
            flags: FADE_IN | LAND_DUST,
          },
        );
        return;
      }
      case 'cabinet':
        return this.hold(e, 1, 1400);
      case 'fridge':
        return this.hold(e, 1, 1800);
      case 'table': {
        const cup = Phaser.Math.Between(0, 3);
        this.puff('steam', this.at(e, 0.66 + cup * 0.8, 0.56, 17), 2);
        return this.gesture(obj.room, 0.3);
      }
      case 'kitchen':
        this.puff('steam', this.at(e, 2.4, 0.43, 27), 2);
        return this.gesture(obj.room, 0.2);
      case 'bistro':
        return this.puff('steam', this.at(e, 0.44, 0.46, 16), 1);
      case 'rack':
        return this.noteIntoRack(obj.x, obj.y);
      case 'modchart':
        return this.fillOrDrop(e, MOD_CARDS, MOD_SLOTS, 0.4, (i) => cardFrame(modCardColor(v, i)));
      case 'pinboard':
        return this.fillOrDrop(e, PIN_EXTRA, PIN_SLOTS, 0.42, (i) => postitFrame(pinColor(v, i)));
      case 'pallet':
        // gleich im Doppelpack
        this.brochure(e);
        this.scene.time.delayedCall(140, () => {
          if (!e.removed && !e.grey) this.brochure(e);
        });
        return;
      case 'filmcam':
        return v % 3 === 0 ? this.clap(e) : this.drop(e);
      case 'booth':
        return this.spin(e);
      case 'limo':
        return this.blink(e);
      case 'emptydesk':
        return this.bunny(e);
      // Rang 3: Abrufe aus dem Rahmenvertrag, Bewirtung, Leitbild-Karten, Portalbetrieb …
      case 'crate':
        // Noch eine Lieferung, die niemand bestellt hat: Karton wackelt, ein Schein wandert hinein
        this.rattle(e);
        return this.noteInto(e, 0.5, 0.5, 9 + v * 9);
      case 'stehtisch':
        // Bewirtung: der Schein steigt mit der Perlage auf
        this.send(this.float, 'note', this.at(e, 0.5, 0.5, 20), {
          dx: Phaser.Math.Between(-3, 3),
          dy: -14,
          ms: 1200,
          flags: FLUTTER | FADE_IN | FADE_OUT,
        });
        return this.gesture(obj.room, 0.3);
      case 'buffet':
        this.puff('steam', this.at(e, 0.5 + Phaser.Math.Between(0, 1) * 0.8, 0.5, 14), 2);
        return this.gesture(obj.room, 0.3);
      case 'canvas': {
        // Eine Leitbild-Karte löst sich und segelt zu Boden
        const from = this.at(e, 0.4 + Math.random() * 0.3, 0.47, 30);
        const to = this.at(e, 0.3 + Math.random() * 0.4, 0.8 + Math.random() * 0.3, 0);
        this.send(this.arc, cardFrame(CARD_COLORS[v % CARD_COLORS.length]!), from, {
          dx: to.x - from.x,
          dy: to.y - from.y,
          ms: 800,
          flags: FLUTTER | FADE_OUT,
        });
        return this.gesture(obj.room, 0.5);
      }
      case 'terminal':
        // Kein Antrag, aber die Wartung läuft: Schein in den Kartenschlitz
        return this.noteInto(e, 0.5, 0.62, 13);
      case 'modell':
        this.noteInto(e, 0.5, 0.5, 14);
        return this.puff('dust', this.at(e, 0.5, 0.5, 13), 2);
      case 'container':
        this.puff('exhaust', this.at(e, 1.4, 0.45, 24), 2);
        return this.noteInto(e, 1.66, 0.9, 8);
      default:
    }
  }

  /** Ein Schein verschwindet in einem Objekt (Weltpunkt relativ zur hinteren Ecke). */
  private noteInto(e: Entry, lx: number, ly: number, z: number): void {
    const to = this.at(e, lx, ly, z);
    const from = this.at(e, lx, ly + 0.7, z + 8);
    this.send(this.arc, 'note', from, {
      dx: to.x - from.x,
      dy: to.y - from.y,
      ms: 520,
      flags: FADE_IN | FADE_OUT,
    });
  }

  /** Ein Schein verschwindet im Lüftungsschlitz eines Racks (Kachelecke x, y). */
  private noteIntoRack(x: number, y: number): void {
    const z = [9, 17, 25][Phaser.Math.Between(0, 2)]!;
    const to = isoToScreen(x + 0.62, y + 0.8, z);
    const from = isoToScreen(x + 0.62, y + 1.5, z + 6);
    this.send(
      this.arc,
      'note',
      { x: Math.round(from.x), y: Math.round(from.y) },
      {
        dx: Math.round(to.x - from.x),
        dy: Math.round(to.y - from.y),
        ms: 520,
        flags: FADE_IN | FADE_OUT,
      },
    );
  }

  /** Stempel knallt, ein Vorgang steigt auf (daher kommen die Vorgänge). */
  private stamp(e: Entry): void {
    const key = overlayAnim('desk', e.obj.variant, 'stamp');
    if (key) e.overlay?.anims.play(key);
    if (e.obj.channel === null) return;
    this.scene.time.delayedCall(260, () => {
      if (e.removed || e.grey) return;
      this.send(this.float, 'folder', this.at(e, 1.46, 1.49, 15 + e.obj.variant), {
        dx: Phaser.Math.Between(0, 2),
        dy: -16,
        ms: 1300,
        flags: FADE_OUT,
      });
    });
  }

  /** Überlagerung kurz auf ein anderes Bild (Schublade, Kühlschranktür). */
  private hold(e: Entry, frame: number, ms: number): void {
    e.overlay?.setFrame(frame);
    this.syncVisible(e);
    this.scene.time.delayedCall(ms, () => {
      if (e.removed) return;
      e.overlay?.setFrame(0);
      this.syncVisible(e);
    });
  }

  /** Koffer rüttelt: packt sich für die nächste Dienstreise. */
  private rattle(e: Entry): void {
    const { base, home } = e;
    this.scene.tweens.add({
      targets: base,
      x: home.x + 1,
      y: home.y - 1,
      duration: 70,
      ease: 'Stepped',
      yoyo: true,
      repeat: 2,
      onComplete: () => base.setPosition(home.x, home.y),
    });
  }

  /** Karten oder Post-its: eins nach dem anderen dazu, bis die Wand voll ist, dann fällt alles ab. */
  private fillOrDrop(
    e: Entry,
    max: number,
    slots: readonly (readonly [number, number])[],
    face: number,
    frameOf: (i: number) => ItemFrame,
  ): void {
    if (e.count < max) {
      e.count++;
      e.overlay?.setFrame(e.count);
      this.syncVisible(e);
      if (e.obj.kind === 'modchart') this.gesture(e.obj.room, 0.5);
      return;
    }
    for (let i = 0; i < max; i++) {
      const [y, z] = slots[i]!;
      const from = this.at(e, face, y + 0.06, z - 1);
      const to = this.at(e, face + 0.15 + Math.random() * 0.3, y + 0.1 + Math.random() * 0.3, 0);
      this.send(this.arc, frameOf(i), from, {
        dx: to.x - from.x,
        dy: to.y - from.y,
        ms: Phaser.Math.Between(550, 800),
        flags: FLUTTER | FADE_OUT,
      });
    }
    e.count = 0;
    e.overlay?.setFrame(0);
    this.syncVisible(e);
  }

  /** Der Gag des Lagers: Broschüren fliegen von der Palette direkt ins Altpapier. */
  private brochure(e: Entry): void {
    let bin: Entry | null = null;
    for (const other of this.entries.values()) {
      if (other.obj.kind === 'altpapier' && other.obj.room === e.obj.room) bin = other;
    }
    if (!bin || bin.grey) return;
    const v = e.obj.variant % 3;
    const from = this.at(e, 0.5, 0.5, 3 + (3 + v * 2) * 3 + 2);
    const to = this.at(bin, 0.6 + Math.random() * 0.8, 0.5, 15);
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    this.send(this.arc, `brochure${v as 0 | 1 | 2}`, from, {
      dx,
      dy,
      ms: Phaser.Math.Clamp(650 + Math.hypot(dx, dy) * 4, 750, 1300),
      flags: FLUTTER | FADE_IN | LAND_PAPER,
    });
  }

  /** Filmklappe vor der Kamera: „Imagefilm, die 47.“ */
  private clap(e: Entry): void {
    const p = this.at(e, 1.2, 0.55, 24);
    e.extra ??= this.scene.add.sprite(p.x, p.y, 'amb-clap', 0).setOrigin(0.5, 1);
    const clap = e.extra;
    clap
      .setPosition(p.x, p.y)
      .setDepth(e.home.depth + 1)
      .setVisible(true);
    clap.anims.play('amb-clap');
    clap.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => clap.setVisible(false));
    this.gesture(e.obj.room);
  }

  /** Drohne verliert unterwegs einen Schein. */
  private drop(e: Entry): void {
    const from = this.at(e, 0.5, 0.5, 22);
    const to = this.at(e, 0.3 + Math.random() * 0.4, 0.6 + Math.random() * 0.5, 0);
    this.send(this.arc, 'note', from, {
      dx: to.x - from.x,
      dy: to.y - from.y,
      ms: 700,
      flags: FLUTTER | FADE_OUT,
    });
  }

  /** Glücksrad dreht durch, der Hauptpreis (Kugelschreiber) fliegt ins Publikum. */
  private spin(e: Entry): void {
    const o = e.overlay;
    if (o) {
      o.anims.timeScale = e.speed * 5;
      this.scene.time.delayedCall(1500, () => {
        if (!e.removed) o.anims.timeScale = e.speed * (this.vis.big ? 2 : 1);
      });
    }
    this.scene.time.delayedCall(1200, () => {
      if (e.removed || e.grey) return;
      const from = this.at(e, 1.35, 1.55, 15);
      const to = this.at(e, 1.2 + Math.random() * 0.6, 2.2 + Math.random() * 0.4, 0);
      this.send(this.arc, 'pen', from, {
        dx: to.x - from.x,
        dy: to.y - from.y,
        ms: 650,
        flags: FADE_OUT,
      });
    });
  }

  /** Dienstwagen blinkt; ab und zu eine Runde um den Block (vorwärts raus, rückwärts zurück). */
  private blink(e: Entry): void {
    const key = overlayAnim('limo', e.obj.variant, 'blink');
    if (key) e.overlay?.anims.play(key);
    this.syncVisible(e);
    if (Math.random() > 0.3 || e.busy) return;
    e.busy = true;
    const targets = e.overlay ? [e.base, e.overlay] : [e.base];
    const out = isoToScreen(0, 2);
    const depth = isoDepth(e.obj.x + 0.5, e.obj.y + 3);
    e.base.setDepth(depth);
    e.overlay?.setDepth(depth + 0.5);
    this.puff('exhaust', this.at(e, 0.5, 0.1, 3), 3);
    this.scene.tweens.add({
      targets,
      x: e.home.x + out.x,
      y: e.home.y + out.y,
      delay: 900,
      duration: 1300,
      ease: 'Sine.easeInOut',
      hold: 2200,
      yoyo: true,
      onComplete: () => {
        e.busy = false;
        e.base.setPosition(e.home.x, e.home.y).setDepth(e.home.depth);
        e.overlay?.setPosition(e.home.x, e.home.y).setDepth(e.home.depth + 0.5);
      },
    });
  }

  /** Wiederbesetzungssperre: Eine Wollmaus rollt unter dem verwaisten Schreibtisch hervor. */
  private bunny(e: Entry): void {
    const from = this.at(e, 0.5, 1.95, 0);
    const to = this.at(e, 1.6, 1.95, 0);
    e.extra ??= this.scene.add.sprite(from.x, from.y, 'amb-bunny', 0).setOrigin(0.5, 1);
    const b = e.extra;
    this.scene.tweens.killTweensOf(b);
    b.setPosition(from.x, from.y)
      .setDepth(isoDepth(e.obj.x + 1, e.obj.y + 2))
      .setAlpha(1)
      .setVisible(true);
    b.anims.play('amb-bunny-roll');
    this.scene.tweens.add({
      targets: b,
      x: to.x,
      y: to.y,
      duration: 2400,
      onComplete: () => {
        b.anims.stop();
        this.scene.tweens.add({
          targets: b,
          alpha: 0,
          delay: 1200,
          duration: 400,
          ease: 'Stepped',
          easeParams: [3],
        });
      },
    });
  }

  /* -------------------------------------------------------- Partikel */

  private send(
    emitter: Phaser.GameObjects.Particles.ParticleEmitter,
    frame: ItemFrame,
    from: Point,
    flight: { dx: number; dy: number; ms: number; flags: number },
  ): void {
    this.flight = flight;
    emitter.setEmitterFrame(frame);
    emitter.emitParticleAt(from.x, from.y, 1);
  }

  private puff(kind: PuffFrame, at: Point, n: number): void {
    this.puffKind = kind;
    this.puffs.setEmitterFrame(kind);
    this.puffs.emitParticleAt(at.x, at.y, n);
  }

  private landed(p: Phaser.GameObjects.Particles.Particle): void {
    const f = this.flags.get(p) ?? 0;
    if (f & LAND_DUST) this.puff('dust', { x: p.x, y: p.y }, 4);
    else if (f & LAND_PAPER) this.puff('paper', { x: p.x, y: p.y }, 3);
  }
}
