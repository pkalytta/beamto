/**
 * Flurfunk in der Szene (GDD 14, „Sprechblasen fürs Personal“): kleine Pixel-Sprechblasen über den Köpfen.
 *
 * Die Regie (Takt, Sprecher, Spruch, erkannte Spieleraktionen) steckt in chatter.ts; hier wird nur gezeichnet.
 * Höchstens zwei Blasen gleichzeitig, beide werden wiederverwendet (eine Canvas-Textur je Blase, neu gezeichnet nur
 * beim Spruchwechsel). Mit „Bewegung reduzieren“ erscheinen sie ohne Aufploppen. Die Szene meldet Sprecher und Orte
 * über `BubbleSource` und ruft jedes Bild `update` auf.
 */
import Phaser from 'phaser';
import type { GameState } from '../core/state';
import { flurfunk } from '../ui/flurfunkStore';
import { xmasActive } from '../ui/xmas';
import {
  bubbleDuration,
  bubbleText,
  ChatterDirector,
  chatterSituation,
  chatterSnapshot,
  detectChatterEvents,
  MAX_BUBBLES,
  type ChatterAnchor,
  type ChatterSituation,
  type ChatterSnapshot,
  type ChatterSpeaker,
} from './chatter';
import { PAL } from './pixels';
import { labelScaleFor, PixelLabel } from './pixelLabel';

/** Unter den Namensschildern (nameplates.ts), über allem anderen. */
const BUBBLE_DEPTH = 1_000_000 + 0.5;
/** Zustandsvergleich und Lage nur alle so viele ms (der Rest des Bildes bleibt billig). */
const SAMPLE_MS = 150;
/** Höhe des Zipfels in Schrift-Pixeln. */
const TAIL = 3;
/** Abstand der Zipfelspitze über dem Kopf (Weltpixel). */
const HEAD_GAP = 1;
/** Rand (Bildschirmpixel), in dem kein Sprecher gewählt wird: Die Blase soll ganz zu sehen sein. */
const VIEW_INSET = { x: 40, top: 40, bottom: 8 } as const;
/** Aufploppen: so viele Schrift-Pixel tiefer starten, in zwei Stufen nach oben. */
const POP_PX = 2;
const POP_MS = 120;
/** So viele Sprecher werden höchstens probiert, wenn eine Blase eine andere überdecken würde. */
const MAX_TRIES = 8;

/** Ein Sprecher in der Szene: wer (für die Regie) und woran die Blase hängt. */
export interface SpeakerView {
  readonly info: ChatterSpeaker;
  readonly sprite: Phaser.GameObjects.Image;
}

/** Was die Szene beisteuert: Sprecher, Orte der Spieleraktionen und belegte Köpfe (Namensschild offen). */
export interface BubbleSource {
  speakers(): SpeakerView[];
  /** Kachelposition zu einem Ort; null = irgendwo im Haus. */
  anchorTile(anchor: ChatterAnchor): { x: number; y: number } | null;
  /** Zeigt der Sprecher gerade sein Namensschild? Dann keine Blase darüber. */
  busy(id: string): boolean;
}

interface Bubble {
  readonly label: PixelLabel;
  speaker: string;
  sprite: Phaser.GameObjects.Image | null;
  /** Kopf des Sprechers (Weltpixel), beim Erscheinen festgehalten. */
  headX: number;
  headY: number;
  until: number;
  reaction: boolean;
  shownAt: number;
}

