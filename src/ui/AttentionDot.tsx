import { useEffect, useState } from 'preact/hooks';
import type { GameController } from '../game';
import type { AttentionItem, AttentionScope, SeenLevel } from './attention';
import { attention } from './attentionStore';

/*
 * Hinweis-Punkte im UI: der Punkt selbst und kleine Hooks, mit denen Knöpfe, Karten und Reiter fragen, ob es dort
 * Neues gibt, und Fenster melden, dass ihr Inhalt gesehen wurde. Modell und Speicher: attention.ts, attentionStore.ts.
 */

/**
 * Kleiner Pixel-Punkt an der Ecke des Elternelements (das `relative` braucht), optional mit Zahl (VT323).
 * Keine Rundungen, harte Kanten, einmaliges Aufploppen beim Erscheinen (nicht bei `prefers-reduced-motion`).
 */
export function AttentionDot({
  items,
  count,
  silent = false,
  class: position = '-top-1 -right-1',
}: {
  /** Ungesehene Dinge (für den Screenreader-Text). */
  items?: readonly AttentionItem[];
  /** Zahl-Plakette statt Punkt. */
  count?: number;
  /** Ohne Screenreader-Text (wenn der Aufrufer ihn selbst an passender Stelle setzt, z. B. im `aria-label`). */
  silent?: boolean;
  /** Position, Standard: an der Ecke oben rechts. */
  class?: string;
}) {
  const n = count ?? 0;
  return (
    <>
      {n > 0 ? (
        <span
          class={`attention-pop pointer-events-none absolute z-10 h-4 min-w-4 border-2 border-ink bg-scandal px-0.5 text-center font-pc text-base leading-3 text-paper tabular-nums ${position}`}
          aria-hidden="true"
          data-attention-dot
        >
          {n > 99 ? '99' : n}
        </span>
      ) : (
        <span
          class={`attention-pop pointer-events-none absolute z-10 h-3 w-3 border-2 border-ink bg-scandal ${position}`}
          aria-hidden="true"
          data-attention-dot
        />
      )}
      {!silent && <span class="sr-only"> ({attentionText(items, n)})</span>}
    </>
  );
}

/** Text für Screenreader: „neu“ bzw. „3 neu: …“. */
export function attentionText(items?: readonly AttentionItem[], count = 0): string {
  const n = Math.max(count, items?.length ?? 0);
  const head = n > 1 ? `${n} neu` : 'neu';
  return items && items.length > 0 ? `${head}: ${items.map((i) => i.label).join('; ')}` : head;
}

/** Zusatz für `aria-label` und `title` eines Knopfs: leer oder „ (neu: …)“. */
export function attentionSuffix(items: readonly AttentionItem[]): string {
  return items.length > 0 ? ` (${attentionText(items)})` : '';
}

/** Ungesehene Dinge für eine Anzeige der Stufe `level`. Leer, wenn die Hinweis-Punkte ausgeschaltet sind. */
export function useAttention(
  game: GameController,
  scopes: readonly AttentionScope[],
  level: SeenLevel,
  ref?: string,
): AttentionItem[] {
  // UI-Aktualisierung abonnieren, damit neue Dinge auftauchen.
  void game.version.value;
  return attention.unseen(game, scopes, level, ref);
}

/** Solange `active`: passende Dinge bis Stufe `level` als gesehen merken (auch solche, die neu dazukommen). */
export function useSeenWhile(
  game: GameController,
  scopes: readonly AttentionScope[],
  level: SeenLevel,
  active = true,
): void {
  const version = game.version.value;
  const key = scopes.join(',');
  useEffect(() => {
    if (active) attention.markSeen(game, scopes, level);
    // scopes über `key`: Aufrufer reichen oft neue Arrays herein.
  }, [game, key, level, active, version]);
}

/**
 * Für Inhalte, die ohne Fenster sichtbar sind (Kanal-Zeile, Antrag, Seitenkarte): gesehen beim Überfahren, Antippen
 * oder Fokussieren.
 */
export function seenOnInteraction(
  game: GameController,
  scopes: readonly AttentionScope[],
  level: SeenLevel,
  ref?: string,
): { onPointerEnter: () => void; onFocusCapture: () => void } {
  const mark = (): void => attention.markSeen(game, scopes, level, ref);
  return { onPointerEnter: mark, onFocusCapture: mark };
}

/** Desktop-Layout (ab lg, 1024 px)? Darunter gelten Reiterleiste und Sheets. */
export function useIsDesktop(): boolean {
  const query = '(min-width: 64rem)';
  const get = (): boolean =>
    typeof window !== 'undefined' && window.matchMedia?.(query).matches === true;
  const [desktop, setDesktop] = useState(get);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia(query);
    const onChange = (): void => setDesktop(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return desktop;
}
