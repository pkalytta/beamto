import { BALANCE, YEAR_SECONDS } from '../content/balance';
import { CHANNEL_BY_ID, type ChannelDef, type ChannelId } from '../content/channels';
import {
  approvalFiles,
  budgetCalculation,
  budgetGrowth,
  burnRate,
  capacityRate,
  carryOverAmount,
  filesRate,
  nextPrice,
  nextPurchaseFiles,
  savingsRate,
} from './economy';
import { checkMeta } from './achievements';
import { monthIndex } from './calendar';
import { clearEvents, expireEvents, tickEvents } from './events';
import { announcePurchase, announceYearEnd, refreshFiller, tickHeadlines } from './headlines';
import { isGraubuch, resetYearStats, trackDecember, yearRecord } from './history';
import { refund, spend } from './ledger';
import { addScandal, scandalForClick, updateScandal } from './scandal';
import { addNote, pushNews, type GameState, type YearEndReport } from './state';
import { dissolveWorkingGroups } from './org';
import { networkCarryOver } from './network';
import { channelBlocked, updateLobby } from './lobby';
import { closeYearPolitics, startYearPolitics, tickPolitics } from './politics';
import { politicsWaivesApproval, purchaseBlocked } from './politicsEffects';
import { tickProjects } from './projects';
import { tickConsulting } from './consulting';
import { clearAffairEvents, tickAffairs } from './affairs';
import { tickStaffing } from './staffing';
import { clickScandalFactor, prepareClick, tickHandwork, type ClickBreakdown } from './handwork';

/*
 * Alle Funktionen hier und in events.ts/scandal.ts verändern den übergebenen Zustand direkt.
 * Sie sind die einzigen Stellen, an denen sich der Spielzustand ändert.
 */

export interface AdvanceOptions {
  /**
   * Dienstschluss (offline): Es werden keine Zufallsereignisse gewürfelt und die Presse berichtet nicht,
   * der Skandal klingt also nur ab. Laufende Ereignisse enden trotzdem planmäßig.
   */
  readonly offline?: boolean;
}

