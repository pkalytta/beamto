import type { GameState } from './state';

/** Merkt sich für die Personalakte, seit wann die Kasse leer ist (Rest unter 1 €). */
function trackCash(state: GameState): void {
  if (state.cash >= 1) state.stats.cashEmptySince = null;
  else state.stats.cashEmptySince ??= state.elapsedInYear;
}

/** Gibt Geld aus der Kasse aus und verbucht es als Mittelabfluss. Liefert den tatsächlich ausgegebenen Betrag. */
export function spend(state: GameState, amount: number): number {
  const paid = Math.min(Math.max(amount, 0), state.cash);
  state.cash -= paid;
  state.spentThisYear += paid;
  state.lifetimeSpent += paid;
  state.rankSpent += paid;
  trackCash(state);
  return paid;
}

/** Eingesparter Betrag fließt in die Kasse zurück und senkt den Mittelabfluss des Jahres. */
export function refund(state: GameState, amount: number): number {
  const back = Math.min(Math.max(amount, 0), state.spentThisYear);
  state.cash += back;
  state.spentThisYear -= back;
  state.rankSpent = Math.max(state.rankSpent - back, 0);
  trackCash(state);
  return back;
}

/** Zusätzliche Mittel (Sondermittel, Nachbewilligung): erhöhen Ansatz und Kasse. */
export function grantFunds(state: GameState, amount: number): void {
  const a = Math.max(Math.round(amount), 0);
  state.budget += a;
  state.cash += a;
  trackCash(state);
}
