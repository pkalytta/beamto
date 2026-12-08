/**
 * Namensschilder und Türschild-Langnamen in der Szene (GDD 14).
 *
 *  - Figuren und Schreibtische: Antippen zeigt ein kurzes Namensschild mit Name, Funktion und Spruch.
 *    Erneutes Antippen wechselt den Spruch; nach ein paar Sekunden oder beim Tipp ins Leere verschwindet es.
 *  - Türschilder: Unter dem Kürzel steht der Langname, sobald man nah genug heranzoomt (ab Zoom 3) oder das
 *    Schild antippt. Das Schild selbst ist nicht interaktiv (Objekte darunter haben Vorrang); der Tipp wird über
 *    den Szenen-Tipp ins Leere erkannt.
 *  - Sachgebiets-Schreibtische: erster Tipp zeigt das Namensschild, zweiter Tipp öffnet das Organigramm.
 *
 * Alles als PixelLabel (Pixelschrift), skaliert wie die übrigen Schilder (labelScaleFor). Die Texte kommen aus
 * nameTexts.ts. OfficeScene meldet nur neue Schilder, Objekte und Figuren an und ruft `update` auf.
 */
import Phaser from 'phaser';
import type { GameController } from '../game';
import type { FigurePlacement } from './figures';
import type { BuildingLayout, PlacedObject, Room } from './layout';
import {
  deskTag,
  doorLabelText,
  doorTitle,
  figureTag,
  hasNameTag,
  kometTag,
  nameContext,
  nameContextKey,
  nameTagText,
  type NameContext,
  type NameTag,
} from './nameTexts';
import { PAL } from './pixels';
import { labelScaleFor, PixelLabel } from './pixelLabel';

/** Ab diesem Kamera-Zoom stehen die Langnamen dauerhaft unter den Türschildern. */
export const DOOR_NAMES_ZOOM = 3;
/** So lange bleibt ein angetipptes Schild stehen (ms). */
const SHOW_MS = 5000;
/** Bis zu dieser Zeigerbewegung (px) gilt ein Loslassen als Tippen, nicht als Ziehen. */
const TAP_DISTANCE = 4;
const DOOR_DEPTH = 1_000_000 - 5;
const TAG_DEPTH = 1_000_001;

interface Door {
  readonly roomId: string;
  readonly sign: PixelLabel;
  long: PixelLabel | null;
  /** Bis zu dieser Zeit (scene.time.now) angetippt sichtbar. */
  until: number;
}

/** Woran ein Namensschild hängt (Figuren sind Sprites, die Berater:innen im Glaskasten Bilder). */
type TagAnchor = Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;

interface ActiveTag {
  readonly key: string;
  readonly anchor: TagAnchor;
  readonly label: PixelLabel;
  until: number;
}

function isTap(pointer: Phaser.Input.Pointer): boolean {
  return pointer.button === 0 && pointer.getDistance() <= TAP_DISTANCE;
}

