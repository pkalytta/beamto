import Phaser from 'phaser';
import { CHANNEL_IDS, type ChannelId } from '../content/channels';
import { isDecember } from '../core/calendar';
import { isRushActive, scandalLevel, type ScandalLevel } from '../core/economy';
import { formatMoney } from '../core/format';
import type { GameController } from '../game';
import { isoDepth, isoToScreen } from './iso';
import {
  computeLayout,
  layoutScreenBounds,
  type BuildingLayout,
  type PlacedObject,
} from './layout';
import {
  artFrames,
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

/** Zoomstufen: ganzzahlig, nur bei sehr großen Gebäuden zusätzlich ½. */
const ZOOMS = [0.5, 1, 2, 3, 4, 5, 6] as const;
const DRAG_THRESHOLD = 4;
/** Bildschirmpixel am unteren Rand, die beim Einpassen frei bleiben (Stempel-Button). */
const FIT_BOTTOM_RESERVE = 110;
const MAX_FLOATERS = 24;
const STATIC_DEPTH = -1_000_000;
const OVERLAY_DEPTH = 1_000_000;

interface ObjectView {
  readonly obj: PlacedObject;
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly fire: Phaser.GameObjects.Sprite | null;
  /** Weltposition des Rauchaustritts, nur bei Öfen und Papierkörben. */
  readonly smoke: { x: number; y: number } | null;
  /** Weltposition für „−10 €“. */
  readonly burnAnchor: { x: number; y: number };
  smokeIn: number;
  grey: boolean;
}

interface Visuals {
  accident: ChannelId | null;
  big: boolean;
  scandal: ScandalLevel;
}

/**
 * Das BAMA-Gebäude, isometrisch. Räume und Objekte kommen aus dem Bebauungsplan (layout.ts)
 * und werden bei jedem Kauf inkrementell ergänzt.
 */
export class OfficeScene extends Phaser.Scene {
  private layoutData: BuildingLayout | null = null;
  private ownedKey = '';
  private roomsKey = '';
  private staticImage: Phaser.GameObjects.Image | null = null;
  private staticFlip = 0;
  private readonly views = new Map<string, ObjectView>();
  private readonly roomLabels = new Map<string, Phaser.GameObjects.Text>();
  private readonly overflowLabels = new Map<string, Phaser.GameObjects.Text>();
  private plazaSign: Phaser.GameObjects.Text | null = null;
  private press: Phaser.GameObjects.GameObject[] = [];
  private flashes: Phaser.GameObjects.Image[] = [];
  private flashIn = 0;
  private smokeEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;
  private visuals: Visuals = { accident: null, big: false, scandal: 0 };
  private floaters: Phaser.GameObjects.Text[] = [];
  private unsubscribe: (() => void) | null = null;

  // Kamera
  private userCamera = false;
  private drag: { x: number; y: number; sx: number; sy: number; active: boolean } | null = null;
  private pinch: { dist: number } | null = null;
  private lastBackgroundTap = 0;

  constructor(private readonly game_: GameController) {
    super('OfficeScene');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#23262B').setRoundPixels(true);
    createTextures(this);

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

    this.unsubscribe = this.game_.onBurn((amount, source) =>
      this.spawnBurnText(amount, source === 'ui' ? null : source),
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
    this.updateFlashes(delta);
  }

  /* ------------------------------------------------------------ Layout */

  private syncLayout(force: boolean): void {
    const { owned } = this.game_.state;
    const key = CHANNEL_IDS.map((id) => owned[id]).join(',');
    if (!force && key === this.ownedKey) return;
    this.ownedKey = key;
    this.applyLayout(computeLayout(owned));
  }

  private applyLayout(layout: BuildingLayout): void {
    this.layoutData = layout;

    const roomsKey = layout.rooms.map((r) => r.id).join(',');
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
      }
    }
    for (const obj of layout.objects) {
      if (!this.views.has(obj.id)) this.views.set(obj.id, this.createView(obj));
    }

    this.syncOverflow(layout);
    if (roomsChanged) {
      this.placePress();
      if (!this.userCamera) this.fitCamera();
      else this.clampCamera();
    }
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
      if (this.roomLabels.has(room.id)) continue;
      const p = signPosition(room);
      const label = this.add
        .text(p.x, p.y, room.sign, {
          fontFamily: 'VT323',
          fontSize: '8px',
          color: '#2B2420',
          backgroundColor: '#F3EBD8',
          padding: { x: 2, y: 0 },
        })
        .setOrigin(0.5)
        .setResolution(4)
        .setDepth(isoDepth(room.x, room.y, 5));
      this.roomLabels.set(room.id, label);
    }

    if (!this.plazaSign) {
      this.plazaSign = this.add
        .text(0, 0, 'BUNDESAMT FÜR\nMITTELABFLUSS', {
          fontFamily: 'VT323',
          fontSize: '8px',
          color: '#FFCF3F',
          backgroundColor: '#2B2420',
          align: 'center',
          padding: { x: 2, y: 1 },
        })
        .setOrigin(0.5, 1)
        .setResolution(4);
    }
    const s = isoToScreen(layout.plaza.x + 0.5, layout.plaza.y + 0.5, 6);
    this.plazaSign.setPosition(s.x, s.y).setDepth(isoDepth(layout.plaza.x, layout.plaza.y, 5));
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
    if (obj.kind === 'stove' || obj.kind === 'bin') {
      const fp = FIRE_POINT[obj.kind];
      fire = this.add
        .sprite(pos.x + fp.x, pos.y + fp.y, 'fire-m', 0)
        .setOrigin(0.5, 1)
        .setDepth(depth + 1);
      const sp = SMOKE_POINT[obj.kind];
      smoke = { x: pos.x + sp.x, y: pos.y + sp.y };
      burnAnchor = { x: smoke.x, y: smoke.y - 4 };
      const anchor = burnAnchor;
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
        },
      );
    }

    const view: ObjectView = {
      obj,
      sprite,
      fire,
      smoke,
      burnAnchor,
      smokeIn: Math.random() * 800,
      grey: false,
    };
    this.applyViewState(view);
    return view;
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
        label = this.add
          .text(p.x, p.y, '', {
            fontFamily: 'VT323',
            fontSize: '8px',
            color: '#FFCF3F',
            backgroundColor: '#2B2420',
            padding: { x: 2, y: 1 },
          })
          .setOrigin(0.5)
          .setResolution(4)
          .setDepth(OVERLAY_DEPTH - 3);
        this.overflowLabels.set(id, label);
      }
      label.setText(lines.join('\n'));
    }
  }

  /* ----------------------------------------------------------- Zustände */

  private syncVisuals(force: boolean): void {
    const s = this.game_.state;
    const next: Visuals = {
      accident: s.accident?.target ?? null,
      big: isRushActive(s) || isDecember(s.elapsedInYear),
      scandal: scandalLevel(s),
    };
    const v = this.visuals;
    if (
      !force &&
      next.accident === v.accident &&
      next.big === v.big &&
      next.scandal === v.scandal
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
      view.fire.setVisible(!grey);
      const size: FireSize =
        obj.kind === 'stove' ? (this.visuals.big ? 'l' : 'm') : this.visuals.big ? 'm' : 's';
      const key = `fire-${size}`;
      if (!grey && view.fire.anims.currentAnim?.key !== key) {
        view.fire.anims.play({ key, startFrame: Math.abs(obj.unit + 1) % FIRE_FRAMES });
      } else if (grey) {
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
      view.smokeIn -= delta;
      if (view.smokeIn > 0) continue;
      const base = view.obj.kind === 'stove' ? 650 : 1400;
      view.smokeIn = (big ? base / 2 : base) * (0.7 + Math.random() * 0.6);
      this.smokeEmitter.emitParticleAt(view.smoke.x + Phaser.Math.Between(-1, 1), view.smoke.y, 1);
    }
  }

  /* ---------------------------------------------------------- Verbrennen */

  private defaultBurnAnchor(): { x: number; y: number } {
    return this.views.get('dienstofen')?.burnAnchor ?? { x: 0, y: 0 };
  }

  private spawnBurnText(amount: number, at: { x: number; y: number } | null): void {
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

  /** Größte Zoomstufe, bei der das ganze Gebäude samt Vorplatz sichtbar ist. */
  private fitCamera(): void {
    if (!this.layoutData) return;
    const b = layoutScreenBounds(this.layoutData);
    const cam = this.cameras.main;
    const { width, height } = this.scale.gameSize;
    // Unten liegt der Stempel „Geldschein verbrennen“ über der Szene.
    const reserve = height > 3 * FIT_BOTTOM_RESERVE ? FIT_BOTTOM_RESERVE : 0;
    const fit = Math.min(width / b.width, (height - reserve) / b.height);
    const zoom = [...ZOOMS].reverse().find((z) => z <= fit) ?? ZOOMS[0];
    cam.setZoom(zoom);
    cam.centerOn(
      Math.round(b.x + b.width / 2),
      Math.round(b.y + b.height / 2 + reserve / 2 / zoom),
    );
    cam.setScroll(Math.round(cam.scrollX), Math.round(cam.scrollY));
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
};
