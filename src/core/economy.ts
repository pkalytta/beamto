import { ACCIDENT, BALANCE, GRANT, ORDER_BONUS, SCANDAL, YEAR_SECONDS } from '../content/balance';
import { CHANNEL_BY_ID, CHANNEL_IDS, type ChannelDef, type ChannelId } from '../content/channels';
import { isDecember } from './calendar';
import { networkCategoryPrice, networkCategoryRate, seilschaftMultiplier } from './network';
import { heritageMultiplier, orgBaseRate, orgFilesRate, responsibilityFactor } from './org';
import type { GameState } from './state';
import {
  awardFilesFactor,
  channelRateFactor,
  clickFactor,
  decemberBonus,
  filesFactor,
  priceFactor,
} from './upgrades';

/** Preis der nächsten Einheit eines Kanals (auf volle Euro aufgerundet), `factor` = Nachlass durch Upgrades. */
export function channelPrice(def: ChannelDef, owned: number, factor = 1): number {
  return Math.ceil(def.basePrice * BALANCE.priceGrowth ** owned * factor);
}

export function nextPrice(state: GameState, id: ChannelId): number {
  const def = CHANNEL_BY_ID[id];
  return channelPrice(
    def,
    state.owned[id],
    priceFactor(state, id) * networkCategoryPrice(state, def.category),
  );
}

/** Vorgänge für den Kauf der nächsten Einheit (Vergabevermerk, ggf. durch Upgrades gesenkt). */
export function nextPurchaseFiles(state: GameState, id: ChannelId): number {
  return purchaseFiles(nextPrice(state, id), awardFilesFactor(state));
}

/** Euro je Klick auf „Geldschein verbrennen“. */
export function clickValue(state: GameState): number {
  return BALANCE.clickValue * clickFactor(state);
}

/** 0 = ruhig, 1 = Lokalpresse, 2 = Hauptstadtpresse, 3 = Untersuchungsausschuss. */
export type ScandalLevel = 0 | 1 | 2 | 3;

export function scandalLevel(state: GameState): ScandalLevel {
  if (state.inquiry) return 3;
  const [local, capital] = SCANDAL.levelThresholds;
  if (state.scandal >= capital) return 2;
  if (state.scandal >= local) return 1;
  return 0;
}

export function isRushActive(state: GameState): boolean {
  return state.playTime < state.rushUntil;
}

/** Verdienstorden: Jeder verliehene Orden gibt einen festen Bonus auf alle Raten (GDD 10.1). */
export function orderMultiplier(state: GameState): number {
  return 1 + ORDER_BONUS.ratePerOrder * Object.keys(state.orders).length;
}

/** Dauerhafte Boni aus der Laufbahn: Orden, Seilschaften, „Erbhof“ erhaltener OEs. */
export function careerMultiplier(state: GameState): number {
  return orderMultiplier(state) * seilschaftMultiplier(state) * heritageMultiplier(state);
}

/** Multiplikator auf alle Kanäle: Dezemberfieber, Presse, U-Ausschuss, Mittelabfluss-Rausch, Laufbahn. */
export function globalMultiplier(state: GameState): number {
  let m = isDecember(state.elapsedInYear) ? BALANCE.decemberMultiplier + decemberBonus(state) : 1;
  m *= careerMultiplier(state);
  const level = scandalLevel(state);
  m *= level === 3 ? SCANDAL.inquiryMultiplier : SCANDAL.levelMultipliers[level];
  if (isRushActive(state)) m *= GRANT.rushMultiplier;
  return m;
}

/** Rate eines Kanals ohne Rücksicht auf Unfälle (Grundlage für Verbrennung und Einsparung). */
function baseChannelRate(state: GameState, id: ChannelId): number {
  if (state.owned[id] === 0) return 0;
  const def = CHANNEL_BY_ID[id];
  return (
    state.owned[id] *
    def.ratePerUnit *
    channelRateFactor(state, id) *
    networkCategoryRate(state, def.category) *
    responsibilityFactor(state, def.category) *
    globalMultiplier(state)
  );
}

