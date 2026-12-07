import Phaser from 'phaser';
import { formatMoney } from '../core/format';
import type { GameController } from '../game';
import { integerZoom, isoDepth, isoToScreen, TILE_H, TILE_W } from './iso';

/** Größe des Dienstzimmers in Kacheln (Rang 1). */
const ROOM = 8;
const WALL_HEIGHT = 48;

const C = {
  floorA: 0x8a8f86,
  floorB: 0x7d8279,
  floorLine: 0x5d625a,
  wallLeft: 0xd9c49a,
  wallRight: 0xcdbf9f,
  wallTop: 0x6b4a2f,
  window: 0x23262b,
  windowLight: 0xffcf3f,
  stoveDark: 0x3a3a3a,
  stoveMid: 0x4a4a4a,
  stoveLight: 0x5a5a5a,
  fire: 0xf07a22,
  ember: 0xffcf3f,
  binSide: 0x808080,
  binSideDark: 0x6a6a6a,
  desk: 0x6b4a2f,
  deskTop: 0x8a6440,
  paper: 0xf3ebd8,
  smoke: 0x8c8c8c,
} as const;

interface BoxColors {
  top: number;
  left: number;
  right: number;
}

interface Smoke {
  rect: Phaser.GameObjects.Rectangle;
  vy: number;
  life: number;
}

/**
 * Platzhalter-Szene für Rang 1: das eigene Dienstzimmer, isometrisch.
 * Alle Objekte sind gezeichnete Iso-Klötze, bis die Pixel-Art da ist.
 */
export class OfficeScene extends Phaser.Scene {
  private world!: Phaser.GameObjects.Container;
  private fire!: Phaser.GameObjects.Graphics;
  private bin!: Phaser.GameObjects.Graphics;
  private desk!: Phaser.GameObjects.Graphics;
  private stoveAnchor = { x: 0, y: 0 };
  private smoke: Smoke[] = [];
  private smokeTimer = 0;
  private unsubscribe: (() => void) | null = null;

  constructor(private readonly game_: GameController) {
    super('OfficeScene');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#23262B');
    this.world = this.add.container(0, 0);

    this.drawFloor();
    this.drawWalls();
    this.drawStove(5, 1);
    this.desk = this.drawDesk(2, 2);
    this.bin = this.drawBin(1, 5);
    this.world.sort('depth');

    this.unsubscribe = this.game_.onBurn((amount) => this.spawnBurnText(amount));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.unsubscribe?.());

