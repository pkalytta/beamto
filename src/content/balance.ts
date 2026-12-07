/**
 * Zentrale Balancing-Konstanten. Alle Zahlen sind erste Entwürfe aus dem GDD
 * und werden mit dem Balancing-Bot (M7) nachjustiert.
 */
export const BALANCE = {
  /** Simulationstakt in Sekunden (100 ms). */
  tickSeconds: 0.1,
  /** Echtzeit-Sekunden pro Kalendermonat. */
  monthSeconds: 60,
  /** Erstes Haushaltsjahr im Spiel. */
  firstYear: 2027,
  /** Haushaltsansatz im ersten Jahr (Rang 1, Titel 526 01). */
  startBudget: 25_000,
  /** Preissteigerung je gekaufter Einheit eines Kanals. */
  priceGrowth: 1.15,
  /** Euro pro Klick auf „Geldschein verbrennen“. */
  clickValue: 10,
  /** Multiplikator auf alle Kanäle im Dezember (Dezemberfieber). */
  decemberMultiplier: 2,
  /** Budgetwachstum bei vollständigem Mittelabfluss: Ansatz_neu = Abfluss × Faktor. */
  budgetGrowth: 1.25,
  /** Kürzung bei Haushaltsrest: Ansatz_neu = Ansatz_alt × Quote × Faktor. */
  budgetCutFactor: 0.9,
  /** Vorgänge pro Sekunde, die die Spieler:in in Rang 1 selbst erzeugt. */
  baseFilesPerSecond: 0.1,
} as const;

export const MONTHS_PER_YEAR = 12;
export const YEAR_SECONDS = BALANCE.monthSeconds * MONTHS_PER_YEAR;
