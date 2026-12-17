import { ORDER_IDS, type OrderId } from '../content/achievements';
import { BALANCE, YEAR_SECONDS } from '../content/balance';
import { CHANNEL_IDS, type ChannelCategory, type ChannelId } from '../content/channels';
import {
  NETWORK_BY_ID,
  NETWORK_CARE,
  NETWORK_IDS,
  nodeFromRank,
  type NetworkNodeId,
} from '../content/network';
import { ORG_UNIT_TYPES, RESPONSIBILITIES, type OrgUnitType } from '../content/org';
import { MAX_RANK } from '../content/ranks';
import { TUTORIAL_STEP_COUNT } from '../content/tutorial';
import { UPGRADE_IDS, type UpgradeId } from '../content/upgrades';
import { scandalLevel } from './economy';
import { createOrgState, reorganizeForRank, type OrgState, type OrgUnit, type Post } from './org';
import { POST_IDS, type PostId } from '../content/staffing';
import { dropInvalidPosts, migrateSachbearbeitung } from './staffing';
import { sanitizeLobby } from './lobbyState';
import { sanitizeConsulting } from './consultingState';
import { sanitizeNames } from './names';
import { sanitizePolitics } from './politics';
import { sanitizeProjects } from './projectState';
import {
  HEADLINE_MEMORY,
  reachedMilestones,
  refreshFiller,
  SPENT_MILESTONES,
  type HeadlineState,
} from './headlines';
import {
  createInitialState,
  type FileNote,
  type GameState,
  type PromotionRecord,
  type Stats,
  type TutorialState,
  type YearEndReport,
  type YearRecord,
} from './state';
import { sanitizeXmasParty } from './xmasPartyState';
import { sanitizeHandwork } from './handworkState';
import { sanitizeAffairs } from './affairsState';
import { gearForRank } from '../content/handwork';

/*
 * Spielstand: Serialisierung, Prüfung, Migrationen und Export-Code (TECH.md Abschnitt 6).
 * Reiner Kern: kein DOM. Der Speicher (im Browser localStorage) wird als Parameter übergeben.
 */

/** Schlüssel des Spielstands im Speicher. */
export const SAVE_KEY = 'amt-fuer-mittelabfluss/save';
/** Hier wird ein beschädigter Spielstand abgelegt, statt ihn still zu verwerfen. */
export const BACKUP_KEY = 'amt-fuer-mittelabfluss/save-beschaedigt';

/** Kennung im Umschlag, damit fremdes JSON nicht als Spielstand durchgeht. */
export const SAVE_FORMAT = 'amt-fuer-mittelabfluss';
/** Aktuelle Version des Spielstand-Formats (= GameState.version). */
export const SAVE_VERSION: GameState['version'] = 1;

/** Ausschnitt der Web-Storage-API. Im Browser passt localStorage, in Tests eine Map. */
export interface SaveStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface SaveEnvelope {
  format: typeof SAVE_FORMAT;
  /** Kopie von state.version, damit die Version ohne Blick in den Zustand lesbar ist. */
  version: number;
  /** Zuletzt gesehen (ms seit 1970): bis hierhin ist der Zustand fortgeschrieben. Grundlage für den Dienstschluss. */
  lastSeen: number;
  state: GameState;
}

export interface LoadedSave {
  state: GameState;
  /** 0 = unbekannt (dann gibt es keinen Dienstschluss). */
  lastSeen: number;
}

/** Fehler beim Laden eines Spielstands. Die Meldung ist für Menschen gedacht. */
export class SaveError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SaveError';
  }
}

// --- Migrationen ----------------------------------------------------------

type RawState = Record<string, unknown>;
/** Hebt den rohen Zustand von Version v auf v + 1 an. */
export type Migration = (state: RawState) => RawState;

/**
 * Migrationstabelle: `MIGRATIONS[v]` macht aus einem Zustand der Version v einen der Version v + 1.
 * Bei einer Strukturänderung: SAVE_VERSION und GameState['version'] erhöhen und hier
 * z. B. `1: (s) => ({ ...s, neuesFeld: 0 })` eintragen.
 */
export const MIGRATIONS: Readonly<Record<number, Migration>> = {};

