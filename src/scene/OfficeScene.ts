import { sceneOwned } from '../core/staffing';
import Phaser from 'phaser';
import { CHANNEL_IDS, type ChannelId } from '../content/channels';
import { isDecember } from '../core/calendar';
import { isRushActive, scandalLevel, type ScandalLevel } from '../core/economy';
import { formatMoney } from '../core/format';
import type { GameController } from '../game';
import { mobileTab } from '../ui/MobileNav';
import { AmbientController } from './ambient';
import { deskSpeaker, type ChatterAnchor } from './chatter';
import { projectRoom } from './consultingRoom';
import { Nameplates } from './nameplates';
import { roomKindOf } from './nameTexts';
import { headOf, SpeechBubbles, type SpeakerView } from './speechBubbles';
import { isoDepth, isoToScreen } from './iso';
import {
  computeLayout,
  layoutScreenBounds,
  ROOM_SIZE,
  type BuildingLayout,
  type PlacedObject,
} from './layout';
import { ConsultingSite } from './consultingSite';
import { PAL } from './pixels';
import { labelScaleFor, PixelLabel } from './pixelLabel';
import { ProjectSite } from './projectSite';
import { Surroundings } from './surroundings';
import { XmasDecor, type HeadSpot } from './xmasDecor';
import { AffairDecor } from './affairDecor';
import { createHandworkTextures, toolKey } from './textures-handwork';
import { burnItem } from '../content/handwork';
import { currentGear, goldenShovelFactor } from '../core/handwork';
import type { BurnSource } from '../game';
import type { ClickBreakdown } from '../core/handwork';
import {
  artFrames,
  artHeight,
  artKey,
  artOrigin,
  bakeBuilding,
  createTextures,
  FIRE_FRAMES,
  FIRE_POINT,
  signPosition,
  SMOKE_POINT,
  type ArtKind,
  type ExtraKind,
  type FireSize,
} from './textures';

/** Zoomstufen: ganzzahlig, nur bei sehr großen Gebäuden zusätzlich ½, ¼ und (Gebäudeflügel ab Rang 4) ⅛. */
const ZOOMS = [0.125, 0.25, 0.5, 1, 2, 3, 4, 5, 6] as const;
/** Unterhalb dieser Zoomstufe sind Türschilder, Aushänge und Überhang-Schilder ausgeblendet (zu viele). */
const SIGN_MIN_ZOOM = 0.25;
/** Aushänge erst ab dieser Zoomstufe (die ganze Etage in Rang 3 passt meist bei ½). */
const NOTICE_MIN_ZOOM = 0.5;
/** Türschilder: Behördenstandard und (nach dem Corporate-Design-Relaunch) die neue Hausfarbe. */
const DOOR_STYLE = { color: PAL.ink, background: PAL.paper } as const;
const CORPORATE_STYLE = { color: PAL.paper, background: 0x7a2a5a } as const;
const DRAG_THRESHOLD = 4;
/** Bildschirmpixel am unteren Rand, die beim Einpassen frei bleiben (Stempel-Button). */
const FIT_BOTTOM_RESERVE = 110;
const MAX_FLOATERS = 24;
/** Fallbeschleunigung der Geldscheine (px/s²) und ihre Flugzeit. */
const NOTE_GRAVITY = 140;
const NOTE_FLIGHT_MS = { min: 650, max: 900 } as const;
/** Mittlerer Abstand zwischen zwei Scheinen pro Ofen bzw. Papierkorb (halbiert im Dezember). */
const NOTE_INTERVAL_MS = { stove: 1100, bin: 2400 } as const;
/** Scheine pro Klick auf einen Ofen. */
const NOTE_BURST = 4;
/** Schaufeln der Belegschaft (GDD 5.2): höchstens so viele Figuren je Klick, so viele Werkzeuge zugleich … */
const SHOVEL_FIGURES = 3;
const SHOVEL_POOL = 9;
/** … und höchstens ein Schwung je so viele ms (schnelles Klicken flutet die Szene nicht). */
const SHOVEL_GAP_MS = 180;
const SHOVEL_MS = 420;
const STATIC_DEPTH = -1_000_000;
const OVERLAY_DEPTH = 1_000_000;
/** Akten-Konfetti (Easter Egg): so viele Klopfer auf einen Aktenschrank, höchstens so weit auseinander (ms). */
const CABINET_TAPS = 10;
const CABINET_TAP_GAP_MS = 1500;
/** Oberkante des Kopfs der sitzenden Person in der Schreibtisch-Kunst (Pixel über dem Boden). */
const DESK_HEAD_Z = 26;
/** Pause zwischen zwei Zoomstufen, wenn die Kamera nach einer Beförderung herauszoomt. */
const RANK_ZOOM_STEP_MS = 260;
/** Mobil (unter `lg`) liegt die Kanal-Liste in einem eigenen Reiter. */
const MOBILE_QUERY = '(width < 64rem)';

interface ObjectView {
  readonly obj: PlacedObject;
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly fire: Phaser.GameObjects.Sprite | null;
  /** Weltposition des Rauchaustritts, nur bei Öfen und Papierkörben. */
  readonly smoke: { x: number; y: number } | null;
  /** Weltposition für „−10 €“. */
  readonly burnAnchor: { x: number; y: number };
  /** Weltposition, in die Geldscheine fliegen (Feuerloch bzw. Korböffnung). */
  readonly noteTarget: { x: number; y: number } | null;
  smokeIn: number;
  noteIn: number;
  grey: boolean;
}

interface Visuals {
  accident: ChannelId | null;
  big: boolean;
  scandal: ScandalLevel;
  /** Kasse nicht leer: nur dann fliegen laufend Scheine in die Öfen. */
  flowing: boolean;
}

/**
 * Das BAMA-Gebäude, isometrisch. Räume und Objekte kommen aus dem Bebauungsplan (layout.ts)
 * und werden bei jedem Kauf inkrementell ergänzt.
 */
