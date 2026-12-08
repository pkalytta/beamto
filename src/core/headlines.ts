import { CHANNEL_BY_ID, type ChannelDef, type ChannelId } from '../content/channels';
import {
  HEADLINE_TEMPLATES,
  PLACES,
  QUOTES,
  SPEAKERS,
  type HeadlineTemplate,
  type HeadlineTrigger,
} from '../content/headlines';
import { daysLeft, isDecember, MONTH_NAMES, monthIndex } from './calendar';
import { quota, scandalLevel, type ScandalLevel } from './economy';
import { formatMoney, formatNumber, formatPercent } from './format';
import { playerByline } from './names';
import { pick, random } from './rng';
import type { GameState } from './state';

/*
 * Nachrichtenredaktion: erzeugt Eilmeldungen aus den Vorlagen in content/headlines.ts.
 * Deterministisch: Der Zufall kommt aus einem eigenen Strom im Spielstand (`headlines.rng`),
 * damit Schlagzeilen den Spielablauf (state.rng) nicht verändern.
 */

/** Zustand der Redaktion im Spielstand. */
export interface HeadlineState {
  /** Eigener Zufallsstrom für Schlagzeilen. */
  rng: number;
  /** Zuletzt verwendete Vorlagen (neueste zuerst), als Sperre gegen Wiederholungen. */
  recent: string[];
  /** Bereits gemeldete Abfluss-Meilensteine (Gesamtabfluss in €). */
  milestones: number[];
  /** Haushaltsjahr, in dem „100 % abgeflossen“ zuletzt gemeldet wurde (0 = nie). */
  quotaYear: number;
  /** Zuletzt gesehene Skandal-Stufe (für Meldungen beim Stufenwechsel). */
  level: ScandalLevel;
  /** Vor dieser Spielzeit wird kein weiterer Stufenwechsel gemeldet (gegen Flackern an der Schwelle). */
  levelNewsAt: number;
  /** Füllmeldungen für den Ticker, passend zur Skandal-Stufe. */
  filler: string[];
}

/** So viele zuletzt verwendete Vorlagen werden gesperrt. */
export const HEADLINE_MEMORY = 32;
/** So viele Füllmeldungen zeigt der Ticker hinter den aktuellen Meldungen. */
export const FILLER_COUNT = 4;
/** Mindestabstand zwischen zwei Meldungen zum Skandal-Stufenwechsel (Spielsekunden). */
export const LEVEL_NEWS_COOLDOWN = 20;
/** Gesamtabfluss-Marken, die einmalig gemeldet werden. */
export const SPENT_MILESTONES = [1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12] as const;
/** Stückzahlen eines Kanals, die eine Meldung wert sind (dazu jedes volle Hundert). */
const ROUND_COUNTS = [10, 25, 50] as const;

const MAX_NEWS = 6;

/** Neue Meldung für den Ticker (neueste zuerst, doppelte werden nach vorne geholt). */
export function pushNews(state: GameState, text: string): void {
  state.news = [text, ...state.news.filter((n) => n !== text)].slice(0, MAX_NEWS);
}

/** Startzustand der Redaktion. Der Zufallsstrom wird aus dem Spiel-Seed abgeleitet. */
export function createHeadlineState(seed: number): HeadlineState {
  return {
    rng: (Math.imul(seed | 0, 0x9e3779b1) ^ 0x68e31da4) | 0,
    recent: [],
    milestones: [],
    quotaYear: 0,
    level: 0,
    levelNewsAt: 0,
    filler: [],
  };
}

/** Meilensteine, die bei diesem Gesamtabfluss schon erreicht sind (für alte Spielstände). */
export function reachedMilestones(lifetimeSpent: number): number[] {
  return SPENT_MILESTONES.filter((m) => lifetimeSpent >= m);
}

const BY_TRIGGER: ReadonlyMap<HeadlineTrigger, readonly HeadlineTemplate[]> = (() => {
  const map = new Map<HeadlineTrigger, HeadlineTemplate[]>();
  for (const t of HEADLINE_TEMPLATES) {
    for (const trigger of t.triggers) {
      const list = map.get(trigger) ?? [];
      list.push(t);
      map.set(trigger, list);
    }
  }
  return map;
})();

