import type { ChannelCategory } from '../content/channels';
import type { PostId } from '../content/staffing';
import {
  ORG,
  ORG_UNIT_TYPES,
  OWN_UNIT,
  REFERAT_CODES,
  REFERAT_LEADS,
  RESPONSIBILITIES,
  WORKING_GROUP_NAMES,
  type OrgUnitType,
} from '../content/org';
import { pushNews } from './headlines';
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

/** OE-Arten, die direkt am eigenen Knoten hängen. */
export function topLevelTypes(state: GameState): readonly OrgUnitType[] {
  if (!orgAvailable(state)) return [];
  return hasReferate(state) ? ['referat', 'arbeitsgruppe'] : ['sachgebiet'];
}

/** Plätze am eigenen Knoten (Leitungsspanne für die Linien-OE: Sachgebiete in Rang 2, Referate ab Rang 3). */
export function orgSlots(state: GameState): number {
  if (!orgAvailable(state)) return 0;
  return ORG_UNIT_TYPES[hasReferate(state) ? 'referat' : 'sachgebiet'].slots;
}

/** OEs einer Art unter einem Knoten (null = eigener Knoten), in Reihenfolge des Organigramms. */
export function childrenOf(state: GameState, parent: number | null, type?: OrgUnitType): OrgUnit[] {
  return state.org.units.filter((u) => (u.parent ?? null) === parent && (!type || u.type === type));
}

export function referate(state: GameState): OrgUnit[] {
  return state.org.units.filter((u) => u.type === 'referat');
}

/** Plätze für eine OE-Art unter einem Knoten. */
export function slotsFor(state: GameState, type: OrgUnitType, parent: number | null): number {
  if (state.rank < ORG_UNIT_TYPES[type].minRank) return 0;
  if (type === 'sachgebiet') {
    if (hasReferate(state) && parent === null) return 0;
    if (!hasReferate(state) && parent !== null) return 0;
  } else if (parent !== null) return 0;
  return ORG_UNIT_TYPES[type].slots;
}

/** Stufe einer OE: Referate nach Reihenfolge (Z 4 = 0), Sachgebiete nach ihrem Referat. */
export function unitTier(state: GameState, unit: OrgUnit): number {
  if (unit.type === 'referat') return Math.max(referate(state).indexOf(unit), 0);
  if (unit.type === 'sachgebiet' && unit.parent != null) {
    const parent = state.org.units.find((u) => u.id === unit.parent);
    return parent ? unitTier(state, parent) : 0;
  }
  return 0;
}

/** Größe eines Sachgebiets nach Stufe (Preis und Rate). */
function tierScale(tier: number): number {
  return ORG.tierScale ** tier;
}

/** Preis an einer Position: `index` = Platz unter dem Knoten (0-basiert), `tier` = Stufe. */
function priceAt(type: OrgUnitType, index: number, tier: number): number {
  const def = ORG_UNIT_TYPES[type];
  if (type === 'referat') {
    // Referat Z 4 (Stufe 0) gibt es schon; das erste neue Referat kostet den Grundpreis.
    return Math.ceil(def.basePrice * def.priceGrowth ** (index - 1));
  }
  const scale = type === 'sachgebiet' ? tierScale(tier) : 1;
  return Math.ceil(def.basePrice * def.priceGrowth ** index * scale);
}

/**
 * Erster Knoten, unter den eine neue OE dieser Art passt: in Rang 2 und für Referate und Arbeitsgruppen der eigene
 * Knoten, für Sachgebiete ab Rang 3 das erste Referat mit freiem Platz (undefined = kein Platz).
 */
export function defaultParent(state: GameState, type: OrgUnitType): number | null | undefined {
  if (type !== 'sachgebiet' || !hasReferate(state)) return null;
  const ref = referate(state).find(
    (r) => childrenOf(state, r.id, 'sachgebiet').length < slotsFor(state, 'sachgebiet', r.id),
  );
  return ref ? ref.id : undefined;
}

