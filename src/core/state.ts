import { BALANCE } from '../content/balance';
import { CHANNEL_IDS, type ChannelId } from '../content/channels';
import { UPGRADE_IDS, type UpgradeId } from '../content/upgrades';
import { createHeadlineState, refreshFiller, type HeadlineState } from './headlines';

export { pushNews } from './headlines';

export interface YearEndReport {
  readonly year: number;
  readonly budget: number;
  readonly spent: number;
  /** Mittelabfluss ÷ Haushaltsansatz (kann über 1 liegen). */
  readonly quota: number;
  /** Haushaltsrest, der verfällt. */
  readonly rest: number;
  /** Rügen des Rechnungshofs in diesem Jahr. Jede kürzt den nächsten Ansatz. */
  readonly reprimands: number;
  /** Höchster Skandal-Stand des Jahres. Ab Hauptstadtpresse gibt es einen Eintrag im Graubuch. */
  readonly peakScandal: number;
  readonly nextBudget: number;
}

/** Laufende Rechnungshof-Prüfung. */
export interface Audit {
  readonly target: ChannelId;
  /** Spielzeit (playTime), zu der die Frist abläuft. */
  readonly deadline: number;
}

/** Laufender Effizienz-Unfall: Der Kanal spart, statt zu verbrennen. */
export interface Accident {
  readonly target: ChannelId;
  readonly variant: number;
  /** Spielzeit, zu der sich der Unfall von selbst erledigt. */
  readonly until: number;
}

export interface GameState {
  /** Version des Spielstand-Formats (für Migrationen in M5). */
  version: 1;
  /** Zustand des Zufallsgenerators. */
  rng: number;
  /** Simulierte Spielzeit in Sekunden seit Spielbeginn (läuft nur, solange das Jahr läuft). */
  playTime: number;

  /** Aktuelles Haushaltsjahr, z. B. 2027. */
  year: number;
  /** Verstrichene Sekunden im laufenden Haushaltsjahr (0 bis YEAR_SECONDS). */
  elapsedInYear: number;
  /** Haushaltsansatz des laufenden Jahres (inklusive Sondermittel und Nachbewilligungen). */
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
  /** Bewilligte Anträge & Upgrades (GDD 4.4). */
  upgrades: Record<UpgradeId, boolean>;

  /** Skandal von 0 bis 1. */
  scandal: number;
  /** Höchster Skandal im laufenden Jahr. */
  peakScandalThisYear: number;
  /** Bis zu dieser Spielzeit steigt der Skandal nicht (Arbeitskreis). */
  scandalFrozenUntil: number;
  /** Laufender Untersuchungsausschuss. */
  inquiry: { until: number; memoryGapUsed: boolean } | null;

  audit: Audit | null;
  auditCooldownUntil: number;
  /** Verschobene Prüfung („Zuständigkeit klären“): kommt zu dieser Spielzeit wieder. */
  postponedAudit: { target: ChannelId; at: number } | null;
  reprimandsThisYear: number;

  accident: Accident | null;
  accidentCooldownUntil: number;

  /** Sichtbarer Fördermittelbescheid, der bis `expiresAt` angeklickt werden kann. */
  grant: { expiresAt: number } | null;
  grantCooldownUntil: number;
  /** Mittelabfluss-Rausch aktiv bis zu dieser Spielzeit. */
  rushUntil: number;

  /** Wie oft im laufenden Jahr genutzt (für steigende Kosten). */
  usesThisYear: { report: number; workingGroup: number; specialFunds: number };

  /** Aktuelle Meldungen für Ticker und Hinweise, neueste zuerst. */
  news: string[];
  /** Nachrichtenredaktion: Zufallsstrom, Sperrliste, Meilensteine und Füllmeldungen des Tickers. */
  headlines: HeadlineState;

  /** Gesetzt, sobald der 31.12. erreicht ist. Solange pausiert die Simulation. */
  yearEnd: YearEndReport | null;
}

function recordOf<T>(value: T): Record<ChannelId, T> {
  return Object.fromEntries(CHANNEL_IDS.map((id) => [id, value])) as Record<ChannelId, T>;
}

/** Kein Antrag bewilligt. */
export function noUpgrades(): Record<UpgradeId, boolean> {
  return Object.fromEntries(UPGRADE_IDS.map((id) => [id, false])) as Record<UpgradeId, boolean>;
}

export function createInitialState(seed = 1): GameState {
  const state: GameState = {
    version: 1,
    rng: seed,
    playTime: 0,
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
    upgrades: noUpgrades(),
    scandal: 0,
    peakScandalThisYear: 0,
    scandalFrozenUntil: 0,
    inquiry: null,
    audit: null,
    auditCooldownUntil: 0,
    postponedAudit: null,
    reprimandsThisYear: 0,
    accident: null,
    accidentCooldownUntil: 0,
    grant: null,
    grantCooldownUntil: 0,
    rushUntil: 0,
    usesThisYear: { report: 0, workingGroup: 0, specialFunds: 0 },
    news: [],
    headlines: createHeadlineState(seed),
    yearEnd: null,
  };
  refreshFiller(state);
  return state;
}
