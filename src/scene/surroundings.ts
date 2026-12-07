/**
 * Umgebung der Iso-Szene in Phaser (GDD 14, „Hintergrund-Isometrie“): Füllmuster, Liegenschaft, Schilder
 * und wenige Animationen (vorbeifahrendes Auto, Tauben, fallendes Laub bzw. Schnee im Dezember).
 *
 * Alles Statische ist vorgebacken: Das Füllmuster ist eine Textur, aus der ein Blitter genau die Kacheln
 * im Sichtbereich legt (ein Zeichenaufruf, keine Einzelobjekte). Die Liegenschaft liegt in wenigen
 * Seiten zu 1024 px darüber, das Gebäude obenauf. Unter Zoom 1 kommen verkleinerte Texturen zum Einsatz
 * (ein Texel je Bildschirmpixel). Neu gemalt wird nur bei Rang-, Gebäude- oder Jahreszeitwechsel, die
 * Texturen einer Zoomstufe entstehen erst bei Bedarf. Mit `prefers-reduced-motion` bleiben Auto, Laub
 * und Schnee weg, die Tauben still.
 */
import Phaser from 'phaser';
import { isoDepth, isoToScreen } from './iso';
import type { BuildingLayout } from './layout';
import { PAL } from './pixels';
import { labelScaleFor, PixelLabel } from './pixelLabel';
import {
  fillerCell,
  PATTERN_PX,
  planSurroundings,
  screenRectInside,
  seasonOf,
  surroundingsKey,
  type Lane,
  type Season,
  type SurroundingsPlan,
} from './surroundingsLayout';
import {
  bakeFiller,
  bakeNear,
  type NearBake,
  CAR_VARIANTS,
  carKey,
  carOrigin,
  createSurroundingsTextures,
  LODS,
  lodKey,
  type Lod,
} from './textures-surroundings';

/** Unter dem Gebäude (STATIC_DEPTH der Szene ist -1.000.000). */
const FILLER_DEPTH = -3_000_000;
const NEAR_DEPTH = -2_500_000;
const SIGN_DEPTH = -2_000_000;
const WEATHER_DEPTH = 999_000;
/** Rahmen des Füllmusters, aus denen der Blitter den Sichtbereich legt. */
const FRAME = { w: 512, h: 256 } as const;
const FRAMES_X = PATTERN_PX.width / FRAME.w;
const FRAMES_Y = PATTERN_PX.height / FRAME.h;
/** Auto: Kacheln pro Sekunde und Pause zwischen zwei Autos. */
const CAR_SPEED = 4.5;
const CAR_PAUSE_MS = { min: 3500, max: 11000 } as const;

interface Pigeon {
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly home: { x: number; y: number };
  timer: number;
  away: number;
}

interface Car {
  readonly sprite: Phaser.GameObjects.Image;
  readonly lane: Lane;
  y: number;
}

const opaqueModes = new WeakMap<object, number>();

/**
 * Mischmodus ohne Überblenden (Quelle ersetzt Ziel) für das lückenlos deckende Füllmuster: Das spart beim
 * Software-Rendering spürbar Füllrate. Ohne WebGL bleibt es beim normalen Modus.
 */
