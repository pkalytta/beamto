import { ORDER_BY_ID, type OrderId } from '../content/achievements';
import { awardOrder, hasOrder } from './achievements';
import type { GameState } from './state';

/*
 * Easter Eggs (GDD 14, „Easter Eggs“). Rein und ohne Zufall: Die Auslöser sitzen im UI (Tastatur, Klicks,
 * Datum), der Spielkern vergibt nur die versteckten Orden. Kein Easter Egg verändert Kasse, Raten oder Zufall;
 * einzig die Orden zählen wie alle Orden zum Ordensbonus.
 */

/** Versteckte Orden, die ein Easter Egg direkt verleiht (Bedingung im UI, nicht im Spielstand). */
export const SECRET_ORDERS = [
  'erledigt',
  'fussnoten',
  'engel',
] as const satisfies readonly OrderId[];

export type SecretOrderId = (typeof SECRET_ORDERS)[number];

export function isSecretOrderId(value: unknown): value is SecretOrderId {
  return typeof value === 'string' && (SECRET_ORDERS as readonly string[]).includes(value);
}

/** Verleiht einen versteckten Orden (einmalig). Liefert true, wenn er neu verliehen wurde. */
export function awardSecretOrder(state: GameState, id: SecretOrderId): boolean {
  if (hasOrder(state, id)) return false;
  awardOrder(state, ORDER_BY_ID[id]);
  return true;
}

// --- Aktenzeichen ------------------------------------------------------------------

/** Aktenzeichen der eigenen Personalakte, z. B. „P-526 01/2026“ (Jahr des Dienstantritts). */
export function personnelFileNumber(state: Pick<GameState, 'history' | 'year'>): string {
  return `P-526 01/${state.history[0]?.year ?? state.year}`;
}

/** Nur Buchstaben und Ziffern, groß geschrieben: „P-526 01/2026“ → „P526012026“. */
export function keyChars(text: string): string {
  return text.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** Was man rückwärts eintippen muss: „P-526 01/2026“ → „620210625P“. */
export function reversedFileNumber(state: Pick<GameState, 'history' | 'year'>): string {
  return [...keyChars(personnelFileNumber(state))].reverse().join('');
}

// --- Spielfigur „Kafka“ --------------------------------------------------------------

/** Heißt die Spielfigur Kafka (Vor- oder Nachname, auch als Teil eines Doppelnamens)? */
export function isKafka(state: Pick<GameState, 'names'>): boolean {
  const { first, last } = state.names.player;
  return [first, last].some((part) =>
    part
      .toLowerCase()
      .split(/[\s-]+/)
      .includes('kafka'),
  );
}
