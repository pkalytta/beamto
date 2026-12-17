import {
  DIVIDENDEN,
  PANZER_DEFECTS,
  SHIP_PHASES,
  type AffairId,
  type AffairNoticeKind,
  type MautStatus,
} from '../content/affairs';
import { BALANCE } from '../content/balance';

/*
 * Teilzustand der Affären und Sondervorhaben (Regeln in affairs.ts), ohne Abhängigkeiten für state.ts und
 * economy.ts. Bleibt über Jahre und Beförderungen erhalten („Erblast“).
 */

/** Infrastrukturabgabe: beauftragt, Klage anhängig oder entschieden. */
export interface MautState {
  status: MautStatus;
  /** Betreiberverträge unterschrieben (vor oder nach dem Urteil). */
  signed: boolean;
  /** Vor dem Urteil unterschrieben (zählt als Teilnahme an der Affäre). */
  signedEarly: boolean;
  /** Spielzeit des Urteils. */
  verdictAt: number;
  readonly startedYear: number;
}

/** Eine Lieferung Schutzausrüstung im Keller. */
export interface MaskBatch {
  readonly year: number;
  /** Kaufpreis in € (Grundlage für Lager- und Entsorgungskosten). */
  readonly price: number;
  /** Haushaltsjahr, für das zuletzt Lagerkosten verbucht wurden. */
  chargedYear: number;
  /** Spielzeit, zu der die Provision bekannt wird (null = bleibt geheim oder schon bekannt). */
  revealAt: number | null;
}

export interface MasksState {
  /** Haushaltsjahr, in dem zuletzt ein Vermittler vorbeikam (0 = nie). */
  offeredYear: number;
  /** Haushaltsjahr, für das die Krise zuletzt gemeldet wurde. */
  crisisYear: number;
  bought: number;
  batches: MaskBatch[];
  affairs: number;
}

/** Offener Erstattungsantrag (Dividendenkarussell). */
export interface DividendClaim {
  /** Spielzeit, zu der die Genehmigungsfiktion greift. */
  readonly expiresAt: number;
  /** Laufende Nummer (Bezeichnung des Fonds). */
  readonly index: number;
}

export interface DividendsState {
  claim: DividendClaim | null;
  /** Haushaltsjahr des letzten Antrags (oder der Entscheidung, dass keiner kommt). */
  lastYear: number;
  /** Anträge insgesamt (laufende Nummer). */
  claims: number;
  /** Auszahlungen seit der letzten Ermittlung (ab der dritten ermittelt die Staatsanwaltschaft). */
  series: number;
  /** Auszahlungen insgesamt. */
  paid: number;
  /** Gründliche Prüfungen insgesamt. */
  checked: number;
  /** Die Prüfgruppe ist bis zu dieser Spielzeit gebunden (Vorgänge gebremst). */
  busyUntil: number;
  /** Spielzeit der angesetzten Ermittlung (null = keine). */
  investigationAt: number | null;
  investigations: number;
}

/** Schützenpanzer „Igel“. */
export interface PanzerState {
  status: 'zulauf' | 'nachruestung' | 'ausgemustert';
  /** Spielzeit der Auslieferung bzw. der nächsten Nachrüstungsrunde. */
  nextAt: number;
  /** Abgeschlossene Nachrüstungsrunden. */
  rounds: number;
  /** Offene Mängel. */
  defects: number;
  /** Behobene Mängel insgesamt (Index in die Mängelliste). */
  fixed: number;
  readonly startedYear: number;
}

/** Segelschulschiff „Albatros“. */
export interface SchiffState {
  /** Index in SHIP_PHASES. */
  phase: number;
  /** Spielzeit, zu der die Phase endet. null = Nachtrag für diese Phase noch nicht bewilligt. */
  endsAt: number | null;
  /** Kostenansatz in € (bei der Beauftragung). */
  readonly estimate: number;
  /** Bisher gezahlt (Abfluss). */
  paid: number;
  /** In Dienst gestellt. */
  done: boolean;
  readonly startedYear: number;
}

/** Umlauf zu einer Affäre für das Ereignis-Modal (ältester zuerst). */
export interface AffairNotice {
  readonly kind: AffairNoticeKind;
  readonly year: number;
  readonly month: number;
  /** Betrag (Entschädigung, Kaufpreis …) oder 0. */
  readonly amount: number;
}

export interface AffairsState {
  maut: MautState | null;
  masks: MasksState;
  dividends: DividendsState;
  panzer: PanzerState | null;
  schiff: SchiffState | null;
  notices: AffairNotice[];
}

/** Höchstens so viele Umläufe warten. */
export const MAX_AFFAIR_NOTICES = 4;

export function createAffairsState(): AffairsState {
  return {
    maut: null,
    masks: { offeredYear: 0, crisisYear: 0, bought: 0, batches: [], affairs: 0 },
    dividends: {
      claim: null,
      lastYear: 0,
      claims: 0,
      series: 0,
      paid: 0,
      checked: 0,
      busyUntil: 0,
      investigationAt: null,
      investigations: 0,
    },
    panzer: null,
    schiff: null,
    notices: [],
  };
}