/** Wendet alle nötigen Migrationen an, bis `target` erreicht ist. */
export function migrate(
  state: RawState,
  from: number,
  target: number = SAVE_VERSION,
  migrations: Readonly<Record<number, Migration>> = MIGRATIONS,
): RawState {
  let current = state;
  for (let v = from; v < target; v++) {
    const step = migrations[v];
    if (!step) {
      throw new SaveError(
        `Für Spielstände der Version ${v} liegt keine Überleitungsvorschrift vor.`,
      );
    }
    current = step(current);
  }
  return current;
}

// --- Serialisierung -------------------------------------------------------

/*
 * JSON kennt kein Unendlich: Number.POSITIVE_INFINITY würde zu null.
 * Deshalb schreiben wir es als Zeichenkette und lesen es beim Laden wieder ein.
 */
const INFINITY = 'Infinity';

function replacer(_key: string, value: unknown): unknown {
  if (typeof value === 'number' && !Number.isFinite(value)) {
    if (Number.isNaN(value)) return null;
    return value > 0 ? INFINITY : `-${INFINITY}`;
  }
  return value;
}

export function serialize(state: GameState, lastSeen: number): string {
  const envelope: SaveEnvelope = {
    format: SAVE_FORMAT,
    version: state.version,
    lastSeen,
    state,
  };
  return JSON.stringify(envelope, replacer);
}

// --- Prüfung und Bereinigung ------------------------------------------------

function isRecord(value: unknown): value is RawState {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Endliche Zahl ≥ min, sonst `fallback`. */
function amount(value: unknown, fallback: number, min = 0): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min ? value : fallback;
}

/** Ganze Zahl ≥ 0 (abgerundet), sonst `fallback`. */
function count(value: unknown, fallback = 0): number {
  return Math.floor(amount(value, fallback));
}

/**
 * Zeitpunkt in Spielzeit (Fristen, Cooldowns). Unendlich ist erlaubt (z. B. in Tests),
 * null (so speichert JSON Unendlich) und Unsinn werden zu 0, also „sofort wieder möglich“.
 */
