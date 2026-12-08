import type { ChannelCategory } from '../content/channels';
import type { PostId } from '../content/staffing';
import {
  ABTEILUNGEN,
  ORG,
  duplicateBonus,
  ORG_UNIT_TYPES,
  OWN_UNIT,
  REFERAT_CODES,
  REFERAT_LEADS,
  RESPONSIBILITIES,
  STABSSTELLEN,
  WORKING_GROUP_NAMES,
  type OrgUnitType,
} from '../content/org';
import { pushNews } from './headlines';
import { networkOrgPriceFactor } from './network';
import { spend } from './ledger';
import { unitLeadName, unitTitle } from './names';
import type { GameState } from './state';

/*
 * Organigramm (GDD 8): Organisationseinheiten am eigenen Knoten. Die Struktur bleibt bei der Beförderung,
 * die Besetzung geht (8.6). Raten hier sind Grundraten ohne globale Multiplikatoren; die kommen in economy.ts dazu.
 *
 * Rang 2: Sachgebiete direkt unter dem eigenen Referat Z 4 (`parent: null`).
 * Rang 3: Referate und Arbeitsgruppen direkt unter der eigenen Abteilung, Sachgebiete unter einem Referat.
 * Das alte Referat Z 4 wird bei der Beförderung ein Referat unter der Abteilung (Stufe 0), seine Sachgebiete
 * hängen dann darunter.
 * Rang 4: Abteilungen, Stabsstellen und Arbeitsgruppen direkt unter dem Vizepräsidium, Referate unter einer
 * Abteilung. Die alte Abteilung 2 wird bei der Beförderung die erste Abteilung, ihre Referate hängen darunter.
 */

export interface OrgUnit {
  /** Fortlaufende Nummer, eindeutig im Spielstand. */
  readonly id: number;
  readonly type: OrgUnitType;
  /** Kürzel, z. B. „SG Z 4.1“, „Ref. 21“, „AG Synergien“. */
  readonly code: string;
  readonly lead: string;
  responsibility: ChannelCategory | null;
  staffed: boolean;
  /** In welchem Rang angelegt (für die Anzeige „erhalten aus Rang …“). */
  readonly rank: number;
  /** Übergeordnete OE (Referat); null oder fehlend = direkt unter dem eigenen Knoten. */
  parent?: number | null;
}

/** Wie eine Planstelle besetzt ist: Beamtenstelle nach Ausschreibung oder befristet nach Tarif (E-Gruppe). */
export type PostMode = 'beamte' | 'tarif';

/** Besetzte, ausgeschriebene oder ausgelaufene Planstelle (Stellenplan, src/core/staffing.ts). */
export interface Post {
  /** OE, an der die Stelle hängt (0 = eigener Knoten). */
  readonly unit: number;
  readonly post: PostId;
  /** Inhaber:in („Frau Dr. Fristlos“). */
  readonly holder: string;
  readonly mode: PostMode;
  /** Spielzeit, ab der die Stelle besetzt ist (Beamtenstelle: Ende der Bewerbungsfrist). */
  readonly from: number;
  /** Nur Tarif: Ende der Befristung (Spielzeit). Danach ist die Stelle wieder frei. */
  readonly until: number | null;
  /** Kettenbefristung: Nummer des befristeten Vertrags in Folge (Beamtenstellen: 0). */
  readonly chain: number;
  /** Auslaufen der Befristung schon gemeldet? */
  expired: boolean;
}

export interface OrgState {
  units: OrgUnit[];
  nextId: number;
  /** Stellenplan: Planstellen mit Inhaber:in (freie Planstellen stehen nicht darin). */
  posts: Post[];
  /** Laufende Nummer für Namen neuer Inhaber:innen (Namensgenerator, kein Spiel-Zufall). */
  hires: number;
  /** Ausgelaufene Befristungen insgesamt (für Hinweis-Punkte und Statistik). */
  expiredContracts: number;
}

export function createOrgState(): OrgState {
  return { units: [], nextId: 1, posts: [], hires: 0, expiredContracts: 0 };
}

/** Darf man im aktuellen Rang OEs anhängen? */
export function orgAvailable(state: GameState): boolean {
  return state.rank >= ORG_UNIT_TYPES.sachgebiet.minRank;
}

