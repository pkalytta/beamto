/**
 * Zentrale Balancing-Konstanten. Stand nach der ersten Runde mit dem Balancing-Bot
 * (docs/BALANCING.md, `npm run sim`).
 */
export const BALANCE = {
  /** Simulationstakt in Sekunden (100 ms). */
  tickSeconds: 0.1,
  /** Echtzeit-Sekunden pro Kalendermonat. */
  monthSeconds: 60,
  /** Erstes Haushaltsjahr im Spiel. */
  firstYear: 2027,
  /** Haushaltsansatz im ersten Jahr (Rang 1, Titel 526 01). */
  startBudget: 40_000,
  /** Preissteigerung je gekaufter Einheit eines Kanals. */
  priceGrowth: 1.15,
  /** Euro pro Klick auf „Geldschein verbrennen“. */
  clickValue: 5,
  /** Multiplikator auf alle Kanäle im Dezember (Dezemberfieber). */
  decemberMultiplier: 2,
  /** Budgetwachstum bei vollständigem Mittelabfluss: Ansatz_neu = Abfluss × Faktor. */
  budgetGrowth: 2,
  /**
   * Kürzung bei Haushaltsrest: Der neue Ansatz ist der tatsächliche Abfluss,
   * aber mindestens dieser Anteil des alten Ansatzes (also höchstens −50 %).
   */
  budgetFloorShare: 0.5,
  /**
   * Bedarfsanmeldung: Nach vollständigem Abfluss beträgt der neue Ansatz mindestens
   * Grundrate der Kanäle × Jahreslänge × Faktor (auch nach einem Haushaltsrest). So wächst der Ansatz mit der Behörde
   * und niemand sitzt monatelang in der Haushaltssperre.
   */
  capacityBudgetFactor: 2.5,
  /** Vergabevermerk: Jeder Kauf kostet einen Vorgang je angefangene so viele Euro Kaufpreis. */
  eurosPerFile: 150,
  /** Aktenaussonderung: Höchstens so viele Vorgänge gehen ins neue Haushaltsjahr. */
  filesCarryCap: 20,
  /** Vorgänge pro Sekunde, die die Spieler:in in Rang 1 selbst erzeugt. */
  baseFilesPerSecond: 0.2,
  /** In den ersten Sekunden einer neuen Behörde passieren keine Zufallsereignisse. */
  eventGraceSeconds: 60,
} as const;

/** Skandal-Meter (GDD 6.1). Der Skandal ist ein Anteil von 0 bis 1. */
export const SCANDAL = {
  /**
   * Anstieg pro Sekunde, wenn die sichtbare Verbrennung genau der Rate entspricht,
   * die nötig ist, um den Haushaltsansatz bis Silvester abfließen zu lassen.
   */
  gainPerSecond: 0.006,
  /** Natürliches Abklingen pro Sekunde. */
  decayPerSecond: 0.002,
  /** Gewicht der Sichtbarkeit 1 (niedrig), 2 (mittel), 3 (hoch). */
  visibilityWeight: { 1: 0.2, 2: 0.6, 3: 1 } as Record<1 | 2 | 3, number>,
  /** Untergrenzen der Stufen Lokalpresse, Hauptstadtpresse. Ab 1,0: Untersuchungsausschuss. */
  levelThresholds: [0.3, 0.6] as const,
  /** Multiplikator auf alle Kanäle je Stufe: ruhig, Lokalpresse, Hauptstadtpresse. */
  levelMultipliers: [1, 0.9, 0.75] as const,
  inquirySeconds: 120,
  inquiryMultiplier: 0.5,
  /** Skandal nach dem Untersuchungsausschuss. */
  afterInquiry: 0.5,
  /** „Erinnerungslücke geltend machen“: Kosten in Vorgängen, halbiert die Restdauer. */
  memoryGapFiles: 20,
} as const;

/** Gegenmaßnahmen gegen den Skandal. Kosten steigen mit jeder Nutzung im selben Jahr. */
export const COUNTERMEASURES = {
  costGrowth: 1.5,
  /** Gutachten „Wirtschaftlichkeit bestätigt“: Anteil am Haushaltsansatz, mindestens … */
  reportBudgetShare: 0.08,
  reportMinCost: 1_000,
  reportEffect: 0.2,
  /** Arbeitskreis gründen: Vorgänge, friert den Anstieg ein. */
  workingGroupFiles: 25,
  workingGroupSeconds: 60,
} as const;