function opaqueBlendMode(scene: Phaser.Scene): number {
  const r = scene.game.renderer;
  if (!(r instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return Phaser.BlendModes.NORMAL;
  let mode = opaqueModes.get(r);
  if (mode === undefined) {
    mode = r.addBlendMode([r.gl.ONE, r.gl.ZERO], r.gl.FUNC_ADD);
    opaqueModes.set(r, mode);
  }
  return mode;
}

export class Surroundings {
  /** Mischmodus des Füllmusters (siehe opaqueBlendMode). */
  private opaque: number = Phaser.BlendModes.NORMAL;
  private plan: SurroundingsPlan | null = null;
  private planKey = '';
  private layoutRef: BuildingLayout | null = null;
  /** Plan veraltet, wird im nächsten Frame neu gemalt. */
  private stale = false;
  private season: Season | null = null;
  private fillerSeason: Season | null = null;
  private fillerFlip = 0;
  private nearFlip = 0;
  private blitter: Phaser.GameObjects.Blitter | null = null;
  private fillerKey = '';
  private viewKey = '';
  /** Gemalte Liegenschaft; ihre Bilder je Zoomstufe entstehen erst bei Bedarf. */
  private near: NearBake | null = null;
  private nearViews = new Map<Lod, (Phaser.GameObjects.Blitter | Phaser.GameObjects.Image)[]>();
  /** Verkleinertes Füllmuster für Zoom ½ und ¼. */
  private fillerLods: Phaser.GameObjects.Image[] = [];
  private signs: PixelLabel[] = [];
  private pigeons: Pigeon[] = [];
  private car: Car | null = null;
  private carIn = 2500;
  private weather: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private flakes: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private weatherIn = 0;
  /** Zoom beim letzten Ausstoß (Partikel wachsen gegenläufig, damit sie sichtbar bleiben). */
  private particleScale = 1;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly reducedMotion: boolean,
  ) {}

  create(): void {
    createSurroundingsTextures(this.scene);
    this.opaque = opaqueBlendMode(this.scene);
    if (this.reducedMotion) return;
    const scale = { onEmit: () => this.particleScale };
    this.weather = this.scene.add
      .particles(0, 0, 'surr-leaf', {
        emitting: false,
        frame: [0, 1, 2, 3],
        lifespan: { min: 2600, max: 4200 },
        speedY: { onEmit: () => (10 + Math.random() * 8) * this.particleScale },
        speedX: { onEmit: () => (Math.random() * 14 - 7) * this.particleScale },
        alpha: { start: 1, end: 0.2 },
        scale,
        maxParticles: 40,
      })
      .setDepth(WEATHER_DEPTH);
    this.flakes = this.scene.add
      .particles(0, 0, 'surr-flake', {
        emitting: false,
        lifespan: { min: 3500, max: 5500 },
        speedY: { onEmit: () => (14 + Math.random() * 10) * this.particleScale },
        speedX: { onEmit: () => (Math.random() * 6 - 3) * this.particleScale },
        alpha: { start: 0.9, end: 0.3 },
        scale,
        maxParticles: 90,
      })
      .setDepth(WEATHER_DEPTH);
  }

  /** Schilder der Umgebung (Nachbarämter, Haltestelle, Pforte) für die Schildgröße der Szene. */
  labels(): PixelLabel[] {
    return this.signs;
  }

  update(layout: BuildingLayout | null, elapsedInYear: number, delta: number): void {
    if (!layout) return;
    // Neu gemalt wird einen Frame nach der Änderung: nicht im selben Frame wie das Gebäude
    if (this.stale && this.season) {
      this.stale = false;
      this.apply(planSurroundings(layout, this.season));
    }
    const season = seasonOf(elapsedInYear);
    if (layout !== this.layoutRef || season !== this.season) {
      this.layoutRef = layout;
      this.season = season;
      const key = surroundingsKey(layout, season);
      if (key !== this.planKey) {
        this.planKey = key;
        if (this.plan) this.stale = true;
        else this.apply(planSurroundings(layout, season));
      }
    }
    this.syncFiller();
    if (this.reducedMotion || !this.plan) return;
    this.updateCar(delta);
    this.updatePigeons(delta);
    this.updateWeather(delta);
  }

  /* ------------------------------------------------------------ Backen */

  private apply(plan: SurroundingsPlan): void {
    this.plan = plan;
    if (this.fillerSeason !== plan.season) {
      this.fillerSeason = plan.season;
      const key = `surr-filler-${this.fillerFlip}`;
      this.fillerFlip ^= 1;
      const cell = fillerCell();
      bakeFiller(this.scene, key, plan.season, cell.ground, cell.items, FRAME);
      const old = this.blitter;
      this.blitter = this.scene.add
        .blitter(0, 0, key)
        .setDepth(FILLER_DEPTH)
        .setBlendMode(this.opaque);
      for (const img of this.fillerLods) img.destroy();
      this.fillerLods = [];
      if (old) {
        old.destroy();
        this.scene.textures.remove(this.fillerKey);
        for (const lod of LODS) this.scene.textures.remove(lodKey(this.fillerKey, lod));
      }
      this.fillerKey = key;
    }

    // Liegenschaft neu malen, alte Bilder und Texturen abbauen (neue entstehen beim nächsten syncFiller)
    const prefix = `surr-near-${this.nearFlip}`;
    this.nearFlip ^= 1;
    const hidden = plan.rank >= 2 ? (this.layoutRef?.building ?? null) : null;
    const baked = bakeNear(
      this.scene,
      prefix,
      plan.season,
      plan.region,
      plan.origin,
      plan.ground,
      plan.items,
      hidden,
    );
    for (const views of this.nearViews.values()) for (const v of views) v.destroy();
    this.nearViews.clear();
    if (this.near) {
      this.near.dispose();
      for (const k of this.near.keys) this.scene.textures.remove(k);
    }
    this.near = baked;
    this.viewKey = '';

    // Schilder
    for (const s of this.signs) s.destroy();
    const zoom = this.scene.cameras.main.zoom;
    this.signs = plan.signs.map((s) => {
      const p = isoToScreen(s.x, s.y, s.z);
      const style =
        s.style === 'amt'
          ? { color: PAL.paper, background: 0x34363c }
          : s.style === 'haltestelle'
            ? { color: 0xffd23f, background: 0x2e6b3f }
            : { color: PAL.ink, background: PAL.paper };
      return new PixelLabel(this.scene, p.x, p.y, s.text, style)
        .setOrigin(0.5, 1)
        .setDepth(SIGN_DEPTH)
        .setScale(labelScaleFor(zoom));
    });

    // Tauben
    for (const pg of this.pigeons) pg.sprite.destroy();
    this.pigeons = plan.pigeons.map((h, i) => {
      const p = isoToScreen(h.x, h.y);
      const sprite = this.scene.add
        .sprite(p.x, p.y, 'surr-pigeon', 0)
        .setOrigin(0.5, 1)
        .setDepth(isoDepth(h.x, h.y, 3))
        .setFlipX(i % 2 === 1);
      return { sprite, home: { x: p.x, y: p.y }, timer: 400 + i * 700, away: 0 };
    });
    // Ein laufendes Auto fährt auf der alten Spur zu Ende nicht weiter
    this.car?.sprite.destroy();
    this.car = null;
  }

  /**
   * Legt die Füllmuster-Kacheln, die den Sichtbereich abdecken (nur wenn sich die Kamera bewegt). Ab Zoom ½
   * kommen Verkleinerungen zum Einsatz (ein Texel je Bildschirmpixel), das spart viel Füllrate.
   */
  private syncFiller(): void {
    const plan = this.plan;
    const blitter = this.blitter;
    if (!plan || !blitter) return;
    const cam = this.scene.cameras.main;
    const lod: Lod = cam.zoom >= 1 ? 1 : cam.zoom >= 0.5 ? 2 : 4;
    const vw = cam.width / cam.zoom;
    const vh = cam.height / cam.zoom;
    const left = cam.scrollX + cam.width / 2 - vw / 2;
    const top = cam.scrollY + cam.height / 2 - vh / 2;
    const base = isoToScreen(plan.origin.x, plan.origin.y);
    const fw = FRAME.w;
    const fh = FRAME.h;
    const ix0 = Math.floor((left - base.x) / fw) - 1;
    const iy0 = Math.floor((top - base.y) / fh) - 1;
    const ix1 = Math.ceil((left + vw - base.x) / fw) + 1;
    const iy1 = Math.ceil((top + vh - base.y) / fh) + 1;
    const key = `${lod},${ix0},${iy0},${ix1},${iy1},${this.fillerKey},${this.planKey}`;
    if (key === this.viewKey) return;
    this.viewKey = key;
    blitter.clear();
    blitter.setVisible(lod === 1);
    this.nearViewsFor(lod);
    for (const [l, views] of this.nearViews) for (const v of views) v.setVisible(l === lod);
    let used = 0;
    for (let iy = iy0; iy < iy1; iy++) {
      for (let ix = ix0; ix < ix1; ix++) {
        const x = base.x + ix * fw;
        const y = base.y + iy * fh;
        // Unter der deckenden Liegenschaft ist das Muster unsichtbar.
        if (screenRectInside(x, y, fw, fh, plan.region, 0.6)) continue;
        const fx = ((ix % FRAMES_X) + FRAMES_X) % FRAMES_X;
        const fy = ((iy % FRAMES_Y) + FRAMES_Y) % FRAMES_Y;
        if (lod === 1) {
          blitter.create(x, y, `f${fx}_${fy}`);
          continue;
        }
        let img = this.fillerLods[used];
        if (!img) {
          img = this.scene.add.image(0, 0, lodKey(this.fillerKey, lod)).setOrigin(0);
          img.setDepth(FILLER_DEPTH).setBlendMode(this.opaque);
          this.fillerLods.push(img);
        }
        img
          .setTexture(lodKey(this.fillerKey, lod), `f${fx}_${fy}`)
          .setScale(lod)
          .setPosition(x, y)
          .setVisible(true);
        used++;
      }
    }
    for (let i = used; i < this.fillerLods.length; i++) this.fillerLods[i]!.setVisible(false);
  }

  /** Legt die Bilder der Liegenschaft für eine Zoomstufe an (beim ersten Bedarf). */
  private nearViewsFor(lod: Lod): void {
    const near = this.near;
    if (!near || this.nearViews.has(lod)) return;
    if (lod === 1) {
      this.nearViews.set(
        lod,
        near.pages().map((page) => {
          const b = this.scene.add.blitter(page.x, page.y, page.key).setDepth(NEAR_DEPTH);
          for (const c of page.cells) b.create(c.x, c.y, c.frame);
          return b;
        }),
      );
      return;
    }
    const l = near.lod(lod);
    this.nearViews.set(
      lod,
      l.cells.map((c) =>
        this.scene.add
          .image(c.x, c.y, l.key, c.frame)
          .setOrigin(0)
          .setScale(lod)
          .setDepth(NEAR_DEPTH),
      ),
    );
  }

  /* ------------------------------------------------------------ Animationen */

  private updateCar(delta: number): void {
    const plan = this.plan!;
    if (!this.car) {
      this.carIn -= delta;
      if (this.carIn > 0 || plan.lanes.length === 0) return;
      const lane = plan.lanes[Math.floor(Math.random() * plan.lanes.length)]!;
      const v = Math.floor(Math.random() * CAR_VARIANTS);
      const o = carOrigin();
      const sprite = this.scene.add
        .image(0, 0, carKey(lane.dir, v, plan.season === 'dezember'))
        .setOrigin(o.x, o.y);
      this.car = { sprite, lane, y: lane.dir === 1 ? lane.y0 : lane.y1 };
    }
    const car = this.car;
    car.y += (car.lane.dir * CAR_SPEED * delta) / 1000;
    const done = car.lane.dir === 1 ? car.y > car.lane.y1 : car.y < car.lane.y0;
    if (done) {
      car.sprite.destroy();
      this.car = null;
      this.carIn = Phaser.Math.Between(CAR_PAUSE_MS.min, CAR_PAUSE_MS.max);
      return;
    }
    const p = isoToScreen(car.lane.x, car.y);
    car.sprite.setPosition(Math.round(p.x), Math.round(p.y));
    car.sprite.setDepth(isoDepth(car.lane.x + 1, car.y + 2, 2));
  }

  private updatePigeons(delta: number): void {
    for (const pg of this.pigeons) {
      pg.timer -= delta;
      if (pg.away > 0) {
        pg.away -= delta;
        // Auffliegen: schräg nach oben, dann eine Weile weg
        if (pg.sprite.visible) {
          pg.sprite.y -= (delta / 1000) * 40;
          pg.sprite.x += (delta / 1000) * (pg.sprite.flipX ? -30 : 30);
          pg.sprite.alpha = Math.max(0, pg.sprite.alpha - delta / 900);
          if (pg.sprite.alpha <= 0) pg.sprite.setVisible(false);
        }
        if (pg.away <= 0) {
          pg.sprite.setPosition(pg.home.x, pg.home.y).setAlpha(1).setVisible(true).setFrame(0);
          pg.timer = 800;
        }
        continue;
      }
      if (pg.timer > 0) continue;
      const r = Math.random();
      if (r < 0.04) {
        pg.away = 9000 + Math.random() * 8000;
        pg.sprite.setFrame(0);
      } else if (r < 0.6) {
        pg.sprite.setFrame(String(pg.sprite.frame.name) === '1' ? 0 : 1);
        pg.timer = 250 + Math.random() * 500;
      } else {
        const dx = Phaser.Math.Between(-2, 2);
        pg.sprite.setFrame(0);
        pg.sprite.setPosition(
          Phaser.Math.Clamp(pg.sprite.x + dx, pg.home.x - 4, pg.home.x + 4),
          pg.home.y,
        );
        if (dx !== 0) pg.sprite.setFlipX(dx < 0);
        pg.timer = 600 + Math.random() * 1600;
      }
    }
  }

  /** Herbst: Blätter fallen von sichtbaren Bäumen. Dezember: Schneeflocken im Bild. */
  private updateWeather(delta: number): void {
    const plan = this.plan!;
    const autumn = plan.season === 'herbst';
    const december = plan.season === 'dezember';
    if (!autumn && !december) return;
    this.weatherIn -= delta;
    if (this.weatherIn > 0) return;
    const cam = this.scene.cameras.main;
    const view = cam.worldView;
    this.particleScale = Math.max(1, 1 / cam.zoom);
    if (autumn && this.weather) {
      this.weatherIn = 260;
      const visible = plan.crowns.filter((c) => {
        const p = isoToScreen(c.x, c.y, c.z);
        return view.contains(p.x, p.y);
      });
      const c = visible[Math.floor(Math.random() * visible.length)];
      if (!c) return;
      const p = isoToScreen(c.x + Math.random() * 0.6 - 0.3, c.y + Math.random() * 0.6 - 0.3, c.z);
      this.weather.emitParticleAt(p.x, p.y, 1);
    } else if (december && this.flakes) {
      this.weatherIn = 70;
      this.flakes.emitParticleAt(
        view.x + Math.random() * view.width,
        view.y + Math.random() * view.height * 0.7,
        1,
      );
    }
  }
}