    this.scale.on(Phaser.Scale.Events.RESIZE, () => this.layout());
    this.layout();
  }

  override update(_time: number, delta: number): void {
    this.game_.update(delta);

    const { owned } = this.game_.state;
    this.bin.setVisible(owned.papierkorb > 0);
    this.desk.setVisible(owned.sachbearbeitung > 0);

    // Das Feuer flackert und wird mit jedem Ofen größer.
    const intensity = Math.min(1 + owned.kanonenofen * 0.15 + owned.papierkorb * 0.05, 3);
    this.fire.setScale(1, intensity * (0.9 + Math.random() * 0.2));

    this.updateSmoke(delta, owned.kanonenofen + owned.papierkorb);
  }

  /** Zentriert das Zimmer und wählt den größten ganzzahligen Zoom. */
  private layout(): void {
    const { width, height } = this.scale.gameSize;
    const contentW = ROOM * TILE_W + 32;
    const contentH = ROOM * TILE_H + WALL_HEIGHT + 64;
    const zoom = integerZoom(width, height, contentW, contentH);
    const cam = this.cameras.main;
    cam.setZoom(zoom);
    cam.centerOn(0, (ROOM * TILE_H) / 2 - WALL_HEIGHT / 2);
  }

  private drawFloor(): void {
    const g = this.add.graphics();
    for (let x = 0; x < ROOM; x++) {
      for (let y = 0; y < ROOM; y++) {
        const p = isoToScreen(x, y);
        g.fillStyle((x + y) % 2 === 0 ? C.floorA : C.floorB);
        g.lineStyle(1, C.floorLine, 0.5);
        const pts = [
          new Phaser.Math.Vector2(p.x, p.y),
          new Phaser.Math.Vector2(p.x + TILE_W / 2, p.y + TILE_H / 2),
          new Phaser.Math.Vector2(p.x, p.y + TILE_H),
          new Phaser.Math.Vector2(p.x - TILE_W / 2, p.y + TILE_H / 2),
        ];
        g.fillPoints(pts, true);
        g.strokePoints(pts, true);
      }
    }
    this.world.add(g);
  }

  private drawWalls(): void {
    const g = this.add.graphics();
    const origin = isoToScreen(0, 0);
    const right = isoToScreen(ROOM, 0);
    const left = isoToScreen(0, ROOM);

    // Rechte Rückwand (entlang x)
    g.fillStyle(C.wallRight);
    g.fillPoints(
      [
        new Phaser.Math.Vector2(origin.x, origin.y),
        new Phaser.Math.Vector2(right.x, right.y),
        new Phaser.Math.Vector2(right.x, right.y - WALL_HEIGHT),
        new Phaser.Math.Vector2(origin.x, origin.y - WALL_HEIGHT),
      ],
      true,
    );
    // Linke Rückwand (entlang y)
    g.fillStyle(C.wallLeft);
    g.fillPoints(
      [
        new Phaser.Math.Vector2(origin.x, origin.y),
        new Phaser.Math.Vector2(left.x, left.y),
        new Phaser.Math.Vector2(left.x, left.y - WALL_HEIGHT),
        new Phaser.Math.Vector2(origin.x, origin.y - WALL_HEIGHT),
      ],
      true,
    );
    // Mauerkrone
    g.lineStyle(2, C.wallTop);
    g.lineBetween(left.x, left.y - WALL_HEIGHT, origin.x, origin.y - WALL_HEIGHT);
    g.lineBetween(origin.x, origin.y - WALL_HEIGHT, right.x, right.y - WALL_HEIGHT);

    // Fenster in der linken Wand mit Blick auf den Innenhof
    const w0 = isoToScreen(0, 2);
    const w1 = isoToScreen(0, 4);
    g.fillStyle(C.window);
    g.fillPoints(
      [
        new Phaser.Math.Vector2(w0.x, w0.y - 14),
        new Phaser.Math.Vector2(w1.x, w1.y - 14),
        new Phaser.Math.Vector2(w1.x, w1.y - 38),
        new Phaser.Math.Vector2(w0.x, w0.y - 38),
      ],
      true,
    );
    g.fillStyle(C.windowLight);
    g.fillRect(w0.x - 12, w0.y - 30, 2, 2);

    // Türschild an der rechten Wand
    const s = isoToScreen(2, 0);
    g.fillStyle(C.paper);
    g.fillRect(s.x - 2, s.y - 34, 14, 8);
    this.world.add(g);

    const label = this.add
      .text(s.x + 5, s.y - 30, 'Z 4', { fontFamily: 'VT323', fontSize: '8px', color: '#2B2420' })
      .setOrigin(0.5)
      .setResolution(4);
    this.world.add(label);
  }

  /** Zeichnet einen Iso-Quader auf Kachel (x, y) mit Grundfläche w×d Kacheln und Höhe h in Pixeln. */
  private isoBox(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    w: number,
    d: number,
    h: number,
    colors: BoxColors,
    z = 0,
  ): void {
    const a = isoToScreen(x, y, z);
    const b = isoToScreen(x + w, y, z);
    const c = isoToScreen(x + w, y + d, z);
    const e = isoToScreen(x, y + d, z);
    const V = Phaser.Math.Vector2;
    g.fillStyle(colors.left);
    g.fillPoints(
      [new V(e.x, e.y), new V(c.x, c.y), new V(c.x, c.y - h), new V(e.x, e.y - h)],
      true,
    );
    g.fillStyle(colors.right);
    g.fillPoints(
      [new V(c.x, c.y), new V(b.x, b.y), new V(b.x, b.y - h), new V(c.x, c.y - h)],
      true,
    );
    g.fillStyle(colors.top);
    g.fillPoints(
      [new V(a.x, a.y - h), new V(b.x, b.y - h), new V(c.x, c.y - h), new V(e.x, e.y - h)],
      true,
    );
  }

  private drawStove(x: number, y: number): void {
    const g = this.add.graphics();
    // Korpus
    this.isoBox(g, x, y, 1, 1, 20, { top: C.stoveLight, left: C.stoveMid, right: C.stoveDark });
    // Ofenrohr
    this.isoBox(
      g,
      x + 0.35,
      y + 0.35,
      0.3,
      0.3,
      28,
      { top: C.stoveDark, left: C.stoveMid, right: C.stoveDark },
      20,
    );
    g.setDepth(isoDepth(x, y));
    this.world.add(g);

    // Ofenklappe mit Feuer (vordere linke Seite)
    const front = isoToScreen(x + 0.5, y + 1);
    this.fire = this.add.graphics({ x: front.x, y: front.y - 4 });
    this.fire.fillStyle(C.fire);
    this.fire.fillRect(-4, -8, 8, 8);
    this.fire.fillStyle(C.ember);
    this.fire.fillRect(-2, -5, 4, 5);
    this.fire.setDepth(isoDepth(x, y, 1));
    this.world.add(this.fire);

    this.stoveAnchor = isoToScreen(x + 0.5, y + 0.5, 48);

    // Klickfläche: die gesamte Silhouette des Ofens
    const top = isoToScreen(x, y, 48);
    const hit = new Phaser.Geom.Rectangle(top.x - TILE_W / 2, top.y, TILE_W, 48 + TILE_H);
    g.setInteractive(hit, Phaser.Geom.Rectangle.Contains);
    g.input!.cursor = 'pointer';
    g.on('pointerdown', () => this.game_.clickBurn());
  }

  private drawDesk(x: number, y: number): Phaser.GameObjects.Graphics {
    const g = this.add.graphics();
    this.isoBox(g, x, y, 2, 1, 12, { top: C.deskTop, left: C.desk, right: 0x553a24 });
    // Aktenstapel
    this.isoBox(
      g,
      x + 0.2,
      y + 0.2,
      0.5,
      0.5,
      6,
      { top: C.paper, left: 0xcdbf9f, right: 0xb8a988 },
      12,
    );
    g.setDepth(isoDepth(x, y)).setVisible(false);
    this.world.add(g);
    return g;
  }

  private drawBin(x: number, y: number): Phaser.GameObjects.Graphics {
    const g = this.add.graphics();
    this.isoBox(g, x + 0.25, y + 0.25, 0.5, 0.5, 10, {
      top: C.fire,
      left: C.binSide,
      right: C.binSideDark,
    });
    g.setDepth(isoDepth(x, y)).setVisible(false);
    this.world.add(g);
    return g;
  }

  private spawnBurnText(amount: number): void {
    const { x, y } = this.stoveAnchor;
    const text = this.add
      .text(x + Phaser.Math.Between(-6, 6), y, `+${formatMoney(amount)}`, {
        fontFamily: 'VT323',
        fontSize: '10px',
        color: '#FFCF3F',
      })
      .setOrigin(0.5)
      .setResolution(4);
    this.world.add(text);
    this.tweens.add({
      targets: text,
      y: y - 24,
      alpha: 0,
      duration: 900,
      ease: 'Stepped',
      easeParams: [6],
      onComplete: () => text.destroy(),
    });
  }

  private updateSmoke(delta: number, sources: number): void {
    // Rauch aus dem Ofenrohr: mehr Kanäle → mehr Rauch.
    this.smokeTimer -= delta;
    if (this.smokeTimer <= 0) {
      this.smokeTimer = Math.max(120, 600 - sources * 40);
      const rect = this.add.rectangle(
        this.stoveAnchor.x + Phaser.Math.Between(-1, 1),
        this.stoveAnchor.y - 6,
        2,
        2,
        C.smoke,
      );
      this.world.add(rect);
      this.smoke.push({ rect, vy: 8 + Math.random() * 6, life: 1600 });
    }
    for (const s of this.smoke) {
      s.life -= delta;
      s.rect.y -= (s.vy * delta) / 1000;
      s.rect.x += Math.sin(s.life / 200) * 0.05;
      s.rect.setAlpha(Math.max(s.life / 1600, 0));
    }
    this.smoke = this.smoke.filter((s) => {
      if (s.life > 0) return true;
      s.rect.destroy();
      return false;
    });
  }
}