export class SpeechBubbles {
  private readonly bubbles: Bubble[] = [];
  private director: ChatterDirector;
  private state: GameState | null = null;
  private snapshot: ChatterSnapshot | null = null;
  private situation: ChatterSituation | null = null;
  private sampleIn = 0;
  private now = 0;
  private scale = 0;
  private enabled = true;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly getState: () => GameState,
    private readonly source: BubbleSource,
    private readonly reduced: boolean,
  ) {
    this.director = new ChatterDirector(getState().names.seed);
  }

  update(delta: number): void {
    this.now += delta;
    const state = this.getState();
    // Neues, geladenes oder importiertes Spiel: neue Grundlage, keine Reaktionen auf den Sprung.
    if (state !== this.state) {
      this.state = state;
      this.snapshot = chatterSnapshot(state);
      this.situation = chatterSituation(state, xmasActive());
      this.director = new ChatterDirector(state.names.seed);
      this.hideAll();
    }

    this.sampleIn -= delta;
    if (this.sampleIn <= 0) {
      this.sampleIn = SAMPLE_MS;
      const next = chatterSnapshot(state);
      const events = this.snapshot ? detectChatterEvents(this.snapshot, next) : [];
      this.snapshot = next;
      this.situation = chatterSituation(state, xmasActive());
      // Ausgeschaltet: weiter vergleichen (damit beim Einschalten nichts Altes nachkommt), aber nichts vormerken.
      if (this.enabled) this.director.push(events);
    }

    const enabled = flurfunk.settings.peek().enabled;
    if (enabled !== this.enabled) {
      this.enabled = enabled;
      if (!enabled) {
        this.director.clear();
        this.hideAll();
      }
    }
    if (!enabled || !this.situation) return;

    for (const b of this.bubbles) {
      if (!b.label.visible) continue;
      if (b.until <= this.now || (b.sprite !== null && !b.sprite.active)) this.hide(b);
    }
    this.syncScale();

    const shown = this.bubbles.filter((b) => b.label.visible);
    const request = this.director.next(delta, this.situation, {
      idle: shown.filter((b) => !b.reaction).length,
      total: shown.length,
    });
    if (!request) return;
    if (request.kind === 'idle') this.showIdle(this.situation);
    else this.showReaction(request.event.anchor, this.director.reactionLine(request.event));
  }

  /** Beiläufiger Spruch über einer zufälligen, sichtbaren Figur. */
  private showIdle(situation: ChatterSituation): void {
    const candidates = this.director.shuffle(this.visibleSpeakers());
    const bubble = this.freeBubble(false);
    if (!bubble) return;
    for (const s of candidates.slice(0, MAX_TRIES)) {
      const line = this.director.idleLine(s.info, situation);
      if (this.place(bubble, s, line, false)) return;
    }
  }

  /** Reaktion über einer Figur nahe dem Ort der Aktion; verdrängt notfalls die älteste beiläufige Blase. */
  private showReaction(anchor: ChatterAnchor, line: string): void {
    const near = this.source.anchorTile(anchor);
    const candidates = this.director.rankSpeakers(this.visibleSpeakers(), near);
    if (candidates.length === 0) return;
    const bubble = this.freeBubble(true);
    if (!bubble) return;
    for (const s of candidates.slice(0, MAX_TRIES)) {
      if (this.place(bubble, s, line, true)) return;
    }
  }

  /** Freie Blase; für Reaktionen notfalls die älteste beiläufige (sonst die älteste überhaupt). */
  private freeBubble(reaction: boolean): Bubble | null {
    let free = this.bubbles.find((b) => !b.label.visible);
    if (!free && this.bubbles.length < MAX_BUBBLES) {
      const label = new PixelLabel(this.scene, 0, 0, '', {
        color: PAL.ink,
        background: PAL.paper,
        border: PAL.ink,
        tail: TAIL,
        padX: 2,
        padY: 1,
      })
        .setDepth(BUBBLE_DEPTH)
        .setVisible(false);
      free = {
        label,
        speaker: '',
        sprite: null,
        headX: 0,
        headY: 0,
        until: 0,
        reaction: false,
        shownAt: 0,
      };
      this.bubbles.push(free);
    }
    if (free) return free;
    if (!reaction) return null;
    const oldest = [...this.bubbles].sort(
      (a, b) => Number(a.reaction) - Number(b.reaction) || a.shownAt - b.shownAt,
    )[0];
    if (oldest) this.hide(oldest);
    return oldest ?? null;
  }

  /** Sprecher, deren Kopf gut im Bild ist und die nicht schon reden. */
  private visibleSpeakers(): SpeakerView[] {
    const cam = this.scene.cameras.main;
    const view = cam.worldView;
    const zoom = cam.zoom;
    const left = view.x + VIEW_INSET.x / zoom;
    const right = view.right - VIEW_INSET.x / zoom;
    const top = view.y + VIEW_INSET.top / zoom;
    const bottom = view.bottom - VIEW_INSET.bottom / zoom;
    const talking = new Set(this.bubbles.filter((b) => b.label.visible).map((b) => b.speaker));
    return this.source.speakers().filter((s) => {
      if (!s.sprite.active || talking.has(s.info.id) || this.source.busy(s.info.id)) return false;
      const head = headOf(s.sprite);
      return head.x >= left && head.x <= right && head.y >= top && head.y <= bottom;
    });
  }

  /** Blase über den Sprecher setzen, falls sie keine andere überdeckt. */
  private place(b: Bubble, s: SpeakerView, line: string, reaction: boolean): boolean {
    const head = headOf(s.sprite);
    b.label.setText(bubbleText(line));
    this.position(b.label, head.x, head.y);
    const bounds = b.label.getBounds();
    for (const other of this.bubbles) {
      if (other === b || !other.label.visible) continue;
      if (Phaser.Geom.Intersects.RectangleToRectangle(bounds, other.label.getBounds()))
        return false;
    }
    b.speaker = s.info.id;
    b.sprite = s.sprite;
    b.headX = head.x;
    b.headY = head.y;
    b.reaction = reaction;
    b.shownAt = this.now;
    b.until = this.now + bubbleDuration(line);
    b.label.setVisible(true);
    if (!this.reduced) {
      // Aufploppen in zwei Pixelstufen von unten, ohne Blinken.
      const y = b.label.y;
      const scale = b.label.scaleY;
      this.scene.tweens.killTweensOf(b.label);
      b.label.y = y + POP_PX * scale;
      this.scene.tweens.add({
        targets: b.label,
        y,
        duration: POP_MS,
        ease: 'Stepped',
        easeParams: [POP_PX],
      });
    }
    return true;
  }

  /** Zipfelspitze genau über dem Kopf, ganzzahlig skaliert wie alle Schilder. */
  private position(label: PixelLabel, x: number, y: number): void {
    const scale = labelScaleFor(this.scene.cameras.main.zoom);
    const w = Math.max(1, label.width);
    label
      .setOrigin((Math.floor(w / 2) + 0.5) / w, 1)
      .setScale(scale)
      .setPosition(Math.round(x), Math.round(y - HEAD_GAP));
  }

  /** Nach einem Zoom: Blasen neu skalieren (ohne Neuzeichnen). */
  private syncScale(): void {
    const scale = labelScaleFor(this.scene.cameras.main.zoom);
    if (scale === this.scale) return;
    this.scale = scale;
    for (const b of this.bubbles) {
      if (!b.label.visible) continue;
      this.scene.tweens.killTweensOf(b.label);
      this.position(b.label, b.headX, b.headY);
    }
  }

  private hide(b: Bubble): void {
    this.scene.tweens.killTweensOf(b.label);
    b.label.setVisible(false);
    b.sprite = null;
    b.speaker = '';
  }

  private hideAll(): void {
    for (const b of this.bubbles) this.hide(b);
  }
}

