import Phaser from 'phaser';
import { TapCounter, treeStage, xmasActive } from '../ui/xmas';
import { isoDepth, isoToScreen } from './iso';
import type { BuildingLayout } from './layout';
import { createXmasTextures, HAT_KEY, treeKey, treeSize } from './textures-xmas';
import { TREE_STAGES, treeTile } from './xmasLayout';

/*
 * Weihnachts-Gimmicks in der Szene (GDD 14), rein kosmetisch nach dem echten Datum (src/ui/xmas.ts):
 *  - Weihnachtsbaum vorn auf dem Vorplatz, der mit dem Rang wächst,
 *  - Weihnachtsmützen über den Köpfen des Personals (Schreibtische, Figuren, Beratung),
 *  - Lametta-Easter-Egg: 24 Klicks auf den Baum lassen Lametta regnen und verleihen den versteckten Orden.
 * Leistung: Mützen sind einfache Bilder aus einem Pool, ihre Lage wird höchstens alle `HAT_SYNC_MS` neu gesetzt.
 */

/** So oft wird geprüft, ob gerade Advent ist (ms). */
const SEASON_CHECK_MS = 30_000;
/** So oft werden die Mützen neu ausgerichtet (ms). */
const HAT_SYNC_MS = 400;
const OVERLAY_DEPTH = 1_000_000;
/**
 * Mützen liegen über der Welt (unter Schildern und Partikeln): Die Sortierpunkte von Möbeln hinter einer Figur
 * (Kaffeemaschine, Kühlschrank) liegen oft vor ihrem Fußpunkt und würden die Mütze sonst abschneiden. Der Kopf
 * ist ohnehin das Oberste der Figur, und vordere Wände sind in der Szene aufgeschnitten.
 */
const HAT_DEPTH = OVERLAY_DEPTH - 6;
const LAMETTA_COLORS = [0xe8edf2, 0xb8c2cc, 0xffffff, 0xd9c49a] as const;

/** Kopf einer Person in Weltpixeln (Oberkante, Mitte). */
export interface HeadSpot {
  readonly x: number;
  readonly y: number;
}

