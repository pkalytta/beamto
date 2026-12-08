/**
 * Dienstränge (GDD 7). Die Beförderung richtet sich nach Leistung: Die dienstliche Beurteilung ergibt sich aus dem
 * Mittelabfluss im aktuellen Rang. Spielbar sind bisher Rang 1 bis 4, die übrigen sind schon für die Anzeige da.
 */

export interface RankDef {
  readonly rank: number;
  readonly title: string;
  /** Besoldungsgruppe als Rang-Anzeige. */
  readonly grade: string;
  /** Verantwortungsbereich im Bundeshaushalt (GDD 2.2). */
  readonly area: string;
  /** Kurzform des Bereichs für die Kopfzeile. */
  readonly areaShort: string;
  /** Haushaltsansatz im ersten Jahr des Rangs. */
  readonly startBudget: number;
  /**
   * Schwellen der dienstlichen Beurteilung (Mittelabfluss im Rang):
   * „übertrifft die Anforderungen“, „… in herausragender Weise“.
   */
  readonly appraisal: readonly [number, number];
  /**
   * Zeichnungsbefugnis: So viel mehr Euro deckt ein Vorgang beim Vergabevermerk ab (1 = Grundwert aus
   * `BALANCE.eurosPerFile`). Ab Abteilungsleitung zeichnet man im Sammelvermerk.
   */
  readonly signing: number;
  /** Zusatz auf der Ernennungsurkunde (optional). */
  readonly appointment?: string;
  /** Schon spielbar? Sonst endet die Laufbahn vorerst hier. */
  readonly playable: boolean;
  /**
   * Vorgänge für Sondermittel: Vielfaches der Grundkosten (fehlt = 1). Ab Rang 4 zeichnet das ganze Haus mit, sonst
   * bezahlt die Vorgangsproduktion der Abteilungen jeden Antrag aus der Portokasse.
   */
  readonly specialFundsFiles?: number;
}

export const RANKS: readonly RankDef[] = [
  {
    rank: 1,
    title: 'Referent:in',
    grade: 'A13',
    area: 'Titel 526 01 – Gutachten und Untersuchungen',
    areaShort: 'Titel 526 01',
    startBudget: 40_000,
    appraisal: [300_000, 1_200_000],
    signing: 1,
    playable: true,
  },
  {
    rank: 2,
    title: 'Referatsleiter:in',
    grade: 'A16',
    area: 'TGr. 05 – Öffentlichkeitsarbeit und Sonstiges',
    areaShort: 'TGr. 05',
    startBudget: 750_000,
    appraisal: [15_000_000, 60_000_000],
    signing: 1,
    appointment:
      'Mit Referat Z 4, Leitungsspanne für Sachgebiete und einer Teeküche, deren Kaffeekasse Ihnen nicht untersteht.',
    playable: true,
  },
  {
    rank: 3,
    title: 'Abteilungsleiter:in',
    grade: 'B3',
    area: 'Kapitel 1234 – Bundesamt für Mittelabfluss, Abt. 2',
    areaShort: 'Kap. 1234',
    startBudget: 300_000_000,
    appraisal: [3_000_000_000, 12_000_000_000],
    signing: 10,
    appointment:
      'Mit einer ganzen Etage, Vorzimmer und Zeichnungsbefugnis im Sammelvermerk. Ihr bisheriges Referat Z 4 bleibt als Referat Ihrer Abteilung bestehen; das Personal wird neu ausgeschrieben.',
    playable: true,
  },
  {
    rank: 4,
    title: 'Vizepräsident:in',
    grade: 'B6',
    area: 'Behördenhaushalt des BAMA',
    areaShort: 'Behördenhaushalt',
    startBudget: 5_000_000_000,
    appraisal: [6e10, 2.4e11],
    signing: 100,
    specialFundsFiles: 100,
    appointment:
      'Mit einem ganzen Gebäudeflügel, mehreren Abteilungen, Stabsstellen nach Wahl und einer Kantine an jedem Dienstsitz. Ihre bisherige Abteilung 2 bleibt als Abteilung im Haus; das Personal wird neu ausgeschrieben.',
    playable: true,
  },
  {
    rank: 5,
    title: 'Präsident:in',
    grade: 'B8',
    area: 'Behördenhaushalt des BAMA (alle Kapitel)',
    areaShort: 'Behördenhaushalt',
    startBudget: 100_000_000_000,
    appraisal: [1.2e12, 5e12],
    signing: 1000,
    playable: false,
  },
  {
    rank: 6,
    title: 'Staatssekretär:in',
    grade: 'B11',
    area: 'Einzelplan 33 – Haushaltsvollzug',
    areaShort: 'Epl. 33',
    startBudget: 2_000_000_000_000,
    appraisal: [2.5e13, 1e14],
    signing: 10000,
    playable: false,
  },
];

export const MAX_RANK = RANKS.length;

export function rankDef(rank: number): RankDef {
  return RANKS[Math.min(Math.max(Math.round(rank), 1), MAX_RANK) - 1] ?? RANKS[0]!;
}

/** Teiler der Seilschaften-Formel im Rang (Rang 1 und 2: `divisor`, darüber mit dem Startansatz wachsend). */
export function seilschaftDivisor(rank: number): number {
  return (
    SEILSCHAFTEN.divisor * Math.max(1, rankDef(rank).startBudget / SEILSCHAFTEN.budgetReference)
  );
}

/** Stufen der dienstlichen Beurteilung (0 bis 2). */
export const APPRAISAL_LABELS = [
  'entspricht den Anforderungen',
  'übertrifft die Anforderungen',
  'übertrifft die Anforderungen in herausragender Weise',
] as const;

export type AppraisalLevel = 0 | 1 | 2;

/** Seilschaften (Prestige-Währung) bei der Beförderung (GDD 7). */
export const SEILSCHAFTEN = {
  /** `floor(sqrt(Abfluss im Rang / divisor))` */
  divisor: 100_000,
  /**
   * Ab Rang 3 wächst der Teiler mit dem Startansatz des Rangs (Startansatz ÷ diesem Bezug, mindestens 1). Ohne das
   * brächte die Wurzel aus Milliarden so viele Seilschaften, dass Rang 4 von Anfang an das Zehnfache verbrennt.
   */
  budgetReference: 15_000_000,
  /** Zusatz bei Beurteilung „herausragend“ (Leistungsprämie). */
  outstandingBonus: 1,
  /** Jede je erhaltene Seilschaft gibt passiv so viel auf alle Raten. */
  ratePerSeilschaft: 0.02,
} as const;