function moment(value: unknown): number {
  if (value === INFINITY || value === Number.POSITIVE_INFINITY) return Number.POSITIVE_INFINITY;
  return amount(value, 0);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function channelId(value: unknown): ChannelId | null {
  return typeof value === 'string' && (CHANNEL_IDS as readonly string[]).includes(value)
    ? (value as ChannelId)
    : null;
}

function channelRecord<T>(
  value: unknown,
  base: Record<ChannelId, T>,
  read: (v: unknown, fallback: T) => T,
): Record<ChannelId, T> {
  const raw = isRecord(value) ? value : {};
  // Nur bekannte Kanäle übernehmen, unbekannte (z. B. aus älteren Versionen) fallen weg.
  return Object.fromEntries(CHANNEL_IDS.map((id) => [id, read(raw[id], base[id])])) as Record<
    ChannelId,
    T
  >;
}

/** Bewilligte Upgrades. Fehlt das Feld (ältere Spielstände), ist nichts bewilligt. */
function upgradeRecord(value: unknown): Record<UpgradeId, boolean> {
  const raw = isRecord(value) ? value : {};
  // Nur bekannte Upgrades übernehmen, unbekannte fallen weg.
  return Object.fromEntries(UPGRADE_IDS.map((id) => [id, raw[id] === true])) as Record<
    UpgradeId,
    boolean
  >;
}

function yearEndReport(value: unknown): YearEndReport | null {
  if (!isRecord(value)) return null;
  const year = amount(value.year, NaN, BALANCE.firstYear);
  const nextBudget = amount(value.nextBudget, NaN);
  if (Number.isNaN(year) || Number.isNaN(nextBudget)) return null;
  // Grundrate der Bedarfsanmeldung: nur übernehmen, wenn gültig (ältere Berichte kennen sie nicht).
  const capacity = amount(value.capacity, NaN);
  const growth = amount(value.budgetGrowth, NaN, 1);
  return {
    year: Math.floor(year),
    budget: amount(value.budget, 0),
    spent: amount(value.spent, 0),
    quota: amount(value.quota, 0),
    rest: amount(value.rest, 0),
    reprimands: count(value.reprimands),
    peakScandal: clamp(amount(value.peakScandal, 0), 0, 1),
    nextBudget,
    ...(Number.isNaN(capacity) ? {} : { capacity }),
    ...(Number.isNaN(growth) ? {} : { budgetGrowth: growth }),
  };
}

function strings(value: unknown): string[] | null {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : null;
}

/**
 * Nachrichtenredaktion. Fehlt sie (Spielstand von vor den Eilmeldungen), gelten bereits erreichte
 * Meilensteine als gemeldet und die aktuelle Skandal-Stufe als bekannt, damit beim Laden
 * keine Flut alter Meldungen kommt. Die Füllmeldungen werden dann neu gewürfelt.
 */
function sanitizeHeadlines(value: unknown, state: GameState, base: HeadlineState): HeadlineState {
  if (!isRecord(value)) {
    return {
      ...base,
      milestones: reachedMilestones(state.lifetimeSpent),
      level: scandalLevel(state),
      filler: [],
    };
  }
  const level = count(value.level, base.level);
  const milestones = Array.isArray(value.milestones)
    ? value.milestones.filter((m): m is number =>
        (SPENT_MILESTONES as readonly unknown[]).includes(m),
      )
    : reachedMilestones(state.lifetimeSpent);
  return {
    rng: typeof value.rng === 'number' ? value.rng | 0 : base.rng,
    recent: (strings(value.recent) ?? base.recent).slice(0, HEADLINE_MEMORY),
    milestones,
    quotaYear: count(value.quotaYear, base.quotaYear),
    level: level === 1 || level === 2 || level === 3 ? level : 0,
    levelNewsAt: moment(value.levelNewsAt),
    filler: strings(value.filler) ?? [],
  };
}

// --- Personalakte, Verdienstorden, Einarbeitung ------------------------------

/** Zahl oder null (z. B. „Kasse leer seit“), sonst `fallback`. */
function optionalAmount(value: unknown, fallback: number | null = null): number | null {
  return value === null ? null : typeof value === 'number' ? amount(value, 0) : fallback;
}

function yearRecord(value: unknown): YearRecord | null {
  const report = yearEndReport(value);
  if (!report || !isRecord(value)) return null;
  return {
    ...report,
    decemberSpent: amount(value.decemberSpent, 0),
    clicks: count(value.clicks),
    specialFunds: count(value.specialFunds),
    inquiries: count(value.inquiries),
    emptiedAt: optionalAmount(value.emptiedAt),
  };
}

function history(value: unknown): YearRecord[] {
  if (!Array.isArray(value)) return [];
  return value.map(yearRecord).filter((r): r is YearRecord => r !== null);
}

function fileNote(value: unknown): FileNote | null {
  if (!isRecord(value)) return null;
  if (!['graubuch', 'inquiry', 'lobby', 'berater', 'affaere'].includes(value.kind as string))
    return null;
  const noteChannel = value.kind === 'lobby' ? channelId(value.channel) : null;
  const affairs: readonly string[] = ['maut', 'masken', 'dividenden', 'werft'];
  const affair =
    value.kind === 'affaere' && affairs.includes(value.affair as string)
      ? (value.affair as FileNote['affair'])
      : undefined;
  if (value.kind === 'affaere' && !affair) return null;
  return {
    year: Math.floor(amount(value.year, BALANCE.firstYear, BALANCE.firstYear)),
    month: clamp(count(value.month), 0, 11),
    kind: value.kind as FileNote['kind'],
    memoryGap: value.memoryGap === true,
    ...(noteChannel ? { channel: noteChannel } : {}),
    ...(affair ? { affair } : {}),
  };
}

function notes(value: unknown): FileNote[] {
  if (!Array.isArray(value)) return [];
  return value.map(fileNote).filter((n): n is FileNote => n !== null);
}

function stats(value: unknown, base: Stats, clicks: number): Stats {
  const raw = isRecord(value) ? value : {};
  return {
    spentBeforeDecember: optionalAmount(raw.spentBeforeDecember, base.spentBeforeDecember),
    cashEmptySince: optionalAmount(raw.cashEmptySince, base.cashEmptySince),
    clicksAtYearStart: Math.min(count(raw.clicksAtYearStart, base.clicksAtYearStart), clicks),
    inquiriesThisYear: count(raw.inquiriesThisYear, base.inquiriesThisYear),
    inquiries: count(raw.inquiries, base.inquiries),
    inquiriesWithoutGap: count(raw.inquiriesWithoutGap, base.inquiriesWithoutGap),
    specialFunds: count(raw.specialFunds, base.specialFunds),
    grants: count(raw.grants, base.grants),
    workingGroups: count(raw.workingGroups, base.workingGroups),
    shredded: count(raw.shredded, base.shredded),
  };
}

function orders(value: unknown): Partial<Record<OrderId, number>> {
  if (!isRecord(value)) return {};
  const result: Partial<Record<OrderId, number>> = {};
  for (const id of ORDER_IDS) {
    const year = value[id];
    if (typeof year === 'number' && Number.isFinite(year)) {
      result[id] = Math.floor(Math.max(year, BALANCE.firstYear));
    }
  }
  return result;
}

/** Spielstände ohne Einarbeitungs-Mappe stammen von eingearbeiteten Bediensteten: Mappe gilt als erledigt. */
function tutorial(value: unknown): TutorialState {
  if (!isRecord(value)) {
    return { step: TUTORIAL_STEP_COUNT, open: false, skipped: false, quotaSeen: true };
  }
  return {
    step: clamp(count(value.step), 0, TUTORIAL_STEP_COUNT),
    open: value.open === true,
    skipped: value.skipped === true,
    quotaSeen: value.quotaSeen === true,
  };
}

/** Baut aus rohen Daten einen gültigen Spielstand. Fehlendes kommt aus dem Initialzustand. */
function sanitizeState(raw: RawState): GameState {
  const base = createInitialState(typeof raw.rng === 'number' ? raw.rng | 0 : 1);

  const inquiry = isRecord(raw.inquiry)
    ? { until: moment(raw.inquiry.until), memoryGapUsed: raw.inquiry.memoryGapUsed === true }
    : null;

  const auditTarget = isRecord(raw.audit) ? channelId(raw.audit.target) : null;
  const audit =
    isRecord(raw.audit) && auditTarget
      ? { target: auditTarget, deadline: moment(raw.audit.deadline) }
      : null;

  const postponedTarget = isRecord(raw.postponedAudit)
    ? channelId(raw.postponedAudit.target)
    : null;
  const postponedAudit =
    isRecord(raw.postponedAudit) && postponedTarget
      ? { target: postponedTarget, at: moment(raw.postponedAudit.at) }
      : null;

  const accidentTarget = isRecord(raw.accident) ? channelId(raw.accident.target) : null;
  const accident =
    isRecord(raw.accident) && accidentTarget
      ? {
          target: accidentTarget,
          variant: count(raw.accident.variant),
          until: moment(raw.accident.until),
        }
      : null;

  const grant = isRecord(raw.grant) ? { expiresAt: moment(raw.grant.expiresAt) } : null;

  const uses = isRecord(raw.usesThisYear) ? raw.usesThisYear : {};
  const budget = amount(raw.budget, base.budget);
  const clicks = count(raw.clicks, base.clicks);

  const state: GameState = {
    version: SAVE_VERSION,
    rng: base.rng,
    playTime: amount(raw.playTime, base.playTime),
    year: Math.floor(amount(raw.year, base.year, BALANCE.firstYear)),
    elapsedInYear: clamp(amount(raw.elapsedInYear, base.elapsedInYear), 0, YEAR_SECONDS),
    budget,
    // Ohne gültigen Kassenbestand gilt der volle Ansatz als noch nicht abgeflossen.
    cash: amount(raw.cash, budget),
    spentThisYear: amount(raw.spentThisYear, base.spentThisYear),
    lifetimeSpent: amount(raw.lifetimeSpent, base.lifetimeSpent),
    files: amount(raw.files, base.files),
    owned: channelRecord(raw.owned, base.owned, (v, fb) => count(v, fb)),
    approved: channelRecord(raw.approved, base.approved, (v, fb) =>
      typeof v === 'boolean' ? v : fb,
    ),
    clicks,
    upgrades: upgradeRecord(raw.upgrades),
    scandal: clamp(amount(raw.scandal, base.scandal), 0, 1),
    peakScandalThisYear: clamp(amount(raw.peakScandalThisYear, base.peakScandalThisYear), 0, 1),
    scandalFrozenUntil: moment(raw.scandalFrozenUntil),
    inquiry,
    audit,
    auditCooldownUntil: moment(raw.auditCooldownUntil),
    postponedAudit,
    reprimandsThisYear: count(raw.reprimandsThisYear, base.reprimandsThisYear),
    accident,
    accidentCooldownUntil: moment(raw.accidentCooldownUntil),
    grant,
    grantCooldownUntil: moment(raw.grantCooldownUntil),
    rushUntil: moment(raw.rushUntil),
    usesThisYear: {
      report: count(uses.report, base.usesThisYear.report),
      workingGroup: count(uses.workingGroup, base.usesThisYear.workingGroup),
      specialFunds: count(uses.specialFunds, base.usesThisYear.specialFunds),
      counterReport: count(uses.counterReport, base.usesThisYear.counterReport),
    },
    news: strings(raw.news) ?? base.news,
    headlines: base.headlines,
    yearEnd: yearEndReport(raw.yearEnd),
    history: history(raw.history),
    notes: notes(raw.notes),
    stats: stats(raw.stats, base.stats, clicks),
    orders: orders(raw.orders),
    tutorial: tutorial(raw.tutorial),
    rank: clamp(Math.floor(amount(raw.rank, base.rank, 1)), 1, MAX_RANK),
    // Ältere Spielstände kennen nur Rang 1: Der gesamte Abfluss zählt dann zur Beurteilung.
    rankSpent: amount(raw.rankSpent, amount(raw.lifetimeSpent, base.lifetimeSpent)),
    seilschaften: count(raw.seilschaften, base.seilschaften),
    seilschaftenEarned: count(raw.seilschaftenEarned, base.seilschaftenEarned),
    network: {},
    networkCare: 0,
    org: base.org,
    promotions: promotions(raw.promotions),
    lobby: sanitizeLobby(raw.lobby, base.lobby),
    politics: sanitizePolitics(raw.politics, base.politics),
    projects: sanitizeProjects(raw.projects),
    consulting: sanitizeConsulting(raw.consulting, base.consulting, BALANCE.firstYear),
    names: sanitizeNames(raw.names, base.names),
    xmasParty: sanitizeXmasParty(raw.xmasParty),
    handwork: base.handwork,
    affairs: sanitizeAffairs(raw.affairs),
  };
  // Handarbeit: ältere Stände kennen sie nicht (keine Ausrüstung, erster Sonderschein ab dem geladenen Stand).
  state.handwork = sanitizeHandwork(raw.handwork, state.playTime, gearForRank(state.rank).length);
  // Knoten und Netzwerkpflege höherer Ebenen gibt es erst ab ihrem Rang (ältere Stände kennen beides nicht).
  state.network = networkRecord(raw.network, state.rank);
  state.networkCare = state.rank >= NETWORK_CARE.fromRank ? count(raw.networkCare, 0) : 0;
  state.org = orgState(raw.org, state.rank);
  // Ab Rang 3 hängen Sachgebiete unter Referaten (repariert auch Stände ohne Referat Z 4), ab Rang 4 Referate
  // unter Abteilungen (repariert Stände ohne Abteilung 2).
  reorganizeForRank(state, false);
  // Stellenplan: Planstellen müssen zu OE und Rang passen; alte Stände ab Rang 2 bringen ihre gekaufte
  // Bürosachbearbeitung als besetzte Planstellen mit.
  dropInvalidPosts(state);
  migrateSachbearbeitung(state);
  state.headlines = sanitizeHeadlines(raw.headlines, state, base.headlines);
  if (state.headlines.filler.length === 0) refreshFiller(state);
  return state;
}

function networkRecord(value: unknown, rank: number): Partial<Record<NetworkNodeId, boolean>> {
  const out: Partial<Record<NetworkNodeId, boolean>> = {};
  if (!isRecord(value)) return out;
  for (const id of NETWORK_IDS) {
    if (value[id] === true && rank >= nodeFromRank(NETWORK_BY_ID[id])) out[id] = true;
  }
  return out;
}

const CATEGORIES = new Set<string>(Object.keys(RESPONSIBILITIES));

const ORG_TYPES = new Set<string>(Object.keys(ORG_UNIT_TYPES));

function orgState(value: unknown, rank: number): OrgState {
  const base = createOrgState();
  if (!isRecord(value) || !Array.isArray(value.units)) return base;
  const units: OrgUnit[] = [];
  const seen = new Set<number>();
  for (const u of value.units) {
    if (!isRecord(u) || typeof u.type !== 'string' || !ORG_TYPES.has(u.type)) continue;
    const id = Math.floor(amount(u.id, NaN));
    if (!Number.isFinite(id) || id < 1 || seen.has(id)) continue;
    seen.add(id);
    const type = u.type as OrgUnitType;
    const parent = Math.floor(amount(u.parent, NaN));
    units.push({
      id,
      type,
      code: typeof u.code === 'string' ? u.code.slice(0, 40) : `SG ${id}`,
      lead: typeof u.lead === 'string' ? u.lead.slice(0, 60) : 'N. N.',
      responsibility:
        type !== 'arbeitsgruppe' &&
        typeof u.responsibility === 'string' &&
        CATEGORIES.has(u.responsibility)
          ? (u.responsibility as ChannelCategory)
          : null,
      staffed: u.staffed === true,
      rank: clamp(Math.floor(amount(u.rank, 2)), 1, MAX_RANK),
      parent: Number.isFinite(parent) ? parent : null,
    });
  }
  // Sachgebiete hängen unter einem Referat, Referate (ab Rang 4) unter einer Abteilung; alles andere und
  // verwaiste Verweise zeigen auf den eigenen Knoten.
  const parentType: Partial<Record<OrgUnitType, OrgUnitType>> = {
    sachgebiet: 'referat',
    referat: 'abteilung',
  };
  const typeOf = new Map(units.map((u) => [u.id, u.type]));
  for (const u of units) {
    const wanted = parentType[u.type];
    if (!wanted || u.parent == null || typeOf.get(u.parent) !== wanted) u.parent = null;
  }
  // Stabsstellen und Abteilungen haben eine feste bzw. keine Zuständigkeit.
  for (const u of units) {
    if (u.type === 'abteilung') u.responsibility = null;
  }
  const maxId = units.reduce((m, u) => Math.max(m, u.id), 0);
  const org: OrgState = {
    units,
    nextId: Math.max(Math.floor(amount(value.nextId, 1)), maxId + 1),
    posts: posts(value.posts),
    hires: count(value.hires),
    expiredContracts: count(value.expiredContracts),
  };
  if (rank < ORG_UNIT_TYPES.referat.minRank) return withoutRank3Units(org);
  return rank >= ORG_UNIT_TYPES.abteilung.minRank ? org : withoutRank4Units(org);
}

const POST_ID_SET = new Set<string>(POST_IDS);

/** Planstellen des Stellenplans (ob sie zu OE und Rang passen, prüft `dropInvalidPosts`). */
function posts(value: unknown): Post[] {
  if (!Array.isArray(value)) return [];
  const out: Post[] = [];
  for (const p of value) {
    if (!isRecord(p) || typeof p.post !== 'string' || !POST_ID_SET.has(p.post)) continue;
    const unit = Math.floor(amount(p.unit, NaN));
    if (!Number.isFinite(unit)) continue;
    const mode = p.mode === 'tarif' ? 'tarif' : 'beamte';
    out.push({
      unit,
      post: p.post as PostId,
      holder: typeof p.holder === 'string' ? p.holder.slice(0, 60) : 'N. N.',
      mode,
      from: moment(p.from),
      until: mode === 'tarif' ? moment(p.until) : null,
      chain: mode === 'tarif' ? Math.max(count(p.chain, 1), 1) : 0,
      expired: p.expired === true,
    });
  }
  return out;
}

/** Unter Rang 4 gibt es keine Abteilungen und Stabsstellen (z. B. manipulierter Spielstand). */
function withoutRank4Units(org: OrgState): OrgState {
  const units = org.units.filter((u) => u.type !== 'abteilung' && u.type !== 'stabsstelle');
  for (const u of units) if (u.type === 'referat') u.parent = null;
  return { ...org, units };
}

/** Unter Rang 3 gibt es keine Referate und Arbeitsgruppen (z. B. manipulierter Spielstand). */
function withoutRank3Units(org: OrgState): OrgState {
  const units = org.units.filter((u) => u.type === 'sachgebiet');
  for (const u of units) u.parent = null;
  return { ...org, units };
}

function promotions(value: unknown): PromotionRecord[] {
  if (!Array.isArray(value)) return [];
  const out: PromotionRecord[] = [];
  for (const p of value) {
    if (!isRecord(p)) continue;
    const year = Math.floor(amount(p.year, NaN));
    const fromRank = Math.floor(amount(p.fromRank, NaN));
    const toRank = Math.floor(amount(p.toRank, NaN));
    if (![year, fromRank, toRank].every(Number.isFinite)) continue;
    out.push({
      year,
      fromRank: clamp(fromRank, 1, MAX_RANK),
      toRank: clamp(toRank, 1, MAX_RANK),
      appraisal: clamp(Math.floor(amount(p.appraisal, 1)), 0, 2),
      rankSpent: amount(p.rankSpent, 0),
      seilschaften: count(p.seilschaften),
    });
  }
  return out;
}

/**
 * Liest einen Spielstand. Fehlende Felder werden ergänzt, ungültige Werte korrigiert.
 * Wirft einen SaveError, wenn der Text gar kein (lesbarer) Spielstand ist.
 */
export function deserialize(text: string): LoadedSave {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new SaveError('Der Spielstand ist unleserlich (kein gültiges JSON).');
  }
  if (!isRecord(parsed) || parsed.format !== SAVE_FORMAT) {
    throw new SaveError('Das ist kein Spielstand des Amts für Mittelabfluss.');
  }

  if (!isRecord(parsed.state)) {
    throw new SaveError('Der Spielstand enthält keinen Spielzustand.');
  }
  // Maßgeblich ist state.version, der Umschlag trägt nur eine Kopie.
  const version = typeof parsed.state.version === 'number' ? parsed.state.version : parsed.version;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new SaveError('Der Spielstand hat keine gültige Versionsnummer.');
  }
  if (version > SAVE_VERSION) {
    throw new SaveError(
      `Der Spielstand stammt aus einer neueren Fassung (Version ${version}). Bitte Spiel aktualisieren.`,
    );
  }

  const state = sanitizeState(migrate(parsed.state, version));
  // Ohne gültigen Zeitstempel gibt es keinen Dienstschluss (0 = unbekannt).
  const lastSeen = amount(parsed.lastSeen, 0);
  return { state, lastSeen };
}

