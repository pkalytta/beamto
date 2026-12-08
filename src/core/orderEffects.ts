import {
  ORDER_TIER_NAMES,
  ORDERS,
  type CrossEffect,
  type OrderDef,
  type OrderId,
} from '../content/achievements';
import { ORDER_BONUS } from '../content/balance';
import { formatChange, formatPercent } from './format';
import type { GameState } from './state';

/*
 * Verdienstorden (GDD 10.1): Die einzige Stelle, die aus `state.orders` die Boni ableitet.
 * - Ehrennadel: +`filesPerNadel` auf die Vorgänge pro Sekunde (additiv)
 * - Verdienstmedaille: +`burnPerMedaille` auf die Verbrennung (additiv)
 * - Verdienstkreuz am Bande: eigener Sondereffekt (`effect` am Orden)
 */

export interface OrderBonuses {
  readonly nadeln: number;
  readonly medaillen: number;
  readonly kreuze: number;
  /** Faktor auf die Vorgänge pro Sekunde. */
  readonly files: number;
  /** Faktor auf die Verbrennung (alle €-Raten). */
  readonly burn: number;
  /** Zusätzlicher Dezember-Multiplikator. */
  readonly december: number;
  /** Faktor auf alle Kanalpreise. */
  readonly channelPrice: number;
  /** Zusätzliches Budgetwachstum bei vollständigem Abfluss. */
  readonly budgetGrowth: number;
  /** Zusätzliche Effizienz im Homeoffice. */
  readonly offlineEfficiency: number;
  /** Faktor auf die Dauer des Untersuchungsausschusses. */
  readonly inquiryDuration: number;
  /** Faktor auf die Tagessätze der Beratung. */
  readonly consultingRate: number;
  /** Aktive Kreuz-Effekte in der Reihenfolge der Ordensliste. */
  readonly crossEffects: readonly OrderDef[];
}

type Orders = GameState['orders'];

let cacheOrders: Orders | null = null;
let cacheCount = -1;
let cacheValue: OrderBonuses | null = null;

function compute(orders: Orders): OrderBonuses {
  let nadeln = 0;
  let medaillen = 0;
  let kreuze = 0;
  let december = 0;
  let channelPrice = 1;
  let budgetGrowth = 0;
  let offlineEfficiency = 0;
  let inquiryDuration = 1;
  let consultingRate = 1;
  const crossEffects: OrderDef[] = [];
  // In der Reihenfolge der Ordensliste, damit die Anzeige der Kreuz-Effekte stabil bleibt.
  for (const def of ORDERS as readonly OrderDef[]) {
    if (orders[def.id as OrderId] === undefined) continue;
    if (def.tier === 'nadel') nadeln += 1;
    else if (def.tier === 'medaille') medaillen += 1;
    else kreuze += 1;
    const e = def.effect;
    if (!e) continue;
    crossEffects.push(def);
    switch (e.kind) {
      case 'december':
        december += e.bonus;
        break;
      case 'channelPrice':
        channelPrice *= e.factor;
        break;
      case 'budgetGrowth':
        budgetGrowth += e.bonus;
        break;
      case 'offlineEfficiency':
        offlineEfficiency += e.bonus;
        break;
      case 'inquiryDuration':
        inquiryDuration *= e.factor;
        break;
      case 'consultingRate':
        consultingRate *= e.factor;
        break;
    }
  }
  return {
    nadeln,
    medaillen,
    kreuze,
    files: 1 + ORDER_BONUS.filesPerNadel * nadeln,
    burn: 1 + ORDER_BONUS.burnPerMedaille * medaillen,
    december,
    channelPrice,
    budgetGrowth,
    offlineEfficiency,
    inquiryDuration,
    consultingRate,
    crossEffects,
  };
}

/**
 * Alle Ordensboni eines Spielstands. Orden werden nur hinzugefügt, nie entfernt: Solange dasselbe Objekt gleich
 * viele Einträge hat, gilt das letzte Ergebnis (die Raten fragen das viele Male je Tick ab).
 */
export function orderBonuses(state: Pick<GameState, 'orders'>): OrderBonuses {
  const orders = state.orders;
  const count = Object.keys(orders).length;
  if (cacheValue && orders === cacheOrders && count === cacheCount) return cacheValue;
  cacheValue = compute(orders);
  cacheOrders = orders;
  cacheCount = count;
  return cacheValue;
}

// --- Beschreibung fürs UI ----------------------------------------------------

function decimal(value: number): string {
  return value.toLocaleString('de-DE', { maximumFractionDigits: 2 });
}

/** Kurzer Anzeigetext eines Kreuz-Effekts, z. B. „Dezemberfieber +0,25“. */
export function describeCrossEffect(effect: CrossEffect): string {
  switch (effect.kind) {
    case 'december':
      return `Dezemberfieber +${decimal(effect.bonus)}`;
    case 'channelPrice':
      return `Kanalpreise ${formatChange(effect.factor)}`;
    case 'budgetGrowth':
      return `Ansatzwachstum +${decimal(effect.bonus)}`;
    case 'offlineEfficiency':
      return `Homeoffice-Effizienz +${formatPercent(effect.bonus, 0)}`;
    case 'inquiryDuration':
      return `U-Ausschuss ${formatPercent(1 - effect.factor, 0)} kürzer`;
    case 'consultingRate':
      return `Beratung ${formatChange(effect.factor)} Tagessatz`;
  }
}

/** Bonus eines einzelnen Ordens in Worten, z. B. „+2 % Vorgänge“. */
export function describeOrderBonus(order: OrderDef): string {
  if (order.effect) return describeCrossEffect(order.effect);
  if (order.tier === 'nadel') return `+${formatPercent(ORDER_BONUS.filesPerNadel, 0)} Vorgänge`;
  if (order.tier === 'medaille')
    return `+${formatPercent(ORDER_BONUS.burnPerMedaille, 0)} Verbrennung`;
  return ORDER_TIER_NAMES[order.tier];
}