/** Ab Rang 3 hängen Sachgebiete unter Referaten statt direkt am eigenen Knoten. */
export function hasReferate(state: GameState): boolean {
  return state.rank >= ORG_UNIT_TYPES.referat.minRank;
}

/** Ab Rang 4 hängen Referate unter Abteilungen statt direkt am eigenen Knoten. */
export function hasAbteilungen(state: GameState): boolean {
  return state.rank >= ORG_UNIT_TYPES.abteilung.minRank;
}

/** OE-Arten, die direkt am eigenen Knoten hängen. */
export function topLevelTypes(state: GameState): readonly OrgUnitType[] {
  if (!orgAvailable(state)) return [];
  if (hasAbteilungen(state)) return ['abteilung', 'stabsstelle', 'arbeitsgruppe'];
  return hasReferate(state) ? ['referat', 'arbeitsgruppe'] : ['sachgebiet'];
}

/** Art der Linien-OE am eigenen Knoten: Sachgebiete (Rang 2), Referate (Rang 3), Abteilungen (ab Rang 4). */
export function lineType(state: GameState): OrgUnitType {
  if (hasAbteilungen(state)) return 'abteilung';
  return hasReferate(state) ? 'referat' : 'sachgebiet';
}

/** Plätze am eigenen Knoten (Leitungsspanne für die Linien-OE). */
export function orgSlots(state: GameState): number {
  if (!orgAvailable(state)) return 0;
  return ORG_UNIT_TYPES[lineType(state)].slots;
}

/** Art der übergeordneten OE für eine OE-Art im aktuellen Rang (null = eigener Knoten). */
export function parentTypeFor(state: GameState, type: OrgUnitType): OrgUnitType | null {
  if (type === 'sachgebiet') return hasReferate(state) ? 'referat' : null;
  if (type === 'referat') return hasAbteilungen(state) ? 'abteilung' : null;
  return null;
}

function unitById(state: GameState, id: number | null | undefined): OrgUnit | undefined {
  return id == null ? undefined : state.org.units.find((u) => u.id === id);
}

/** OEs einer Art unter einem Knoten (null = eigener Knoten), in Reihenfolge des Organigramms. */
export function childrenOf(state: GameState, parent: number | null, type?: OrgUnitType): OrgUnit[] {
  return state.org.units.filter((u) => (u.parent ?? null) === parent && (!type || u.type === type));
}

export function referate(state: GameState): OrgUnit[] {
  return state.org.units.filter((u) => u.type === 'referat');
}

/** Ab Rang 4: Abteilungen in Reihenfolge (die alte Abteilung 2 zuerst). */
export function abteilungen(state: GameState): OrgUnit[] {
  return state.org.units.filter((u) => u.type === 'abteilung');
}

export function stabsstellen(state: GameState): OrgUnit[] {
  return state.org.units.filter((u) => u.type === 'stabsstelle');
}

/** Reihenfolge einer Abteilung: 0 für die alte Abteilung 2, dann der Reihe nach. */
export function abteilungIndex(state: GameState, unit: OrgUnit | undefined): number {
  return unit ? Math.max(abteilungen(state).indexOf(unit), 0) : 0;
}

/** Plätze für eine OE-Art unter einem Knoten. */
export function slotsFor(state: GameState, type: OrgUnitType, parent: number | null): number {
  if (state.rank < ORG_UNIT_TYPES[type].minRank) return 0;
  const parentType = parentTypeFor(state, type);
  if (parentType === null) {
    return parent === null && topLevelTypes(state).includes(type) ? ORG_UNIT_TYPES[type].slots : 0;
  }
  if (parent === null || unitById(state, parent)?.type !== parentType) return 0;
  return ORG_UNIT_TYPES[type].slots;
}

/**
 * Stufe einer OE: Referate nach Reihenfolge (Z 4 = 0; ab Rang 4 innerhalb ihrer Abteilung, jede weitere Abteilung
 * beginnt `ORG.abteilungTierStep` höher), Sachgebiete nach ihrem Referat, Abteilungen nach Reihenfolge.
 */
