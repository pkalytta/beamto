/**
 * Ausgabenkanäle (die „Generatoren“). Rang 1: Referent:in, Titel 526 01.
 * Werte laut GDD Abschnitt 4.1.
 */

export type ChannelCategory =
  'buero' | 'reisen' | 'personal' | 'beratung' | 'it' | 'bau' | 'oeffentlichkeit';

/** 1 = niedrig, 2 = mittel, 3 = hoch. Treibt später das Skandal-Meter. */
export type Visibility = 1 | 2 | 3;

export interface ChannelDef {
  readonly id: string;
  readonly name: string;
  readonly category: ChannelCategory;
  /** Preis der ersten Einheit in €. */
  readonly basePrice: number;
  /** Verbrennung je Einheit in €/s. */
  readonly ratePerUnit: number;
  readonly visibility: Visibility;
  /** Einmalige Genehmigung in Vorgängen, bevor der Kanal gekauft werden kann. */
  readonly approvalFiles?: number;
  /** Erzeugte Vorgänge je Einheit und Sekunde. */
  readonly filesPerUnit?: number;
  readonly flavor: string;
}

export const CHANNELS = [
  {
    id: 'papierkorb',
    name: 'Papierkorb-Feuer',
    category: 'buero',
    basePrice: 50,
    ratePerUnit: 2,
    visibility: 3,
    flavor: 'Der Rauchmelder ist seit 2014 „in Beschaffung“.',
  },
  {
    id: 'kanonenofen',
    name: 'Kanonenofen im Dienstzimmer',
    category: 'buero',
    basePrice: 400,
    ratePerUnit: 12,
    visibility: 2,
    flavor: 'Steht neben dem Faxgerät.',
  },
  {
    id: 'sachbearbeitung',
    name: 'Bürosachbearbeitung (A6)',
    category: 'personal',
    basePrice: 900,
    ratePerUnit: 15,
    visibility: 1,
    filesPerUnit: 0.2,
    flavor: 'Tasse mit Aufschrift „Ich bin nicht zuständig“.',
  },
  {
    id: 'dienstreise',
    name: 'Dienstreise Bonn–Berlin',
    category: 'reisen',
    basePrice: 1_500,
    ratePerUnit: 30,
    visibility: 1,
    flavor: 'Für eine 20-minütige Besprechung. 1. Klasse, mit Übernachtung.',
  },
  {
    id: 'fortbildung',
    name: 'Fortbildung im Tagungshotel',
    category: 'personal',
    basePrice: 6_000,
    ratePerUnit: 90,
    visibility: 2,
    flavor: '„Resilienz im Homeoffice“. Am See. Drei Tage.',
  },
  {
    id: 'gutachten',
    name: 'Gutachten (klein)',
    category: 'beratung',
    basePrice: 25_000,
    ratePerUnit: 300,
    visibility: 1,
    approvalFiles: 50,
    flavor: 'Ergebnis: „Weiterer Untersuchungsbedarf“.',
  },
  {
    id: 'fachtagung',
    name: 'Fachtagung „Verwaltung 2040“',
    category: 'oeffentlichkeit',
    basePrice: 100_000,
    ratePerUnit: 1_000,
    visibility: 2,
    approvalFiles: 200,
    flavor: 'Catering, Moderation, Graphic Recording. 14 Teilnehmende.',
  },
  {
    id: 'lizenzen',
    name: 'Software-Lizenzen (ungenutzt)',
    category: 'it',
    basePrice: 400_000,
    ratePerUnit: 4_000,
    visibility: 1,
    approvalFiles: 500,
    flavor: '300 Lizenzen für 12 Mitarbeitende.',
  },
] as const satisfies readonly ChannelDef[];

export type ChannelId = (typeof CHANNELS)[number]['id'];

export const CHANNEL_BY_ID: Readonly<Record<ChannelId, ChannelDef>> = Object.fromEntries(
  CHANNELS.map((c) => [c.id, c]),
) as Record<ChannelId, ChannelDef>;

export const CHANNEL_IDS: readonly ChannelId[] = CHANNELS.map((c) => c.id);
