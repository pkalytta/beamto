/**
 * Projekte für die Balancing-Bots (GDD 4.3, 4.3a). Wird aus botTick zu jeder Kaufentscheidung aufgerufen.
 *
 * - idle beauftragt ab und zu das billigste Projekt, kümmert sich danach um nichts mehr (Zuschlag nach
 *   Aktenlage, Vorfälle beheben sich nach einer Weile von selbst).
 * - greedy beauftragt, sobald es passt, nimmt das Lizenzhaus (höchste Rate) und hält Projekte mit
 *   Change Requests im Pilotbetrieb.
 * - active wie greedy, nimmt aber Agile (billige Change Requests), behebt Vorfälle sofort und
 *   verzögert Bauprojekte kurz vor der Einweihung mit Planänderungen.
 */
import { AUDIT } from '../../src/content/balance';
import { PROJECT_IDS, type VendorId } from '../../src/content/projects';
import { fixIncident, incidentFixCost } from '../../src/core/itIncidents';
import {
  canChangeRequest,
  canChooseVendor,
  canCommission,
  canDelay,
  changeRequestFiles,
  chooseVendor,
  commissionCost,
  commissionFiles,
  commissionProject,
  delayCost,
  delayProject,
  fileChangeRequest,
  pilotSecondsLeft,
} from '../../src/core/projects';
import type { GameState } from '../../src/core/state';
import type { Bot } from './bot';

/** Höchstens dieser Anteil der Kasse geht in eine Beauftragung (der Rest bleibt für Kanäle). */
const COMMISSION_CASH_SHARE: Readonly<Record<Bot['strategy'], number>> = {
  idle: 0.25,
  greedy: 0.5,
  active: 0.5,
  clicker: 0.5,
};
/** Anbieterwahl je Strategie (idle wählt nie: Zuschlag nach Aktenlage). */
const VENDOR: Readonly<Record<Bot['strategy'], VendorId | null>> = {
  idle: null,
  greedy: 'lizenzhaus',
  active: 'agile',
  clicker: 'agile',
};
/** Ab diesem Skandal keine Change Requests und Planänderungen mehr (wie SCANDAL_ALARM in bot.ts). */
const SCANDAL_STOP = 0.45;
/** Bauprojekte ab diesem Fortschritt verzögern (kurz vor der Einweihung). */
const DELAY_AT_PROGRESS = 0.8;

export function botProjects(bot: Bot, state: GameState): void {
  if (state.yearEnd) return;
  const managing = bot.strategy !== 'idle';
  const reserve = bot.config.reactive ? AUDIT.shredFiles : 0;

  commission(bot, state, reserve);
  if (!managing) return;

  const vendor = VENDOR[bot.strategy];
  const calm = state.scandal < SCANDAL_STOP;
  for (const p of [...state.projects.active]) {
    if (p.type === 'it') {
      if (vendor && canChooseVendor(state, p.uid)) chooseVendor(state, p.uid, vendor);
      // Kurz vor dem Go-Live: Change Request, damit das Projekt im (teuren) Pilotbetrieb bleibt.
      if (
        calm &&
        pilotSecondsLeft(p) > 0 &&
        pilotSecondsLeft(p) <= bot.config.decisionSeconds + 1 &&
        state.files >= changeRequestFiles(p) + reserve &&
        canChangeRequest(state, p.uid) === 'ok'
      ) {
        fileChangeRequest(state, p.uid);
      }
    } else if (
      calm &&
      p.progress >= DELAY_AT_PROGRESS &&
      state.files >= delayCost(p, 'planaenderung').files + reserve &&
      canDelay(state, p.uid, 'planaenderung') === 'ok'
    ) {
      delayProject(state, p.uid, 'planaenderung');
    }
  }

  if (state.projects.incident) {
    const cost = incidentFixCost(state);
    if (state.cash >= cost.euros) fixIncident(state, 'euros');
    else if (state.files >= cost.files + reserve) fixIncident(state, 'files');
  }
}

/** Das billigste bezahlbare Projekt beauftragen, das gerade nicht läuft. */
function commission(bot: Bot, state: GameState, reserve: number): void {
  const cash = state.cash - state.budget * bot.config.reserveShare;
  const limit = cash * COMMISSION_CASH_SHARE[bot.strategy];
  const open = PROJECT_IDS.filter((id) => canCommission(state, id) === 'ok')
    .filter((id) => commissionCost(state, id) <= limit)
    .filter((id) => commissionFiles(state, id) + reserve <= state.files)
    .sort((a, b) => commissionCost(state, a) - commissionCost(state, b));
  const first = open[0];
  if (first) commissionProject(state, first);
}
