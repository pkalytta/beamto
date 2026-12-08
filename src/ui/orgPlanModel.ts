import type { ChannelCategory } from '../content/channels';
import {
  ORG,
  ORG_UNIT_TYPES,
  OWN_UNIT,
  RESPONSIBILITIES,
  duplicateBonus,
  type OrgUnitType,
} from '../content/org';
import { rankDef } from '../content/ranks';
import { playerFormalName, playerRankTitle, unitLongName, unitTitle } from '../core/names';
import { globalMultiplier, orderFilesFactor, orgRate } from '../core/economy';
import {
  canAttachUnit,
  canRestaff,
  childrenOf,
  hasAbteilungen,
  hasChoosableResponsibility,
  hasReferate,
  lineType,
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
import { STAFFING, YEAR_SECONDS } from '../content/balance';
import {
  LAUFBAHNEN,
  POST_BY_ID,
  type Brake,
  type Laufbahn,
  type PostId,
} from '../content/staffing';
import { dayOfMonth, monthIndex } from '../core/calendar';
import { formatPercent, formatRate } from '../core/format';
import type { PostMode } from '../core/org';
import {
  brakeActive,
  canFillPost,
  staffFilesFactor,
  OWN_NODE,
  postAt,
  postBaseRate,
  postPlan,
  postPrice,
  postStatus,
  postTitle,
  postWorking,
  signingDiscount,
  staffingAvailable,
  type PostCheck,
  type PostStatus,
} from '../core/staffing';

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
  /** Zuständigkeit frei wählbar (Sachgebiete, Referate); Stabsstellen haben eine feste, Abteilungen keine. */
  readonly choosable: boolean;
  /** Mehr als eine besetzte OE mit derselben Zuständigkeit. */
  readonly duplicate: boolean;
  /** Aus einem früheren Rang übernommen („Erbhof“). */
  readonly inherited: boolean;
  readonly fromRank: number;
  /** Preis für „Stelle ausschreiben“ (nur relevant, wenn unbesetzt). */
  readonly restaffPrice: number;
  readonly restaffCheck: OrgCheck;
  /** Planstellen der OE (Stellenplan ab Rang 2). */
  readonly posts: readonly PostRow[];
}

/** Eine Planstelle im Stellenplan einer OE oder des eigenen Knotens. */
export interface PostRow {
  /** Eindeutig im Organigramm: „OE:Stelle“. */
  readonly key: string;
  /** OE (0 = eigener Knoten). */
  readonly unit: number;
  readonly id: PostId;
  /** Funktion, passend zur Anrede der Inhaber:in. */
  readonly title: string;
  readonly laufbahn: Laufbahn;
  readonly laufbahnName: string;
  /** Angezeigte Besoldungs- bzw. Entgeltgruppe (E-Gruppe bei Tarif). */
  readonly grade: string;
  readonly beamteGrade: string;
  /** Entgeltgruppe für die befristete Einstellung (null = nur Beamtenstelle). */
  readonly tarifGrade: string | null;
  readonly status: PostStatus;
  /** Besetzt und im Dienst (OE besetzt). */
  readonly working: boolean;
  readonly holder: string | null;
  readonly mode: PostMode | null;
  /** Ende der Bewerbungsfrist bzw. der Befristung als Datum („14.03.“, im Folgejahr mit Jahr). */
  readonly until: string | null;
  /** Kettenbefristung: Nummer des Vertrags in Folge (0 = Beamtenstelle). */
  readonly chain: number;
  readonly price: number;
  /** Besoldung in €/s mit globalen Multiplikatoren (auch für freie Stellen: was sie besetzt verbrennt). */
  readonly rate: number;
  /** Vorgänge/s mit Upgrades und Orden. */
  readonly files: number;
  /** Was die Stelle bewirkt (eine kurze Zeile). */
  readonly effect: string;
  readonly beamteCheck: PostCheck;
  readonly tarifCheck: PostCheck;
  readonly flavor: string;
}

