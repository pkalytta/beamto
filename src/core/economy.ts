import { BALANCE } from '../content/balance';
import { CHANNEL_BY_ID, CHANNEL_IDS, type ChannelDef, type ChannelId } from '../content/channels';
import { isDecember } from './calendar';
import type { GameState } from './state';

/** Preis der nächsten Einheit eines Kanals (auf volle Euro aufgerundet). */
export function channelPrice(def: ChannelDef, owned: number): number {
  return Math.ceil(def.basePrice * BALANCE.priceGrowth ** owned);
}

export function nextPrice(state: GameState, id: ChannelId): number {
  return channelPrice(CHANNEL_BY_ID[id], state.owned[id]);
}

/** Multiplikator auf alle Kanäle (Dezemberfieber; später Upgrades, Skandal, Seilschaften). */
export function globalMultiplier(state: GameState): number {
  return isDecember(state.elapsedInYear) ? BALANCE.decemberMultiplier : 1;
}

/** Verbrennungsrate eines Kanals in €/s, inklusive aller Multiplikatoren. */
export function channelRate(state: GameState, id: ChannelId): number {
  return state.owned[id] * CHANNEL_BY_ID[id].ratePerUnit * globalMultiplier(state);
}

/** Gesamte Verbrennungsrate in €/s, die die Kanäle anstreben (ohne Rücksicht auf die Kasse). */
export function burnRate(state: GameState): number {
  return CHANNEL_IDS.reduce((sum, id) => sum + channelRate(state, id), 0);
}

/** Erzeugte Vorgänge pro Sekunde. */
export function filesRate(state: GameState): number {
  const fromChannels = CHANNEL_IDS.reduce(
    (sum, id) => sum + state.owned[id] * (CHANNEL_BY_ID[id].filesPerUnit ?? 0),
    0,
  );
  return BALANCE.baseFilesPerSecond + fromChannels;
}

/** Mittelabflussquote = Abfluss ÷ Ansatz. */
export function quota(spent: number, budget: number): number {
  return budget > 0 ? spent / budget : 0;
}

/**
 * Haushaltsansatz des Folgejahres (GDD 2.2):
 * - Quote ≥ 100 %: Abfluss × Wachstumsfaktor
 * - Quote < 100 %: Ansatz × Quote × Kürzungsfaktor
 */
export function nextBudget(budget: number, spent: number): number {
  const q = quota(spent, budget);
  const raw = q >= 1 ? spent * BALANCE.budgetGrowth : budget * q * BALANCE.budgetCutFactor;
  return Math.round(raw);
}
