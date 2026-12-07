import type { ChannelCategory } from '../content/channels';
import { ORG, ORG_UNIT_TYPES, OWN_UNIT, RESPONSIBILITIES } from '../content/org';
import { rankDef } from '../content/ranks';
import { globalMultiplier, orderMultiplier, orgRate } from '../core/economy';
import {
  canAttachUnit,
  canRestaff,
  heritageMultiplier,
  leadRate,
  orgAvailable,
  orgSlots,
  responsibilityFactor,
  responsibilityLabel,
  restaffPrice,
  staffedUnits,
  unitPrice,
  unitRate,
  type OrgCheck,
} from '../core/org';
import type { GameState } from '../core/state';
import { filesFactor } from '../core/upgrades';

/*
 * Ansichtsmodell für „ORGA-PLAN 2.0“ (GDD 8.5): rechnet aus dem Spielstand alles, was die Kästchen zeigen.
 * Rein und ohne Preact, damit es sich testen lässt. Raten hier schon mit allen globalen Multiplikatoren.
 */

/** Zuständigkeiten in fester Reihenfolge für die Auswahllisten. */
export const RESPONSIBILITY_OPTIONS = Object.keys(RESPONSIBILITIES) as ChannelCategory[];

export interface OrgUnitRow {
  readonly id: number;
  readonly code: string;
  readonly lead: string;
  /** Türschild: Kürzel und Bezeichnung nach Zuständigkeit. */
  readonly doorSign: string;
  readonly staffed: boolean;
  /** Verbrennung in €/s mit globalen Multiplikatoren (0, wenn unbesetzt). */
  readonly rate: number;
  /** Vorgänge/s mit Upgrades und Orden (0, wenn unbesetzt). */
  readonly files: number;
  readonly responsibility: ChannelCategory | null;
  readonly responsibilityLabel: string;
  /** Faktor auf die Kanal-Kategorie der Zuständigkeit (1 = kein Bonus oder unbesetzt). */
  readonly categoryFactor: number;
  /** Mehr als eine besetzte OE mit derselben Zuständigkeit. */
  readonly duplicate: boolean;
  /** Aus einem früheren Rang übernommen („Erbhof“). */
  readonly inherited: boolean;
  readonly fromRank: number;
  /** Preis für „Stelle ausschreiben“ (nur relevant, wenn unbesetzt). */
  readonly restaffPrice: number;
  readonly restaffCheck: OrgCheck;
}

export interface OrgSlotRow {
  /** Laufende Nummer des Platzes (1-basiert, über alle Plätze). */
  readonly index: number;
  /** Preis, den das Sachgebiet an diesem Platz kosten wird. */
  readonly price: number;
  /** Nur der erste freie Platz lässt sich direkt besetzen; die übrigen kommen der Reihe nach. */
  readonly next: boolean;
  readonly check: OrgCheck;
}

export interface OrgPlanModel {
  readonly available: boolean;
  readonly rank: number;
  readonly rankTitle: string;
  readonly grade: string;
  readonly ownShort: string;
  readonly ownName: string;
  /** Leitungsaufwand des eigenen Knotens in €/s mit globalen Multiplikatoren. */
  readonly leadRate: number;
  /** Anteil des Parkinson-Effekts am Leitungsaufwand (z. B. 0,45 bei drei besetzten Sachgebieten). */
  readonly parkinson: number;
  readonly units: readonly OrgUnitRow[];
  readonly slots: readonly OrgSlotRow[];
  readonly slotCount: number;
  readonly staffedCount: number;
  /** Gesamtverbrennung des Organigramms in €/s (Leitung und OEs). */
  readonly totalRate: number;
  readonly totalFiles: number;
  /** Anzahl erhaltener OEs aus früheren Rängen. */
  readonly heritageCount: number;
  /** „Erbhof“-Bonus auf alle Raten als Anteil (0,02 = +2 %). */
  readonly heritageBonus: number;
}

/** Eigener Knoten im aktuellen Rang (bisher nur Rang 2 festgelegt, höhere Ränge vorerst ebenso). */
export function ownUnit(rank: number): { short: string; name: string } {
  return rank >= 2 ? OWN_UNIT[2] : { short: 'Z 4', name: 'Referat Z 4' };
}