/** Weiche Bremse des einfachen Dienstes. */
export interface BrakeRow {
  readonly brake: Brake;
  readonly active: boolean;
  /** „Öfen und Papierkörbe −20 %“ */
  readonly label: string;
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

/** Ab Rang 4: eine Abteilung mit ihren Referaten (samt Sachgebieten) und freien Referatsplätzen. */
export interface OrgDivision {
  readonly unit: OrgUnitRow;
  readonly branches: readonly OrgBranch[];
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
  /**
   * Freie Plätze der Linie am eigenen Knoten (Sachgebiete in Rang 2, Referate in Rang 3, Abteilungen ab Rang 4).
   */
  readonly slots: readonly OrgSlotRow[];
  /** Nur Rang 3: Referate mit Sachgebieten (leer in Rang 2 und ab Rang 4). */
  readonly branches: readonly OrgBranch[];
  /** Ab Rang 4: Abteilungen mit Referaten und Sachgebieten. */
  readonly divisions: readonly OrgDivision[];
  /** Ab Rang 4: Stabsstellen und Beauftragte direkt unter der Leitung und ihre freien Plätze. */
  readonly staffs: readonly OrgUnitRow[];
  readonly staffSlots: readonly OrgSlotRow[];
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
  /** Stellenplan: Planstellen am eigenen Knoten (Innerer Dienst, Sonderstellen). */
  readonly ownPosts: readonly PostRow[];
  /** Weiche Bremsen und ob sie gerade wirken. */
  readonly brakes: readonly BrakeRow[];
  /** Planstellen insgesamt und davon besetzt (im Dienst). */
  readonly postCount: number;
  readonly postFilled: number;
  /** Nachlass auf Genehmigungen durch Zeichnungsbefugnis (0 bis `STAFFING.signingMax`). */
  readonly signing: number;
}

/** Was die weiche Bremse bremst, je Stelle des einfachen Dienstes. */
export const BRAKE_LABELS: Readonly<Record<Brake, string>> = {
  hausmeisterei: `Öfen und Papierkörbe −${formatPercent(STAFFING.brake, 0)}`,
  botendienst: `Genehmigungen +${formatPercent(STAFFING.brake, 0)} Vorgänge`,
  poststelle: `Vorgänge −${formatPercent(STAFFING.brake, 0)}`,
};

/** Zeitpunkt in Spielzeit als Datum: „14.03.“, im Folgejahr „14.03.2029“. */
export function playDate(state: GameState, at: number): string {
  const elapsed = state.elapsedInYear + Math.max(at - state.playTime, 0);
  const offset = Math.floor(elapsed / YEAR_SECONDS);
  const e = elapsed - offset * YEAR_SECONDS;
  const year = state.year + offset;
  const day = String(dayOfMonth(year, e)).padStart(2, '0');
  const month = String(monthIndex(e) + 1).padStart(2, '0');
  return `${day}.${month}.${offset > 0 ? year : ''}`;
}

/** Zeile einer Planstelle. `mult`/`filesMult` = globale Faktoren auf Raten und Vorgänge. */
export function postRow(
  state: GameState,
  unitId: number,
  id: PostId,
  mult = globalMultiplier(state),
  filesMult = filesMultiplier(state),
): PostRow {
  const def = POST_BY_ID[id];
  const post = postAt(state, unitId, id);
  const status = postStatus(state, post);
  const occupied = status === 'filled' || status === 'advertised';
  const holder = occupied ? (post?.holder ?? null) : null;
  const mode = occupied ? (post?.mode ?? null) : null;
  const rate = postBaseRate(state, unitId, id) * mult;
  const files = def.files * filesMult;
  let effect: string;
  if (def.brake) effect = `löst Bremse: ${BRAKE_LABELS[def.brake]}`;
  else if (def.signing) {
    effect = `Zeichnungsbefugnis: Genehmigungen −${formatPercent(STAFFING.signingDiscount, 0)}`;
  } else if (def.laufbahn === 'mittel')
    effect = `Sachbearbeitung: ${formatRate(files, 'Vorgänge/s')}`;
  else effect = `Abfluss: ${formatRate(rate)}`;
  return {
    key: `${unitId}:${id}`,
    unit: unitId,
    id,
    title: postTitle(def, holder ?? undefined),
    laufbahn: def.laufbahn,
    laufbahnName: LAUFBAHNEN[def.laufbahn].name,
    grade: mode === 'tarif' && def.tarif ? def.tarif : def.grade,
    beamteGrade: def.grade,
    tarifGrade: def.tarif,
    status,
    working: post !== undefined && postWorking(state, post),
    holder,
    mode,
    until:
      status === 'advertised' && post
        ? playDate(state, post.from)
        : status === 'filled' && post?.until != null
          ? playDate(state, post.until)
          : null,
    chain: post?.mode === 'tarif' ? post.chain : 0,
    price: postPrice(state, unitId, id),
    rate,
    files,
    effect,
    beamteCheck: canFillPost(state, unitId, id, 'beamte'),
    tarifCheck: canFillPost(state, unitId, id, 'tarif'),
    flavor: def.flavor,
  };
}

/** Eigener Knoten im aktuellen Rang (Rang 2: Referat Z 4, Rang 3: Abteilung 2, ab Rang 4: Vizepräsidium). */
export function ownUnit(rank: number): { short: string; name: string } {
  if (rank >= 4) return OWN_UNIT[4];
  if (rank >= 3) return OWN_UNIT[3];
  return rank >= 2 ? OWN_UNIT[2] : { short: 'Z 4', name: 'Referat Z 4' };
}

/** Faktor auf Vorgänge (Upgrades und Orden), wie in `filesRate`. */
function filesMultiplier(state: GameState): number {
  return filesFactor(state) * orderFilesFactor(state) * staffFilesFactor(state);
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
    factor: 1 + ORG.responsibilityBonus + duplicateBonus(state.rank) * others,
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
      choosable: hasChoosableResponsibility(u.type),
      duplicate: u.staffed && sameCategory > 1,
      inherited: u.rank < state.rank,
      fromRank: u.rank,
      restaffPrice: restaffPrice(state, u.id),
      restaffCheck: u.staffed ? 'not-available' : canRestaff(state, u.id),
      posts: postPlan(state, u.id).map((id) => postRow(state, u.id, id, mult, filesMult)),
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
  const rank4 = hasAbteilungen(state);
  const line = available
    ? state.org.units.filter((u) => u.type === lineType(state) && (rank3 || u.parent == null))
    : [];
  const slots = available ? freeSlots(lineType(state), null, line.length) : [];
  const branchOf = (r: OrgUnit): OrgBranch => {
    const children = childrenOf(state, r.id, 'sachgebiet');
    return {
      unit: row(r),
      children: children.map(row),
      slots: freeSlots('sachgebiet', r.id, children.length),
    };
  };
  const branches: OrgBranch[] = rank3 && !rank4 ? line.map(branchOf) : [];
  const divisions: OrgDivision[] = rank4
    ? line.map((a) => {
        const refs = childrenOf(state, a.id, 'referat');
        return {
          unit: row(a),
          branches: refs.map(branchOf),
          slots: freeSlots('referat', a.id, refs.length),
        };
      })
    : [];
  const staffUnits = rank4 ? childrenOf(state, null, 'stabsstelle') : [];
  const staffs = staffUnits.map(row);
  const staffSlots = rank4 ? freeSlots('stabsstelle', null, staffUnits.length) : [];
  const groupUnits = rank3 ? childrenOf(state, null, 'arbeitsgruppe') : [];
  const groups = groupUnits.map(row);
  const groupSlots = rank3 ? freeSlots('arbeitsgruppe', null, groupUnits.length) : [];
  const sgSlots = (refs: readonly OrgUnit[]): number =>
    refs.reduce((sum, r) => sum + slotsFor(state, 'sachgebiet', r.id), 0);
  const slotCount = rank4
    ? orgSlots(state) +
      line.reduce(
        (sum, a) =>
          sum + slotsFor(state, 'referat', a.id) + sgSlots(childrenOf(state, a.id, 'referat')),
        0,
      ) +
      slotsFor(state, 'stabsstelle', null) +
      slotsFor(state, 'arbeitsgruppe', null)
    : rank3
      ? orgSlots(state) + sgSlots(line) + slotsFor(state, 'arbeitsgruppe', null)
      : orgSlots(state);

  const heritageCount = state.org.units.filter((u) => u.rank < state.rank).length;
  const ownPosts = postPlan(state, OWN_NODE).map((id) =>
    postRow(state, OWN_NODE, id, mult, filesMult),
  );
  const allPosts = [...ownPosts, ...units.flatMap((u) => u.posts)];
  const brakes: BrakeRow[] = staffingAvailable(state)
    ? (Object.keys(BRAKE_LABELS) as Brake[]).map((brake) => ({
        brake,
        active: brakeActive(state, brake),
        label: BRAKE_LABELS[brake],
      }))
    : [];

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
    divisions,
    staffs,
    staffSlots,
    groups,
    groupSlots,
    slotCount,
    staffedCount: staffed,
    totalRate: orgRate(state),
    totalFiles: units.reduce((sum, u) => sum + u.files, 0),
    heritageCount,
    heritageBonus: heritageMultiplier(state) - 1,
    ownPosts,
    brakes,
    postCount: allPosts.length,
    postFilled: allPosts.filter((p) => p.working).length,
    signing: signingDiscount(state),
  };
}

/** Begründung, warum eine Planstelle gerade nicht besetzt werden kann (null = geht). */
export function postCheckReason(check: PostCheck): string | null {
  switch (check) {
    case 'ok':
      return null;
    case 'year-closed':
      return 'Haushaltsjahr abgeschlossen. Einstellungen erst im nächsten Jahr.';
    case 'not-enough-cash':
      return 'Haushaltsmittel reichen nicht.';
    case 'occupied':
      return 'Stelle ist besetzt oder ausgeschrieben.';
    case 'unit-vacant':
      return 'Erst die OE wiederbesetzen (Wiederbesetzungssperre).';
    case 'frozen':
      return 'Stellenbesetzungssperre (Haushaltssperre): nur befristete Einstellungen.';
    case 'no-tarif':
      return 'Leitungsstellen gibt es nur verbeamtet.';
    case 'not-available':
      return 'Planstelle im Stellenplan nicht vorgesehen.';
  }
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
      return 'Erst ab Referatsleitung (Rang 2), Referate und Arbeitsgruppen ab Abteilungsleitung (Rang 3), Abteilungen und Stabsstellen ab Vizepräsidium (Rang 4).';
  }
}