export function unitTier(state: GameState, unit: OrgUnit): number {
  if (unit.type === 'referat') {
    const abt = unitById(state, unit.parent);
    if (abt?.type === 'abteilung') {
      const pos = Math.max(childrenOf(state, abt.id, 'referat').indexOf(unit), 0);
      return pos + ORG.abteilungTierStep * abteilungIndex(state, abt);
    }
    return Math.max(referate(state).indexOf(unit), 0);
  }
  if (unit.type === 'sachgebiet' && unit.parent != null) {
    const parent = unitById(state, unit.parent);
    return parent ? unitTier(state, parent) : 0;
  }
  if (unit.type === 'abteilung') return abteilungIndex(state, unit);
  return 0;
}

/** Größe eines Sachgebiets nach Stufe (Preis und Rate). */
function tierScale(tier: number): number {
  return ORG.tierScale ** tier;
}

/** Größe einer Abteilung (und ihrer Referate) nach ihrer Reihenfolge. */
function abteilungScale(index: number): number {
  return tierScale(ORG.abteilungTierStep * index);
}

/**
 * Preis an einer Position: `index` = Platz unter dem Knoten (0-basiert), `tier` = Stufe des übergeordneten Knotens
 * (Sachgebiete) bzw. Reihenfolge der Abteilung (Referate ab Rang 4).
 */
function priceAt(type: OrgUnitType, index: number, tier: number): number {
  const def = ORG_UNIT_TYPES[type];
  if (type === 'referat' || type === 'abteilung') {
    // Referat Z 4 (Stufe 0) und Abteilung 2 gibt es schon; das erste neue kostet den Grundpreis.
    return Math.ceil(def.basePrice * def.priceGrowth ** (index - 1) * abteilungScale(tier));
  }
  const scale = type === 'sachgebiet' ? tierScale(tier) : 1;
  return Math.ceil(def.basePrice * def.priceGrowth ** index * scale);
}

/** Wie viele OEs dieser Art schon unter `parent` hängen (Position der nächsten). */
function takenFor(state: GameState, type: OrgUnitType, parent: number | null): number {
  if (type === 'referat' && !hasAbteilungen(state)) return referate(state).length;
  return childrenOf(state, parent, type).length;
}

/** Stufe, nach der sich der Preis einer OE unter `parent` richtet. */
function priceTier(state: GameState, type: OrgUnitType, parent: number | null): number {
  const parentUnit = unitById(state, parent);
  if (!parentUnit) return 0;
  if (type === 'referat') return abteilungIndex(state, parentUnit);
  return unitTier(state, parentUnit);
}

/**
 * Erster Knoten, unter den eine neue OE dieser Art passt: der eigene Knoten für OEs ohne übergeordnete Art, sonst
 * die erste OE der passenden Art mit freiem Platz (undefined = kein Platz).
 */
export function defaultParent(state: GameState, type: OrgUnitType): number | null | undefined {
  const parentType = parentTypeFor(state, type);
  if (parentType === null) return null;
  const parent = state.org.units.find(
    (p) =>
      p.type === parentType && childrenOf(state, p.id, type).length < slotsFor(state, type, p.id),
  );
  return parent ? parent.id : undefined;
}

/** Preis der nächsten neuen OE: jede vorhandene OE unter demselben Knoten macht die nächste teurer. */
export function unitPrice(
  state: GameState,
  type: OrgUnitType = 'sachgebiet',
  parent: number | null | undefined = defaultParent(state, type),
): number {
  const p = parent ?? null;
  return Math.ceil(
    priceAt(type, takenFor(state, type, p), priceTier(state, type, p)) *
      networkOrgPriceFactor(state),
  );
}

/** Wiederbesetzung einer vorhandenen OE: Anteil des Preises, den sie an ihrer Position gekostet hat. */
export function restaffPrice(state: GameState, unitId: number): number {
  const unit = unitById(state, unitId);
  if (!unit) return 0;
  const parent = unit.parent ?? null;
  const index =
    unit.type === 'referat' && !hasAbteilungen(state)
      ? referate(state).indexOf(unit)
      : childrenOf(state, parent, unit.type).indexOf(unit);
  return Math.ceil(
    priceAt(unit.type, Math.max(index, 0), priceTier(state, unit.type, parent)) *
      ORG.restaffShare *
      networkOrgPriceFactor(state),
  );
}

