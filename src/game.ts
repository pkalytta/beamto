import { signal } from '@preact/signals';
import type { ChannelId } from './content/channels';
import {
  advanceTicks,
  approveChannel,
  buyChannel,
  clickBurn,
  startNextYear,
  type ApproveResult,
  type BuyResult,
} from './core/simulation';
import { createInitialState, type GameState } from './core/state';

/** Längster Zeitschritt, der in einem Frame nachsimuliert wird. Längere Pausen behandelt M5 (Dienstschluss). */
const MAX_FRAME_MS = 1000;
/** UI-Aktualisierung mit ca. 10 Hz statt in jedem Frame. */
const UI_INTERVAL_MS = 100;

type BurnListener = (amount: number) => void;

/**
 * Verbindet den Spielkern mit Szene und UI.
 * Szene und UI ändern den Zustand nur über die Methoden dieser Klasse.
 */
export class GameController {
  readonly state: GameState = createInitialState();
  /** Wird hochgezählt, wenn sich der Zustand sichtbar geändert hat. UI-Komponenten abonnieren das. */
  readonly version = signal(0);

  private uiAccumulator = 0;
  private readonly burnListeners = new Set<BurnListener>();

  /** Pro Frame von der Phaser-Szene aufgerufen. */
  update(deltaMs: number): void {
    const ms = Math.min(Math.max(deltaMs, 0), MAX_FRAME_MS);
    advanceTicks(this.state, ms / 1000);
    this.uiAccumulator += ms;
    if (this.uiAccumulator >= UI_INTERVAL_MS) {
      this.uiAccumulator = 0;
      this.notify();
    }
  }

  clickBurn(): number {
    const amount = clickBurn(this.state);
    if (amount > 0) this.burnListeners.forEach((fn) => fn(amount));
    this.notify();
    return amount;
  }

  buy(id: ChannelId): BuyResult {
    const result = buyChannel(this.state, id);
    this.notify();
    return result;
  }

  approve(id: ChannelId): ApproveResult {
    const result = approveChannel(this.state, id);
    this.notify();
    return result;
  }

  startNextYear(): void {
    startNextYear(this.state);
    this.notify();
  }

  /** Meldet jeden verbrannten Geldschein (für Animationen in der Szene). */
  onBurn(listener: BurnListener): () => void {
    this.burnListeners.add(listener);
    return () => this.burnListeners.delete(listener);
  }

  private notify(): void {
    this.version.value++;
  }
}

export const game = new GameController();