/** Faktor auf Vorgänge (Upgrades und Orden), wie in `filesRate`. */
function filesMultiplier(state: GameState): number {
  return filesFactor(state) * orderMultiplier(state);
}

/** Anzahl besetzter OEs je Zuständigkeit, optional ohne eine bestimmte OE. */
function staffedWith(state: GameState, category: ChannelCategory, excludeId?: number): number {
  return staffedUnits(state).filter((u) => u.responsibility === category && u.id !== excludeId)
    .length;
}

/**
 * Was die Wahl einer Zuständigkeit bringen würde: Faktor auf die Kategorie danach und ob daraus eine
 * Doppelzuständigkeit wird. `unitId` = OE, die umgestellt wird (zählt dann nicht doppelt).
 */
export function responsibilityPreview(
  state: GameState,
  category: ChannelCategory | null,
  unitId?: number,
): { factor: number; duplicate: boolean } {
  if (category === null) return { factor: 1, duplicate: false };
  const others = staffedWith(state, category, unitId);
  return {
    factor: 1 + ORG.responsibilityBonus + ORG.duplicateBonus * others,
    duplicate: others > 0,
  };
}

export function orgPlanModel(state: GameState): OrgPlanModel {
  const def = rankDef(state.rank);
  const own = ownUnit(state.rank);
  const available = orgAvailable(state);
  const mult = globalMultiplier(state);
  const filesMult = filesMultiplier(state);
  const staffed = staffedUnits(state).length;

  const units: OrgUnitRow[] = state.org.units.map((u) => {
    const category = u.responsibility;
    const sameCategory = category ? staffedWith(state, category) : 0;
    return {
      id: u.id,
      code: u.code,
      lead: u.lead,
      doorSign: category
        ? `${u.code} · ${RESPONSIBILITIES[category].unitName}`
        : `${u.code} · Allgemeine Angelegenheiten`,
      staffed: u.staffed,
      rate: unitRate(u) * mult,
      files: u.staffed ? ORG_UNIT_TYPES[u.type].files * filesMult : 0,
      responsibility: category,
      responsibilityLabel: responsibilityLabel(category),
      categoryFactor: category && u.staffed ? responsibilityFactor(state, category) : 1,
      duplicate: u.staffed && sameCategory > 1,
      inherited: u.rank < state.rank,
      fromRank: u.rank,
      restaffPrice: restaffPrice(state, u.id),
      restaffCheck: u.staffed ? 'not-available' : canRestaff(state, u.id),
    };
  });

  const slotCount = orgSlots(state);
  const slots: OrgSlotRow[] = [];
  const typeDef = ORG_UNIT_TYPES.sachgebiet;
  const firstPrice = unitPrice(state);
  const firstCheck = canAttachUnit(state);
  for (let i = units.length; i < slotCount; i++) {
    const offset = i - units.length;
    slots.push({
      index: i + 1,
      price: Math.ceil(firstPrice * typeDef.priceGrowth ** offset),
      next: offset === 0,
      check: offset === 0 ? firstCheck : 'no-slot',
    });
  }

  const heritageCount = state.org.units.filter((u) => u.rank < state.rank).length;

  return {
    available,
    rank: state.rank,
    rankTitle: def.title,
    grade: def.grade,
    ownShort: own.short,
    ownName: own.name,
    leadRate: leadRate(state) * mult,
    parkinson: available ? ORG.parkinsonPerUnit * staffed : 0,
    units,
    slots,
    slotCount,
    staffedCount: staffed,
    totalRate: orgRate(state),
    totalFiles: units.reduce((sum, u) => sum + u.files, 0),
    heritageCount,
    heritageBonus: heritageMultiplier(state) - 1,
  };
}

/** Begründung, warum eine Aktion im Organigramm gerade nicht geht (null = geht). */
export function orgCheckReason(check: OrgCheck): string | null {
  switch (check) {
    case 'ok':
      return null;
    case 'year-closed':
      return 'Haushaltsjahr abgeschlossen. Neue Planstellen erst im nächsten Jahr.';
    case 'not-enough-cash':
      return 'Haushaltsmittel reichen nicht. Der Stellenplan wartet.';
    case 'no-slot':
      return 'Leitungsspanne ausgeschöpft.';
    case 'not-available':
      return 'Erst ab Referatsleitung (Rang 2).';
  }
}
