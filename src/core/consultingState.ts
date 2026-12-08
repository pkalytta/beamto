import {
  CONSULTING,
  CONSULTING_FIRM_BY_ID,
  CONSULTING_FIRM_IDS,
  consultingPriceScale,
  type ConsultingFirmDef,
  type ConsultingFirmId,
} from '../content/consulting';
import { DIGITAL_OFFENSIVE_CONSULTING } from '../content/channels';
import { networkCategoryRate } from './network';
import { orderBonuses } from './orderEffects';
import { responsibilityFactor } from './org';
import type { GameState } from './state';

/*
 * Beratung, Teil 1: Zustand `state.consulting`, Prüfung beim Laden und die Raten, die economy.ts und scandal.ts
 * abfragen. Bewusst ohne Abhängigkeit auf economy.ts (Raten ohne globale Multiplikatoren, die rechnet economy.ts
 * dazu, wie bei Organigramm und Projekten). Ablauf und Aktionen stehen in consulting.ts.
 */

/** Laufender Beratervertrag. */
export interface Engagement {
  /** Fortlaufende Nummer, eindeutig im Spielstand. */
  readonly uid: number;
  readonly firm: ConsultingFirmId;
  /** 0 = Erstauftrag, jede automatische Verlängerung zählt eins hoch. */
  generation: number;
  /** Sekunden in der laufenden Laufzeit. */
  elapsed: number;
  /** Folgeauftrag fristgerecht gekündigt: Der Vertrag endet mit der Laufzeit (meistens). */
  cancelled: boolean;
  /** Freihändig vergeben (weniger Vorgänge, mehr SMS). */
  readonly direct: boolean;
  readonly startedYear: number;
}

/** Umlauf zur Berateraffäre, bis er abgezeichnet ist. */
export interface ConsultingAffairNotice {
  readonly year: number;
  readonly month: number;
  /** So viele Verträge endeten mit der Affäre. */
  readonly ended: number;
  /** Hat die Affäre den Untersuchungsausschuss ausgelöst? */
  readonly inquiry: boolean;
}

export interface ConsultingStats {
  commissioned: number;
  renewals: number;
  /** Verlängert trotz Kündigung. */
  sticky: number;
  delivered: number;
  affairs: number;
  resets: number;
  backdated: number;
  /** Höchste erreichte Verlängerung eines Vertrags. */
  maxGeneration: number;
  /** Meiste Beratungshäuser gleichzeitig unter Vertrag. */
  maxConcurrent: number;
  /** Honorare und Schlussrechnungen in € (ohne Tagessätze). */
  fees: number;
  /** So oft wurde Komet beauftragt (Easter Egg, GDD 14). */
  komet: number;
}

export interface ConsultingState {
  /** Eigener Zufallsstrom (Folgeauftrag trotz Kündigung), damit der übrige Zufall unverändert bleibt. */
  rng: number;
  /** Diensthandy-Speicher von 0 bis 1. Bei 1 kommt die Berateraffäre. */
  meter: number;
  engagements: Engagement[];
  nextUid: number;
  /** Umsetzungsschwung aus einem Foliensatz: alle Raten × factor bis `until`. */
  boost: { factor: number; until: number } | null;
  /** Vor dieser Spielzeit vergibt das Haus keine Beratung (nach einer Affäre). */
  cooldownUntil: number;
  /** Läuft gerade der Untersuchungsausschuss „Diensthandy“? */
  inquiry: boolean;
  /** Gegenmaßnahmen im Haushaltsjahr `year` (für steigende Kosten). */
  uses: { year: number; reset: number; backdate: number };
  notice: ConsultingAffairNotice | null;
  stats: ConsultingStats;
}

export function createConsultingStats(): ConsultingStats {
  return {
    commissioned: 0,
    renewals: 0,
    sticky: 0,
    delivered: 0,
    affairs: 0,
    resets: 0,
    backdated: 0,
    maxGeneration: 0,
    maxConcurrent: 0,
    fees: 0,
    komet: 0,
  };
}

/** Startzustand. Der Zufallsstrom wird aus dem Spiel-Seed abgeleitet. */
export function createConsultingState(seed: number): ConsultingState {
  return {
    rng: (Math.imul(seed | 0, 0x27d4eb2f) ^ 0x165667b1) | 0,
    meter: 0,
    engagements: [],
    nextUid: 1,
    boost: null,
    cooldownUntil: 0,
    inquiry: false,
    uses: { year: 0, reset: 0, backdate: 0 },
    notice: null,
    stats: createConsultingStats(),
  };
}

// --- Raten (von economy.ts und scandal.ts abgefragt) ------------------------------------

export function firmOf(e: { firm: ConsultingFirmId }): ConsultingFirmDef {
  return CONSULTING_FIRM_BY_ID[e.firm];
}

/** Faktor einer Verlängerung auf Tagessatz und Ergebnis: 1 + Wachstum × Generation. */
export function generationFactor(e: Engagement): number {
  return 1 + firmOf(e).rateGrowth * e.generation;
}

/** Rang 4: Jede Einheit Digitalisierungsoffensive erhöht Tagessätze und Diensthandy-SMS (1 = keine). */
export function digitalOffensiveFactor(state: Pick<GameState, 'owned'>): number {
  const n = state.owned.digitaloffensive;
  return n > 0 ? 1 + DIGITAL_OFFENSIVE_CONSULTING * n : 1;
}

/**
 * Zuständigkeit „Beratung & Gutachten“ im Organigramm und Netzwerk („Drehtür“), dazu die Offensive und das
 * Verdienstkreuz „Beraterrepublik“.
 */
