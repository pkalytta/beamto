import type { ChannelCategory } from '../content/channels';
import { ORG, ORG_LEADS, ORG_UNIT_TYPES, RESPONSIBILITIES, type OrgUnitType } from '../content/org';
import { spend } from './ledger';
import type { GameState } from './state';

/*
 * Organigramm (GDD 8): Organisationseinheiten am eigenen Knoten. Die Struktur bleibt bei der Beförderung,
 * die Besetzung geht (8.6). Raten hier sind Grundraten ohne globale Multiplikatoren; die kommen in economy.ts dazu.
 */

export interface OrgUnit {
  /** Fortlaufende Nummer, eindeutig im Spielstand. */
  readonly id: number;
  readonly type: OrgUnitType;
  /** Kürzel, z. B. „SG Z 4.1“. */
  readonly code: string;
  readonly lead: string;
  responsibility: ChannelCategory | null;
  staffed: boolean;
  /** In welchem Rang angelegt (für die Anzeige „erhalten aus Rang …“). */
  readonly rank: number;
}

export interface OrgState {
  units: OrgUnit[];
  nextId: number;
}

export function createOrgState(): OrgState {
  return { units: [], nextId: 1 };
}

/** Darf man im aktuellen Rang OEs anhängen? */
export function orgAvailable(state: GameState): boolean {
  return state.rank >= ORG_UNIT_TYPES.sachgebiet.minRank;
}

export function orgSlots(state: GameState): number {
  return orgAvailable(state) ? ORG_UNIT_TYPES.sachgebiet.slots : 0;
}

/** Preis der nächsten neuen OE: jede vorhandene OE macht die nächste teurer. */
export function unitPrice(state: GameState, type: OrgUnitType = 'sachgebiet'): number {
  const def = ORG_UNIT_TYPES[type];
  const count = state.org.units.filter((u) => u.type === type).length;
  return Math.ceil(def.basePrice * def.priceGrowth ** count);
}

/** Wiederbesetzung einer vorhandenen OE: Anteil des Preises, den sie an ihrer Position gekostet hat. */
export function restaffPrice(state: GameState, unitId: number): number {
  const unit = state.org.units.find((u) => u.id === unitId);
  if (!unit) return 0;
  const def = ORG_UNIT_TYPES[unit.type];
  const index = state.org.units.filter((u) => u.type === unit.type).indexOf(unit);
  return Math.ceil(def.basePrice * def.priceGrowth ** Math.max(index, 0) * ORG.restaffShare);
}

export type OrgCheck = 'ok' | 'not-available' | 'no-slot' | 'not-enough-cash' | 'year-closed';

export function canAttachUnit(state: GameState, type: OrgUnitType = 'sachgebiet'): OrgCheck {
  if (state.yearEnd) return 'year-closed';
  if (state.rank < ORG_UNIT_TYPES[type].minRank) return 'not-available';
  if (state.org.units.length >= orgSlots(state)) return 'no-slot';
  if (state.cash < unitPrice(state, type)) return 'not-enough-cash';
  return 'ok';
}

/** Neue OE anhängen. Der Kauf zählt als Mittelabfluss. */
export function attachUnit(
  state: GameState,
  responsibility: ChannelCategory | null = null,
  type: OrgUnitType = 'sachgebiet',
): OrgCheck {
  const check = canAttachUnit(state, type);
  if (check !== 'ok') return check;
  spend(state, unitPrice(state, type));
  const id = state.org.nextId++;
  const serial = state.org.units.filter((u) => u.type === type).length + 1;
  state.org.units.push({
    id,
    type,
    code: `SG Z 4.${serial}`,
    lead: ORG_LEADS[(id - 1) % ORG_LEADS.length] ?? 'N. N.',
    responsibility,
    staffed: true,
    rank: state.rank,
  });
  return 'ok';
}

export function canRestaff(state: GameState, unitId: number): OrgCheck {
  if (state.yearEnd) return 'year-closed';
  const unit = state.org.units.find((u) => u.id === unitId);
  if (!unit || unit.staffed) return 'not-available';
  if (state.cash < restaffPrice(state, unitId)) return 'not-enough-cash';
  return 'ok';
}

/** „Stelle ausschreiben“: Wiederbesetzung nach der Beförderung. */
export function restaffUnit(state: GameState, unitId: number): OrgCheck {
  const check = canRestaff(state, unitId);
  if (check !== 'ok') return check;
  spend(state, restaffPrice(state, unitId));
  const unit = state.org.units.find((u) => u.id === unitId);
  if (unit) unit.staffed = true;
  return 'ok';
}

/** Zuständigkeit ändern (kostenlos, aber nur für besetzte OEs sinnvoll). */
export function setResponsibility(
  state: GameState,
  unitId: number,
  responsibility: ChannelCategory | null,
): boolean {
  const unit = state.org.units.find((u) => u.id === unitId);
  if (!unit) return false;
  unit.responsibility = responsibility;
  return true;
}

export function staffedUnits(state: GameState): OrgUnit[] {
  return state.org.units.filter((u) => u.staffed);
}

/** Grundverbrennung des eigenen Knotens (Leitungsaufwand mit Parkinson-Effekt). */
export function leadRate(state: GameState): number {
  if (!orgAvailable(state)) return 0;
  return ORG.leadRate * (1 + ORG.parkinsonPerUnit * staffedUnits(state).length);
}

/** Grundverbrennung einer OE in €/s (0, wenn unbesetzt). */
export function unitRate(unit: OrgUnit): number {
  return unit.staffed ? ORG_UNIT_TYPES[unit.type].rate : 0;
}

/** Grundverbrennung aller OEs plus Leitungsaufwand in €/s, ohne globale Multiplikatoren. */
export function orgBaseRate(state: GameState): number {
  return leadRate(state) + state.org.units.reduce((sum, u) => sum + unitRate(u), 0);
}

/** Vorgänge/s aller besetzten OEs (Sachbearbeitung). */
export function orgFilesRate(state: GameState): number {
  return staffedUnits(state).reduce((sum, u) => sum + ORG_UNIT_TYPES[u.type].files, 0);
}

/**
 * Zuständigkeiten (GDD 8.4): Die erste besetzte OE einer Kategorie gibt +25 %, jede weitere
 * (Doppelzuständigkeit) noch einmal +50 %.
 */
export function responsibilityFactor(state: GameState, category: ChannelCategory): number {
  const n = staffedUnits(state).filter((u) => u.responsibility === category).length;
  if (n === 0) return 1;
  return 1 + ORG.responsibilityBonus + ORG.duplicateBonus * (n - 1);
}

/** „Erbhof“: Jede erhaltene OE gibt dauerhaft +1 % auf alle Raten, auch unbesetzt. */
export function heritageMultiplier(state: GameState): number {
  return 1 + ORG.heritagePerUnit * state.org.units.filter((u) => u.rank < state.rank).length;
}

export function responsibilityLabel(category: ChannelCategory | null): string {
  return category ? RESPONSIBILITIES[category].label : 'ohne Zuständigkeit';
}
