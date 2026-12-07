/**
 * Beratung (GDD 14, „Beratungsfirmen und Berater:innen einstellen“; GDD 4.2): erfundene Beratungshäuser im
 * „Rahmenvertrag Beratungsleistungen“. Ein Beratervertrag verbrennt einen Tagessatz pro Sekunde, liefert am
 * Laufzeitende ein Ergebnis und verlängert sich danach von selbst („Anschlussberatung zur Umsetzung der
 * Beratungsergebnisse“), solange niemand fristgerecht kündigt. Jeder Vertrag füllt den Speicher des Diensthandys;
 * ist er voll, folgt die Berateraffäre.
 *
 * Alle Firmen, Produkte und Personen sind erfunden (GDD 1.2). Namen, die an echte Beratungs- oder
 * Prüfungsgesellschaften erinnern, werden bewusst nicht verwendet. Die Logik steht in src/core/consulting.ts
 * (Ablauf, Aktionen) und src/core/consultingState.ts (Zustand, Raten).
 */
import type { NetworkNodeId } from './network';

/** Balancing-Konstanten der Beratung. Das Meter (Diensthandy-Speicher) ist ein Anteil von 0 bis 1. */
export const CONSULTING = {
  /** Ab diesem Rang gibt es den Rahmenvertrag (mit dem Starterangebot). */
  minRank: 2,
  /** Ab diesem Rang steht der volle Katalog offen. */
  fullRank: 3,
  /** Gewicht für den Skandal: Beratung fällt kaum auf (Sichtbarkeit „niedrig“ wiegt 0,2). */
  visibilityWeight: 0.05,
  /** Kündigungsfrist vor Laufzeitende: Danach verlängert sich der Vertrag in jedem Fall. */
  noticeSeconds: 30,
  /** Freihändige Vergabe: Anteil der Vorgänge einer Ausschreibung … */
  directFilesShare: 0.25,
  /** … dafür zusätzlicher Sprung im Diensthandy-Speicher und schnellere SMS. */
  directRisk: 0.08,
  directRiskRate: 1.5,
  /** Jede Verlängerung erhöht die SMS je Sekunde um diesen Anteil der Ausgangsrate. */
  riskGrowthPerGeneration: 0.35,
  /** Natürliches Abklingen des Speichers je Sekunde (alte SMS werden automatisch archiviert). */
  decayPerSecond: 0.0008,
  /** Stufen der Anzeige: ab hier „Speicher fast voll“, ab hier „Speicher kritisch“. */
  levelThresholds: [0.4, 0.75] as const,
  /** Berateraffäre bei 100 %: Skandal-Sprung (1 = sofort Untersuchungsausschuss). */
  affairScandal: 1,
  /** Danach steht der Speicher hier (das neue Diensthandy). */
  afterAffair: 0.2,
  /** Nach einer Affäre vergibt das Haus eine Weile keine Beratungsleistungen. */
  affairCooldownSeconds: 240,
  /** Gegenmaßnahmen werden mit jeder Nutzung im selben Haushaltsjahr teurer. */
  costGrowth: 1.5,
  /** „Diensthandy zurücksetzen“: Vorgänge (IT-Ticket), Speicher −…, fällt aber auf (Skandal +…). */
  resetFiles: 10,
  resetEffect: 0.4,
  resetScandal: 0.05,
  /** „Vergabevermerk nachträglich anlegen“: Anteil der Vorgänge der laufenden Verträge, mindestens … */
  backdateShare: 0.5,
  backdateMinFiles: 40,
  backdateEffect: 0.25,
  /** Netzwerk: Mit diesen Kontakten füllt sich der Speicher langsamer (Absprachen auf dem Green). */
  networkRisk: { golfclub: 0.8 } as Readonly<Partial<Record<NetworkNodeId, number>>>,
} as const;

/** Ergebnis am Ende jeder Laufzeit. Werte mit `share` wachsen mit der Verlängerung wie der Tagessatz. */
export type ConsultingDeliverable =
  /** Foliensatz: alle Raten × Faktor für eine Weile („Umsetzungsschwung“). */
  | { readonly kind: 'boost'; readonly factor: number; readonly seconds: number }
  /** Testat: Skandal −…, Diensthandy-Speicher −… („Gutachten bestätigt Wirtschaftlichkeit“). */
  | { readonly kind: 'testat'; readonly scandal: number; readonly meter: number }
  /** Prozesslandkarte: Vorgänge im Wert von Honorar × share (je Vorgang `eurosPerFile`). */
  | { readonly kind: 'files'; readonly share: number }
  /** Schlussrechnung mit Nebenkosten: einmaliger Abfluss von Honorar × share. */
  | { readonly kind: 'invoice'; readonly share: number };

export interface ConsultingFirmDef {
  readonly id: string;
  /** Erfundenes Beratungshaus. */
  readonly name: string;
  /** Kurzname für Schilder in der Szene und schmale Listen. */
  readonly short: string;
  readonly tagline: string;
  /** Ansprechperson im Rahmenvertrag (erfunden, wie das Haus). */
  readonly contact: string;
  /** Die Leistung im Rahmenvertrag. */
  readonly product: string;
  /** Was am Ende jeder Laufzeit übergeben wird. */
  readonly result: string;
  readonly deliverable: ConsultingDeliverable;
  /** Ab diesem Rang beauftragbar. */
  readonly minRank: number;
  /** Honorar bei Beauftragung in € (zählt als Mittelabfluss). */
  readonly fee: number;
  /** Vorgänge für den Vergabevermerk (Ausschreibung). */
  readonly files: number;
  /** Tagessatz in €/s (vor Zuständigkeit, Netzwerk und globalen Faktoren). */
  readonly rate: number;
  /** Laufzeit in Sekunden Spielzeit. */
  readonly seconds: number;
  /** Jede Verlängerung erhöht den Tagessatz um diesen Anteil der Ausgangsrate. */
  readonly rateGrowth: number;
  /** Diensthandy-Speicher: Sprung bei Beauftragung, Zuwachs je Sekunde, Sprung je Verlängerung. */
  readonly riskCommission: number;
  readonly riskPerSecond: number;
  readonly riskRenewal: number;
  /**
   * Folgeauftrag-Wahrscheinlichkeit: So oft verlängert sich der Vertrag trotz Kündigung
   * („Anschlussauftrag bereits mündlich zugesagt“).
   */
  readonly stickiness: number;
}

