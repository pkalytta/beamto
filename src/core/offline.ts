import { staffCount } from './staffing';
import { BALANCE, OFFLINE, SPECIAL_FUNDS, YEAR_SECONDS } from '../content/balance';
import { announce } from './headlines';
import { networkOfflineBonus } from './network';
import { random } from './rng';
import { advance } from './simulation';
import type { GameState } from './state';
import { offlineBonusSeconds } from './upgrades';
import { orderBonuses } from './orderEffects';

/*
 * Dienstschluss (GDD 9): Während die Spieler:in weg ist, arbeitet das Amt im Homeoffice weiter,
 * aber gedrosselt. Die angerechnete Abwesenheit (höchstens OFFLINE.maxSeconds) wird mit
 * OFFLINE.efficiency in Spielzeit umgerechnet: Kalender, Verbrennung und Vorgänge laufen langsamer.
 *
 * - Es entstehen keine Zufallsereignisse (Rechnungshof, Unfälle, Fördermittel), und die Presse
 *   berichtet nicht: Der Skandal klingt nur ab. Laufende Ereignisse enden planmäßig,
 *   Fristen des Rechnungshofs ruhen aber, damit niemand im Schlaf gerügt wird.
 * - Am 31.12. ist Schluss: Der Jahresabschluss bleibt offen, bis die Spieler:in zurück ist.
 * - Simuliert wird in Schritten von OFFLINE.stepSeconds (an Monatsgrenzen geteilt),
 *   also höchstens einige Tausend Schritte statt Millionen 0,1-s-Ticks. Alles ist deterministisch.
 */

export interface OfflineReport {
  /** Tatsächliche Abwesenheit in Sekunden. */
  readonly awaySeconds: number;
  /** Davon angerechnete Sekunden (gedeckelt auf das Offline-Maximum). */
  readonly seconds: number;
  /** True, wenn die Abwesenheit über dem Offline-Maximum lag. */
  readonly capped: boolean;
  /** Tatsächlich simulierte Spielzeit in Sekunden (endet ggf. am 31.12.). */
  readonly gameSeconds: number;
  /** Mittelabfluss während des Dienstschlusses (abzüglich Einsparungen durch Unfälle). */
  readonly spent: number;
  /** Im Homeoffice erzeugte Vorgänge. */
  readonly files: number;
  /** True, wenn während des Dienstschlusses der 31.12. erreicht wurde. */
  readonly yearEnded: boolean;
  /** Mitarbeitende der Sachbearbeitung, die nicht erreichbar waren (nur Flavour). */
  readonly unreachable: number;
}

/** Ab wie vielen Sekunden Abwesenheit Dienstschluss ist (kürzere Pausen werden normal nachsimuliert). */
export function isDienstschluss(seconds: number): boolean {
  return Number.isFinite(seconds) && seconds >= OFFLINE.thresholdSeconds;
}

/** Höchstens anrechenbare Offline-Zeit, verlängert durch das Upgrade „Vertrauensarbeitszeit“. */
export function offlineCapSeconds(state: GameState): number {
  return OFFLINE.maxSeconds + offlineBonusSeconds(state);
}

/** Sekunden Spielzeit bis zum nächsten Monatswechsel (dort ändert sich ggf. der Multiplikator). */
function untilNextMonth(state: GameState): number {
  const rest = BALANCE.monthSeconds - (state.elapsedInYear % BALANCE.monthSeconds);
  return rest > 1e-6 ? rest : BALANCE.monthSeconds;
}

/** Fristen des Rechnungshofs ruhen während des Dienstschlusses. */
function freezeAuditDeadlines(state: GameState, seconds: number): void {
  if (state.audit) state.audit = { ...state.audit, deadline: state.audit.deadline + seconds };
  if (state.postponedAudit) {
    state.postponedAudit = { ...state.postponedAudit, at: state.postponedAudit.at + seconds };
  }
}

/** Effizienz im Homeoffice: Spielzeit je Sekunde Abwesenheit (Verdienstkreuz „Dienstjubiläum“ erhöht). */
export function offlineEfficiency(state: GameState): number {
  return OFFLINE.efficiency + orderBonuses(state).offlineEfficiency + networkOfflineBonus(state);
}

