import { BALANCE } from '../content/balance';
import { CHANNEL_IDS, type ChannelId } from '../content/channels';

export interface YearEndReport {
  readonly year: number;
  readonly budget: number;
  readonly spent: number;
  /** Mittelabfluss ÷ Haushaltsansatz (kann über 1 liegen). */
  readonly quota: number;
  /** Haushaltsrest, der verfällt. */
  readonly rest: number;
  readonly nextBudget: number;
}

export interface GameState {
  /** Version des Spielstand-Formats (für Migrationen in M5). */
  version: 1;
  /** Aktuelles Haushaltsjahr, z. B. 2027. */
  year: number;
  /** Verstrichene Sekunden im laufenden Haushaltsjahr (0 bis YEAR_SECONDS). */
  elapsedInYear: number;
  /** Haushaltsansatz des laufenden Jahres. */
  budget: number;
  /** Kassenbestand: was vom Ansatz noch übrig ist. */
  cash: number;
  /** Mittelabfluss im laufenden Jahr. */
  spentThisYear: number;
  /** Mittelabfluss über die gesamte Spielzeit. */
  lifetimeSpent: number;
  /** Vorgänge (Bürokratie-Währung). */
  files: number;
  /** Gekaufte Einheiten je Kanal. */
  owned: Record<ChannelId, number>;
  /** Kanäle, deren Genehmigung erteilt wurde. */
  approved: Record<ChannelId, boolean>;
  /** Anzahl verbrannter Geldscheine per Klick (Statistik). */
  clicks: number;
  /** Gesetzt, sobald der 31.12. erreicht ist. Solange pausiert die Simulation. */
  yearEnd: YearEndReport | null;
}

function recordOf<T>(value: T): Record<ChannelId, T> {
  return Object.fromEntries(CHANNEL_IDS.map((id) => [id, value])) as Record<ChannelId, T>;
}

export function createInitialState(): GameState {
  return {
    version: 1,
    year: BALANCE.firstYear,
    elapsedInYear: 0,
    budget: BALANCE.startBudget,
    cash: BALANCE.startBudget,
    spentThisYear: 0,
    lifetimeSpent: 0,
    files: 0,
    owned: recordOf(0),
    approved: recordOf(false),
    clicks: 0,
    yearEnd: null,
  };
}