export const CONSULTING_FIRMS = [
  {
    id: 'folie',
    name: 'Dr. Folie & Partner',
    short: 'FOLIE',
    tagline: 'Wir visualisieren, was Sie schon wissen. In 16:9.',
    contact: 'Dr. Ferdinand Folie, Gründer und Foliengeber',
    product: 'Moderierter Strategieworkshop',
    result: 'Foliensatz, 312 Seiten, davon 40 Agenda',
    deliverable: { kind: 'boost', factor: 1.1, seconds: 30 },
    minRank: 2,
    fee: 150_000,
    files: 250,
    rate: 250,
    seconds: 120,
    rateGrowth: 0.3,
    riskCommission: 0.04,
    riskPerSecond: 0.0002,
    riskRenewal: 0.03,
    stickiness: 0.1,
  },
  {
    id: 'mckonsult',
    name: 'McKonsult & Partner',
    short: 'MCK',
    tagline: 'Strategie. Transformation. Anschlussauftrag.',
    contact: 'Senior Partnerin Dr. Clarissa Zielbild',
    product: 'Strategische Neuausrichtung „Zielbild 2040“',
    result: 'Zielbild in drei Varianten, alle mit Pfeil nach oben rechts',
    deliverable: { kind: 'boost', factor: 1.15, seconds: 45 },
    minRank: 3,
    fee: 25_000_000,
    files: 1_500,
    rate: 40_000,
    seconds: 180,
    rateGrowth: 0.4,
    riskCommission: 0.1,
    riskPerSecond: 0.0006,
    riskRenewal: 0.05,
    stickiness: 0.3,
  },
  {
    id: 'synergon',
    name: 'Synergon Strategy Group',
    short: 'SYNERGON',
    tagline: 'Wir heben Synergien. Wohin, steht im Anschlussangebot.',
    contact: 'Principal Jannik Schnittmenge',
    product: 'Synergie-Hebung mit Prozesslandkarte',
    result: 'Prozesslandkarte im Format A0, mit Schnittstellen zu sich selbst',
    deliverable: { kind: 'files', share: 0.3 },
    minRank: 3,
    fee: 15_000_000,
    files: 1_000,
    rate: 22_000,
    seconds: 150,
    rateGrowth: 0.25,
    riskCommission: 0.06,
    riskPerSecond: 0.0004,
    riskRenewal: 0.04,
    stickiness: 0.15,
  },
  {
    id: 'kostenkreativ',
    name: 'Kosten-Kreativ KG',
    short: 'KOKREA',
    tagline: 'Sparen ist eine Haltung. Unsere kostet extra.',
    contact: 'Geschäftsführer Rüdiger Nebenkost',
    product: 'Kostensenkungsprogramm (Phase 1 von 7)',
    result: 'Einsparvorschlag samt Schlussrechnung mit Kreativpauschale',
    deliverable: { kind: 'invoice', share: 0.5 },
    minRank: 3,
    fee: 6_000_000,
    files: 400,
    rate: 15_000,
    seconds: 120,
    rateGrowth: 0.5,
    riskCommission: 0.08,
    riskPerSecond: 0.0007,
    riskRenewal: 0.06,
    stickiness: 0.25,
  },
  {
    id: 'pruef',
    name: 'Prüf & Plausibel Wirtschaftsprüfung',
    short: 'P&P',
    tagline: 'Wir bestätigen, was Sie uns vorlegen. Unabhängig.',
    contact: 'Wirtschaftsprüferin Dr. Ingeborg Testat',
    product: 'Wirtschaftlichkeitsprüfung mit Testat',
    result: 'Testat „Wirtschaftlichkeit bestätigt“, auf Büttenpapier',
    deliverable: { kind: 'testat', scandal: 0.15, meter: 0.1 },
    minRank: 3,
    fee: 20_000_000,
    files: 1_200,
    rate: 20_000,
    seconds: 150,
    rateGrowth: 0.2,
    riskCommission: 0.02,
    riskPerSecond: 0.0001,
    riskRenewal: 0.02,
    stickiness: 0.05,
  },
] as const satisfies readonly ConsultingFirmDef[];

export type ConsultingFirmId = (typeof CONSULTING_FIRMS)[number]['id'];

export const CONSULTING_FIRM_IDS: readonly ConsultingFirmId[] = CONSULTING_FIRMS.map((f) => f.id);

export const CONSULTING_FIRM_BY_ID: Readonly<Record<ConsultingFirmId, ConsultingFirmDef>> =
  Object.fromEntries(CONSULTING_FIRMS.map((f) => [f.id, f])) as unknown as Record<
    ConsultingFirmId,
    ConsultingFirmDef
  >;

/** Vergabeart bei der Beauftragung. */
export type AwardMode = 'ausschreibung' | 'freihaendig';

/** Stufen des Diensthandy-Speichers (Anzeige). */
export const CONSULTING_LEVELS = [
  'Speicher frei',
  'Speicher fast voll',
  'Speicher kritisch',
] as const;
