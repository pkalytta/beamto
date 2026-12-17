import {
  ORDER_BY_ID,
  ORDER_IDS,
  ORDER_TIER_NAMES,
  ORDERS,
  type OrderDef,
  type OrderId,
} from '../content/achievements';
import { SCANDAL } from '../content/balance';
import { bestStreak, decemberSpent, isComplete, isGraubuch, isPunktlandung } from './history';
import { pushNews, type GameState, type YearRecord } from './state';
import { advanceTutorial } from './tutorial';
import { affairCount } from './affairsState';

/*
 * Verdienstorden (GDD 10.1). Jeder Orden hat einen Zähler; erreicht er die Schwelle aus
 * src/content/achievements.ts, wird der Orden verliehen. Die Prüfung ist rein und billig
 * (Zähler und ein Durchlauf über den Lebenslauf) und läuft einmal je Sekunde Spielzeit,
 * zum Jahresabschluss und nach jeder Aktion der Spieler:in. Verliehen ist verliehen.
 */

function count(history: readonly YearRecord[], pred: (r: YearRecord) => boolean): number {
  return history.reduce((n, r) => (pred(r) ? n + 1 : n), 0);
}

function maxOf(history: readonly YearRecord[], pick: (r: YearRecord) => number): number {
  return history.reduce((m, r) => Math.max(m, pick(r)), 0);
}

/** Bester Dezember (laufendes Jahr eingeschlossen). */
function bestDecember(s: GameState): number {
  return Math.max(
    decemberSpent(s),
    maxOf(s.history, (r) => r.decemberSpent),
  );
}

/** Stand des Zählers je Orden. Verliehen wird bei Zähler ≥ `goal`. */
const PROGRESS: Readonly<Record<OrderId, (s: GameState) => number>> = {
  kenntnisnahme: (s) => (s.tutorial.skipped ? 1 : 0),
  handarbeit: (s) => s.clicks,
  nachschlag: (s) => s.stats.specialFunds,
  graubuch: (s) => count(s.history, (r) => isGraubuch(r.peakScandal)),
  ergebnisoffen: (s) => s.stats.workingGroups,
  brandschutz: (s) => s.owned.papierkorb,
  reisswolf: (s) => s.stats.shredded,
  punktlandung: (s) => count(s.history, isPunktlandung),
  teflon: (s) => s.stats.inquiriesWithoutGap,
  hattrick: (s) =>
    Math.max(
      s.reprimandsThisYear,
      maxOf(s.history, (r) => r.reprimands),
    ),
  pendler: (s) => s.owned.dienstreise,
  foerdermittel: (s) => s.stats.grants,
  schippe: bestDecember,
  radar: (s) =>
    count(
      s.history,
      (r) => isComplete(r) && r.reprimands === 0 && r.peakScandal < SCANDAL.levelThresholds[0],
    ),
  schaufel: bestDecember,
  million: (s) => s.lifetimeSpent,
  lueckenlos: (s) => bestStreak(s.history),
  jubilaeum: (s) => s.history.length,
  stammgast: (s) => s.stats.inquiries,
  offenesohr: (s) => s.lobby.accepted,
  landschaftspflege: (s) => s.lobby.affairs,
  einweihung: (s) => s.projects.stats.inaugurated,
  ewigerpilot: (s) => s.projects.stats.maxChangeRequests,
  keller: (s) => s.projects.legacy.length,
  werkseinstellung: (s) => s.consulting.stats.resets,
  folgeauftrag: (s) => s.consulting.stats.maxGeneration,
  beraterrepublik: (s) => s.consulting.stats.maxConcurrent,
  komet: (s) => s.consulting.stats.komet,
  // Versteckte Orden der Easter Eggs: Bedingung im UI, verliehen über core/eggs.ts.
  erledigt: (s) => (s.orders.erledigt !== undefined ? 1 : 0),
  fussnoten: (s) => (s.orders.fussnoten !== undefined ? 1 : 0),
  engel: (s) => (s.orders.engel !== undefined ? 1 : 0),
  systemrelevant: (s) => affairCount(s.affairs),
  albatros: (s) => (s.affairs.schiff?.done ? 1 : 0),
  eckbuero: (s) => (s.rank >= 3 ? 1 : 0),
  vollausbau: (s) => s.org.units.filter((u) => u.type === 'referat' && u.staffed).length,
};

export interface OrderProgress {
  readonly value: number;
  readonly goal: number;
}

/** Fortschritt zu einem Orden (für die Anzeige in der Personalakte). */
export function orderProgress(state: GameState, id: OrderId): OrderProgress {
  const goal = ORDER_BY_ID[id].goal;
  return { value: Math.min(PROGRESS[id](state), goal), goal };
}

export function hasOrder(state: GameState, id: OrderId): boolean {
  return state.orders[id] !== undefined;
}

/** Anzahl verliehener Orden. */
export function orderCount(state: GameState): number {
  return ORDER_IDS.reduce((n, id) => (hasOrder(state, id) ? n + 1 : n), 0);
}

/** Verleiht alle Orden, deren Bedingung erfüllt ist. Liefert die neu verliehenen. */
export function checkOrders(state: GameState): OrderId[] {
  const awarded: OrderId[] = [];
  for (const def of ORDERS) {
    if (hasOrder(state, def.id) || PROGRESS[def.id](state) < def.goal) continue;
    awardOrder(state, def);
    awarded.push(def.id);
  }
  return awarded;
}

/** Verleiht einen Orden (ohne Prüfung der Bedingung) und meldet den Festakt. */
export function awardOrder(state: GameState, def: OrderDef): void {
  state.orders[def.id as OrderId] = state.year;
  pushNews(
    state,
    `Verliehen: ${ORDER_TIER_NAMES[def.tier]} „${def.name}“ – Festakt mit Häppchen in Bonn`,
  );
}

/** Einarbeitung fortschreiben und Orden prüfen. Idempotent, darf beliebig oft laufen. */
export function checkMeta(state: GameState): OrderId[] {
  advanceTutorial(state);
  return checkOrders(state);
}
