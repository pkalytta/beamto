import Phaser from 'phaser';
import { layoutPixelText } from './pixelFont';

export interface PixelLabelStyle {
  /** Schriftfarbe. */
  readonly color: number;
  /** Hintergrundfarbe des Schilds; ohne: transparent. */
  readonly background?: number;
  /** Innenabstand in Schrift-Pixeln. */
  readonly padX?: number;
  readonly padY?: number;
  /** Ganzzahlige Vergrößerung der Schrift im Schild (z. B. 2 für das große „BAMA“). */
  readonly size?: number;
  readonly align?: 'left' | 'center';
  /** Rahmenfarbe: ein Schrift-Pixel breiter Rand mit abgeschnittenen Ecken (Sprechblase). */
  readonly border?: number;
  /** Zipfel unten mittig (Sprechblase), Höhe in Schrift-Pixeln; braucht `border`. */
  readonly tail?: number;
}

let nextId = 0;

/**
 * Bildschirm-Vergrößerung der Schilder: In der Übersicht ein Schrift-Pixel je Bildschirmpixel,
 * ab Zoom 2 doppelt. Die Schilder wachsen also nicht mit der Kamera mit und bleiben bei jeder Stufe ganzzahlig scharf.
 */
export function labelScreenScale(zoom: number): number {
  return zoom >= 2 ? 2 : 1;
}

/** Objekt-Skalierung, damit ein Schild auf dem Bildschirm `labelScreenScale` groß erscheint. */
export function labelScaleFor(zoom: number): number {
  return labelScreenScale(zoom) / zoom;
}

/**
 * Beschriftung in der Iso-Szene aus der Pixelschrift (pixelFont.ts). Jedes Schild hat eine eigene kleine
 * Canvas-Textur, die bei `setText` neu gezeichnet wird.
 */
export class PixelLabel extends Phaser.GameObjects.Image {
  private readonly texKey: string;
  private current: string | null = null;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    text: string,
    private labelStyle: PixelLabelStyle,
  ) {
    const key = `pixel-label-${nextId++}`;
    scene.textures.createCanvas(key, 1, 1);
    super(scene, x, y, key);
    this.texKey = key;
    scene.add.existing(this);
    this.setText(text);
  }

  get text(): string {
    return this.current ?? '';
  }

  setText(text: string): this {
    if (text === this.current) return this;
    this.current = text;
    const { color, background, padX = 2, padY = 1, size = 1, align = 'center' } = this.labelStyle;
    const { border } = this.labelStyle;
    const layout = layoutPixelText(text, align);
    // Mit Rahmen: ein Pixel Rand rundum, darunter der Zipfel.
    const edge = border === undefined ? 0 : 1;
    const tail = border === undefined ? 0 : (this.labelStyle.tail ?? 0);
    const w = layout.width + padX * 2 + edge * 2;
    const h = layout.height + padY * 2 + edge * 2;
    const width = Math.max(1, w * size);
    const height = Math.max(1, (h + tail) * size);
    const tex = this.scene.textures.get(this.texKey) as Phaser.Textures.CanvasTexture;
    tex.setSize(width, height);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, width, height);
    const px = (x: number, y: number, pw = 1, ph = 1): void =>
      ctx.fillRect(x * size, y * size, pw * size, ph * size);
    if (border === undefined) {
      if (background !== undefined) {
        ctx.fillStyle = hex(background);
        ctx.fillRect(0, 0, width, height);
      }
    } else {
      bubbleFrame(px, (c) => (ctx.fillStyle = hex(c)), w, h, tail, border, background);
    }
    ctx.fillStyle = hex(color);
    for (const [gx, gy] of layout.pixels) px(padX + edge + gx, padY + edge + gy);
    tex.refresh();
    this.setTexture(this.texKey);
    this.setSizeToFrame();
    return this;
  }

  /** Neue Farben, gleicher Text (z. B. Türschilder nach dem Corporate-Design-Relaunch). */
  restyle(style: PixelLabelStyle): this {
    const s = this.labelStyle;
    if (s.color === style.color && s.background === style.background) return this;
    this.labelStyle = { ...s, ...style };
    const text = this.current ?? '';
    this.current = null;
    return this.setText(text);
  }

  override destroy(fromScene?: boolean): void {
    const textures = this.scene?.textures;
    super.destroy(fromScene);
    if (textures?.exists(this.texKey)) textures.remove(this.texKey);
  }
}

/**
 * Sprechblase in Schrift-Pixeln: Rahmen mit abgeschnittenen Ecken (pixelig „rund“), Füllung, Zipfel unten mittig
 * (schräg nach rechts unten, die Spitze genau in der Mitte der Blase).
 */
function bubbleFrame(
  px: (x: number, y: number, w?: number, h?: number) => void,
  fill: (color: number) => void,
  w: number,
  h: number,
  tail: number,
  border: number,
  background: number | undefined,
): void {
  if (background !== undefined) {
    fill(background);
    px(1, 1, w - 2, h - 2);
  }
  fill(border);
  px(1, 0, w - 2, 1);
  px(1, h - 1, w - 2, 1);
  px(0, 1, 1, h - 2);
  px(w - 1, 1, 1, h - 2);
  if (tail <= 0) return;
  // Zipfel: Die Spitze sitzt in der Mitte (Spalte tip), die Öffnung im unteren Rand links davon.
  const tip = Math.floor(w / 2);
  const left = tip - tail;
  if (background !== undefined) {
    fill(background);
    px(left + 1, h - 1, tail - 1, 1);
    for (let i = 1; i < tail; i++) px(left + 1 + i, h - 1 + i, tail - 1 - i, 1);
  }
  fill(border);
  for (let i = 1; i <= tail; i++) {
    px(left + i, h - 1 + i, 1, 1);
    if (i < tail) px(tip, h - 1 + i, 1, 1);
  }
}

function hex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}
