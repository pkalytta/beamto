import type { ChannelCategory } from '../content/channels';
import {
  NETWORK_BY_ID,
  NETWORK_CARE,
  NETWORK_NODES,
  nodeFromRank,
  type NetworkEffect,
  type NetworkNodeId,
} from '../content/network';
import { SEILSCHAFTEN } from '../content/ranks';
import type { GameState } from './state';

/*
 * Netzwerk-Baum (GDD 7.1): Seilschaften ausgeben. Nur Lesefunktionen und `unlockNode`, damit economy.ts die
 * Modifikatoren ohne Importzyklus nutzen kann.
 */

function forEachNetworkEffect(state: GameState, visit: (effect: NetworkEffect) => void): void {
  for (const node of NETWORK_NODES) {
    if (state.network[node.id] && state.rank >= nodeFromRank(node)) visit(node.effect);
  }
}

/** Produkt der Faktoren aller gehaltenen Knoten einer Wirkungsart ohne Kategorie. */
function productOf(state: GameState, kind: NetworkEffect['kind']): number {
  let f = 1;
  forEachNetworkEffect(state, (e) => {
    if (e.kind === kind && 'factor' in e) f *= e.factor;
  });
  return f;
}

/** `rank`: Der Knoten gehört zu einer höheren Ebene („ab Rang n“). */
export type UnlockCheck = 'ok' | 'owned' | 'rank' | 'locked' | 'too-expensive';

export function canUnlockNode(state: GameState, id: NetworkNodeId): UnlockCheck {
  if (state.network[id]) return 'owned';
  const def = NETWORK_BY_ID[id];
  if (state.rank < nodeFromRank(def)) return 'rank';
  if (!def.requires.every((r) => state.network[r as NetworkNodeId])) return 'locked';
  if (state.seilschaften < def.cost) return 'too-expensive';
  return 'ok';
}

export function unlockNode(state: GameState, id: NetworkNodeId): UnlockCheck {
  const check = canUnlockNode(state, id);
  if (check !== 'ok') return check;
  state.seilschaften -= NETWORK_BY_ID[id].cost;
  state.network[id] = true;
  return 'ok';
}

// --- Dauerknoten „Netzwerkpflege“ -------------------------------------------------------------------------

/** Kosten der Stufe nach `level` bisherigen Stufen. */
export function networkCareCost(level: number): number {
  return Math.ceil(NETWORK_CARE.baseCost * NETWORK_CARE.costGrowth ** level);
}

export type CareCheck = 'ok' | 'rank' | 'too-expensive';

export function canTendNetwork(state: GameState): CareCheck {
  if (state.rank < NETWORK_CARE.fromRank) return 'rank';
  if (state.seilschaften < networkCareCost(state.networkCare)) return 'too-expensive';
  return 'ok';
}

/** Eine Stufe Netzwerkpflege kaufen. */
export function tendNetwork(state: GameState): CareCheck {
  const check = canTendNetwork(state);
  if (check !== 'ok') return check;
  state.seilschaften -= networkCareCost(state.networkCare);
  state.networkCare += 1;
  return 'ok';
}

/** Faktor der Netzwerkpflege auf alle Raten: `1 + ratePerLevel × Stufe`. */
export function networkCareMultiplier(state: GameState): number {
  return 1 + NETWORK_CARE.ratePerLevel * state.networkCare;
}

/** Ist im Netzwerk gerade etwas knüpfbar (Knoten oder Netzwerkpflege)? */
export function networkSomethingAffordable(state: GameState): boolean {
  return (
    NETWORK_NODES.some((n) => canUnlockNode(state, n.id) === 'ok') || canTendNetwork(state) === 'ok'
  );
}

// --- Wirkungen ------------------------------------------------------------------------------------------------

/** Passiver Bonus: jede je erhaltene Seilschaft +2 % auf alle Raten (Ausgeben schmälert ihn nicht). */
export function seilschaftMultiplier(state: GameState): number {
  return 1 + SEILSCHAFTEN.ratePerSeilschaft * state.seilschaftenEarned;
}

export function networkStartBudgetFactor(state: GameState): number {
  let f = 1;
  forEachNetworkEffect(state, (e) => {
    if (e.kind === 'startBudget') f *= e.factor;
  });
  return f;
}

export function networkScandalDecayFactor(state: GameState): number {
  let f = 1;
  forEachNetworkEffect(state, (e) => {
    if (e.kind === 'scandalDecay') f *= e.factor;
  });
  return f;
}

export function networkAuditFactor(state: GameState): number {
  let f = 1;
  forEachNetworkEffect(state, (e) => {
    if (e.kind === 'auditChance') f *= e.factor;
  });
  return f;
}

export function networkCategoryPrice(state: GameState, category: ChannelCategory): number {
  let f = 1;
  forEachNetworkEffect(state, (e) => {
    if (e.kind === 'categoryPrice' && e.category === category) f *= e.factor;
  });
  return f;
}

export function networkCategoryRate(state: GameState, category: ChannelCategory): number {
  let f = 1;
  forEachNetworkEffect(state, (e) => {
    if (e.kind === 'categoryRate' && e.category === category) f *= e.factor;
  });
  return f;
}

/** Anteil des Haushaltsrests, der ins nächste Jahr übertragen wird. */
export function networkCarryOver(state: GameState): number {
  let share = 0;
  forEachNetworkEffect(state, (e) => {
    if (e.kind === 'carryOver') share = Math.max(share, e.share);
  });
  return share;
}

export function keepsStaffOnPromotion(state: GameState): boolean {
  let keep = false;
  forEachNetworkEffect(state, (e) => {
    if (e.kind === 'staffedOnPromotion') keep = true;
  });
  return keep;
}

export function networkSpecialFundsFactor(state: GameState): number {
  return productOf(state, 'specialFundsFiles');
}

export function networkApprovalFactor(state: GameState): number {
  return productOf(state, 'approvalFiles');
}

export function networkCounterReportFactor(state: GameState): number {
  return productOf(state, 'counterReportRisk');
}

export function networkScandalGainFactor(state: GameState): number {
  return productOf(state, 'scandalGain');
}

export function networkOrgPriceFactor(state: GameState): number {
  return productOf(state, 'orgPrice');
}

export function networkPostPriceFactor(state: GameState): number {
  return productOf(state, 'postPrice');
}

export function networkOfflineBonus(state: GameState): number {
  let bonus = 0;
  forEachNetworkEffect(state, (e) => {
    if (e.kind === 'offlineEfficiency') bonus += e.bonus;
  });
  return bonus;
}