/** Preis der nächsten neuen OE: jede vorhandene OE unter demselben Knoten macht die nächste teurer. */
export function unitPrice(
  state: GameState,
  type: OrgUnitType = 'sachgebiet',
  parent: number | null | undefined = defaultParent(state, type),
): number {
  const p = parent ?? null;
  const index = type === 'referat' ? referate(state).length : childrenOf(state, p, type).length;
  const parentUnit = p === null ? null : state.org.units.find((u) => u.id === p);
  const tier = parentUnit ? unitTier(state, parentUnit) : 0;
  return priceAt(type, index, tier);
}

/** Wiederbesetzung einer vorhandenen OE: Anteil des Preises, den sie an ihrer Position gekostet hat. */
export function restaffPrice(state: GameState, unitId: number): number {
  const unit = state.org.units.find((u) => u.id === unitId);
  if (!unit) return 0;
  const index =
    unit.type === 'referat'
      ? referate(state).indexOf(unit)
      : childrenOf(state, unit.parent ?? null, unit.type).indexOf(unit);
  return Math.ceil(
    priceAt(unit.type, Math.max(index, 0), unitTier(state, unit)) * ORG.restaffShare,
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
  if (type === 'sachgebiet' && hasReferate(state) && parent === null) return 'not-available';
  if (parent === undefined) return 'no-slot';
  if (parent !== null) {
    const p = state.org.units.find((u) => u.id === parent);
    if (!p || p.type !== 'referat') return 'not-available';
  }
  const taken =
    type === 'referat' ? referate(state).length : childrenOf(state, parent, type).length;
  if (taken >= slotsFor(state, type, parent)) return 'no-slot';
  if (state.cash < unitPrice(state, type, parent)) return 'not-enough-cash';
  return 'ok';
}

function codeFor(state: GameState, type: OrgUnitType, parent: number | null, id: number): string {
  if (type === 'referat') {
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

function leadFor(state: GameState, type: OrgUnitType, id: number): string {
  if (type === 'referat') {
    return REFERAT_LEADS[referate(state).length % REFERAT_LEADS.length] ?? 'N. N.';
  }
  return unitLeadName(state.names.seed, id);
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
    lead: leadFor(state, type, id),
    // Arbeitsgruppen sind für alles und nichts zuständig.
    responsibility: type === 'arbeitsgruppe' ? null : responsibility,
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

/** Zuständigkeit ändern (kostenlos, aber nur für besetzte OEs sinnvoll; Arbeitsgruppen haben keine). */
export function setResponsibility(
  state: GameState,
  unitId: number,
  responsibility: ChannelCategory | null,
): boolean {
  const unit = state.org.units.find((u) => u.id === unitId);
  if (!unit || unit.type === 'arbeitsgruppe') return false;
  unit.responsibility = responsibility;
  return true;
}

export function staffedUnits(state: GameState): OrgUnit[] {
  return state.org.units.filter((u) => u.staffed);
}

/** Leitungsaufwand des eigenen Knotens im Rang (ohne Parkinson). */
export function ownLeadRate(rank: number): number {
  const own = (OWN_UNIT as Record<number, { leadRate: number } | undefined>)[rank];
  return own?.leadRate ?? (rank >= 3 ? OWN_UNIT[3].leadRate : ORG.leadRate);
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
  if (unit.type === 'referat') {
    const staffed = childrenOf(state, unit.id).filter((u) => u.staffed).length;
    return def.rate * (1 + ORG.parkinsonPerUnit * staffed);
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

/**
 * Struktur für den Rang herstellen (GDD 8.6): Ab Rang 3 wird das alte eigene Referat Z 4 ein Referat unter der
 * Abteilung, seine Sachgebiete hängen darunter. Idempotent; `staffed` gilt für das neu angelegte Referat.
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
