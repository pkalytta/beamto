import { BALANCE, YEAR_SECONDS } from '../content/balance';
import { CHANNEL_BY_ID, type ChannelId } from '../content/channels';
import { burnRate, filesRate, nextBudget, nextPrice, quota } from './economy';
import type { GameState, YearEndReport } from './state';

/*
 * Alle Funktionen hier verändern den übergebenen Zustand direkt.
 * Sie sind die einzigen Stellen, an denen sich der Spielzustand ändert.
 */

/** Gibt Geld aus der Kasse aus und verbucht es als Mittelabfluss. Liefert den tatsächlich ausgegebenen Betrag. */
function spend(state: GameState, amount: number): number {
  const paid = Math.min(Math.max(amount, 0), state.cash);
  state.cash -= paid;
  state.spentThisYear += paid;
  state.lifetimeSpent += paid;
  return paid;
}

/** Lässt die Simulation um `seconds` voranschreiten. Am 31.12. stoppt sie und erstellt den Jahresabschluss. */
export function advance(state: GameState, seconds: number): void {
  if (state.yearEnd || seconds <= 0) return;

  const dt = Math.min(seconds, YEAR_SECONDS - state.elapsedInYear);
  spend(state, burnRate(state) * dt);
  state.files += filesRate(state) * dt;
  state.elapsedInYear += dt;

  if (state.elapsedInYear >= YEAR_SECONDS - 1e-9) {
    closeYear(state);
  }
}

/** Fester Simulationstakt: zerlegt `seconds` in Ticks, damit Monatsgrenzen sauber getroffen werden. */
export function advanceTicks(state: GameState, seconds: number): void {
  let rest = seconds;
  while (rest > 1e-9 && !state.yearEnd) {
    const step = Math.min(rest, BALANCE.tickSeconds);
    advance(state, step);
    rest -= step;
  }
}

export function closeYear(state: GameState): YearEndReport {
  const report: YearEndReport = {
    year: state.year,
    budget: state.budget,
    spent: state.spentThisYear,
    quota: quota(state.spentThisYear, state.budget),
    rest: state.cash,
    nextBudget: nextBudget(state.budget, state.spentThisYear),
  };
  state.elapsedInYear = YEAR_SECONDS;
  state.yearEnd = report;
  return report;
}

/** Beginnt das nächste Haushaltsjahr mit dem neuen Ansatz. Der Haushaltsrest verfällt. */
export function startNextYear(state: GameState): void {
  const report = state.yearEnd;
  if (!report) return;
  state.year = report.year + 1;
  state.budget = report.nextBudget;
  state.cash = report.nextBudget;
  state.spentThisYear = 0;
  state.elapsedInYear = 0;
  state.yearEnd = null;
}

/** Klick auf „Geldschein verbrennen“. Liefert den verbrannten Betrag (0, wenn die Kasse leer ist). */
export function clickBurn(state: GameState): number {
  if (state.yearEnd) return 0;
  const paid = spend(state, BALANCE.clickValue);
  if (paid > 0) state.clicks += 1;
  return paid;
}

export type BuyResult = 'ok' | 'not-approved' | 'too-expensive' | 'year-closed';

export function needsApproval(state: GameState, id: ChannelId): boolean {
  return (CHANNEL_BY_ID[id].approvalFiles ?? 0) > 0 && !state.approved[id];
}

export function canBuy(state: GameState, id: ChannelId): BuyResult {
  if (state.yearEnd) return 'year-closed';
  if (needsApproval(state, id)) return 'not-approved';
  if (nextPrice(state, id) > state.cash) return 'too-expensive';
  return 'ok';
}

/** Kauft eine Einheit. Der Kaufpreis zählt als Mittelabfluss. */
export function buyChannel(state: GameState, id: ChannelId): BuyResult {
  const result = canBuy(state, id);
  if (result !== 'ok') return result;
  spend(state, nextPrice(state, id));
  state.owned[id] += 1;
  return 'ok';
}

export type ApproveResult = 'ok' | 'not-needed' | 'not-enough-files';

/** Erteilt die Genehmigung für einen Kanal gegen Vorgänge. */
export function approveChannel(state: GameState, id: ChannelId): ApproveResult {
  const cost = CHANNEL_BY_ID[id].approvalFiles ?? 0;
  if (cost <= 0 || state.approved[id]) return 'not-needed';
  if (state.files < cost) return 'not-enough-files';
  state.files -= cost;
  state.approved[id] = true;
  return 'ok';
}