/** Rechnungshof-Prüfung (GDD 6.2). */
export const AUDIT = {
  chancePerSecond: 1 / 300,
  /** Je Skandal-Anteil steigt die Wahrscheinlichkeit: × (1 + Faktor × Skandal). */
  scandalFactor: 2,
  deadlineSeconds: 30,
  cooldownSeconds: 90,
  shredFiles: 15,
  shredRisk: 0.2,
  shredScandal: 0.15,
  counterReportBudgetShare: 0.1,
  counterReportMinCost: 2_000,
  /** Risiko, dass das Gegengutachten als Gefälligkeitsgutachten auffliegt: Grundwert … */
  counterReportRisk: 0.15,
  /** … plus so viel je bereits beauftragtem Gegengutachten in diesem Haushaltsjahr … */
  counterReportRiskStep: 0.15,
  /** … höchstens so viel. */
  counterReportRiskMax: 0.9,
  /** Aufgeflogen: so viele Rügen auf einmal … */
  counterReportFailReprimands: 2,
  /** … und zusätzlich so viel Skandal (über die Rügen hinaus). */
  counterReportFailScandal: 0.35,
  postponeFiles: 10,
  postponeSeconds: 120,
  reprimandScandal: 0.2,
  /** Jede Rüge kürzt den nächsten Haushaltsansatz um diesen Anteil. */
  reprimandBudgetCut: 0.05,
  /** Rügen kürzen den Ansatz höchstens auf diesen Anteil (also um höchstens die Hälfte). */
  reprimandBudgetFloor: 0.5,
} as const;

/** Effizienz-Unfälle (GDD 6.3). */
export const ACCIDENT = {
  chancePerSecond: 1 / 240,
  cooldownSeconds: 60,
  /** Anteil der Kanalrate, der statt verbrannt eingespart wird (fließt in die Kasse zurück). */
  savingsShare: 0.5,
  /** Nach dieser Zeit erledigt sich der Unfall von selbst (wichtig fürs Idle-Spiel). */
  autoFixSeconds: 60,
} as const;

/** Fördermittelbescheid (der „goldene Keks“, GDD 5). */
export const GRANT = {
  chancePerSecond: 1 / 150,
  visibleSeconds: 12,
  cooldownSeconds: 45,
  /** Wahrscheinlichkeit der Wirkungen: Rausch, sonst Nachbewilligung, sonst Vorgänge-Regen. */
  rushChance: 0.45,
  fundsChance: 0.35,
  rushMultiplier: 7,
  rushSeconds: 30,
  /** Nachbewilligung: Anteil am Haushaltsansatz. */
  budgetShare: 0.1,
  /** Vorgänge-Regen: so viele Sekunden Vorgänge-Erzeugung auf einmal, mindestens … */
  filesSeconds: 120,
  filesMin: 20,
} as const;

/**
 * Handarbeit am Ofen (GDD 5.2): Klick-Kombo „Dezemberfieber von Hand“, Sonderscheine und Goldene Schaufel.
 * Die Ausrüstungsstufen der Belegschaft stehen in src/content/handwork.ts.
 */
export const HANDWORK = {
  /** Kombo: jeder zählende Klick legt einen Stapel auf, höchstens so viele … */
  comboMaxStacks: 10,
  /** … dann gilt dieser Multiplikator auf den ganzen Klick (ab dem zweiten Stapel linear steigend). */
  comboMaxMultiplier: 3,
  /** Im Dezember wirkt der Kombo-Bonus so viel stärker (×3 wird zu ×4) und treibt den Skandal mit. */
  comboDecemberBoost: 1.5,
  /**
   * Stapel bauen sich laufend ab: Wer langsamer als etwa so viele Klicks/s klickt, baut nichts auf (der aktive
   * Bot mit 3 Klicks/s bleibt bei ×1).
   */
  comboDecayPerSecond: 3.5,
  /** So lange ohne Klick, dann verfällt die Kombo ganz. */
  comboResetSeconds: 2,
  /** Gegen Autoklicker: Höchstens ein zählender Klick je so viele Sekunden (10 Klicks/s). */
  comboMinInterval: 0.1,
  /** Sonderschein: erster frühestens nach so vielen Sekunden Spielzeit … */
  goldenFirstSeconds: 150,
  /** … danach je nach Hash alle so viele Sekunden. */
  goldenMinSeconds: 120,
  goldenMaxSeconds: 300,
  /** So lange flattert er durch die Szene. */
  goldenVisibleSeconds: 10,
  /** Wahrscheinlichkeit des Klickrauschs, sonst Sofortabfluss. */
  frenzyChance: 0.5,
  /** Klickrausch: Faktor auf den ganzen Klick für so viele Sekunden. */
  frenzyMultiplier: 7,
  frenzySeconds: 15,
  /** Sofortabfluss: so viele Sekunden der aktuellen Verbrennungsrate (gedeckelt durch die Kasse) … */
  instantSeconds: 60,
  /** … mindestens so viele Sekunden Sollrate (falls noch kaum Kanäle laufen). */
  instantMinRequiredSeconds: 10,
  /** Verdienstkreuz „Goldene Schaufel“: Faktor auf den Schaufel-Anteil der Belegschaft. */
  goldenShovelFactor: 1.25,
} as const;