export type OrgCheck = 'ok' | 'not-available' | 'no-slot' | 'not-enough-cash' | 'year-closed';

export function canAttachUnit(
  state: GameState,
  type: OrgUnitType = 'sachgebiet',
  parent: number | null | undefined = defaultParent(state, type),
): OrgCheck {
  if (state.yearEnd) return 'year-closed';
  if (state.rank < ORG_UNIT_TYPES[type].minRank) return 'not-available';
  const parentType = parentTypeFor(state, type);
  if (parentType === null && !topLevelTypes(state).includes(type)) return 'not-available';
  if (parentType !== null && parent === null) return 'not-available';
  if (parent === undefined) return 'no-slot';
  if (parentType === null ? parent !== null : unitById(state, parent)?.type !== parentType) {
    return 'not-available';
  }
  if (takenFor(state, type, parent) >= slotsFor(state, type, parent)) return 'no-slot';
  if (state.cash < unitPrice(state, type, parent)) return 'not-enough-cash';
  return 'ok';
}

function codeFor(state: GameState, type: OrgUnitType, parent: number | null, id: number): string {
  if (type === 'abteilung') {
    const k = abteilungen(state).length;
    return ABTEILUNGEN[k]?.code ?? `Abt. ${k + 1}`;
  }
  if (type === 'stabsstelle') {
    const k = stabsstellen(state).length;
    return STABSSTELLEN[k]?.code ?? `Stab ${k + 1}`;
  }
  if (type === 'referat') {
    const abt = unitById(state, parent);
    if (abt?.type === 'abteilung') {
      const a = abteilungIndex(state, abt);
      const pos = childrenOf(state, abt.id, 'referat').length;
      return `Ref. ${ABTEILUNGEN[a]?.referate[pos] ?? `${a + 1}${pos + 1}`}`;
    }
    const tier = referate(state).length;
    return `Ref. ${REFERAT_CODES[tier] ?? String(20 + tier)}`;
  }
  if (type === 'arbeitsgruppe') {
    return `AG ${WORKING_GROUP_NAMES[(id - 1) % WORKING_GROUP_NAMES.length]?.name ?? id}`;
  }
  const serial = childrenOf(state, parent, 'sachgebiet').length + 1;
  const ref = parent === null ? null : state.org.units.find((u) => u.id === parent);
  const base = ref ? ref.code.replace(/^Ref\. /, '') : 'Z 4';
  return `SG ${base}.${serial}`;
}

function leadFor(state: GameState, type: OrgUnitType, parent: number | null, id: number): string {
  if (type === 'abteilung') {
    return ABTEILUNGEN[abteilungen(state).length]?.lead ?? unitLeadName(state.names.seed, id);
  }
  if (type === 'referat') {
    const abt = unitById(state, parent);
    // Ab Rang 4 haben nur die Referate der alten Abteilung 2 ihre festen Leitungen.
    if (abt?.type === 'abteilung' && abteilungIndex(state, abt) > 0) {
      return unitLeadName(state.names.seed, id);
    }
    const pos = abt ? childrenOf(state, abt.id, 'referat').length : referate(state).length;
    return REFERAT_LEADS[pos % REFERAT_LEADS.length] ?? 'N. N.';
  }
  return unitLeadName(state.names.seed, id);
}

/** Hat die OE-Art eine frei wählbare Zuständigkeit? (Abteilungen und Arbeitsgruppen keine, Stabsstellen feste) */
export function hasChoosableResponsibility(type: OrgUnitType): boolean {
  return type === 'sachgebiet' || type === 'referat';
}

/** Zuständigkeit einer neuen OE. */
function responsibilityFor(
  state: GameState,
  type: OrgUnitType,
  wanted: ChannelCategory | null,
): ChannelCategory | null {
  if (type === 'stabsstelle') {
    return STABSSTELLEN[stabsstellen(state).length]?.responsibility ?? null;
  }
  return hasChoosableResponsibility(type) ? wanted : null;
}

