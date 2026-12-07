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
import {
  answerAudit,
  claimGrant,
  fixAccident,
  requestSpecialFunds,
  type AuditAnswer,
  type AuditResult,
  type GrantEffect,
  type SpecialFundsResult,
} from './core/events';
import { randomSeed } from './core/rng';
import {
  claimMemoryGap,
  commissionReport,
  foundWorkingGroup,
  type CountermeasureResult,
} from './core/scandal';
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
  state: GameState = createInitialState(randomSeed());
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

  answerAudit(answer: AuditAnswer): AuditResult {
    return this.act(() => answerAudit(this.state, answer));
  }

  fixAccident(): boolean {
    return this.act(() => fixAccident(this.state));
  }

  claimGrant(): GrantEffect | null {
    return this.act(() => claimGrant(this.state));
  }

  requestSpecialFunds(): SpecialFundsResult {
    return this.act(() => requestSpecialFunds(this.state));
  }

  commissionReport(): CountermeasureResult {
    return this.act(() => commissionReport(this.state));
  }

  foundWorkingGroup(): CountermeasureResult {
    return this.act(() => foundWorkingGroup(this.state));
  }

  claimMemoryGap(): CountermeasureResult {
    return this.act(() => claimMemoryGap(this.state));
  }

  /** Meldet jeden verbrannten Geldschein (für Animationen in der Szene). */
  onBurn(listener: BurnListener): () => void {
    this.burnListeners.add(listener);
    return () => this.burnListeners.delete(listener);
  }

  /** Führt eine Aktion aus und aktualisiert danach das UI. */
  private act<T>(fn: () => T): T {
    const result = fn();
    this.notify();
    return result;
  }

  private notify(): void {
    this.version.value++;
  }
}

export const game = new GameController();