export class OfficeScene extends Phaser.Scene {
  private layoutData: BuildingLayout | null = null;
  private layoutKey = '';
  private roomsKey = '';
  private staticImage: Phaser.GameObjects.Image | null = null;
  private staticFlip = 0;
  private readonly views = new Map<string, ObjectView>();
  private readonly roomLabels = new Map<string, PixelLabel>();
  private readonly overflowLabels = new Map<string, PixelLabel>();
  private readonly noticeLabels = new Map<string, PixelLabel>();
  private readonly floorLabels = new Map<number, PixelLabel>();
  /** Corporate-Design-Relaunch gekauft: Türschilder in der neuen Hausfarbe. */
  private corporate = false;
  private plazaSign: PixelLabel | null = null;
  private plazaPlate: PixelLabel | null = null;
  /** Zoom, für den die Beschriftungen zuletzt skaliert wurden. */
  private labelZoom = 0;
  // Auswahl: Pfeil über dem angeklickten Objekt
  private marker: Phaser.GameObjects.Image | null = null;
  private markerTween: Phaser.Tweens.Tween | null = null;
  private markerChannel: ChannelId | null = null;
  private zoomTimers: Phaser.Time.TimerEvent[] = [];
  private press: Phaser.GameObjects.GameObject[] = [];
  private flashes: Phaser.GameObjects.Image[] = [];
  private flashIn = 0;
  private smokeEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;
  private noteEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;
  /** Brenngut des Verbrennen-Knopfs (je Rang: Schein, Bündel, Koffer …). */
  private itemEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;
  private itemTexture = 'note';
  /** Werkzeuge der Belegschaft, die beim Klicken kurz auftauchen (Pool, GDD 5.2). */
  private readonly tools: Phaser.GameObjects.Image[] = [];
  private lastShovel = 0;
  private sparkEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;
  /** Ziel und Flugzeit des nächsten Scheins; die Emitter-Callbacks lesen sie beim Ausstoßen. */
  private noteFlight = { dx: 0, dy: 0, ms: 800 };
  /** Belebte Szene: Grundbetrieb, Ausgabe-Ereignisse und Figuren (ambient.ts). */
  private ambient!: AmbientController;
  /** Namensschilder und Türschild-Langnamen (nameplates.ts). */
  private nameplates!: Nameplates;
  /** Flurfunk: Sprechblasen des Personals (speechBubbles.ts). */
  private bubbles!: SpeechBubbles;
  private readonly reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  private visuals: Visuals = { accident: null, big: false, scandal: 0, flowing: false };
  private floaters: Phaser.GameObjects.Text[] = [];
  private unsubscribe: (() => void) | null = null;
  /** Projekte: Racks, Keller, Baustellen (GDD 4.3, 4.3a). */
  private readonly site = new ProjectSite(this, this.reducedMotion);
  /** Beratung: gläserner Projektraum im ersten Leerstand (GDD 14). */
  private readonly consulting = new ConsultingSite(this, this.reducedMotion);
  /** Umgebung: Innenhof, Straße, Nachbarblock, Jahreszeiten (surroundings.ts). */
  private readonly surroundings = new Surroundings(this, this.reducedMotion);
  /** Weihnachts-Gimmicks nach echtem Datum: Baum, Mützen, Lametta-Easter-Egg (xmasDecor.ts). */
  private xmas!: XmasDecor;
  /** Spuren der Affären auf dem Vorplatz: Schiff, Panzer, Kisten (affairDecor.ts). */
  private affairDecor!: AffairDecor;

  // Kamera
  private userCamera = false;
  private drag: { x: number; y: number; sx: number; sy: number; active: boolean } | null = null;
  private pinch: { dist: number } | null = null;
  private lastBackgroundTap = 0;

  constructor(private readonly game_: GameController) {
    super('OfficeScene');
  }

  create(): void {
    // Kein Kamera-Hintergrund: Die Umgebung deckt das Bild, die Grundfarbe kommt vom Löschen des Canvas.
    // Spart eine volle Füllschicht pro Bild (spürbar bei Software-Rendering).
    this.cameras.main.setRoundPixels(true);
    createTextures(this);
    createHandworkTextures(this);
    this.surroundings.create();
    this.site.create();
    this.consulting.create();

    this.smokeEmitter = this.add.particles(0, 0, 'smoke', {
      emitting: false,
      lifespan: { min: 1400, max: 2200 },
      speedY: { min: -18, max: -9 },
      speedX: { min: -3, max: 3 },
      alpha: { start: 0.75, end: 0 },
      scale: { start: 1, end: 2 },
      maxParticles: 600,
    });
    this.smokeEmitter.setDepth(OVERLAY_DEPTH - 2);
    this.createNoteEmitters();
    this.ambient = new AmbientController(this, this.reducedMotion);
    this.nameplates = new Nameplates(this, this.game_);
    this.ambient.onFigure = (place, sprite) => this.nameplates.attachFigure(place, sprite);
    this.consulting.onKometFigure = (id, image) => this.nameplates.attachKomet(id, image);
    this.bubbles = new SpeechBubbles(
      this,
      () => this.game_.state,
      {
        speakers: () => this.chatterSpeakers(),
        anchorTile: (a) => this.chatterAnchor(a),
        busy: (id) => this.nameplates.isTagShowing(id),
      },
      this.reducedMotion,
    );

    this.xmas = new XmasDecor(
      this,
      this.reducedMotion,
      () => this.xmasHeads(),
      () => this.drag?.active === true || this.pinch !== null,
    );
    this.xmas.onLametta = () => this.game_.awardSecretOrder('engel');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.xmas.destroy());
    this.affairDecor = new AffairDecor(this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.affairDecor.destroy());