/** Verbrennung des Organigramms in €/s (OEs und Leitungsaufwand, GDD 8.3). */
export function orgRate(state: GameState): number {
  const base = orgBaseRate(state);
  return base > 0 ? base * globalMultiplier(state) : 0;
}

/** Verbrennungsrate eines Kanals in €/s. Ein Kanal mit Effizienz-Unfall verbrennt nichts. */
export function channelRate(state: GameState, id: ChannelId): number {
  if (state.accident?.target === id) return 0;
  return baseChannelRate(state, id);
}

/** Gesamte Verbrennungsrate in €/s, die die Kanäle anstreben (ohne Rücksicht auf die Kasse). */
export function burnRate(state: GameState): number {
  return CHANNEL_IDS.reduce((sum, id) => sum + channelRate(state, id), orgRate(state));
}

/** Einsparung durch einen Effizienz-Unfall in €/s. Das Geld fließt in die Kasse zurück. */
export function savingsRate(state: GameState): number {
  const target = state.accident?.target;
  return target ? baseChannelRate(state, target) * ACCIDENT.savingsShare : 0;
}

/**
 * Grundrate aller Kanäle in €/s: mit Upgrades und Orden, aber ohne Dezemberfieber,
 * Skandal, Rausch und Unfälle. Grundlage der Bedarfsanmeldung.
 */
export function capacityRate(state: GameState): number {
  return burnRate({
    ...state,
    elapsedInYear: 0,
    scandal: 0,
    inquiry: null,
    rushUntil: 0,
    accident: null,
  });
}

/** Sichtbare Verbrennung in €/s, gewichtet nach Sichtbarkeit der Kanäle. */
export function visibleRate(state: GameState): number {
  return CHANNEL_IDS.reduce(
    (sum, id) =>
      sum + channelRate(state, id) * SCANDAL.visibilityWeight[CHANNEL_BY_ID[id].visibility],
    // Verwaltung im Organigramm fällt kaum auf.
    orgRate(state) * SCANDAL.visibilityWeight[1],
  );
}

/** Rate, die nötig ist, um den Ansatz gleichmäßig bis Silvester abfließen zu lassen. */
export function requiredRate(state: GameState): number {
  return Math.max(state.budget, 1) / YEAR_SECONDS;
}

/** Erzeugte Vorgänge pro Sekunde. */
export function filesRate(state: GameState): number {
  const fromChannels = CHANNEL_IDS.reduce(
    (sum, id) => sum + state.owned[id] * (CHANNEL_BY_ID[id].filesPerUnit ?? 0),
    0,
  );
  return (
    (BALANCE.baseFilesPerSecond + fromChannels + orgFilesRate(state)) *
    filesFactor(state) *
    orderMultiplier(state)
  );
}

/** Mittelabflussquote = Abfluss ÷ Ansatz. */
export function quota(spent: number, budget: number): number {
  if (budget <= 0) return 0;
  // Ein Rest unter 1 € gilt als vollständig abgeflossen (Gleitkomma-Drift beim Aufsummieren vieler Ticks).
  if (budget - spent < 1) return Math.max(spent / budget, 1);
  return spent / budget;
}

/**
 * Haushaltsansatz des Folgejahres (GDD 2.2):
 * - Quote ≥ 100 %: Abfluss × Wachstumsfaktor, mindestens die Bedarfsanmeldung
 *   (Grundrate `capacity` in €/s × Jahreslänge × `capacityBudgetFactor`)
 * - Quote < 100 %: der tatsächliche Abfluss, höchstens aber −50 % (abgefederte Kürzung)
 */
export function nextBudget(budget: number, spent: number, capacity = 0): number {
  const q = quota(spent, budget);
  const rule =
    q >= 1 ? spent * BALANCE.budgetGrowth : Math.max(spent, budget * BALANCE.budgetFloorShare);
  const demand = capacity * YEAR_SECONDS * BALANCE.capacityBudgetFactor;
  return Math.round(Math.max(rule, demand));
}

/** Vergabevermerk: Vorgänge, die ein Kauf zum angegebenen Preis kostet (`factor` aus Upgrades). */
export function purchaseFiles(price: number, factor = 1): number {
  return Math.ceil((price * factor) / BALANCE.eurosPerFile);
}