/** Oberster gezeichneter Punkt je Textur und Bild (Bildpixel), einmal ausgemessen. */
const heads = new Map<string, { x: number; y: number }>();
/** So viele Zeilen ab der Oberkante zählen zum Kopf (für die Mitte). */
const HEAD_ROWS = 4;

/**
 * Kopf des Sprechers in Weltpixeln: die oberste deckende Stelle des Bildes (bei Figuren des Ruhebilds, damit ein
 * erhobener Arm die Blase nicht verschiebt). Ausgemessen wird einmal je Textur, danach aus dem Zwischenspeicher.
 */
export function headOf(sprite: Phaser.GameObjects.Image): { x: number; y: number } {
  const texture = sprite.texture;
  const frame = texture.has('0') ? texture.get('0') : sprite.frame;
  const key = `${texture.key}|${frame.name}`;
  let head = heads.get(key);
  if (!head) {
    head = measureTop(frame) ?? { x: sprite.displayOriginX, y: 0 };
    heads.set(key, head);
  }
  return {
    x: Math.round(sprite.x - sprite.displayOriginX + head.x),
    y: Math.round(sprite.y - sprite.displayOriginY + head.y),
  };
}

function measureTop(frame: Phaser.Textures.Frame): { x: number; y: number } | null {
  const image = frame.source.image as CanvasImageSource | undefined;
  const w = frame.cutWidth;
  const h = frame.cutHeight;
  if (!image || w < 1 || h < 1 || typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(image, frame.cutX, frame.cutY, w, h, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  let top = -1;
  let sum = 0;
  let count = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3]! < 128) continue;
      if (top < 0) top = y;
      sum += x;
      count++;
    }
    if (top >= 0 && y >= top + HEAD_ROWS - 1) break;
  }
  return top < 0 ? null : { x: sum / count, y: top };
}