/** Sondermittel bei leerer Kasse (GDD 2.2). */
export const SPECIAL_FUNDS = {
  /** Beantragbar, sobald die Kasse unter diesen Anteil des Ansatzes fällt. */
  availableBelowShare: 0.02,
  files: 30,
  costGrowth: 1.5,
  /** Bewilligt wird dieser Anteil des Haushaltsansatzes. */
  budgetShare: 0.1,
  scandal: 0.1,
} as const;

/**
 * Weihnachtsfeier (GDD 14, „Weihnachts-Gimmicks“): einmal je Haushaltsjahr im Dezember des Spielkalenders.
 * Kostet einen Anteil am Ansatz (zählt als Mittelabfluss), danach kurzer Glühweinrausch; mit etwas Pech landen
 * Fotos in der Presse.
 */
export const XMAS_PARTY = {
  /** Kosten: Anteil am Haushaltsansatz, mindestens `minCost`. */
  budgetShare: 0.04,
  minCost: 500,
  /** Glühweinrausch: Faktor auf alle Raten für so viele Spielsekunden. */
  boostMultiplier: 1.5,
  boostSeconds: 20,
  /** Wahrscheinlichkeit, dass Fotos in der Presse landen, und Skandal dafür. */
  leakChance: 0.25,
  leakScandal: 0.15,
} as const;

/**
 * Dienstschluss: Offline-Fortschritt (GDD 9). Im Homeoffice läuft alles mit gedrosseltem Tempo:
 * Kalender, Verbrennung und Vorgänge. Zufallsereignisse gibt es keine, am 31.12. ist Schluss.
 */
export const OFFLINE = {
  /** Erst ab dieser Abwesenheit in Sekunden ist Dienstschluss. Kürzere Pausen werden normal nachsimuliert. */
  thresholdSeconds: 60,
  /** Höchstens so viele Sekunden werden angerechnet (8 h, später verlängerbar durch „Vertrauensarbeitszeit“). */
  maxSeconds: 8 * 60 * 60,
  /** Effizienz im Homeoffice: Spielzeit je Sekunde Abwesenheit. */
  efficiency: 0.25,
  /** Größter Simulationsschritt in Sekunden Spielzeit (statt 0,1-s-Ticks). */
  stepSeconds: 1,
  /** Höchster Anteil der Sachbearbeitung, der während des Dienstschlusses nicht erreichbar ist. */
  unreachableShareMax: 0.3,
} as const;

/**
 * Verdienstorden (GDD 10.1): Bonus je Stufe, additiv. Verdienstkreuze am Bande haben stattdessen je einen
 * Sondereffekt (`effect` in src/content/achievements.ts).
 */
export const ORDER_BONUS = {
  /** Jede Ehrennadel: +2 % auf die Vorgänge pro Sekunde. */
  filesPerNadel: 0.02,
  /** Jede Verdienstmedaille: +3 % auf die Verbrennung (alle €-Raten). */
  burnPerMedaille: 0.03,
} as const;

export const MONTHS_PER_YEAR = 12;
export const YEAR_SECONDS = BALANCE.monthSeconds * MONTHS_PER_YEAR;

/**
 * Stellenplan (GDD 14, „Verschiedene Stellen“): Planstellen im Organigramm ab Rang 2. Die Planstellen selbst stehen
 * in src/content/staffing.ts.
 */
export const STAFFING = {
  /** Ab diesem Rang gibt es Planstellen; der Kanal „Bürosachbearbeitung (A6)“ gibt es nur darunter. */
  minRank: 2,
  /**
   * Weiche Bremse des einfachen Dienstes: Ohne Hausmeisterei laufen Öfen und Papierkörbe (Kategorie „Büro &
   * Beschaffung“) um diesen Anteil langsamer, ohne Poststelle entstehen so viel weniger Vorgänge, ohne Botendienst
   * kosten Genehmigungen so viel mehr Vorgänge.
   */
  brake: 0.2,
  /** Ausschreibung (Beamtenstelle): Bewerbungsfrist in Sekunden Spielzeit, bis die Stelle besetzt ist. */
  advertSeconds: BALANCE.monthSeconds,
  /** Tarifbeschäftigte (E-Gruppen): sofort besetzt, aber befristet auf so viele Sekunden Spielzeit. */
  contractSeconds: BALANCE.monthSeconds * 12,
  /** Zeichnungsbefugnis: Jede besetzte Stelle des gehobenen Dienstes senkt die Vorgänge je Genehmigung … */
  signingDiscount: 0.03,
  /** … höchstens um diesen Anteil. */
  signingMax: 0.3,
  /** Alte Spielstände ab Rang 2: So viele gekaufte Bürosachbearbeitungen ergeben eine besetzte Planstelle. */
  unitsPerPost: 4,
} as const;
