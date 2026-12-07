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
    private readonly labelStyle: PixelLabelStyle,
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
    const layout = layoutPixelText(text, align);
    const width = Math.max(1, (layout.width + padX * 2) * size);
    const height = Math.max(1, (layout.height + padY * 2) * size);
    const tex = this.scene.textures.get(this.texKey) as Phaser.Textures.CanvasTexture;
    tex.setSize(width, height);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, width, height);
    if (background !== undefined) {
      ctx.fillStyle = hex(background);
      ctx.fillRect(0, 0, width, height);
    }
    ctx.fillStyle = hex(color);
    for (const [px, py] of layout.pixels) {
      ctx.fillRect((padX + px) * size, (padY + py) * size, size, size);
    }
    tex.refresh();
    this.setTexture(this.texKey);
    this.setSizeToFrame();
    return this;
  }

  override destroy(fromScene?: boolean): void {
    const textures = this.scene?.textures;
    super.destroy(fromScene);
    if (textures?.exists(this.texKey)) textures.remove(this.texKey);
  }
}

function hex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}