// --- Export-Code ------------------------------------------------------------

/** Wandelt den Spielstand-Text in einen Base64-Code zum Kopieren um (UTF-8-sicher). */
export function encodeExport(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** Liest einen Export-Code. Leerzeichen und Zeilenumbrüche werden ignoriert. Wirft SaveError. */
export function decodeExport(code: string): string {
  const clean = code.replace(/\s+/g, '');
  if (clean === '' || !/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) {
    throw new SaveError('Der Code enthält Zeichen, die in einem Spielstand-Code nicht vorkommen.');
  }
  let binary: string;
  try {
    binary = atob(clean);
  } catch {
    throw new SaveError('Der Code ist unvollständig oder beschädigt.');
  }
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new SaveError('Der Code ergibt keinen lesbaren Text.');
  }
}

/** Export-Code des Spielstands (Base64 des JSON). */
export function exportSave(state: GameState, lastSeen: number): string {
  return encodeExport(serialize(state, lastSeen));
}

/** Liest einen Export-Code. Wirft SaveError, wenn der Code kein gültiger Spielstand ist. */
export function importSave(code: string): LoadedSave {
  return deserialize(decodeExport(code));
}

// --- Speicher ---------------------------------------------------------------

export type LoadStatus = 'new' | 'loaded' | 'corrupt';