/** Würfelt, wie viele der `staff` Mitarbeitenden nicht erreichbar waren (0 bis staff). */
function rollUnreachable(state: GameState, staff: number): number {
  if (staff <= 0) return 0;
  const share = random(state) * OFFLINE.unreachableShareMax;
  // Zufälliges Runden, damit auch eine einzelne Kraft gelegentlich nicht ans Telefon geht.
  const count = Math.floor(staff * share + random(state));
  return Math.min(Math.max(count, 0), staff);
}

/**
 * Rechnet `awaySeconds` Sekunden Abwesenheit als Dienstschluss an und verändert dabei `state`.
 * Liefert den Bericht für die Meldung „Willkommen zurück“.
 */
export function applyOffline(state: GameState, awaySeconds: number): OfflineReport {
  const away = Number.isFinite(awaySeconds) && awaySeconds > 0 ? awaySeconds : 0;
  const cap = offlineCapSeconds(state);
  const seconds = Math.min(away, cap);

  const spentBefore = state.spentThisYear;
  const filesBefore = state.files;
  const playTimeBefore = state.playTime;
  const wasRunning = state.yearEnd === null;

  let rest = seconds * offlineEfficiency(state);
  if (wasRunning && rest > 0) {
    freezeAuditDeadlines(state, rest);
    while (rest > 1e-9 && !state.yearEnd) {
      const step = Math.min(rest, OFFLINE.stepSeconds, untilNextMonth(state));
      advance(state, step, { offline: true });
      rest -= step;
    }
  }

  const gameSeconds = state.playTime - playTimeBefore;
  return {
    awaySeconds: away,
    seconds,
    capped: away > cap,
    gameSeconds,
    spent: state.spentThisYear - spentBefore,
    files: state.files - filesBefore,
    yearEnded: wasRunning && state.yearEnd !== null,
    unreachable: gameSeconds > 0 ? rollUnreachable(state, staffCount(state)) : 0,
  };
}

/** Fasst zwei Berichte zusammen, falls der erste noch nicht quittiert wurde. */
export function combineReports(a: OfflineReport, b: OfflineReport): OfflineReport {
  return {
    awaySeconds: a.awaySeconds + b.awaySeconds,
    seconds: a.seconds + b.seconds,
    capped: a.capped || b.capped,
    gameSeconds: a.gameSeconds + b.gameSeconds,
    spent: a.spent + b.spent,
    files: a.files + b.files,
    yearEnded: a.yearEnded || b.yearEnded,
    unreachable: Math.max(a.unreachable, b.unreachable),
  };
}

// --- Vorzeitiger Dienstschluss ---------------------------------------------

/** Ist die Kasse so leer, dass man statt Sondermitteln auch Dienstschluss bis zum 31.12. machen kann? */
export function canSkipToYearEnd(state: GameState): boolean {
  return !state.yearEnd && skipThresholdReached(state);
}

function skipThresholdReached(state: GameState): boolean {
  return state.cash <= state.budget * SPECIAL_FUNDS.availableBelowShare;
}

export interface SkipReport {
  /** Übersprungene Spielzeit in Sekunden. */
  readonly gameSeconds: number;
  /** True, wenn der 31.12. erreicht wurde (sonst kam unterwegs wieder Geld in die Kasse). */
  readonly yearEnded: boolean;
}

/**
 * Kasse leer: Die Zeit läuft wie beim Dienstschluss (ohne Zufallsereignisse und Presse, Fristen des Rechnungshofs
 * ruhen) bis zum 31.12. weiter, aber ungedrosselt. Kommt unterwegs wieder Geld in die Kasse (Nachtragshaushalt,
 * Schlussrechnung storniert …), endet der Dienstschluss vorher. Liefert null, wenn das gerade nicht geht.
 */
export function skipToYearEnd(state: GameState): SkipReport | null {
  if (!canSkipToYearEnd(state)) return null;
  const before = state.playTime;
  while (!state.yearEnd && skipThresholdReached(state)) {
    const step = Math.min(OFFLINE.stepSeconds, untilNextMonth(state));
    freezeAuditDeadlines(state, step);
    advance(state, step, { offline: true });
  }
  const gameSeconds = state.playTime - before;
  const days = Math.max(1, Math.round((gameSeconds / YEAR_SECONDS) * 365));
  announce(state, 'skip-to-year-end', { anzahl: days });
  return { gameSeconds, yearEnded: state.yearEnd !== null };
}
