import { CHANNEL_IDS } from '../content/channels';
import { specialFundsAvailable } from '../core/events';
import type { GameState } from '../core/state';
import type { SoundId } from './sfx';

/*
 * Erkennt hörbare Ereignisse, indem zwei Momentaufnahmen des Spielzustands verglichen werden.
 * So bleibt der Spielkern frei von Audio-Code.
 */

export interface CueSnapshot {
  readonly year: number;
  readonly playTime: number;
  readonly yearEnd: boolean;
  /** Summe aller gekauften Einheiten. */
  readonly owned: number;
  /** Anzahl genehmigter Kanäle. */
  readonly approved: number;
  /** Frist der laufenden Prüfung oder null. */
  readonly auditDeadline: number | null;
  readonly accidentUntil: number | null;
  readonly inquiry: boolean;
  readonly memoryGapUsed: boolean;
  readonly grantExpiresAt: number | null;
  readonly specialFunds: number;
  readonly countermeasures: number;
  /** Kasse (fast) leer: Sondermittel sind beantragbar. */
  readonly cashEmpty: boolean;
  readonly offlineReport: boolean;
  /** Anzahl Öfen (Papierkorb und Kanonenofen) für das Hintergrund-Knistern. */
  readonly stoves: number;
}

export function takeSnapshot(state: GameState, offlineReport = false): CueSnapshot {
  return {
    year: state.year,
    playTime: state.playTime,
    yearEnd: state.yearEnd !== null,
    owned: CHANNEL_IDS.reduce((sum, id) => sum + state.owned[id], 0),
    approved: CHANNEL_IDS.filter((id) => state.approved[id]).length,
    auditDeadline: state.audit?.deadline ?? null,
    accidentUntil: state.accident?.until ?? null,
    inquiry: state.inquiry !== null,
    memoryGapUsed: state.inquiry?.memoryGapUsed ?? false,
    grantExpiresAt: state.grant?.expiresAt ?? null,
    specialFunds: state.usesThisYear.specialFunds,
    countermeasures: state.usesThisYear.report + state.usesThisYear.workingGroup,
    cashEmpty: specialFundsAvailable(state),
    offlineReport,
    stoves: state.owned.papierkorb + state.owned.kanonenofen,
  };
}

/** Welche Effekte der Übergang von `prev` zu `next` auslöst (ohne Doppelte, in fester Reihenfolge). */
export function diffCues(prev: CueSnapshot, next: CueSnapshot): SoundId[] {
  const cues = new Set<SoundId>();

  // Neues Jahr nach dem Jahresabschluss: Der neue Haushalt wird abgestempelt.
  if (prev.yearEnd && !next.yearEnd) {
    cues.add('stamp');
    return [...cues];
  }
  // Anderer Spielstand (Import, neues Amt) oder Zeitsprung zurück: nichts vergleichen.
  if (next.year !== prev.year || next.playTime < prev.playTime) return [];

  if (!prev.yearEnd && next.yearEnd) cues.add('fanfare');

  // Prüfung: Fax beim Eintreffen, Stempel bei Antwort. Abgelaufene Fristen bleiben stumm.
  if (prev.auditDeadline === null && next.auditDeadline !== null) cues.add('fax');
  if (
    prev.auditDeadline !== null &&
    next.auditDeadline === null &&
    !next.yearEnd &&
    next.playTime < prev.auditDeadline
  ) {
    cues.add('stamp');
  }

  // Effizienz-Unfall: Fehlerton beim Auftreten, Stempel beim Beheben.
  if (prev.accidentUntil === null && next.accidentUntil !== null) cues.add('error');
  if (
    prev.accidentUntil !== null &&
    next.accidentUntil === null &&
    !next.yearEnd &&
    next.playTime < prev.accidentUntil
  ) {
    cues.add('stamp');
  }

  if (!prev.inquiry && next.inquiry) cues.add('gong');
  if (!prev.memoryGapUsed && next.memoryGapUsed) cues.add('stamp');

  // Fördermittelbescheid angeklickt (nicht abgelaufen) oder Sondermittel bewilligt.
  if (
    prev.grantExpiresAt !== null &&
    next.grantExpiresAt === null &&
    !next.yearEnd &&
    next.playTime < prev.grantExpiresAt
  ) {
    cues.add('register');
  }
  if (next.specialFunds > prev.specialFunds) cues.add('register');

  if (next.owned > prev.owned || next.approved > prev.approved) cues.add('stamp');
  if (next.countermeasures > prev.countermeasures) cues.add('stamp');

  if (!prev.cashEmpty && next.cashEmpty) cues.add('empty');
  if (!prev.offlineReport && next.offlineReport) cues.add('paper');

  return [...cues];
}

/** Wahrscheinlichkeit pro UI-Takt (ca. 10 Hz), dass ein Ofen hörbar knistert. */
export function crackleChance(stoves: number): number {
  if (stoves <= 0) return 0;
  return Math.min(0.012 + 0.002 * stoves, 0.05);
}

/** Leicht schwankende Tonhöhe, damit gleiche Effekte nicht nach Maschinengewehr klingen. */
export function varyRate(random: () => number, spread = 0.08): number {
  return 1 - spread + 2 * spread * random();
}