export interface LoadResult extends LoadedSave {
  /** new = kein Spielstand vorhanden, corrupt = beschädigt (neues Spiel, Rohdaten unter BACKUP_KEY). */
  status: LoadStatus;
  /** Bei corrupt: Grund für Menschen. */
  error?: string;
}

function readItem(storage: SaveStorage | null, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function writeItem(storage: SaveStorage | null, key: string, value: string): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    // Speicher voll oder gesperrt (z. B. privates Fenster)
    return false;
  }
}

/**
 * Lädt den Spielstand aus `storage`. Fehlt er, beginnt ein neues Spiel mit `seed`.
 * Ist er beschädigt, wird er unter BACKUP_KEY gesichert und ebenfalls ein neues Spiel begonnen.
 * Wirft nie.
 */
export function loadGame(storage: SaveStorage | null, seed: number): LoadResult {
  const text = readItem(storage, SAVE_KEY);
  if (text === null) return { status: 'new', state: createInitialState(seed), lastSeen: 0 };
  try {
    return { status: 'loaded', ...deserialize(text) };
  } catch (e) {
    writeItem(storage, BACKUP_KEY, text);
    return {
      status: 'corrupt',
      state: createInitialState(seed),
      lastSeen: 0,
      error: e instanceof Error ? e.message : String(e),
    };
  }
}

/** Speichert den Spielstand. Liefert false, wenn kein Speicher verfügbar oder er voll ist. */
export function saveGame(storage: SaveStorage | null, state: GameState, lastSeen: number): boolean {
  return writeItem(storage, SAVE_KEY, serialize(state, lastSeen));
}
