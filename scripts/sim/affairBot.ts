/**
 * Affären und Sondervorhaben für die Balancing-Bots (src/core/affairs.ts). Wird aus botTick zu jeder
 * Kaufentscheidung aufgerufen, nur für die aktiven Strategien (active, clicker). idle und greedy lassen alles
 * laufen: Erstattungsanträge werden dann per Genehmigungsfiktion ausgezahlt, Vermittler verfallen am Empfang.
 *
 * Vernünftig und risikobewusst:
 * - Infrastrukturabgabe beschließen, aber die Betreiberverträge erst nach dem Urteil (kein U-Ausschuss-Risiko).
 * - Erstattungsanträge auszahlen, solange es nicht die dritte Auszahlung wäre (Staatsanwaltschaft), sonst prüfen.
 * - Segelschulschiff beauftragen und Nachträge bewilligen, solange Kasse und Skandal es tragen.
 * - Schützenpanzer beschaffen, nie ausmustern.
 * Die Direktvergabe im Krisenjahr nimmt `handleLobby` in bot.ts an, wenn der Skandal niedrig ist.
 */
import { AUDIT, SCANDAL } from '../../src/content/balance';
import { DIVIDENDEN } from '../../src/content/affairs';
import {
  answerDividendClaim,
  approveNachtrag,
  canApproveNachtrag,
  canCommissionMaut,
  canCommissionPanzer,
  canCommissionSchiff,
  commissionMaut,
  commissionPanzer,
  commissionSchiff,
  dividendCheckFiles,
  dividendRisky,
  mautPlanCost,
  panzerCost,
  schiffEstimate,
  shipNachtragFiles,
  shipPhaseCost,
} from '../../src/core/affairs';
import type { GameState } from '../../src/core/state';
import type { Bot } from './bot';

/** Ab diesem Skandal keine freiwilligen Affären mehr (wie SCANDAL_ALARM in bot.ts). */
const SCANDAL_STOP = 0.45;
/** Höchstens dieser Anteil der Kasse geht in eine Beauftragung oder einen Nachtrag. */
const CASH_SHARE = 0.3;

export function botAffairs(bot: Bot, state: GameState): void {
  if (!bot.config.reactive || state.yearEnd) return;
  const reserve = AUDIT.shredFiles;
  const calm = state.scandal < SCANDAL_STOP && !state.inquiry;

  const d = state.affairs.dividends;
  if (d.claim) {
    const pay =
      !dividendRisky(state) &&
      state.scandal + DIVIDENDEN.payoutScandal < SCANDAL.levelThresholds[1];
    if (pay) answerDividendClaim(state, 'pay');
    else if (state.files >= dividendCheckFiles(state) + reserve)
      answerDividendClaim(state, 'check');
  }

  if (!calm) return;
  const limit = state.cash * CASH_SHARE;
  if (canCommissionSchiff(state) === 'ok' && schiffEstimate(state) <= limit) {
    commissionSchiff(state);
  }
  const ship = state.affairs.schiff;
  if (
    ship &&
    canApproveNachtrag(state) === 'ok' &&
    shipPhaseCost(ship.estimate, ship.phase) <= limit &&
    state.files >= shipNachtragFiles(ship.phase) + reserve
  ) {
    approveNachtrag(state);
  }
  if (canCommissionMaut(state) === 'ok' && mautPlanCost(state) <= limit) commissionMaut(state);
  if (canCommissionPanzer(state) === 'ok' && panzerCost(state) <= limit) commissionPanzer(state);
}
