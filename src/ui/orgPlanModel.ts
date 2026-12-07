import type { ChannelCategory } from '../content/channels';
import { ORG, ORG_UNIT_TYPES, OWN_UNIT, RESPONSIBILITIES, type OrgUnitType } from '../content/org';
import { rankDef } from '../content/ranks';
import { playerFormalName, playerRankTitle, unitLongName, unitTitle } from '../core/names';
import { globalMultiplier, orderMultiplier, orgRate } from '../core/economy';
import {
  canAttachUnit,
  canRestaff,
  childrenOf,
  hasReferate,
  heritageMultiplier,
  leadRate,
  orgAvailable,
  orgSlots,
  responsibilityFactor,
  responsibilityLabel,
  restaffPrice,
  slotsFor,
  staffedUnits,
  unitFiles,
  unitPrice,
  unitRate,
  type OrgCheck,
  type OrgUnit,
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
  readonly type: OrgUnitType;
  /** Übergeordnete OE (null = eigener Knoten). */
  readonly parent: number | null;
  readonly code: string;
  readonly lead: string;
  /** Satire-Langname zum Kürzel („Vorgangsbegleitende Vorgangsbegleitung“). */
  readonly longName: string;
  /** Türschild: Kürzel und Langname („SG 22.3 – Vorgangsbegleitende Vorgangsbegleitung“). */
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
  /** Laufende Nummer des Platzes unter seinem Knoten (1-basiert). */
  readonly index: number;
  /** Preis, den das Sachgebiet an diesem Platz kosten wird. */
  readonly price: number;
  /** Nur der erste freie Platz lässt sich direkt besetzen; die übrigen kommen der Reihe nach. */
  readonly next: boolean;
  readonly check: OrgCheck;
  /** Art der OE, die hier eingerichtet wird. */
  readonly type: OrgUnitType;
  /** Knoten, unter dem der Platz hängt (null = eigener Knoten). */
  readonly parent: number | null;
}

/** Ab Rang 3: ein Referat mit seinen Sachgebieten und freien Plätzen. */
export interface OrgBranch {
  readonly unit: OrgUnitRow;
  readonly children: readonly OrgUnitRow[];
  readonly slots: readonly OrgSlotRow[];
}

export interface OrgPlanModel {
  readonly available: boolean;
  readonly rank: number;
  readonly rankTitle: string;
  /** Die Spielfigur als Leitung: „Frau Stempelmann“ und Amtsbezeichnung passend zur Anrede. */
  readonly playerName: string;
  readonly playerTitle: string;
  readonly grade: string;
  readonly ownShort: string;
  readonly ownName: string;
  /** Leitungsaufwand des eigenen Knotens in €/s mit globalen Multiplikatoren. */
  readonly leadRate: number;
  /** Anteil des Parkinson-Effekts am Leitungsaufwand (z. B. 0,45 bei drei besetzten Sachgebieten). */
  readonly parkinson: number;
  /** Alle OEs in Reihenfolge des Organigramms. */
  readonly units: readonly OrgUnitRow[];
  /** Freie Plätze der Linie am eigenen Knoten (Sachgebiete in Rang 2, Referate ab Rang 3). */
  readonly slots: readonly OrgSlotRow[];
  /** Ab Rang 3: Referate mit Sachgebieten (leer in Rang 2). */
  readonly branches: readonly OrgBranch[];
  /** Ab Rang 3: Arbeitsgruppen am eigenen Knoten und ihre freien Plätze. */
  readonly groups: readonly OrgUnitRow[];
  readonly groupSlots: readonly OrgSlotRow[];
  /** Alle Planstellen (Linie, Sachgebiete unter Referaten, Arbeitsgruppen). */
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

/** Eigener Knoten im aktuellen Rang (Rang 2: Referat Z 4, ab Rang 3: Abteilung 2). */
export function ownUnit(rank: number): { short: string; name: string } {
  if (rank >= 3) return OWN_UNIT[3];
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

  const row = (u: OrgUnit): OrgUnitRow => {
    const category = u.responsibility;
    const sameCategory = category ? staffedWith(state, category) : 0;
    return {
      id: u.id,
      type: u.type,
      parent: u.parent ?? null,
      code: u.code,
      lead: u.lead,
      longName: unitLongName(state, u),
      doorSign:
        u.type === 'arbeitsgruppe'
          ? `${unitTitle(state, u)} · befristet bis Jahresende`
          : unitTitle(state, u),
      staffed: u.staffed,
      rate: unitRate(state, u) * mult,
      files: unitFiles(state, u) * filesMult,
      responsibility: category,
      responsibilityLabel: responsibilityLabel(category),
      categoryFactor: category && u.staffed ? responsibilityFactor(state, category) : 1,
      duplicate: u.staffed && sameCategory > 1,
      inherited: u.rank < state.rank,
      fromRank: u.rank,
      restaffPrice: restaffPrice(state, u.id),
      restaffCheck: u.staffed ? 'not-available' : canRestaff(state, u.id),
    };
  };
  const units = state.org.units.map(row);

  // Freie Plätze unter einem Knoten: nur der erste lässt sich direkt besetzen, die übrigen kosten der Reihe nach mehr.
  const freeSlots = (type: OrgUnitType, parent: number | null, taken: number): OrgSlotRow[] => {
    const total = slotsFor(state, type, parent);
    const result: OrgSlotRow[] = [];
    if (!available) return result;
    const firstPrice = unitPrice(state, type, parent);
    const firstCheck = canAttachUnit(state, type, parent);
    for (let i = taken; i < total; i++) {
      const offset = i - taken;
      result.push({
        index: i + 1,
        price: Math.ceil(firstPrice * ORG_UNIT_TYPES[type].priceGrowth ** offset),
        next: offset === 0,
        check: offset === 0 ? firstCheck : 'no-slot',
        type,
        parent,
      });
    }
    return result;
  };

  const rank3 = hasReferate(state);
  const lineType: OrgUnitType = rank3 ? 'referat' : 'sachgebiet';
  const line = state.org.units.filter((u) => u.type === lineType && (rank3 || u.parent == null));
  const slots = available ? freeSlots(lineType, null, line.length) : [];
  const branches: OrgBranch[] = rank3
    ? line.map((r) => {
        const children = childrenOf(state, r.id, 'sachgebiet');
        return {
          unit: row(r),
          children: children.map(row),
          slots: freeSlots('sachgebiet', r.id, children.length),
        };
      })
    : [];
  const groupUnits = rank3 ? childrenOf(state, null, 'arbeitsgruppe') : [];
  const groups = groupUnits.map(row);
  const groupSlots = rank3 ? freeSlots('arbeitsgruppe', null, groupUnits.length) : [];
  const slotCount = rank3
    ? orgSlots(state) +
      line.reduce((sum, r) => sum + slotsFor(state, 'sachgebiet', r.id), 0) +
      slotsFor(state, 'arbeitsgruppe', null)
    : orgSlots(state);

  const heritageCount = state.org.units.filter((u) => u.rank < state.rank).length;

  return {
    available,
    rank: state.rank,
    rankTitle: def.title,
    playerName: playerFormalName(state),
    playerTitle: playerRankTitle(state),
    grade: def.grade,
    ownShort: own.short,
    ownName: own.name,
    leadRate: leadRate(state) * mult,
    parkinson: available ? ORG.parkinsonPerUnit * staffed : 0,
    units,
    slots,
    branches,
    groups,
    groupSlots,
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
      return 'Erst ab Referatsleitung (Rang 2), Referate und Arbeitsgruppen ab Abteilungsleitung (Rang 3).';
  }
}