    this.unsubscribe = this.game_.onBurn((amount, source, click) =>
      this.onBurn(amount, source, click),
    );
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.unsubscribe?.());

    this.setupCameraInput();
    this.scale.on(Phaser.Scale.Events.RESIZE, () => {
      if (!this.userCamera) this.fitCamera();
      else this.clampCamera();
    });

    this.syncLayout(true);
    this.syncVisuals(true);
  }

  override update(_time: number, delta: number): void {
    this.game_.update(delta);
    this.syncLayout(false);
    this.syncVisuals(false);
    this.updateSmoke(delta);
    this.updateNotes(delta);
    this.updateFlashes(delta);
    this.syncSelection();
    this.syncLabelScale(false);
    this.site.update(this.game_.state, delta);
    this.consulting.update(this.game_.state, this.layoutData);
    this.ambient.update(delta, this.visuals, this.game_.state.owned, this.site.racks);
    this.nameplates.update(this.cameras.main.zoom, this.layoutData);
    this.surroundings.update(this.layoutData, this.game_.state.elapsedInYear, delta);
    this.bubbles.update(delta);
    this.xmas.update(delta, this.layoutData);
    this.affairDecor.update(delta, this.layoutData, this.game_.state.affairs);
  }

  /** Köpfe für die Weihnachtsmützen: Sachbearbeitung am Schreibtisch, Figuren, Berater:innen. */
  private xmasHeads(): HeadSpot[] {
    const out: HeadSpot[] = [];
    for (const view of this.views.values()) {
      const { obj, sprite } = view;
      if ((obj.kind !== 'desk' && obj.kind !== 'chefdesk') || !sprite.visible) continue;
      // Kopf der sitzenden Person in der Schreibtisch-Kunst (textures.ts, `person` bei 0,82 | 0,45).
      const top = isoToScreen(obj.x + 1, obj.y + 0.6, DESK_HEAD_Z);
      out.push(top);
    }
    const people: Phaser.GameObjects.Image[] = [
      ...this.ambient.figureList().map((f) => f.sprite),
      ...this.consulting.figures.map((f) => f.image),
    ];
    for (const sprite of people) {
      if (!sprite.visible || !sprite.active) continue;
      out.push(headOf(sprite));
    }
    return out;
  }

  /* ----------------------------------------------------------- Flurfunk */

  /** Alle, die in einer Sprechblase etwas sagen können: Schreibtische, Figuren, Berater:innen. */
  private chatterSpeakers(): SpeakerView[] {
    const layout = this.layoutData;
    if (!layout) return [];
    const rooms = new Map(layout.rooms.map((r) => [r.id, r.kind]));
    const rank = this.game_.state.rank;
    const out: SpeakerView[] = [];
    for (const view of this.views.values()) {
      const kind = rooms.get(view.obj.room);
      const info = kind ? deskSpeaker(view.obj, kind, rank) : null;
      if (info) out.push({ info, sprite: view.sprite });
    }
    for (const { place, sprite } of this.ambient.figureList()) {
      out.push({
        info: {
          id: place.id,
          role: place.role,
          roomKind: roomKindOf(place.room),
          channel: place.channel,
          x: place.x,
          y: place.y,
        },
        sprite,
      });
    }
    for (const f of this.consulting.figures) {
      out.push({
        info: { id: f.id, role: 'berater', roomKind: 'leerstand', channel: null, x: f.x, y: f.y },
        sprite: f.image,
      });
    }
    return out;
  }

  /** Kachelposition zum Ort einer Spieleraktion (null = irgendwo). */
  private chatterAnchor(a: ChatterAnchor): { x: number; y: number } | null {
    const layout = this.layoutData;
    if (!layout) return null;
    const center = (r: { x: number; y: number }): { x: number; y: number } => ({
      x: r.x + ROOM_SIZE / 2,
      y: r.y + ROOM_SIZE / 2,
    });
    switch (a.kind) {
      case 'channel': {
        let best: PlacedObject | null = null;
        for (const o of layout.objects) {
          if (o.channel === a.channel && (!best || o.unit > best.unit)) best = o;
        }
        if (best) return { x: best.x + best.w / 2, y: best.y + best.d / 2 };
        const over = layout.overflow.find((o) => o.channel === a.channel);
        const room = over ? layout.rooms.find((r) => r.id === over.room) : undefined;
        return room ? center(room) : null;
      }
      case 'unit': {
        // Arbeitsgruppen tagen gemeinsam im AG-Raum.
        const room =
          layout.rooms.find((r) => r.sign === a.code) ??
          (a.code.startsWith('AG') ? layout.rooms.find((r) => r.kind === 'agraum') : undefined) ??
          (a.code.startsWith('Abt.')
            ? layout.rooms.find((r) => r.sign === a.code.replace(/^Abt\.\s*/, 'AL '))
            : undefined);
        return room ? center(room) : null;
      }
      case 'project':
        return this.site.anchorOf(a.uid);
      case 'consulting': {
        const room = projectRoom(layout);
        return room ? center(room) : null;
      }
      case 'office': {
        const room =
          layout.rooms.find((r) => r.kind === 'vizepraesidium') ??
          layout.rooms.find((r) => r.kind === 'abteilungsleitung') ??
          layout.rooms.find((r) => r.kind === 'dienstzimmer');
        return room ? center(room) : null;
      }
      case 'any':
        return null;
    }
  }

  /* ------------------------------------------------------------ Layout */

  private syncLayout(force: boolean): void {
    const { rank, org } = this.game_.state;
    // Ab Rang 2 sitzen die Planstellen des mittleren Dienstes an den Büro-Schreibtischen (Stellenplan).
    const owned = sceneOwned(this.game_.state);
    const units = org.units.map((u) => ({
      code: u.code,
      staffed: u.staffed,
      type: u.type,
      id: u.id,
      parent: u.parent ?? null,
    }));
    const key = [
      rank,
      CHANNEL_IDS.map((id) => owned[id]).join(','),
      units.map((u) => `${u.id}:${u.code}:${u.staffed ? 1 : 0}:${u.parent ?? ''}`).join(','),
      this.site.key(this.game_.state),
    ].join('|');
    if (!force && key === this.layoutKey) return;
    this.layoutKey = key;
    // Beförderung: Die Kamera zoomt heraus, auch wenn man sie vorher selbst bewegt hat.
    const promoted = this.layoutData !== null && this.layoutData.rank !== rank;
    if (promoted) this.userCamera = false;
    this.corporate = (owned.corporate ?? 0) > 0;
    this.applyLayout(
      this.site.attach(computeLayout(owned, { rank, units }), this.game_.state),
      promoted,
    );
  }

  private applyLayout(layout: BuildingLayout, promoted = false): void {
    this.layoutData = layout;

    const roomsKey = [
      layout.rank,
      ...layout.rooms.map((r) => r.id),
      ...layout.vacant.map((r) => r.id),
      ...layout.grounds.map((g) => `${g.x}:${g.y}`),
    ].join(',');
    const roomsChanged = roomsKey !== this.roomsKey;
    if (roomsChanged) {
      this.roomsKey = roomsKey;
      this.rebuildStatic(layout);
    }

    // Objekte: nur Neues anlegen, Verschwundenes (z. B. nach Jahreswechsel-Reset) abbauen.
    const wanted = new Set(layout.objects.map((o) => o.id));
    for (const [id, view] of this.views) {
      if (!wanted.has(id)) {
        view.sprite.destroy();
        view.fire?.destroy();
        this.views.delete(id);
        this.ambient.remove(id);
      }
    }
    for (const obj of layout.objects) {
      if (!this.views.has(obj.id)) this.views.set(obj.id, this.createView(obj));
    }
    this.ambient.syncFigures(layout);

    this.syncOverflow(layout);
    this.syncNotices(layout);
    this.syncFloorLabels(layout);
    // Corporate-Design-Relaunch: Alle Türschilder bekommen die neue Hausfarbe.
    const door = this.corporate ? CORPORATE_STYLE : DOOR_STYLE;
    for (const label of this.roomLabels.values()) label.restyle(door);
    if (roomsChanged) {
      this.placePress();
      if (!this.userCamera) this.fitCamera(promoted);
      else this.clampCamera();
    }
    this.syncLabelScale(true);
  }

  private rebuildStatic(layout: BuildingLayout): void {
    const key = `building-${this.staticFlip}`;
    this.staticFlip ^= 1;
    const pos = bakeBuilding(this, key, layout);
    const old = this.staticImage;
    this.staticImage = this.add.image(pos.x, pos.y, key).setOrigin(0).setDepth(STATIC_DEPTH);
    if (old) {
      const oldKey = old.texture.key;
      old.destroy();
      this.textures.remove(oldKey);
    }

    const wanted = new Set(layout.rooms.map((r) => r.id));
    for (const [id, label] of this.roomLabels) {
      if (!wanted.has(id)) {
        label.destroy();
        this.roomLabels.delete(id);
      }
    }
    for (const room of layout.rooms) {
      const existing = this.roomLabels.get(room.id);
      if (existing) {
        existing.setText(room.sign);
        continue;
      }
      const p = signPosition(room);
      const label = new PixelLabel(this, p.x, p.y, room.sign, { ...DOOR_STYLE })
        .setOrigin(0.5)
        .setDepth(OVERLAY_DEPTH - 5);
      this.roomLabels.set(room.id, label);
      this.nameplates.attachDoor(label, room);
    }

    // Behördenschild auf dem Vorplatz: groß „BAMA“, darunter das ausgeschriebene Schild.
    if (!this.plazaSign || !this.plazaPlate) {
      this.plazaSign = new PixelLabel(this, 0, 0, 'BAMA', {
        color: PAL.ember,
        background: PAL.ink,
        size: 2,
      }).setOrigin(0.5, 1);
      this.plazaPlate = new PixelLabel(this, 0, 0, 'Bundesamt für\nMittelabfluss', {
        color: PAL.ink,
        background: PAL.paper,
      }).setOrigin(0.5, 0);
    }
    const { plaza } = layout;
    const s = isoToScreen(plaza.x + plaza.w - 1.5, plaza.y + 0.8, 14);
    const depth = isoDepth(plaza.x + plaza.w - 1.5, plaza.y + 0.8, 5);
    this.plazaSign.setPosition(s.x, s.y).setDepth(depth);
    this.plazaPlate.setPosition(s.x, s.y).setDepth(depth);
  }

  /** Stockwerksschilder ab Rang 4: unter der linken Ecke jedes Geschosses des Gebäudeflügels. */
  private syncFloorLabels(layout: BuildingLayout): void {
    const wanted = new Set(layout.floors.map((f) => f.level));
    for (const [level, label] of this.floorLabels) {
      if (!wanted.has(level)) {
        label.destroy();
        this.floorLabels.delete(level);
      }
    }
    for (const floor of layout.floors) {
      const { rect } = floor;
      const p = isoToScreen(rect.x, rect.y + rect.d);
      let label = this.floorLabels.get(floor.level);
      if (!label) {
        label = new PixelLabel(this, 0, 0, floor.label, {
          color: PAL.ember,
          background: PAL.ink,
        })
          .setOrigin(0, 0)
          .setDepth(OVERLAY_DEPTH - 6);
        this.floorLabels.set(floor.level, label);
      }
      label.setText(floor.label).setPosition(Math.round(p.x + 8), Math.round(p.y + 12));
    }
  }

  /** Alle Beschriftungen in der Welt (Türschilder, Überhang, Aushänge, Behördenschild). */
  private labels(): PixelLabel[] {
    return [
      ...this.floorLabels.values(),
      ...this.roomLabels.values(),
      ...this.overflowLabels.values(),
      ...this.noticeLabels.values(),
      ...(this.plazaSign ? [this.plazaSign] : []),
      ...(this.plazaPlate ? [this.plazaPlate] : []),
      ...this.surroundings.labels(),
    ];
  }

  /**
   * Hält die Beschriftungen scharf und gleich groß: Die Pixelschrift erscheint unabhängig vom Kamera-Zoom
   * mit ganzzahliger Bildschirmgröße (labelScaleFor). Der Auswahlpfeil wächst nur unter Zoom 1 gegenläufig mit.
   */
  private syncLabelScale(force: boolean): void {
    const zoom = this.cameras.main.zoom;
    if (!force && zoom === this.labelZoom) return;
    this.labelZoom = zoom;
    const scale = labelScaleFor(zoom);
    for (const label of this.labels()) {
      if (label.scaleX !== scale) label.setScale(scale);
    }
    // Ganz weit draußen (Gebäudeflügel) blieben nur Schilderhaufen: Türschilder und Aushänge ausblenden.
    const signs = zoom >= SIGN_MIN_ZOOM;
    for (const label of [...this.roomLabels.values(), ...this.overflowLabels.values()]) {
      if (label.visible !== signs) label.setVisible(signs);
    }
    // Aushänge (Wiederbesetzungssperre) sind breit: Im Gebäudeflügel überlappen sie unter Zoom ½ zu einem Brei.
    const notices = zoom >= NOTICE_MIN_ZOOM;
    for (const label of this.noticeLabels.values()) {
      if (label.visible !== notices) label.setVisible(notices);
    }
    this.marker?.setScale(zoom < 1 ? 1 / zoom : 1);
  }

  private createView(obj: PlacedObject): ObjectView {
    const pos = isoToScreen(obj.x, obj.y);
    const origin = artOrigin(obj.kind);
    const depth = isoDepth(obj.x + obj.w / 2, obj.y + obj.d / 2);
    const sprite = this.add
      .sprite(pos.x, pos.y, artKey(obj.kind, obj.variant), 0)
      .setOrigin(origin.x, origin.y)
      .setDepth(depth);
    if (artFrames(obj.kind) > 1) {
      sprite.anims.play({ key: 'rack-blink', startFrame: obj.unit % 2 });
    }

    let fire: Phaser.GameObjects.Sprite | null = null;
    let smoke: { x: number; y: number } | null = null;
    let burnAnchor = { x: pos.x, y: pos.y - 24 };
    let noteTarget: { x: number; y: number } | null = null;
    if (obj.kind === 'stove' || obj.kind === 'bin') {
      const fp = FIRE_POINT[obj.kind];
      fire = this.add
        .sprite(pos.x + fp.x, pos.y + fp.y, 'fire-m', 0)
        .setOrigin(0.5, 1)
        .setDepth(depth + 1);
      const sp = SMOKE_POINT[obj.kind];
      smoke = { x: pos.x + sp.x, y: pos.y + sp.y };
      burnAnchor = { x: smoke.x, y: smoke.y - 4 };
      noteTarget = { x: pos.x + fp.x, y: pos.y + fp.y - (obj.kind === 'stove' ? 3 : 1) };
    }

    const view: ObjectView = {
      obj,
      sprite,
      fire,
      smoke,
      burnAnchor,
      noteTarget,
      smokeIn: Math.random() * 800,
      noteIn: Math.random() * NOTE_INTERVAL_MS[obj.kind === 'bin' ? 'bin' : 'stove'],
      grey: false,
    };
    this.applyViewState(view);
    this.makeClickable(view);
    this.ambient.add(obj, sprite);
    this.nameplates.attachObject(obj, sprite);
    return view;
  }

  /**
   * Öfen und Papierkörbe verbrennen beim Antippen sofort einen Schein (und wählen ihren Kanal aus).
   * Alle anderen Kanal-Objekte wählen beim Loslassen ihren Kanal aus, damit man die Kamera auch
   * auf ihnen ziehen kann. Die Schreibtische der Sachgebiete zeigen erst das Namensschild und öffnen beim
   * zweiten Tipp das Organigramm.
   */
  private makeClickable(view: ObjectView): void {
    const { obj, sprite } = view;
    if (obj.kind === 'cabinet') {
      this.makeCabinet(view);
      return;
    }
    const unitOffice = obj.room.startsWith('sachgebiet-');
    if (!obj.burnable && obj.channel === null && !unitOffice) return;

    if (obj.burnable) {
      const anchor = view.burnAnchor;
      sprite.setInteractive({ useHandCursor: true });
      sprite.on(
        Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN,
        (
          pointer: Phaser.Input.Pointer,
          _x: number,
          _y: number,
          event: Phaser.Types.Input.EventData,
        ) => {
          if (pointer.button !== 0) return;
          event.stopPropagation();
          this.game_.clickBurn(anchor);
          if (obj.channel) this.select(view, false);
        },
      );
      return;
    }

    sprite.setInteractive({ useHandCursor: true, pixelPerfect: true, alphaTolerance: 1 });
    sprite.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      if (pointer.button !== 0 || this.drag?.active || this.pinch) return;
      this.ambient.trigger(obj.id);
      if (!unitOffice) this.select(view, true);
      // Erst das Namensschild (nameplates.ts), beim zweiten Tipp das Organigramm. Dieser Handler läuft vor dem
      // des Namensschilds und sieht deshalb noch den Stand vor dem Tipp.
      else if (!this.nameplates.hasDeskTag(obj) || this.nameplates.isTagShowing(obj.id)) {
        this.game_.openOrgPlan();
      }
    });
  }

  /**
   * Easter Egg (GDD 14): Wer zehnmal kurz hintereinander auf einen Aktenschrank klopft, bekommt Akten-Konfetti.
   * Rein optisch, ohne Wirkung auf den Spielstand.
   */
  private makeCabinet(view: ObjectView): void {
    const { obj, sprite } = view;
    let taps = 0;
    let last = Number.NEGATIVE_INFINITY;
    sprite.setInteractive({ pixelPerfect: true, alphaTolerance: 1 });
    sprite.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      if (pointer.button !== 0 || this.drag?.active || this.pinch) return;
      const now = this.time.now;
      taps = now - last <= CABINET_TAP_GAP_MS ? taps + 1 : 1;
      last = now;
      if (taps < CABINET_TAPS) return;
      taps = 0;
      const p = isoToScreen(obj.x + obj.w / 2, obj.y + obj.d / 2, artHeight(obj.kind));
      this.confetti(Math.round(p.x), Math.round(p.y));
    });
  }

  /** Akten-Konfetti: kleine Papierschnipsel fliegen hoch und rieseln in Stufen herab. */
  private confetti(x: number, y: number): void {
    const colors = [0xf3ebd8, 0xffffff, 0xd9c49a, 0xb8322a, 0x24408e, 0x7faf5a];
    const count = this.reducedMotion ? 12 : 48;
    for (let i = 0; i < count; i++) {
      const color = colors[i % colors.length]!;
      const bit = this.add
        .rectangle(x, y, i % 3 === 0 ? 2 : 3, 2, color)
        .setOrigin(0, 0)
        .setDepth(OVERLAY_DEPTH - 1);
      const dx = (Math.random() - 0.5) * 70;
      const up = 12 + Math.random() * 26;
      if (this.reducedMotion) {
        bit.setPosition(Math.round(x + dx / 2), Math.round(y - up / 2));
        this.time.delayedCall(1500, () => bit.destroy());
        continue;
      }
      this.tweens.chain({
        targets: bit,
        tweens: [
          { x: Math.round(x + dx * 0.6), y: Math.round(y - up), duration: 260, ease: 'Stepped' },
          {
            x: Math.round(x + dx),
            y: Math.round(y + 14 + Math.random() * 16),
            duration: 1300 + Math.random() * 700,
            ease: 'Stepped',
            easeParams: [8],
          },
        ],
        onComplete: () => bit.destroy(),
      });
    }
  }

  /** Kanal eines Objekts auswählen: Pfeil über dem Objekt, Hervorhebung in der Kanal-Liste. */
  private select(view: ObjectView, switchTab: boolean): void {
    const channel = view.obj.channel;
    if (!channel) return;
    // Mobil zur Kanal-Liste wechseln, aber nicht beim Verbrennen am Ofen (sonst springt der Reiter).
    if (switchTab && window.matchMedia(MOBILE_QUERY).matches) mobileTab.value = 'kanaele';
    this.game_.selectChannel(channel);
    this.showMarker(view);
  }

  private showMarker(view: ObjectView): void {
    const { obj } = view;
    const p = isoToScreen(obj.x + obj.w / 2, obj.y + obj.d / 2, artHeight(obj.kind) + 6);
    this.marker ??= this.add
      .image(0, 0, 'marker')
      .setOrigin(0.5, 1)
      .setDepth(OVERLAY_DEPTH - 1);
    this.markerTween?.remove();
    const zoom = this.cameras.main.zoom;
    const scale = zoom < 1 ? 1 / zoom : 1;
    this.marker.setScale(scale).setPosition(Math.round(p.x), Math.round(p.y)).setVisible(true);
    this.markerTween = this.tweens.add({
      targets: this.marker,
      y: Math.round(p.y) - 3 * scale,
      duration: 500,
      ease: 'Stepped',
      easeParams: [3],
      yoyo: true,
      repeat: -1,
    });
    this.markerChannel = obj.channel;
  }

  /** Blendet den Pfeil aus, sobald die Auswahl woanders aufgehoben oder geändert wurde. */
  private syncSelection(): void {
    if (!this.marker?.visible) return;
    if (this.game_.selectedChannel.value === this.markerChannel) return;
    this.markerTween?.remove();
    this.markerTween = null;
    this.marker.setVisible(false);
    this.markerChannel = null;
  }

  private syncOverflow(layout: BuildingLayout): void {
    const rooms = new Map(layout.rooms.map((r) => [r.id, r]));
    const perRoom = new Map<string, string[]>();
    for (const o of layout.overflow) {
      const lines = perRoom.get(o.room) ?? [];
      lines.push(`+${o.count} ${OVERFLOW_NAMES[o.channel]}`);
      perRoom.set(o.room, lines);
    }
    for (const [id, label] of this.overflowLabels) {
      if (!perRoom.has(id)) {
        label.destroy();
        this.overflowLabels.delete(id);
      }
    }
    for (const [id, lines] of perRoom) {
      const room = rooms.get(id);
      if (!room) continue;
      let label = this.overflowLabels.get(id);
      if (!label) {
        const p = isoToScreen(room.x + 4, room.y + 4, 0);
        label = new PixelLabel(this, p.x, p.y, '', {
          color: PAL.ember,
          background: PAL.ink,
          padY: 2,
        })
          .setOrigin(0.5)
          .setDepth(OVERLAY_DEPTH - 3);
        this.overflowLabels.set(id, label);
      }
      label.setText(lines.join('\n'));
    }
  }

  /** Aushänge, z. B. „Wiederbesetzungssperre“ an unbesetzten Sachgebieten. */
  private syncNotices(layout: BuildingLayout): void {
    const rooms = new Map(layout.rooms.map((r) => [r.id, r]));
    const wanted = new Map(layout.notices.map((n) => [n.room, n.text]));
    for (const [id, label] of this.noticeLabels) {
      if (wanted.get(id) !== label.text) {
        label.destroy();
        this.noticeLabels.delete(id);
      }
    }
    for (const [id, text] of wanted) {
      const room = rooms.get(id);
      if (!room || this.noticeLabels.has(id)) continue;
      const p = isoToScreen(room.x + 4, room.y + 3.2, 0);
      const label = new PixelLabel(this, p.x, p.y, text, {
        color: PAL.stampRed,
        background: PAL.paper,
      })
        .setOrigin(0.5)
        .setDepth(OVERLAY_DEPTH - 4);
      this.noticeLabels.set(id, label);
    }
  }

  /* ----------------------------------------------------------- Zustände */

  private syncVisuals(force: boolean): void {
    const s = this.game_.state;
    const next: Visuals = {
      accident: s.accident?.target ?? null,
      big: isRushActive(s) || isDecember(s.elapsedInYear),
      scandal: scandalLevel(s),
      flowing: s.cash > 0,
    };
    const v = this.visuals;
    if (
      !force &&
      next.accident === v.accident &&
      next.big === v.big &&
      next.scandal === v.scandal &&
      next.flowing === v.flowing
    ) {
      return;
    }
    const pressChanged = force || next.scandal !== v.scandal;
    this.visuals = next;
    for (const view of this.views.values()) this.applyViewState(view);
    if (pressChanged) this.placePress();
  }

  private applyViewState(view: ObjectView): void {
    const { obj } = view;
    const grey = obj.channel !== null && obj.channel === this.visuals.accident;
    if (grey !== view.grey) {
      view.grey = grey;
      view.sprite.setTexture(artKey(obj.kind, obj.variant, grey), 0);
      if (artFrames(obj.kind) > 1) {
        if (grey) view.sprite.anims.stop();
        else view.sprite.anims.play({ key: 'rack-blink', startFrame: obj.unit % 2 });
      }
    }
    if (view.fire) {
      // Kasse leer: Das Feuer geht überall aus, auch im Dienstofen.
      const lit = !grey && this.visuals.flowing;
      view.fire.setVisible(lit);
      const size: FireSize =
        obj.kind === 'stove' ? (this.visuals.big ? 'l' : 'm') : this.visuals.big ? 'm' : 's';
      const key = `fire-${size}`;
      if (lit && (!view.fire.anims.isPlaying || view.fire.anims.currentAnim?.key !== key)) {
        view.fire.anims.play({ key, startFrame: Math.abs(obj.unit + 1) % FIRE_FRAMES });
      } else if (!lit) {
        view.fire.anims.stop();
      }
    }
  }

  /** Presse vor dem Haus: Lokalpresse schickt Fotografen, ab Hauptstadtpresse den Ü-Wagen. */
  private placePress(): void {
    for (const o of this.press) o.destroy();
    this.press = [];
    this.flashes = [];
    const layout = this.layoutData;
    const level = this.visuals.scandal;
    if (!layout || level === 0) return;

    const { x, y } = layout.plaza;
    const put = (
      kind: ExtraKind,
      tx: number,
      ty: number,
      w: number,
      d: number,
      variant = 0,
    ): void => {
      const pos = isoToScreen(x + tx, y + ty);
      const o = artOrigin(kind);
      const sprite = this.add
        .image(pos.x, pos.y, artKey(kind as ArtKind, variant), 0)
        .setOrigin(o.x, o.y)
        .setDepth(isoDepth(x + tx + w / 2, y + ty + d / 2));
      this.press.push(sprite);
      if (kind === 'photographer' || kind === 'tvcamera') {
        const flash = this.add
          .image(pos.x - 6, pos.y - 14, 'flash')
          .setDepth(OVERLAY_DEPTH - 1)
          .setVisible(false);
        this.press.push(flash);
        this.flashes.push(flash);
      }
    };

    put('photographer', 0, 0, 1, 1, 0);
    if (level >= 2) {
      put('van', 1, 3, 3, 2);
      put('photographer', 0, 2, 1, 1, 1);
      put('photographer', 1, 1, 1, 1, 2);
    }
    if (level >= 3) {
      put('tvcamera', 3, 1, 1, 1);
      put('photographer', 0, 4, 1, 1, 0);
    }
  }

  private updateFlashes(delta: number): void {
    if (this.flashes.length === 0) return;
    this.flashIn -= delta;
    for (const f of this.flashes) if (f.visible && Math.random() < 0.3) f.setVisible(false);
    if (this.flashIn <= 0) {
      this.flashIn = 250 + Math.random() * (900 / this.visuals.scandal);
      const f = this.flashes[Math.floor(Math.random() * this.flashes.length)];
      f?.setVisible(true);
    }
  }

  /* -------------------------------------------------------------- Rauch */

  private updateSmoke(delta: number): void {
    const big = this.visuals.big;
    for (const view of this.views.values()) {
      if (!view.smoke || view.grey) continue;
      if (!this.visuals.flowing) continue;
      view.smokeIn -= delta;
      if (view.smokeIn > 0) continue;
      const base = view.obj.kind === 'stove' ? 650 : 1400;
      view.smokeIn = (big ? base / 2 : base) * (0.7 + Math.random() * 0.6);
      this.smokeEmitter.emitParticleAt(view.smoke.x + Phaser.Math.Between(-1, 1), view.smoke.y, 1);
    }
  }

  /* -------------------------------------------------------- Geldscheine */

  /**
   * Geldscheine fliegen im Wurfbogen ins Feuer: Startpunkt seitlich darüber, die Anfangs-
   * geschwindigkeit ist so gewählt, dass der Schein nach der Flugzeit genau im Ziel landet.
   * Das Flattern ist ein Kippen um die Längsachse (scaleY), damit die Pixel nicht verschmieren.
   */
  private createNoteEmitters(): void {
    this.noteEmitter = this.createFlightEmitter('note');
    this.itemEmitter = this.createFlightEmitter(this.itemTexture);

    this.sparkEmitter = this.add.particles(0, 0, 'spark', {
      emitting: false,
      lifespan: { min: 250, max: 450 },
      speedX: { min: -12, max: 12 },
      speedY: { min: -28, max: -12 },
      alpha: { start: 1, end: 0 },
      maxParticles: 200,
    });
    this.sparkEmitter.setDepth(OVERLAY_DEPTH - 3);
  }

  /** Emitter für Scheine im Wurfbogen (laufend in die Öfen bzw. das Brenngut des Knopfs). */
  private createFlightEmitter(texture: string): Phaser.GameObjects.Particles.ParticleEmitter {
    const flight = (): { dx: number; dy: number; ms: number } => this.noteFlight;
    const emitter = this.add.particles(0, 0, texture, {
      emitting: false,
      gravityY: NOTE_GRAVITY,
      lifespan: { onEmit: () => flight().ms },
      speedX: { onEmit: () => (flight().dx / flight().ms) * 1000 },
      speedY: {
        onEmit: () => {
          const { dy, ms } = flight();
          const t = ms / 1000;
          return (dy - 0.5 * NOTE_GRAVITY * t * t) / t;
        },
      },
      scaleX: { start: 1, end: 0.6 },
      scaleY: {
        onEmit: () => 1,
        onUpdate: (p: Phaser.GameObjects.Particles.Particle, _key: string, t: number) => {
          // Flatterphase je Schein aus seiner (zufälligen) Lebensdauer abgeleitet
          const phase = Math.cos((t * 3 + (p.life % 100) / 100) * Math.PI * 2);
          return Math.max(1 / 3, Math.round(Math.abs(phase) * 3) / 3) * (1 - 0.4 * t);
        },
      },
      alpha: {
        onEmit: () => 0,
        onUpdate: (_p: Phaser.GameObjects.Particles.Particle, _k: string, t: number) =>
          t < 0.12 ? t / 0.12 : 1,
      },
      maxParticles: 160,
      deathCallback: (p: Phaser.GameObjects.Particles.Particle) => {
        this.sparkEmitter.emitParticleAt(p.x, p.y, 2);
      },
    });
    emitter.setDepth(OVERLAY_DEPTH - 3);
    return emitter;
  }

  /** Wirft einen Schein (bzw. mit `item` das Brenngut des Knopfs) in Richtung `target`, von links oder rechts oben. */
  private throwNote(target: { x: number; y: number }, item = false): void {
    if (this.reducedMotion) return;
    const side = Math.random() < 0.5 ? -1 : 1;
    const dx = side * Phaser.Math.Between(8, 18);
    const dy = Phaser.Math.Between(12, 22);
    this.noteFlight = {
      dx: -dx,
      dy,
      ms: Phaser.Math.Between(NOTE_FLIGHT_MS.min, NOTE_FLIGHT_MS.max),
    };
    (item ? this.itemEmitter : this.noteEmitter).emitParticleAt(target.x + dx, target.y - dy, 1);
  }

  private updateNotes(delta: number): void {
    const { big, flowing } = this.visuals;
    if (!flowing) return;
    for (const view of this.views.values()) {
      // Der Dienstofen ohne Kanal brennt nur auf Klick; laufend fliegen Scheine nur in Kanäle.
      if (!view.noteTarget || view.grey || view.obj.channel === null) continue;
      view.noteIn -= delta;
      if (view.noteIn > 0) continue;
      const base = NOTE_INTERVAL_MS[view.obj.kind === 'bin' ? 'bin' : 'stove'];
      view.noteIn = (big ? base / 2 : base) * (0.6 + Math.random() * 0.8);
      this.throwNote(view.noteTarget);
    }
  }

  /** Klick auf einen Ofen: ein kleiner Schwall Scheine in genau diesen Ofen. */
  private burstNotes(at: { x: number; y: number } | null): void {
    let target: { x: number; y: number } | null = null;
    for (const view of this.views.values()) {
      if (
        view.noteTarget &&
        (at === null ? view.obj.id === 'dienstofen' : view.burnAnchor === at)
      ) {
        target = view.noteTarget;
        break;
      }
    }
    if (!target) return;
    this.syncItemTexture();
    for (let i = 0; i < NOTE_BURST; i++) {
      const t = target;
      this.time.delayedCall(i * 60, () => this.throwNote(t, true));
    }
  }

  /** Brenngut des Rangs: Bei der Beförderung wechselt der Emitter die Textur (Bündel, Koffer …). */
  private syncItemTexture(): void {
    const key = burnItem(this.game_.state.rank).particle;
    if (key === this.itemTexture || !this.textures.exists(key)) return;
    this.itemTexture = key;
    this.itemEmitter.setTexture(key);
  }

  /* ------------------------------------------------- Schaufeln der Belegschaft */

  /**
   * Mit Ausrüstung schaufeln bei jedem Klick ein paar Leute aus dem Bild Brenngut in Richtung Ofen: Werkzeug
   * taucht neben ihnen auf, kippt einmal, ein Schein fliegt. Nur sichtbare Figuren, gedrosselt, mit Pool; bei
   * „Bewegung reduzieren“ gar nicht.
   */
  private shovel(): void {
    if (this.reducedMotion) return;
    const gear = currentGear(this.game_.state);
    if (!gear) return;
    const now = this.time.now;
    if (now - this.lastShovel < SHOVEL_GAP_MS) return;
    this.lastShovel = now;
    const view = this.cameras.main.worldView;
    const heads = this.xmasHeads().filter((h) => view.contains(h.x, h.y));
    if (heads.length === 0) return;
    const stove = this.views.get('dienstofen')?.noteTarget ?? null;
    const golden = goldenShovelFactor(this.game_.state) > 1;
    this.syncItemTexture();
    for (let i = 0; i < SHOVEL_FIGURES && heads.length > 0; i++) {
      const head = heads.splice(Math.floor(Math.random() * heads.length), 1)[0]!;
      const dir = stove ? Math.sign(stove.x - head.x) || 1 : Math.random() < 0.5 ? -1 : 1;
      this.swingTool(toolKey(gear.sprite), head.x + dir * 6, head.y + 9, dir, golden);
    }
  }

  private swingTool(key: string, x: number, y: number, dir: number, golden: boolean): void {
    let tool = this.tools.find((t) => !t.visible);
    if (!tool) {
      if (this.tools.length >= SHOVEL_POOL) return;
      tool = this.add
        .image(0, 0, key)
        .setOrigin(0.5, 1)
        .setDepth(OVERLAY_DEPTH - 4);
      this.tools.push(tool);
    }
    const t = tool;
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    t.setTexture(key)
      .setPosition(x0, y0)
      .setFlipX(dir < 0)
      .setVisible(true);
    if (golden) t.setTint(PAL.ember);
    else t.clearTint();
    // Zwei harte Schritte statt weicher Drehung: ausholen (hoch), schwingen (vor), die Pixel bleiben scharf.
    this.time.delayedCall(SHOVEL_MS / 3, () => t.setPosition(x0 - dir, y0 - 2));
    this.time.delayedCall((SHOVEL_MS * 2) / 3, () => {
      t.setPosition(x0 + dir * 2, y0);
      this.noteFlight = { dx: dir * Phaser.Math.Between(10, 18), dy: 6, ms: 520 };
      this.itemEmitter.emitParticleAt(t.x, t.y - 8, 1);
    });
    this.time.delayedCall(SHOVEL_MS, () => t.setVisible(false));
  }

  /* ---------------------------------------------------------- Verbrennen */

  private defaultBurnAnchor(): { x: number; y: number } {
    return this.views.get('dienstofen')?.burnAnchor ?? { x: 0, y: 0 };
  }

  private onBurn(amount: number, source: BurnSource, click?: ClickBreakdown): void {
    this.spawnBurnText(amount, source === 'ui' ? null : source);
    if (click && click.gear > 0) this.shovel();
  }

  private spawnBurnText(amount: number, at: { x: number; y: number } | null): void {
    this.burstNotes(at);
    const { x, y } = at ?? this.defaultBurnAnchor();
    if (this.floaters.length >= MAX_FLOATERS) this.floaters.shift()?.destroy();
    const text = this.add
      .text(x + Phaser.Math.Between(-6, 6), y, `−${formatMoney(amount)}`, {
        fontFamily: 'VT323',
        fontSize: '10px',
        color: '#FFCF3F',
        stroke: '#2B2420',
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setResolution(4)
      .setDepth(OVERLAY_DEPTH);
    this.floaters.push(text);
    this.tweens.add({
      targets: text,
      y: y - 24,
      alpha: 0,
      duration: 900,
      ease: 'Stepped',
      easeParams: [6],
      onComplete: () => {
        this.floaters = this.floaters.filter((t) => t !== text);
        text.destroy();
      },
    });
  }

  /* ------------------------------------------------------------- Kamera */

  private setupCameraInput(): void {
    this.input.addPointer(1);
    this.input.mouse?.disableContextMenu();

    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      const p1 = this.input.pointer1;
      const p2 = this.input.pointer2;
      if (p1.isDown && p2.isDown) {
        this.pinch = { dist: Phaser.Math.Distance.Between(p1.x, p1.y, p2.x, p2.y) };
        this.drag = null;
        return;
      }
      const cam = this.cameras.main;
      this.drag = { x: pointer.x, y: pointer.y, sx: cam.scrollX, sy: cam.scrollY, active: false };
    });

    // Doppeltipp auf eine freie Stelle passt die Kamera wieder an das Gebäude an.
    this.input.on(
      Phaser.Input.Events.POINTER_UP,
      (pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
        const wasDrag = this.drag?.active ?? false;
        this.drag = null;
        if (!this.input.pointer1.isDown || !this.input.pointer2.isDown) this.pinch = null;
        if (wasDrag || over.length > 0) return;
        // Tipp auf eine freie Stelle hebt die Auswahl auf.
        if (pointer.button === 0) this.game_.selectChannel(null);
        if (pointer.upTime - this.lastBackgroundTap < 350) {
          this.userCamera = false;
          this.fitCamera();
        }
        this.lastBackgroundTap = pointer.upTime;
      },
    );

    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
      const p1 = this.input.pointer1;
      const p2 = this.input.pointer2;
      if (this.pinch && p1.isDown && p2.isDown) {
        const dist = Phaser.Math.Distance.Between(p1.x, p1.y, p2.x, p2.y);
        const ratio = dist / Math.max(this.pinch.dist, 1);
        if (ratio > 1.35 || ratio < 0.74) {
          this.zoomStep(ratio > 1 ? 1 : -1, (p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
          this.pinch.dist = dist;
        }
        return;
      }
      const d = this.drag;
      if (!d || !pointer.isDown) return;
      const dx = pointer.x - d.x;
      const dy = pointer.y - d.y;
      if (!d.active && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      d.active = true;
      this.userCamera = true;
      const cam = this.cameras.main;
      cam.setScroll(Math.round(d.sx - dx / cam.zoom), Math.round(d.sy - dy / cam.zoom));
      this.clampCamera();
    });

    this.input.on(
      Phaser.Input.Events.POINTER_WHEEL,
      (pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
        if (dy === 0) return;
        this.zoomStep(dy < 0 ? 1 : -1, pointer.x, pointer.y);
      },
    );
  }

  /** Eine Zoomstufe weiter, der Punkt unter dem Zeiger bleibt stehen. */
  private zoomStep(dir: 1 | -1, px: number, py: number): void {
    const cam = this.cameras.main;
    const current = ZOOMS.reduce(
      (best, z, i) => (Math.abs(z - cam.zoom) < Math.abs(ZOOMS[best]! - cam.zoom) ? i : best),
      0,
    );
    const next = ZOOMS[Phaser.Math.Clamp(current + dir, 0, ZOOMS.length - 1)]!;
    if (next === cam.zoom) return;
    const { width, height } = cam;
    const wx = (px - width / 2) / cam.zoom + cam.scrollX + width / 2;
    const wy = (py - height / 2) / cam.zoom + cam.scrollY + height / 2;
    cam.setZoom(next);
    cam.setScroll(
      Math.round(wx - (px - width / 2) / next - width / 2),
      Math.round(wy - (py - height / 2) / next - height / 2),
    );
    this.userCamera = true;
    this.clampCamera();
  }

  /**
   * Größte Zoomstufe, bei der das ganze Gebäude samt Vorplatz sichtbar ist. Mit `stepped`
   * (nach einer Beförderung) zoomt die Kamera Stufe für Stufe heraus.
   */
  private fitCamera(stepped = false): void {
    if (!this.layoutData) return;
    for (const t of this.zoomTimers) t.remove();
    this.zoomTimers = [];
    const b = layoutScreenBounds(this.layoutData);
    const cam = this.cameras.main;
    const { width, height } = this.scale.gameSize;
    // Unten liegt der Stempel „Geldschein verbrennen“ über der Szene.
    const pick = (r: number): number => {
      const fit = Math.min(width / b.width, (height - r) / b.height);
      return [...ZOOMS].reverse().find((z) => z <= fit) ?? ZOOMS[0];
    };
    let reserve = height > 3 * FIT_BOTTOM_RESERVE ? FIT_BOTTOM_RESERVE : 0;
    let zoom = pick(reserve);
    // Gebäudeflügel (Rang 4): Lieber verdeckt der Stempel etwas Rasen, als dass alles auf ⅛ schrumpft.
    if (zoom < SIGN_MIN_ZOOM && reserve > 0 && pick(0) >= SIGN_MIN_ZOOM) {
      reserve = 0;
      zoom = pick(0);
    }
    const apply = (z: number): void => {
      cam.setZoom(z);
      cam.centerOn(Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2 + reserve / 2 / z));
      cam.setScroll(Math.round(cam.scrollX), Math.round(cam.scrollY));
    };
    const steps = stepped ? ZOOMS.filter((z) => z > zoom && z < cam.zoom).reverse() : [];
    steps.forEach((z, i) => {
      this.zoomTimers.push(this.time.delayedCall(i * RANK_ZOOM_STEP_MS, () => apply(z)));
    });
    if (steps.length === 0) apply(zoom);
    else {
      this.zoomTimers.push(
        this.time.delayedCall(steps.length * RANK_ZOOM_STEP_MS, () => {
          if (!this.userCamera) apply(zoom);
        }),
      );
    }
  }

  /** Hält die Bildmitte innerhalb des Gebäudes. */
  private clampCamera(): void {
    if (!this.layoutData) return;
    const b = layoutScreenBounds(this.layoutData);
    const cam = this.cameras.main;
    const cx = Phaser.Math.Clamp(cam.scrollX + cam.width / 2, b.x, b.x + b.width);
    const cy = Phaser.Math.Clamp(cam.scrollY + cam.height / 2, b.y, b.y + b.height);
    cam.setScroll(Math.round(cx - cam.width / 2), Math.round(cy - cam.height / 2));
  }
}

const OVERFLOW_NAMES: Readonly<Record<ChannelId, string>> = {
  papierkorb: 'Papierkörbe',
  kanonenofen: 'Öfen',
  sachbearbeitung: 'Köpfe',
  dienstreise: 'Koffer',
  fortbildung: 'Plätze',
  gutachten: 'Gutachten',
  fachtagung: 'Gäste',
  lizenzen: 'Racks',
  moderation: 'Flipcharts',
  workshop: 'Pinnwände',
  broschuere: 'Paletten',
  imagefilm: 'Drohnen',
  messestand: 'Stände',
  dienstwagen: 'Wagen',
  rahmenvertrag: 'Kartons',
  jahresempfang: 'Stehtische',
  leitbild: 'Leinwände',
  foerderprogramm: 'Terminals',
  modellregion: 'Modelle',
  interimsquartier: 'Container',
  efuhrpark: 'E-Wagen',
  kantine: 'Tische',
  corporate: 'Logos',
  rechenzentrum: 'Faxe',
  aussenstelle: 'Busse',
  digitaloffensive: 'Berater',
};
