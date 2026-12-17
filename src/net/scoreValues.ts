import { BALANCE } from '../content/balance';
import { lifetimeRecords } from '../core/history';
import type { GameState } from '../core/state';
import type { ScoreValues } from './scoreRules';

/*
 * Kennzahlen für die Bestenliste (M10) aus dem Spielzustand: rein und deterministisch, dieselben Werte wie in der
 * Personalakte (Reiter „Rekorde“ und „Beurteilungen“).
 */

/**
 * Kennzahlen eines Spielstands:
 * - Gesamtverbrennung über die ganze Dienstzeit (auch das laufende Jahr),
 * - höchster Jahresabfluss und bester Dezember aus den abgeschlossenen Jahren (wie die Rekorde der Personalakte),
 * - höchster erreichter Rang mit den Dienstjahren bis zu dieser Beförderung,
 * - Rügen über die ganze Dienstzeit einschließlich des laufenden Jahres,
 * - das älteste noch laufende Projekt: über wie viele Haushaltsjahre es sich schon zieht.
 */
export function scoreValues(state: GameState): ScoreValues {
  const records = lifetimeRecords(state);
  const first = BALANCE.firstYear;

  let top: { rank: number; year: number } | null = null;
  for (const p of state.promotions) {
    if (top === null || p.toRank > top.rank) top = { rank: p.toRank, year: p.year };
  }

  // Zum Jahresabschluss steht das Jahr schon im Lebenslauf; die Rügen des laufenden Jahres also nur davor.
  const running = state.yearEnd ? 0 : state.reprimandsThisYear;
  const ruegen = state.history.reduce((sum, r) => sum + r.reprimands, 0) + running;

  let oldest: { startedYear: number; def: string; uid: number } | null = null;
  for (const p of state.projects.active) {
    if (
      oldest === null ||
      p.startedYear < oldest.startedYear ||
      (p.startedYear === oldest.startedYear && p.uid < oldest.uid)
    ) {
      oldest = { startedYear: p.startedYear, def: p.def, uid: p.uid };
    }
  }

  return {
    dienstjahre: state.history.length,
    // Wie die übrigen Rekorde erst nach dem ersten Jahresabschluss.
    gesamt: state.history.length > 0 && state.lifetimeSpent > 0 ? state.lifetimeSpent : null,
    abfluss: records.highestSpent?.value ?? null,
    abflussJahr: records.highestSpent?.year ?? null,
    dezember: records.bestDecember?.value ?? null,
    dezemberJahr: records.bestDecember?.year ?? null,
    rang: top ? top.rank : null,
    rangJahre: top ? top.year - first + 1 : null,
    ruegen,
    projektJahre: oldest ? Math.max(state.year - oldest.startedYear + 1, 1) : null,
    projekt: oldest ? oldest.def : null,
  };
}