/** Teilnahme an den fünf Affären (Grundlage des versteckten Ordens „Systemrelevant“). */
export function affairParticipation(affairs: AffairsState): Record<AffairId, boolean> {
  return {
    maut: affairs.maut?.signedEarly === true,
    masken: affairs.masks.bought > 0,
    dividenden: affairs.dividends.paid > 0,
    panzer: affairs.panzer !== null,
    schiff: affairs.schiff !== null,
  };
}

/** An wie vielen der fünf Affären war das Amt beteiligt? */
export function affairCount(affairs: AffairsState): number {
  return Object.values(affairParticipation(affairs)).filter(Boolean).length;
}

/** Faktor auf die Vorgänge je Sekunde: Die Prüfgruppe Dividenden bindet Sachbearbeitung. */
export function affairsFilesFactor(state: { playTime: number; affairs: AffairsState }): number {
  return state.playTime < state.affairs.dividends.busyUntil ? DIVIDENDEN.checkFilesFactor : 1;
}

// --- Prüfung beim Laden -----------------------------------------------------------

type Raw = Record<string, unknown>;

function isRecord(value: unknown): value is Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function num(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

function int(value: unknown, fallback = 0, max = Number.POSITIVE_INFINITY): number {
  return Math.min(Math.floor(num(value, fallback)), max);
}

function optional(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

const FIRST_YEAR = BALANCE.firstYear;

function maut(value: unknown): MautState | null {
  if (!isRecord(value)) return null;
  const status: MautStatus =
    value.status === 'eingefuehrt' || value.status === 'gekippt' ? value.status : 'klage';
  const signedEarly = value.signedEarly === true;
  return {
    status,
    signed: value.signed === true || signedEarly,
    signedEarly,
    verdictAt: num(value.verdictAt, 0),
    startedYear: Math.max(int(value.startedYear, FIRST_YEAR), FIRST_YEAR),
  };
}

function batch(value: unknown): MaskBatch | null {
  if (!isRecord(value)) return null;
  const year = int(value.year, 0);
  if (year < FIRST_YEAR) return null;
  return {
    year,
    price: num(value.price, 0),
    chargedYear: Math.max(int(value.chargedYear, year), year),
    revealAt: optional(value.revealAt),
  };
}

function panzer(value: unknown): PanzerState | null {
  if (!isRecord(value)) return null;
  const status =
    value.status === 'nachruestung' || value.status === 'ausgemustert' ? value.status : 'zulauf';
  return {
    status,
    nextAt: num(value.nextAt, 0),
    rounds: int(value.rounds),
    defects: int(value.defects, 0, PANZER_DEFECTS.length * 10),
    fixed: int(value.fixed),
    startedYear: Math.max(int(value.startedYear, FIRST_YEAR), FIRST_YEAR),
  };
}

function schiff(value: unknown): SchiffState | null {
  if (!isRecord(value)) return null;
  const estimate = num(value.estimate, 0);
  if (estimate <= 0) return null;
  return {
    phase: int(value.phase, 0, SHIP_PHASES.length - 1),
    endsAt: optional(value.endsAt),
    estimate,
    paid: num(value.paid, 0),
    done: value.done === true,
    startedYear: Math.max(int(value.startedYear, FIRST_YEAR), FIRST_YEAR),
  };
}

function notice(value: unknown): AffairNotice | null {
  if (!isRecord(value)) return null;
  const kinds: readonly string[] = ['maut', 'masken', 'dividenden', 'werft'];
  if (!kinds.includes(value.kind as string)) return null;
  return {
    kind: value.kind as AffairNotice['kind'],
    year: Math.max(int(value.year, FIRST_YEAR), FIRST_YEAR),
    month: int(value.month, 0, 11),
    amount: num(value.amount, 0),
  };
}

/**
 * Teilzustand aus einem Spielstand lesen. Alte Stände kennen ihn nicht: kein Vorhaben beauftragt, kein Antrag offen.
 */
export function sanitizeAffairs(value: unknown): AffairsState {
  const base = createAffairsState();
  if (!isRecord(value)) return base;
  const m = isRecord(value.masks) ? value.masks : {};
  const d = isRecord(value.dividends) ? value.dividends : {};
  const claimRaw = isRecord(d.claim) ? d.claim : null;
  const batches = (Array.isArray(m.batches) ? m.batches.map(batch) : [])
    .filter((b): b is MaskBatch => b !== null)
    .slice(-10);
  const paid = int(d.paid);
  return {
    maut: maut(value.maut),
    masks: {
      offeredYear: int(m.offeredYear),
      crisisYear: int(m.crisisYear),
      bought: Math.max(int(m.bought), batches.length),
      batches,
      affairs: int(m.affairs),
    },
    dividends: {
      claim: claimRaw
        ? { expiresAt: num(claimRaw.expiresAt, 0), index: int(claimRaw.index) }
        : null,
      lastYear: int(d.lastYear),
      claims: int(d.claims),
      series: Math.min(int(d.series), paid),
      paid,
      checked: int(d.checked),
      busyUntil: num(d.busyUntil, 0),
      investigationAt: optional(d.investigationAt),
      investigations: int(d.investigations),
    },
    panzer: panzer(value.panzer),
    schiff: schiff(value.schiff),
    notices: (Array.isArray(value.notices) ? value.notices.map(notice) : [])
      .filter((n): n is AffairNotice => n !== null)
      .slice(-MAX_AFFAIR_NOTICES),
  };
}