/** Werte, die ein Auslöser mitliefert. */
export interface HeadlineParams {
  readonly kanal?: ChannelId;
  readonly anzahl?: number;
  readonly betrag?: number;
  readonly n?: number;
  /** Name eines Projekts oder Altsystems (GDD 4.3, 4.3a). */
  readonly projekt?: string;
  /** Name eines Beratungshauses (src/content/consulting.ts). */
  readonly firma?: string;
}

/** Wählt eine Vorlage: passend zu Auslöser und Stufe, möglichst nicht kürzlich verwendet. */
function chooseTemplate(
  state: GameState,
  trigger: HeadlineTrigger,
  level: ScandalLevel,
): HeadlineTemplate {
  const all = BY_TRIGGER.get(trigger) ?? [];
  const matching = all.filter((t) => t.levels.includes(level));
  const pool = matching.length > 0 ? matching : all;
  if (pool.length === 0) throw new Error(`Keine Schlagzeilen für Auslöser „${trigger}“`);

  const recent = state.headlines.recent;
  const fresh = pool.filter((t) => !recent.includes(t.id));
  if (fresh.length > 0) return pick(state.headlines, fresh);
  // Alles kürzlich gelaufen: die am längsten zurückliegende Vorlage nehmen.
  return pool.reduce((a, b) => (recent.indexOf(b.id) > recent.indexOf(a.id) ? b : a));
}

function remember(state: GameState, id: string): void {
  const h = state.headlines;
  h.recent = [id, ...h.recent.filter((r) => r !== id)].slice(0, HEADLINE_MEMORY);
}

function quoteFor(state: GameState, level: ScandalLevel): string {
  const fitting = QUOTES.filter((q) => q.levels.includes(level));
  const q = pick(state.headlines, fitting.length > 0 ? fitting : QUOTES);
  return `${q.who}: „${q.text}“`;
}

/** Löst einen Platzhalter auf. undefined = unbekannt oder vom Auslöser nicht geliefert. */
function resolve(
  state: GameState,
  key: string,
  params: HeadlineParams,
  level: ScandalLevel,
): string | undefined {
  const h = state.headlines;
  switch (key) {
    case 'monat':
      return MONTH_NAMES[monthIndex(state.elapsedInYear)];
    case 'jahr':
      return String(state.year);
    case 'quote':
      return formatPercent(quota(state.spentThisYear, state.budget), 1);
    case 'ort':
      return pick(h, PLACES);
    case 'sprecher':
      return pick(h, SPEAKERS);
    case 'zitat':
      return quoteFor(state, level);
    case 'abfluss':
      return formatMoney(state.spentThisYear);
    case 'budget':
      return formatMoney(state.budget);
    case 'kasse':
      return formatMoney(state.cash);
    case 'vorgaenge':
      return formatNumber(state.files);
    case 'tage':
      return formatNumber(daysLeft(state.year, state.elapsedInYear));
    case 'zahl':
      return formatNumber(12 + Math.floor(random(h) * 469));
    case 'spieler':
      return playerByline(state);
    case 'kanal':
      return params.kanal === undefined ? undefined : CHANNEL_BY_ID[params.kanal].name;
    case 'anzahl':
      return params.anzahl === undefined ? undefined : formatNumber(params.anzahl);
    case 'betrag':
      return params.betrag === undefined ? undefined : formatMoney(params.betrag);
    case 'n':
      return params.n === undefined ? undefined : formatNumber(params.n);
    case 'projekt':
      return params.projekt;
    case 'firma':
      return params.firma;
    default:
      return undefined;
  }
}

/** Füllt die Platzhalter einer Vorlage. Unbekannte Platzhalter bleiben stehen (Tests fangen das ab). */
export function fillTemplate(
  state: GameState,
  text: string,
  params: HeadlineParams = {},
  level: ScandalLevel = scandalLevel(state),
): string {
  return text.replace(
    /\{(\w+)\}/g,
    (match, key: string) => resolve(state, key, params, level) ?? match,
  );
}

/** Erzeugt eine Schlagzeile für den Auslöser. Verändert nur `state.headlines` (Zufall, Sperrliste). */
export function headline(
  state: GameState,
  trigger: HeadlineTrigger,
  params: HeadlineParams = {},
): string {
  const level = scandalLevel(state);
  const template = chooseTemplate(state, trigger, level);
  remember(state, template.id);
  return fillTemplate(state, template.text, params, level);
}

