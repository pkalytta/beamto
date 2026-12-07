import type { ChannelCategory } from '../content/channels';
import {
  NETWORK_BY_ID,
  NETWORK_NODES,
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
    if (state.network[node.id]) visit(node.effect);
  }
}

export type UnlockCheck = 'ok' | 'owned' | 'locked' | 'too-expensive';

export function canUnlockNode(state: GameState, id: NetworkNodeId): UnlockCheck {
  if (state.network[id]) return 'owned';
  const def = NETWORK_BY_ID[id];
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

/** Passiver Bonus: jede je erhaltene Seilschaft +2 % auf alle Raten. */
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