export class Nameplates {
  private readonly doors = new Map<string, Door>();
  private tag: ActiveTag | null = null;
  /** Wie oft ein Schild angetippt wurde (Spruch wechselt). */
  private readonly taps = new Map<string, number>();
  private ctx: NameContext;
  private ctxKey = '';
  private rooms = new Map<string, Room>();
  private layout: BuildingLayout | null = null;
  private zoom = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly game: GameController,
  ) {
    this.ctx = nameContext(game.state);
    this.ctxKey = nameContextKey(this.ctx);
    // Tipp ins Leere: Türschild unter dem Zeiger zeigt seinen Langnamen, sonst verschwindet das Namensschild.
    // Türschilder sind bewusst nicht interaktiv, damit sie keine Taps auf Objekte darunter abfangen.
    scene.input.on(
      Phaser.Input.Events.POINTER_UP,
      (pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
        if (over.length > 0 || !isTap(pointer)) return;
        const door = this.doorAt(pointer.worldX, pointer.worldY);
        if (door) this.toggleDoor(door);
        else this.hideTag();
      },
    );
  }

  /** Neues Türschild: antippbar, Langname darunter. */
  attachDoor(sign: PixelLabel, room: Room): void {
    const door: Door = { roomId: room.id, sign, long: null, until: 0 };
    this.doors.set(room.id, door);
    this.rooms.set(room.id, room);
    this.syncDoor(door);
    sign.once(Phaser.GameObjects.Events.DESTROY, () => {
      door.long?.destroy();
      if (this.doors.get(room.id) === door) this.doors.delete(room.id);
    });
  }

  /** Neues Objekt der Szene: Schreibtische bekommen ein Namensschild beim Antippen. */
  attachObject(obj: PlacedObject, sprite: Phaser.GameObjects.Sprite): void {
    if (!hasNameTag(obj.kind)) return;
    if (!sprite.input) {
      sprite.setInteractive({ useHandCursor: true, pixelPerfect: true, alphaTolerance: 1 });
    }
    sprite.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      if (!isTap(pointer)) return;
      const room = this.rooms.get(obj.room);
      if (!room) return;
      this.showTag(obj.id, sprite, (tap) => deskTag(obj, room, this.ctx, tap));
    });
  }

  /** Neue Figur (ambient.ts): Namensschild beim Antippen. */
  attachFigure(place: FigurePlacement, sprite: Phaser.GameObjects.Sprite): void {
    sprite.setInteractive({ useHandCursor: true, pixelPerfect: true, alphaTolerance: 1 });
    sprite.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      if (!isTap(pointer)) return;
      this.showTag(place.id, sprite, (tap) => figureTag(place, this.ctx, tap));
    });
  }

  /** Komet-Figur im Glaskasten (consultingSite.ts): Namensschild beim Antippen. */
  attachKomet(id: string, image: Phaser.GameObjects.Image): void {
    image.setInteractive({ useHandCursor: true, pixelPerfect: true, alphaTolerance: 1 });
    image.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      if (!isTap(pointer)) return;
      this.showTag(id, image, (tap) => kometTag(id, tap));
    });
  }

  /** Zeigt gerade das Namensschild zu diesem Objekt? (Sachgebiets-Schreibtische: zweiter Tipp öffnet das Organigramm.) */
  isTagShowing(key: string): boolean {
    return this.tag !== null && this.tag.key === key && this.tag.until > this.scene.time.now;
  }

  /** Bekäme dieser Schreibtisch beim Antippen ein Namensschild (sitzt dort jemand)? */
  hasDeskTag(obj: PlacedObject): boolean {
    const room = this.rooms.get(obj.room);
    return hasNameTag(obj.kind) && room !== undefined && deskTag(obj, room, this.ctx, 0) !== null;
  }

  private doorAt(x: number, y: number): Door | null {
    for (const door of this.doors.values()) {
      if (door.sign.visible && door.sign.getBounds().contains(x, y)) return door;
    }
    return null;
  }

  private toggleDoor(door: Door): void {
    const now = this.scene.time.now;
    door.until = door.until > now ? 0 : now + SHOW_MS;
    this.syncDoor(door);
  }

  /** Pro Frame: Zoom, Spielstand (Namen, OEs), Umbauten und Ablaufzeiten nachführen. */
  update(zoom: number, layout: BuildingLayout | null): void {
    const layoutChanged = layout !== null && layout !== this.layout;
    if (layoutChanged) {
      this.layout = layout;
      this.rooms = new Map(layout.rooms.map((r) => [r.id, r]));
    }
    const ctx = nameContext(this.game.state);
    const key = nameContextKey(ctx);
    const ctxChanged = key !== this.ctxKey;
    if (ctxChanged) {
      this.ctx = ctx;
      this.ctxKey = key;
    }
    const zoomChanged = zoom !== this.zoom;
    this.zoom = zoom;
    const dirty = layoutChanged || ctxChanged || zoomChanged;
    const now = this.scene.time.now;
    for (const door of this.doors.values()) {
      const expired = door.until > 0 && door.until <= now;
      if (expired) door.until = 0;
      if (dirty || expired) this.syncDoor(door);
    }
    const tag = this.tag;
    if (tag) {
      if (tag.until <= now || !tag.anchor.active) this.hideTag();
      else this.placeTag(tag);
    }
  }

  /** Langname eines Türschilds zeigen oder verbergen und an Zoom und Text anpassen. */
  private syncDoor(door: Door): void {
    const show = this.zoom >= DOOR_NAMES_ZOOM || door.until > this.scene.time.now;
    if (!show) {
      door.long?.setVisible(false);
      return;
    }
    const room = this.rooms.get(door.roomId);
    const title = room ? doorTitle(room, this.ctx) : null;
    if (!title) {
      door.long?.setVisible(false);
      return;
    }
    const text = doorLabelText(title);
    if (!door.long) {
      door.long = new PixelLabel(this.scene, 0, 0, text, {
        color: PAL.ink,
        background: PAL.folder,
        padX: 2,
        padY: 1,
      })
        .setOrigin(0.5, 0)
        .setDepth(DOOR_DEPTH);
    } else {
      door.long.setText(text);
    }
    const scale = labelScaleFor(this.zoom || 1);
    const { sign } = door;
    door.long
      .setScale(scale)
      .setPosition(sign.x, Math.round(sign.y + (sign.height / 2 + 1) * scale))
      .setVisible(sign.visible);
  }

  private showTag(key: string, anchor: TagAnchor, make: (tap: number) => NameTag | null): void {
    const same = this.tag?.key === key;
    const tap = same ? (this.taps.get(key) ?? 0) + 1 : (this.taps.get(key) ?? 0);
    this.taps.set(key, tap);
    const tag = make(tap);
    if (!tag) return;
    const text = nameTagText(tag);
    const until = this.scene.time.now + SHOW_MS;
    if (same && this.tag) {
      this.tag.label.setText(text);
      this.tag.until = until;
      this.placeTag(this.tag);
      return;
    }
    this.hideTag();
    const label = new PixelLabel(this.scene, 0, 0, text, {
      color: PAL.ink,
      background: PAL.paper,
      padX: 3,
      padY: 2,
    })
      .setOrigin(0.5, 1)
      .setDepth(TAG_DEPTH);
    this.tag = { key, anchor, label, until };
    this.placeTag(this.tag);
  }

  private placeTag(tag: ActiveTag): void {
    const zoom = this.scene.cameras.main.zoom;
    const { anchor } = tag;
    const top = anchor.y - anchor.displayHeight * anchor.originY;
    tag.label.setScale(labelScaleFor(zoom)).setPosition(Math.round(anchor.x), Math.round(top - 2));
  }

  private hideTag(): void {
    this.tag?.label.destroy();
    this.tag = null;
  }
}
