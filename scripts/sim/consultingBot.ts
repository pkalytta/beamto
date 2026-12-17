/**
 * Beratung für die Balancing-Bots (GDD 14, Beratungsfirmen). Wird aus botTick zu jeder Kaufentscheidung
 * aufgerufen. Regeln per `--set BOT_CONSULTING.limit=…` änderbar.
 *
 * - idle beauftragt ab und zu das billigste Haus per Ausschreibung, kündigt aber nie einen Folgeauftrag und
 *   kennt keine Gegenmaßnahmen (die Berateraffäre kommt also irgendwann).
 * - greedy und active beauftragen das Haus mit dem besten Tagessatz je Honorar, solange der Diensthandy-Speicher
 *   danach unter `limit` bleibt (bei knappen Vorgängen freihändig). Ab `cancel` kündigen sie den Vertrag mit
 *   den meisten SMS fristgerecht. greedy hat eigene, höhere Schwellen (`greedyLimit`, `greedyCancel`).
 * - active setzt ab `alarm` Gegenmaßnahmen ein: Vergabevermerk nachträglich (Vorgänge), sonst Diensthandy
 *   zurücksetzen, solange der Skandal das verträgt.
 * - Das seltene Haus „Komet“ (Easter Egg) beauftragt kein Bot.
 */
import { AUDIT } from '../../src/content/balance';
import {
  CONSULTING_FIRM_BY_ID,
  CONSULTING_FIRM_IDS,
  type AwardMode,
  type ConsultingFirmId,
} from '../../src/content/consulting';
import {
  backdateAwardNote,
  backdateCost,
  canCommissionConsulting,
  cancelFollowUp,
  commissionConsulting,
  commissionRisk,
  engagementFee,
  engagementFiles,
  engagementRiskRate,
  isRareFirm,
  noticeSecondsLeft,
  resetCost,
  resetPhone,
} from '../../src/core/consulting';
import type { GameState } from '../../src/core/state';
import type { Bot } from './bot';

export const BOT_CONSULTING = {
  /** active beauftragt nur, wenn der Speicher danach unter diesem Wert bleibt. */
  limit: 0.45,
  /** Ab hier kündigt active den Vertrag mit den meisten SMS. */
  cancel: 0.55,
  /** Dasselbe für greedy, das mehr riskiert. */
  greedyLimit: 0.65,
  greedyCancel: 0.8,
  /** Ab hier greift active zu Gegenmaßnahmen. */
  alarm: 0.7,
  /** Diensthandy zurücksetzen nur unter diesem Skandal (die Löschung fällt auf). */
  resetBelowScandal: 0.45,
};

/** Höchstens dieser Anteil der Kasse geht in ein Honorar. */
const FEE_CASH_SHARE: Readonly<Record<Bot['strategy'], number>> = {
  idle: 0.2,
  greedy: 0.4,
  active: 0.4,
  clicker: 0.4,
};

export function botConsulting(bot: Bot, state: GameState): void {
  if (state.yearEnd || state.rank < 2) return;
  const managing = bot.strategy !== 'idle';
  const reserve = bot.config.reactive ? AUDIT.shredFiles : 0;

  if (managing) manage(bot, state, reserve);
  commission(bot, state, reserve);
}

function manage(bot: Bot, state: GameState, reserve: number): void {
  const c = state.consulting;
  if (
    c.meter >= (bot.strategy === 'greedy' ? BOT_CONSULTING.greedyCancel : BOT_CONSULTING.cancel)
  ) {
    const open = c.engagements
      .filter((e) => !e.cancelled && noticeSecondsLeft(e) > 0)
      .sort((a, b) => engagementRiskRate(state, b) - engagementRiskRate(state, a));
    const first = open[0];
    if (first) cancelFollowUp(state, first.uid);
  }
  if (!bot.config.reactive || c.meter < BOT_CONSULTING.alarm) return;
  if (state.files >= backdateCost(state) + reserve) backdateAwardNote(state);
  else if (state.scandal < BOT_CONSULTING.resetBelowScandal && state.files >= resetCost(state)) {
    resetPhone(state);
  }
}

/** Tagessatz je Honorar: Wie viel Rate bekommt man für das Geld? */
function value(id: ConsultingFirmId): number {
  const def = CONSULTING_FIRM_BY_ID[id];
  return def.rate / def.fee;
}

function commission(bot: Bot, state: GameState, reserve: number): void {
  const cash = (state.cash - state.budget * bot.config.reserveShare) * FEE_CASH_SHARE[bot.strategy];
  const idle = bot.strategy === 'idle';
  const limit = bot.strategy === 'greedy' ? BOT_CONSULTING.greedyLimit : BOT_CONSULTING.limit;
  // Komet (Easter Egg, selten) sucht kein Bot: Die Bilanz bleibt mit und ohne Komet vergleichbar.
  const candidates = CONSULTING_FIRM_IDS.filter(
    (id) => !isRareFirm(id) && engagementFee(state, id) <= cash,
  ).sort(
    idle
      ? (a, b) => engagementFee(state, a) - engagementFee(state, b)
      : (a, b) => value(b) - value(a),
  );
  for (const id of candidates) {
    const mode: AwardMode =
      !idle && state.files < engagementFiles(id, 'ausschreibung') + reserve
        ? 'freihaendig'
        : 'ausschreibung';
    if (state.files < engagementFiles(id, mode) + reserve) continue;
    if (!idle && state.consulting.meter + commissionRisk(state, id, mode) >= limit) {
      continue;
    }
    if (canCommissionConsulting(state, id, mode) !== 'ok') continue;
    commissionConsulting(state, id, mode);
    return;
  }
}