export function consultingCategoryFactor(state: GameState): number {
  return (
    responsibilityFactor(state, 'beratung') *
    networkCategoryRate(state, 'beratung') *
    digitalOffensiveFactor(state) *
    orderBonuses(state).consultingRate
  );
}

/**
 * Tagessatz eines Hauses im aktuellen Rang (Preisliste, ohne Verlängerung, Zuständigkeit und Netzwerk).
 * Laufende Verträge rechnen nach einer Beförderung nach der neuen Preisliste ab.
 */
export function firmRate(state: Pick<GameState, 'rank'>, firm: ConsultingFirmDef): number {
  return firm.rate * consultingPriceScale(state.rank, firm);
}

/** Tagessatz eines Vertrags in €/s, ohne globale Multiplikatoren. */
export function engagementBaseRate(state: GameState, e: Engagement): number {
  return firmRate(state, firmOf(e)) * generationFactor(e) * consultingCategoryFactor(state);
}

/** Tagessätze aller Verträge in €/s, ohne globale Multiplikatoren. */
export function consultingBaseRate(state: GameState): number {
  const list = state.consulting.engagements;
  if (list.length === 0) return 0;
  const category = consultingCategoryFactor(state);
  return (
    list.reduce((sum, e) => sum + firmRate(state, firmOf(e)) * generationFactor(e), 0) * category
  );
}

/** Sichtbare Verbrennung der Beratung (kaum sichtbar), ohne globale Multiplikatoren. */
export function consultingVisibleBaseRate(state: GameState): number {
  return consultingBaseRate(state) * CONSULTING.visibilityWeight;
}

/** Umsetzungsschwung aus einem Foliensatz: Faktor auf alle Raten (1 = keiner). */
export function consultingBoostFactor(state: Pick<GameState, 'playTime' | 'consulting'>): number {
  const boost = state.consulting.boost;
  return boost && boost.until > state.playTime ? boost.factor : 1;
}

// --- Prüfung beim Laden -----------------------------------------------------------

type Raw = Record<string, unknown>;

function isRecord(value: unknown): value is Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function num(value: unknown, fallback: number, min = 0, max = Number.POSITIVE_INFINITY): number {
  if (value === 'Infinity') return max;
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(Math.max(value, min), max)
    : fallback;
}

function int(value: unknown, fallback = 0, min = 0): number {
  return Math.floor(num(value, fallback, min));
}

function firmId(value: unknown): ConsultingFirmId | null {
  return typeof value === 'string' && (CONSULTING_FIRM_IDS as readonly string[]).includes(value)
    ? (value as ConsultingFirmId)
    : null;
}

function engagement(value: unknown, firstYear: number): Engagement | null {
  if (!isRecord(value)) return null;
  const firm = firmId(value.firm);
  const uid = int(value.uid, 0);
  if (!firm || uid < 1) return null;
  return {
    uid,
    firm,
    generation: int(value.generation),
    elapsed: num(value.elapsed, 0, 0, CONSULTING_FIRM_BY_ID[firm].seconds),
    cancelled: value.cancelled === true,
    direct: value.direct === true,
    startedYear: int(value.startedYear, firstYear, firstYear),
  };
}

/**
 * Baut aus rohen Daten einen gültigen Beratungszustand. Fehlt er (Spielstand von vor der Beratung), beginnt
 * alles leer. Unbekannte Firmen fallen weg, je Firma bleibt höchstens ein Vertrag.
 */
export function sanitizeConsulting(
  value: unknown,
  base: ConsultingState,
  firstYear: number,
): ConsultingState {
  if (!isRecord(value)) return base;
  const engagements: Engagement[] = [];
  const seen = new Set<number>();
  if (Array.isArray(value.engagements)) {
    for (const raw of value.engagements) {
      const e = engagement(raw, firstYear);
      if (!e || seen.has(e.uid) || engagements.some((x) => x.firm === e.firm)) continue;
      seen.add(e.uid);
      engagements.push(e);
    }
  }
  const boostRaw = isRecord(value.boost) ? value.boost : null;
  const noticeRaw = isRecord(value.notice) ? value.notice : null;
  const uses = isRecord(value.uses) ? value.uses : {};
  const stats = isRecord(value.stats) ? value.stats : {};
  const s = base.stats;
  return {
    rng: typeof value.rng === 'number' && Number.isFinite(value.rng) ? value.rng | 0 : base.rng,
    meter: num(value.meter, base.meter, 0, 1),
    engagements,
    nextUid: Math.max(int(value.nextUid, 1, 1), Math.max(0, ...seen) + 1),
    boost: boostRaw
      ? { factor: num(boostRaw.factor, 1, 1, 10), until: num(boostRaw.until, 0) }
      : null,
    cooldownUntil: num(value.cooldownUntil, 0),
    inquiry: value.inquiry === true,
    uses: { year: int(uses.year), reset: int(uses.reset), backdate: int(uses.backdate) },
    notice: noticeRaw
      ? {
          year: int(noticeRaw.year, firstYear, firstYear),
          month: Math.min(int(noticeRaw.month), 11),
          ended: int(noticeRaw.ended),
          inquiry: noticeRaw.inquiry === true,
        }
      : null,
    stats: {
      commissioned: int(stats.commissioned, s.commissioned),
      renewals: int(stats.renewals, s.renewals),
      sticky: int(stats.sticky, s.sticky),
      delivered: int(stats.delivered, s.delivered),
      affairs: int(stats.affairs, s.affairs),
      resets: int(stats.resets, s.resets),
      backdated: int(stats.backdated, s.backdated),
      maxGeneration: int(stats.maxGeneration, s.maxGeneration),
      maxConcurrent: int(stats.maxConcurrent, s.maxConcurrent),
      fees: num(stats.fees, s.fees),
      komet: int(stats.komet, s.komet),
    },
  };
}
