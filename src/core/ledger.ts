import type { GameState } from './state';

/** Gibt Geld aus der Kasse aus und verbucht es als Mittelabfluss. Liefert den tatsächlich ausgegebenen Betrag. */
export function spend(state: GameState, amount: number): number {
  const paid = Math.min(Math.max(amount, 0), state.cash);
  state.cash -= paid;
  state.spentThisYear += paid;
  state.lifetimeSpent += paid;
  return paid;
}

/** Eingesparter Betrag fließt in die Kasse zurück und senkt den Mittelabfluss des Jahres. */
export function refund(state: GameState, amount: number): number {
  const back = Math.min(Math.max(amount, 0), state.spentThisYear);
  state.cash += back;
  state.spentThisYear -= back;
  return back;
}

/** Zusätzliche Mittel (Sondermittel, Nachbewilligung): erhöhen Ansatz und Kasse. */
export function grantFunds(state: GameState, amount: number): void {
  const a = Math.max(Math.round(amount), 0);
  state.budget += a;
  state.cash += a;
}
