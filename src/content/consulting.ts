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
  /**
   * Preislisten nach Rang: Ab `fromRank` kosten Honorar und Tagessatz aller Häuser das `factor`-fache der Werte
   * in `CONSULTING_FIRMS` (seltene Häuser ausgenommen). Die Rang-3-Häuser sind dort schon in Rang-3-Preisen
   * angegeben; im Vizepräsidium rechnen die Häuser mit der Hausleitung ab.
   */
  priceTiers: [{ fromRank: 4, factor: 10, label: 'Preisliste Hausleitung' }] as const,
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
  /**
   * Seltenes Haus (Easter Egg „Komet“, GDD 14): steht nur gelegentlich im Portal (`KOMET`), liefert, geht nach
   * einer Laufzeit von selbst, schickt keine SMS, übersteht Berateraffären und erscheint nie in negativen
   * Schlagzeilen.
   */
  readonly rare?: boolean;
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
  {
    id: 'komet',
    name: 'Komet',
    short: 'KOMET',
    tagline: 'Komet – wir schlagen ein.',
    contact: 'Martin Wippe, Projektleitung',
    product: 'Umsetzung mit Abnahme (ja, wirklich)',
    result: 'Laufendes Fachverfahren, getestet, dokumentiert und übergeben',
    deliverable: { kind: 'files', share: 0.6 },
    minRank: 2,
    fee: 120_000,
    files: 150,
    rate: 300,
    seconds: 150,
    rateGrowth: 0,
    riskCommission: 0,
    riskPerSecond: 0,
    riskRenewal: 0,
    stickiness: 0,
    rare: true,
  },
] as const satisfies readonly ConsultingFirmDef[];

/** Preisstufe im Rang (`null` = Grundpreise aus `CONSULTING_FIRMS`). */
export function consultingPriceTier(rank: number): (typeof CONSULTING.priceTiers)[number] | null {
  let tier: (typeof CONSULTING.priceTiers)[number] | null = null;
  for (const t of CONSULTING.priceTiers) if (rank >= t.fromRank) tier = t;
  return tier;
}

/** Faktor auf Honorar und Tagessatz eines Hauses im Rang. Seltene Häuser (Komet) bleiben bei ihren Preisen. */
export function consultingPriceScale(rank: number, firm: ConsultingFirmDef): number {
  if (firm.rare) return 1;
  return consultingPriceTier(rank)?.factor ?? 1;
}

export type ConsultingFirmId = (typeof CONSULTING_FIRMS)[number]['id'];

export const CONSULTING_FIRM_IDS: readonly ConsultingFirmId[] = CONSULTING_FIRMS.map((f) => f.id);

export const CONSULTING_FIRM_BY_ID: Readonly<Record<ConsultingFirmId, ConsultingFirmDef>> =
  Object.fromEntries(CONSULTING_FIRMS.map((f) => [f.id, f])) as unknown as Record<
    ConsultingFirmId,
    ConsultingFirmDef
  >;

/**
 * Easter Egg „Komet“ (GDD 14): Das kleine Haus steht nur in manchen Quartalen im Portal. Ob es im Haus ist,
 * folgt aus einem Hash von Namens-Seed, Haushaltsjahr und Quartal (src/core/consulting.ts, `kometInTown`);
 * der Spiel-Zufall bleibt unberührt.
 */
export const KOMET = {
  id: 'komet',
  /** Je Quartal steht Komet mit dieser Wahrscheinlichkeit im Portal (1 von `quarterOdds`). */
  quarterOdds: 4,
} as const;

export interface KometMember {
  readonly id: string;
  readonly form: 'frau' | 'herr';
  readonly first: string;
  readonly last: string;
  /** Rolle bei Komet (Namensschild). */
  readonly role: string;
  /** Erkennungsspruch: kommt beim ersten Antippen und öfter in Sprechblasen. */
  readonly signature: string;
  /** Weitere Sprüche (Namensschild und Flurfunk), je höchstens zwei Zeilen zu 28 Zeichen. */
  readonly sayings: readonly string[];
}

/** Das Team von Komet im Glaskasten (erfundene Namen). Nie in negativen Rollen. */
export const KOMET_TEAM: readonly KometMember[] = [
  {
    id: 'wippe',
    form: 'herr',
    first: 'Martin',
    last: 'Wippe',
    role: 'Projektleitung Komet',
    signature: 'Wir liefern. Das ist alles.',
    sayings: [
      'Abnahme ist am Freitag.',
      'Der Plan hält. Ich auch.',
      'Kein Folgeauftrag nötig.',
      'Fertig ist besser als perfekt.',
    ],
  },
  {
    id: 'anti-kanow',
    form: 'herr',
    first: 'Waldo',
    last: 'Anti-Kanow',
    role: 'Architektur Komet',
    signature: 'Ich bin sicher nicht vom KGB.',
    sayings: [
      'Die Schnittstelle ist sauber.',
      'Ich habe nur kurz geprüft.',
      'Alle Logs sind lesbar.',
      'Verschlüsselt? Natürlich.',
    ],
  },
  {
    id: 'davids',
    form: 'herr',
    first: 'Peter',
    last: 'Davids',
    role: 'Entwicklung Komet',
    signature: 'Tests sind grün. Alle.',
    sayings: [
      'Doku ist schon im Wiki.',
      'Läuft auch auf dem alten PC.',
      'Ich habe den Fehler gefunden.',
      'Kaffee? Gern, danke!',
    ],
  },
  {
    id: 'stueber',
    form: 'herr',
    first: 'Mario',
    last: 'Stüber',
    role: 'Betrieb Komet',
    signature: 'Backup läuft. Wirklich.',
    sayings: [
      'Der Server schnurrt.',
      'Das Update ging durch.',
      'Ich räume noch kurz auf.',
      'Passwort steht nicht am Monitor.',
    ],
  },
  {
    id: 'fromm',
    form: 'herr',
    first: 'Klaus',
    last: 'Fromm',
    role: 'Qualitätssicherung Komet',
    signature: 'Abgenommen. Ohne Mängel.',
    sayings: [
      'Ich habe nachgezählt.',
      'Die Rechnung stimmt.',
      'Danke für die gute Zusammenarbeit!',
      'Wir sind dann mal weg.',
    ],
  },
];

/** „Martin Wippe“ */
export function kometName(m: KometMember): string {
  return `${m.first} ${m.last}`;
}

/** Vergabeart bei der Beauftragung. */
export type AwardMode = 'ausschreibung' | 'freihaendig';

/** Stufen des Diensthandy-Speichers (Anzeige). */
export const CONSULTING_LEVELS = [
  'Speicher frei',
  'Speicher fast voll',
  'Speicher kritisch',
] as const;