/** Neue OE anhängen. Der Kauf zählt als Mittelabfluss. */
export function attachUnit(
  state: GameState,
  responsibility: ChannelCategory | null = null,
  type: OrgUnitType = 'sachgebiet',
  parent: number | null | undefined = defaultParent(state, type),
): OrgCheck {
  const check = canAttachUnit(state, type, parent);
  if (check !== 'ok' || parent === undefined) return check;
  spend(state, unitPrice(state, type, parent));
  const id = state.org.nextId++;
  const unit: OrgUnit = {
    id,
    type,
    code: codeFor(state, type, parent, id),
    lead: leadFor(state, type, parent, id),
    responsibility: responsibilityFor(state, type, responsibility),
    staffed: true,
    rank: state.rank,
    parent,
  };
  state.org.units.push(unit);
  // Umlaufschreiben an alle: neue OE mit Langname und Leitung (reine Meldung, ohne Zufall).
  pushNews(
    state,
    `Umlaufschreiben: ${unitTitle(state, unit)} eingerichtet. Leitung: ${unit.lead}.`,
  );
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

/**
 * Zuständigkeit ändern (kostenlos, aber nur für besetzte OEs sinnvoll). Arbeitsgruppen und Abteilungen haben keine,
 * Stabsstellen eine feste.
 */
export function setResponsibility(
  state: GameState,
  unitId: number,
  responsibility: ChannelCategory | null,
): boolean {
  const unit = state.org.units.find((u) => u.id === unitId);
  if (!unit || !hasChoosableResponsibility(unit.type)) return false;
  unit.responsibility = responsibility;
  return true;
}

export function staffedUnits(state: GameState): OrgUnit[] {
  return state.org.units.filter((u) => u.staffed);
}

/** Leitungsaufwand des eigenen Knotens im Rang (ohne Parkinson). */
export function ownLeadRate(rank: number): number {
  const own = (OWN_UNIT as Record<number, { leadRate: number } | undefined>)[rank];
  return own?.leadRate ?? (rank >= 4 ? OWN_UNIT[4].leadRate : OWN_UNIT[3].leadRate);
}

/** Grundverbrennung des eigenen Knotens (Leitungsaufwand mit Parkinson-Effekt). */
export function leadRate(state: GameState): number {
  if (!orgAvailable(state)) return 0;
  return ownLeadRate(state.rank) * (1 + ORG.parkinsonPerUnit * staffedUnits(state).length);
}

/** Grundverbrennung einer OE in €/s (0, wenn unbesetzt). Referate mit Parkinson je besetztem Sachgebiet. */
export function unitRate(state: GameState, unit: OrgUnit): number {
  if (!unit.staffed) return 0;
  const def = ORG_UNIT_TYPES[unit.type];
  if (unit.type === 'referat' || unit.type === 'abteilung') {
    const staffed = childrenOf(state, unit.id).filter((u) => u.staffed).length;
    // Ab Rang 4: Referate und Abteilungen sind so groß wie ihre Abteilung (Reihenfolge).
    const abt = unit.type === 'abteilung' ? unit : unitById(state, unit.parent);
    const scale = abt?.type === 'abteilung' ? abteilungScale(abteilungIndex(state, abt)) : 1;
    return def.rate * scale * (1 + ORG.parkinsonPerUnit * staffed);
  }
  return def.rate * (unit.type === 'sachgebiet' ? tierScale(unitTier(state, unit)) : 1);
}

/**
 * Vorgänge/s einer OE (0, wenn unbesetzt). Sachgebiete in größeren Referaten erzeugen mehr, und unter einem
 * besetzten Referat zählt die Mitzeichnung mit (GDD 8.3).
 */
export function unitFiles(state: GameState, unit: OrgUnit): number {
  if (!unit.staffed) return 0;
  const def = ORG_UNIT_TYPES[unit.type];
  if (unit.type !== 'sachgebiet') return def.files;
  const parent = unit.parent == null ? null : state.org.units.find((u) => u.id === unit.parent);
  const cosign = parent?.staffed ? 1 + ORG.cosignBonus : 1;
  return def.files * ORG.tierFilesScale ** unitTier(state, unit) * cosign;
}

/** Grundverbrennung aller OEs plus Leitungsaufwand in €/s, ohne globale Multiplikatoren. */
export function orgBaseRate(state: GameState): number {
  return leadRate(state) + state.org.units.reduce((sum, u) => sum + unitRate(state, u), 0);
}

/** Vorgänge/s aller besetzten OEs (Sachbearbeitung, Mitzeichnung, Abstimmungsrunden). */
export function orgFilesRate(state: GameState): number {
  return state.org.units.reduce((sum, u) => sum + unitFiles(state, u), 0);
}

/**
 * Zuständigkeiten (GDD 8.4): Die erste besetzte OE einer Kategorie gibt +25 %, jede weitere
 * (Doppelzuständigkeit) noch einmal +50 % (ab Rang 4 nur +10 %).
 */
export function responsibilityFactor(state: GameState, category: ChannelCategory): number {
  const n = staffedUnits(state).filter((u) => u.responsibility === category).length;
  if (n === 0) return 1;
  return 1 + ORG.responsibilityBonus + duplicateBonus(state.rank) * (n - 1);
}

/** „Erbhof“: Jede erhaltene OE gibt dauerhaft +1 % auf alle Raten, auch unbesetzt. */
export function heritageMultiplier(state: GameState): number {
  return 1 + ORG.heritagePerUnit * state.org.units.filter((u) => u.rank < state.rank).length;
}

export function responsibilityLabel(category: ChannelCategory | null): string {
  return category ? RESPONSIBILITIES[category].label : 'ohne Zuständigkeit';
}

/**
 * Struktur für den Rang herstellen (GDD 8.6): Ab Rang 3 wird das alte eigene Referat Z 4 ein Referat unter der
 * Abteilung, seine Sachgebiete hängen darunter. Ab Rang 4 wird die alte Abteilung 2 eine Abteilung unter dem
 * Vizepräsidium, ihre Referate hängen darunter. Idempotent; `staffed` gilt für neu angelegte OEs.
 */
export function reorganizeForRank(state: GameState, staffed: boolean): void {
  if (!hasReferate(state)) return;
  let z4 = referate(state)[0];
  if (!z4) {
    z4 = {
      id: state.org.nextId++,
      type: 'referat',
      code: `Ref. ${REFERAT_CODES[0]}`,
      lead: REFERAT_LEADS[0],
      responsibility: null,
      staffed,
      // Das Referat gab es schon in Rang 2: Es zählt als erhaltene OE („Erbhof“).
      rank: ORG_UNIT_TYPES.sachgebiet.minRank,
      parent: null,
    };
    // Vorne einsortieren: Das alte Referat ist Stufe 0.
    state.org.units.unshift(z4);
  }
  const id = z4.id;
  for (const u of state.org.units) {
    if (u.type === 'sachgebiet' && u.parent == null) u.parent = id;
  }
  if (!hasAbteilungen(state)) return;
  let abt2 = abteilungen(state)[0];
  if (!abt2) {
    abt2 = {
      id: state.org.nextId++,
      type: 'abteilung',
      code: ABTEILUNGEN[0].code,
      lead: ABTEILUNGEN[0].lead,
      responsibility: null,
      staffed,
      // Die Abteilung gab es schon in Rang 3 (als eigener Knoten): Sie zählt als erhaltene OE.
      rank: ORG_UNIT_TYPES.referat.minRank,
      parent: null,
    };
    // Vorne einsortieren: Die alte Abteilung ist die erste.
    state.org.units.unshift(abt2);
  }
  const abtId = abt2.id;
  for (const u of state.org.units) {
    if (u.type === 'referat' && u.parent == null) u.parent = abtId;
  }
}

/**
 * Zum Jahreswechsel: Arbeitsgruppen legen ihren Abschlussbericht vor und lösen sich auf. Liefert ihre Kürzel
 * samt Langnamen („AG Synergien – Arbeitsgruppe zur Hebung von Synergien“).
 */
export function dissolveWorkingGroups(state: GameState): string[] {
  const done = state.org.units.filter((u) => u.type === 'arbeitsgruppe');
  if (done.length === 0) return [];
  const titles = done.map((u) => unitTitle(state, u));
  state.org.units = state.org.units.filter((u) => u.type !== 'arbeitsgruppe');
  return titles;
}