export class XmasDecor {
  private active = false;
  private checkIn = 0;
  private hatIn = 0;
  private tree: Phaser.GameObjects.Image | null = null;
  private treeFor = '';
  private hats: Phaser.GameObjects.Image[] = [];
  private readonly counter = new TapCounter();
  private raining = false;
  /** Wird beim 24. Klick aufgerufen (Orden verleihen). */
  onLametta: (() => void) | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly reducedMotion: boolean,
    private readonly heads: () => HeadSpot[],
    private readonly isDragging: () => boolean,
  ) {}

  /** Advent nach Geräteuhr (für Tests und die Anzeige). */
  get enabled(): boolean {
    return this.active;
  }

  update(delta: number, layout: BuildingLayout | null): void {
    this.checkIn -= delta;
    if (this.checkIn <= 0) {
      this.checkIn = SEASON_CHECK_MS;
      const now = xmasActive();
      if (now !== this.active) {
        this.active = now;
        if (now) createXmasTextures(this.scene);
        else this.clear();
      }
    }
    if (!this.active || !layout) return;
    this.syncTree(layout);
    this.hatIn -= delta;
    if (this.hatIn <= 0) {
      this.hatIn = HAT_SYNC_MS;
      this.syncHats();
    }
  }

  /** Baum an die Stufe des Rangs anpassen (neu nur bei Rangwechsel oder anderem Vorplatz). */
  private syncTree(layout: BuildingLayout): void {
    const stage = treeStage(layout.rank);
    const tile = treeTile(layout, stage);
    const key = `${stage}|${tile.x}|${tile.y}`;
    if (key === this.treeFor) return;
    this.treeFor = key;
    this.tree?.destroy();
    const size = treeSize(stage);
    const { k } = TREE_STAGES[stage];
    const pos = isoToScreen(tile.x, tile.y);
    const tree = this.scene.add
      .image(pos.x, pos.y, treeKey(stage))
      .setOrigin(size.ax / size.width, size.ay / size.height)
      .setDepth(isoDepth(tile.x + k / 2, tile.y + k / 2, 2));
    tree.setInteractive({ useHandCursor: true, pixelPerfect: true, alphaTolerance: 1 });
    tree.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      if (pointer.button !== 0 || this.isDragging()) return;
      this.tap();
    });
    tree.setData('xmasTree', stage);
    this.tree = tree;
  }

  /** Ein Klick auf den Baum: kurz glitzern, beim 24. Klick in Folge Lametta-Regen und Orden. */
  tap(): boolean {
    const tree = this.tree;
    if (!tree || !this.active) return false;
    this.sparkle(tree);
    if (!this.counter.tap(this.scene.time.now)) return false;
    this.lamettaRain();
    this.onLametta?.();
    return true;
  }

  /** Anzahl Klicks in Folge (für Tests im Browser). */
  get taps(): number {
    return this.counter.count;
  }

  private syncHats(): void {
    const spots = this.heads();
    while (this.hats.length < spots.length) {
      this.hats.push(this.scene.add.image(0, 0, HAT_KEY).setOrigin(0.5, 1));
    }
    this.hats.forEach((hat, i) => {
      const spot = spots[i];
      if (!spot) {
        hat.setVisible(false);
        return;
      }
      // Krempe sitzt eine Pixelzeile unter der Oberkante des Kopfs.
      hat
        .setPosition(Math.round(spot.x), Math.round(spot.y) + 2)
        .setDepth(HAT_DEPTH)
        .setVisible(true);
    });
  }

  /** Ein paar Glitzerpunkte am Baum. */
  private sparkle(tree: Phaser.GameObjects.Image): void {
    const b = tree.getBounds();
    for (let i = 0; i < 3; i++) {
      const x = Math.round(b.x + b.width * (0.25 + Math.random() * 0.5));
      const y = Math.round(b.y + b.height * (0.2 + Math.random() * 0.6));
      const dot = this.scene.add
        .rectangle(x, y, 1, 1, LAMETTA_COLORS[i % LAMETTA_COLORS.length]!)
        .setOrigin(0, 0)
        .setDepth(OVERLAY_DEPTH - 1);
      this.scene.time.delayedCall(this.reducedMotion ? 400 : 300, () => dot.destroy());
    }
  }

  /** Lametta-Regen über dem sichtbaren Bild. Mit „Bewegung reduzieren“: stehende Fäden, die kurz zu sehen sind. */
  lamettaRain(): void {
    if (this.raining) return;
    this.raining = true;
    const view = this.scene.cameras.main.worldView;
    const zoom = this.scene.cameras.main.zoom;
    const count = this.reducedMotion ? 30 : 120;
    const px = Math.max(1, Math.round(1 / zoom));
    let left = count;
    const done = (): void => {
      left -= 1;
      if (left <= 0) this.raining = false;
    };
    for (let i = 0; i < count; i++) {
      const x = Math.round(view.x + Math.random() * view.width);
      const len = (3 + Math.floor(Math.random() * 5)) * px;
      const strand = this.scene.add
        .rectangle(x, 0, px, len, LAMETTA_COLORS[i % LAMETTA_COLORS.length]!)
        .setOrigin(0, 0)
        .setDepth(OVERLAY_DEPTH - 1);
      if (this.reducedMotion) {
        strand.setY(Math.round(view.y + Math.random() * view.height));
        this.scene.time.delayedCall(2000, () => {
          strand.destroy();
          done();
        });
        continue;
      }
      strand.setY(Math.round(view.y - len - Math.random() * view.height * 0.6));
      this.scene.tweens.add({
        targets: strand,
        y: Math.round(view.y + view.height + len),
        x: x + Math.round((Math.random() - 0.5) * 12 * px),
        duration: 2200 + Math.random() * 1600,
        ease: 'Stepped',
        easeParams: [14],
        onComplete: () => {
          strand.destroy();
          done();
        },
      });
    }
  }

  private clear(): void {
    this.tree?.destroy();
    this.tree = null;
    this.treeFor = '';
    for (const hat of this.hats) hat.destroy();
    this.hats = [];
  }

  destroy(): void {
    this.clear();
  }
}