/** Lässt die Simulation um `seconds` voranschreiten. Am 31.12. stoppt sie und erstellt den Jahresabschluss. */
export function advance(state: GameState, seconds: number, options: AdvanceOptions = {}): void {
  if (state.yearEnd || seconds <= 0) return;
  const offline = options.offline === true;

  const dt = Math.min(seconds, YEAR_SECONDS - state.elapsedInYear);
  const monthBefore = monthIndex(state.elapsedInYear);
  const wanted = burnRate(state) * dt;
  const paid = spend(state, wanted);
  refund(state, savingsRate(state) * dt);
  state.files += filesRate(state) * dt;

  updateScandal(state, dt, offline || wanted <= 0 ? 0 : paid / wanted);
  if (offline) expireEvents(state);
  else tickEvents(state, dt);
  updateLobby(state, dt, { offline });
  tickProjects(state, dt, offline);
  tickConsulting(state, dt, offline);
  tickAffairs(state, offline);
  tickStaffing(state);
  tickHandwork(state, offline);

  const before = state.playTime;
  state.elapsedInYear += dt;
  state.playTime += dt;
  trackDecember(state);
  tickHeadlines(state, { monthBefore, offline });
  tickPolitics(state, dt, monthBefore, offline);

  if (state.elapsedInYear >= YEAR_SECONDS - 1e-9) {
    closeYear(state);
  } else if (Math.floor(state.playTime) > Math.floor(before)) {
    // Einarbeitung und Verdienstorden: einmal je Sekunde Spielzeit
    checkMeta(state);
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
  // Grundrate zum Jahresende: Grundlage der Bedarfsanmeldung, gespeichert für die Erklärung im Bericht.
  const capacity = capacityRate(state);
  const growth = budgetGrowth(state);
  const calc = budgetCalculation(
    state.budget,
    state.spentThisYear,
    capacity,
    state.reprimandsThisYear,
    growth,
  );
  const report: YearEndReport = {
    year: state.year,
    budget: state.budget,
    spent: state.spentThisYear,
    quota: calc.quota,
    rest: state.cash,
    reprimands: state.reprimandsThisYear,
    peakScandal: state.peakScandalThisYear,
    nextBudget: calc.nextBudget,
    capacity,
    ...(growth === BALANCE.budgetGrowth ? {} : { budgetGrowth: growth }),
  };
  state.elapsedInYear = YEAR_SECONDS;
  state.yearEnd = report;
  clearEvents(state);
  clearAffairEvents(state);
  state.handwork.golden = null;
  announceYearEnd(state, report);
  // Personalakte: Lebenslauf und ggf. Vermerk im Graubuch
  trackDecember(state);
  state.history.push(yearRecord(state, report));
  if (isGraubuch(report.peakScandal)) {
    addNote(state, { year: report.year, month: 11, kind: 'graubuch', memoryGap: false });
  }
  checkMeta(state);
  closeYearPolitics(state);
  return report;
}

/** Beginnt das nächste Haushaltsjahr mit dem neuen Ansatz. Der Haushaltsrest verfällt. */
export function startNextYear(state: GameState): void {
  const report = state.yearEnd;
  if (!report) return;
  state.year = report.year + 1;
  // Netzwerk „Ausgabereste übertragen“: ein Teil des Rests verfällt nicht.
  const carry = carryOverAmount(report.rest, networkCarryOver(state));
  state.budget = report.nextBudget + carry;
  state.cash = report.nextBudget + carry;
  state.spentThisYear = 0;
  state.files = Math.min(state.files, BALANCE.filesCarryCap);
  state.elapsedInYear = 0;
  state.reprimandsThisYear = 0;
  state.peakScandalThisYear = state.scandal;
  state.usesThisYear = { report: 0, workingGroup: 0, specialFunds: 0, counterReport: 0 };
  state.yearEnd = null;
  // Arbeitsgruppen (ab Rang 3) sind bis zum 31.12. befristet.
  const groups = dissolveWorkingGroups(state);
  if (groups.length > 0) {
    pushNews(
      state,
      groups.length === 1
        ? `„${groups[0]}“ legt Abschlussbericht vor. Empfehlung: eine Arbeitsgruppe zur Umsetzung`
        : `${groups.length} Arbeitsgruppen legen Abschlussberichte vor („${groups.join('“, „')}“). Empfehlung: je eine Arbeitsgruppe zur Umsetzung`,
    );
  }
  refreshFiller(state);
  resetYearStats(state);
  startYearPolitics(state);
}

/** Ergebnis eines Klicks: verbrannter Betrag und Zusammensetzung (für Szene und Anzeige). */
export interface BurnClick {
  readonly paid: number;
  readonly click: ClickBreakdown;
}

/**
 * Klick auf „Geldschein verbrennen“ (GDD 5.2): Grundanteil plus Schaufel-Anteil der Belegschaft, mal Kombo und
 * Klickrausch. Nur der Grundanteil zählt als sichtbare Handarbeit für den Skandal (im Dezember mal Kombo).
 * Liefert den verbrannten Betrag (0, wenn die Kasse leer ist).
 */
export function clickBurnDetailed(state: GameState): BurnClick | null {
  if (state.yearEnd || state.cash <= 0) return null;
  const click = prepareClick(state);
  const paid = spend(state, click.total);
  if (paid <= 0) return null;
  state.clicks += 1;
  // Anteil des Klicks, der bezahlt wurde (die Kasse kann knapp sein), wie bisher je Grundanteil.
  addScandal(
    state,
    (scandalForClick(state) * clickScandalFactor(state, click) * paid) / click.total,
  );
  return { paid, click };
}

/** Wie `clickBurnDetailed`, liefert nur den verbrannten Betrag. */
export function clickBurn(state: GameState): number {
  return clickBurnDetailed(state)?.paid ?? 0;
}

export type BuyResult =
  | 'ok'
  | 'locked'
  | 'not-approved'
  | 'too-expensive'
  | 'not-enough-files'
  | 'year-closed'
  /** Vergabesperre nach einer Lobbyaffäre (GDD 6.4). */
  | 'blocked'
  /** Haushaltssperre oder vorläufige Haushaltsführung (GDD 2.3). */
  | 'frozen';

/**
 * Ist der Kanal im aktuellen Rang verfügbar? Die Bürosachbearbeitung gibt es nur in Rang 1, danach ersetzt sie
 * der Stellenplan im Organigramm.
 */
export function channelUnlocked(state: GameState, id: ChannelId): boolean {
  const def = CHANNEL_BY_ID[id];
  return (def.minRank ?? 1) <= state.rank && state.rank <= (def.maxRank ?? Infinity);
}

export function needsApproval(state: GameState, id: ChannelId): boolean {
  return (
    (CHANNEL_BY_ID[id].approvalFiles ?? 0) > 0 &&
    !state.approved[id] &&
    !politicsWaivesApproval(state, id)
  );
}

export function canBuy(state: GameState, id: ChannelId): BuyResult {
  if (state.yearEnd) return 'year-closed';
  if (!channelUnlocked(state, id)) return 'locked';
  if (needsApproval(state, id)) return 'not-approved';
  if (channelBlocked(state, id)) return 'blocked';
  if (purchaseBlocked(state, id)) return 'frozen';
  const price = nextPrice(state, id);
  if (price > state.cash) return 'too-expensive';
  if (nextPurchaseFiles(state, id) > state.files) return 'not-enough-files';
  return 'ok';
}

/** Kauft eine Einheit. Der Kaufpreis zählt als Mittelabfluss und kostet Vorgänge (Vergabevermerk). */
export function buyChannel(state: GameState, id: ChannelId): BuyResult {
  const result = canBuy(state, id);
  if (result !== 'ok') return result;
  const price = nextPrice(state, id);
  state.files -= nextPurchaseFiles(state, id);
  // Rang 4, Rechenzentrum: Bei der Migration geht ein Teil der Akten verloren.
  const loss = (CHANNEL_BY_ID[id] as ChannelDef).filesLossOnPurchase ?? 0;
  if (loss > 0 && state.files > 0) state.files -= Math.floor(state.files * loss);
  spend(state, price);
  state.owned[id] += 1;
  announcePurchase(state, id, price);
  return 'ok';
}

export type ApproveResult = 'ok' | 'not-needed' | 'locked' | 'not-enough-files';

/** Erteilt die Genehmigung für einen Kanal gegen Vorgänge. */
export function approveChannel(state: GameState, id: ChannelId): ApproveResult {
  const cost = approvalFiles(state, id);
  if (cost <= 0 || state.approved[id]) return 'not-needed';
  if (!channelUnlocked(state, id)) return 'locked';
  if (state.files < cost) return 'not-enough-files';
  state.files -= cost;
  state.approved[id] = true;
  return 'ok';
}