/** Erzeugt eine Schlagzeile und stellt sie in den Ticker. */
export function announce(
  state: GameState,
  trigger: HeadlineTrigger,
  params: HeadlineParams = {},
): void {
  pushNews(state, headline(state, trigger, params));
}

/** Würfelt neue Füllmeldungen für die aktuelle Skandal-Stufe. */
export function refreshFiller(state: GameState): void {
  const filler: string[] = [];
  for (let i = 0; i < FILLER_COUNT; i++) {
    const text = headline(state, 'idle');
    if (!filler.includes(text)) filler.push(text);
  }
  state.headlines.filler = filler;
}

/** Ist diese Stückzahl eines Kanals eine Meldung wert? */
export function isRoundCount(count: number): boolean {
  return (ROUND_COUNTS as readonly number[]).includes(count) || (count > 0 && count % 100 === 0);
}

/** Meldung nach dem Kauf einer Einheit (erste Einheit oder runde Stückzahl). */
export function announcePurchase(state: GameState, id: ChannelId, price: number): void {
  const count = state.owned[id];
  if (count === 1) {
    const minRank = (CHANNEL_BY_ID[id] as ChannelDef).minRank;
    const trigger =
      minRank === 4
        ? 'purchase-first-rank4'
        : minRank === 3
          ? 'purchase-first-rank3'
          : 'purchase-first';
    announce(state, trigger, {
      kanal: id,
      betrag: price,
    });
  } else if (isRoundCount(count)) announce(state, 'purchase-count', { kanal: id, anzahl: count });
}

/** Meldet neu erreichte Abfluss-Meilensteine (bei mehreren auf einmal nur den höchsten). */
function checkMilestones(state: GameState): void {
  const h = state.headlines;
  const fresh = reachedMilestones(state.lifetimeSpent).filter((m) => !h.milestones.includes(m));
  const highest = fresh[fresh.length - 1];
  if (highest === undefined) return;
  h.milestones = [...h.milestones, ...fresh];
  announce(state, 'milestone-spent', { betrag: highest });
}

export interface HeadlineTickOptions {
  /** Monat (0–11) vor dem Simulationsschritt. */
  readonly monthBefore: number;
  /** Dienstschluss: Die Presse berichtet nicht über Stufenwechsel. */
  readonly offline: boolean;
}

/**
 * Wird nach jedem Simulationsschritt aufgerufen: Meilensteine, 100 % Quote, Dezemberbeginn,
 * Skandal-Stufenwechsel und neue Füllmeldungen (Monatswechsel, Stufenwechsel).
 */
export function tickHeadlines(state: GameState, options: HeadlineTickOptions): void {
  const h = state.headlines;
  checkMilestones(state);

  if (quota(state.spentThisYear, state.budget) >= 1 && h.quotaYear !== state.year) {
    h.quotaYear = state.year;
    announce(state, 'milestone-quota');
  }

  const month = monthIndex(state.elapsedInYear);
  const monthChanged = month !== options.monthBefore;
  if (monthChanged && isDecember(state.elapsedInYear)) announce(state, 'december');

  const level = scandalLevel(state);
  const levelChanged = level !== h.level;
  if (levelChanged) {
    const previous = h.level;
    h.level = level;
    // Der U-Ausschuss hat eigene Meldungen (Beginn und Ende).
    const pressChange = previous !== 3 && level !== 3;
    if (pressChange && !options.offline && state.playTime >= h.levelNewsAt) {
      h.levelNewsAt = state.playTime + LEVEL_NEWS_COOLDOWN;
      announce(state, level > previous ? 'scandal-up' : 'scandal-down');
    }
  }

  if (monthChanged || levelChanged || h.filler.length === 0) refreshFiller(state);
}

/** Meldung zum Jahresabschluss: vollständig abgeflossen oder mit Haushaltsrest. */
export function announceYearEnd(
  state: GameState,
  report: { quota: number; spent: number; rest: number },
): void {
  if (report.quota >= 1) announce(state, 'year-end-complete', { betrag: report.spent });
  else announce(state, 'year-end-rest', { betrag: report.rest });
}
