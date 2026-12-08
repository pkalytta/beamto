/**
 * Ausgabenkanäle (die „Generatoren“). Rang 1: Referent:in, Titel 526 01 (GDD 4.1).
 * Rang 2: Referatsleitung, Titelgruppe 05 (GDD 4.2). Rang 3: Abteilungsleitung, Kapitel 1234 (GDD 4.2).
 * Rang 4: Vizepräsidium, Behördenhaushalt (docs/ENTWURF-RANG4.md, Variante A).
 * Kanäle eines Rangs bleiben in höheren Rängen verfügbar, außer der Bürosachbearbeitung: Ab Rang 2 ersetzt sie der
 * Stellenplan im Organigramm.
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
  /** Ab diesem Rang verfügbar (Standard: 1). */
  readonly minRank?: number;
  /** Nur bis zu diesem Rang verfügbar (Standard: unbegrenzt). */
  readonly maxRank?: number;
  /**
   * Jeder Kauf kostet zusätzlich diesen Anteil der vorhandenen Vorgänge (Rechenzentrum: Bei der Migration geht
   * ein Teil der Akten verloren und muss nachgefaxt werden).
   */
  readonly filesLossOnPurchase?: number;
  readonly flavor: string;
}

export const CHANNELS = [
  {
    id: 'papierkorb',
    name: 'Papierkorb-Feuer',
    category: 'buero',
    basePrice: 50,
    ratePerUnit: 0.2,
    visibility: 3,
    flavor: 'Der Rauchmelder ist seit 2014 „in Beschaffung“.',
  },
  {
    id: 'kanonenofen',
    name: 'Kanonenofen im Dienstzimmer',
    category: 'buero',
    basePrice: 400,
    ratePerUnit: 1.2,
    visibility: 2,
    flavor: 'Steht neben dem Faxgerät.',
  },
  {
    id: 'sachbearbeitung',
    name: 'Bürosachbearbeitung (A6)',
    category: 'personal',
    basePrice: 900,
    ratePerUnit: 1.5,
    visibility: 1,
    filesPerUnit: 0.05,
    // Ab Rang 2 ersetzt der Stellenplan im Organigramm diesen Kanal (src/content/staffing.ts).
    maxRank: 1,
    flavor: 'Tasse mit Aufschrift „Ich bin nicht zuständig“.',
  },
  {
    id: 'dienstreise',
    name: 'Dienstreise Bonn–Berlin',
    category: 'reisen',
    basePrice: 1_500,
    ratePerUnit: 3,
    visibility: 1,
    flavor: 'Für eine 20-minütige Besprechung. 1. Klasse, mit Übernachtung.',
  },
  {
    id: 'fortbildung',
    name: 'Fortbildung im Tagungshotel',
    category: 'personal',
    basePrice: 6_000,
    ratePerUnit: 9,
    visibility: 2,
    flavor: '„Resilienz im Homeoffice“. Am See. Drei Tage.',
  },
  {
    id: 'gutachten',
    name: 'Gutachten (klein)',
    category: 'beratung',
    basePrice: 25_000,
    ratePerUnit: 30,
    visibility: 1,
    approvalFiles: 50,
    flavor: 'Ergebnis: „Weiterer Untersuchungsbedarf“.',
  },
  {
    id: 'fachtagung',
    name: 'Fachtagung „Verwaltung 2040“',
    category: 'oeffentlichkeit',
    basePrice: 100_000,
    ratePerUnit: 100,
    visibility: 2,
    approvalFiles: 200,
    flavor: 'Catering, Moderation, Graphic Recording. 14 Teilnehmende.',
  },
  {
    id: 'lizenzen',
    name: 'Software-Lizenzen (ungenutzt)',
    category: 'it',
    basePrice: 400_000,
    ratePerUnit: 400,
    visibility: 1,
    approvalFiles: 500,
    flavor: '300 Lizenzen für 12 Mitarbeitende.',
  },
  // --- Rang 2: Referatsleitung -------------------------------------------------
  {
    id: 'moderation',
    name: 'Externe Moderation',
    category: 'beratung',
    basePrice: 3_000,
    ratePerUnit: 6,
    visibility: 2,
    minRank: 2,
    flavor: 'Fragt zum Auftakt, welches Tier man heute wäre.',
  },
  {
    id: 'workshop',
    name: 'Workshop mit Post-its',
    category: 'personal',
    basePrice: 15_000,
    ratePerUnit: 25,
    visibility: 2,
    filesPerUnit: 0.2,
    minRank: 2,
    flavor: 'Ergebnis: drei Pinnwände, ein Foto davon, kein Protokoll.',
  },
  {
    id: 'broschuere',
    name: 'Broschüre (Auflage 50.000)',
    category: 'oeffentlichkeit',
    basePrice: 60_000,
    ratePerUnit: 90,
    visibility: 3,
    minRank: 2,
    flavor: 'Geht direkt vom Drucker ins Altpapier. Hochglanz.',
  },
  {
    id: 'imagefilm',
    name: 'Imagefilm „Wir sind Verwaltung“',
    category: 'oeffentlichkeit',
    basePrice: 250_000,
    ratePerUnit: 330,
    visibility: 3,
    approvalFiles: 150,
    minRank: 2,
    flavor: 'Drohnenflug über den Parkplatz, dazu Klaviermusik.',
  },
  {
    id: 'messestand',
    name: 'Messestand auf der „Behörden-Expo“',
    category: 'oeffentlichkeit',
    basePrice: 1_000_000,
    ratePerUnit: 1_200,
    visibility: 2,
    approvalFiles: 400,
    minRank: 2,
    flavor: 'Mit Glücksrad. Hauptpreis: ein Kugelschreiber.',
  },
  {
    id: 'dienstwagen',
    name: 'Dienstwagen-Pool',
    category: 'reisen',
    basePrice: 4_000_000,
    ratePerUnit: 4_500,
    visibility: 2,
    approvalFiles: 1_000,
    minRank: 2,
    flavor: 'Zwölf Limousinen für die Fahrt zur Kantine.',
  },
  // --- Rang 3: Abteilungsleitung -----------------------------------------------
  {
    id: 'rahmenvertrag',
    name: 'Rahmenvertrag „Alles aus einer Hand“',
    category: 'buero',
    basePrice: 200_000,
    ratePerUnit: 300,
    visibility: 1,
    minRank: 3,
    flavor: 'Abnahmemenge garantiert, Abruf nie. Die Kartons stehen schon im Flur.',
  },
  {
    id: 'jahresempfang',
    name: 'Jahresempfang der Abteilung',
    category: 'oeffentlichkeit',
    basePrice: 900_000,
    ratePerUnit: 1_100,
    visibility: 3,
    minRank: 3,
    flavor: 'Häppchen für 400, Reden für 12. Der Sekt ist aus dem Rahmenvertrag.',
  },
  {
    id: 'leitbild',
    name: 'Strategieprozess „Leitbild 2040“',
    category: 'personal',
    basePrice: 4_000_000,
    ratePerUnit: 4_400,
    visibility: 1,
    filesPerUnit: 1,
    approvalFiles: 300,
    minRank: 3,
    flavor: 'Kick-off-Klausur mit Sitzsäcken. Ergebnis: ein Leitbild-Prozess für das Leitbild.',
  },
  {
    id: 'foerderprogramm',
    name: 'Förderprogramm mit Antragsportal',
    category: 'it',
    basePrice: 16_000_000,
    ratePerUnit: 16_000,
    visibility: 2,
    approvalFiles: 800,
    minRank: 3,
    flavor: 'Portal läuft stabil. Anträge: 0. Die Bewilligungsquote liegt bei 100 %.',
  },
  {
    id: 'modellregion',
    name: 'Pilotprojekt „Modellregion“',
    category: 'reisen',
    basePrice: 60_000_000,
    ratePerUnit: 57_000,
    visibility: 2,
    approvalFiles: 1_500,
    minRank: 3,
    flavor: 'Läuft seit elf Jahren als Pilot. Die Verstetigung wird pilotiert.',
  },
  {
    id: 'interimsquartier',
    name: 'Interimsquartier in Bürocontainern',
    category: 'bau',
    basePrice: 250_000_000,
    ratePerUnit: 225_000,
    visibility: 3,
    approvalFiles: 3_000,
    minRank: 3,
    flavor: 'Für die Dauer der Sanierung. Die Sanierung beginnt nach dem Interim.',
  },
  // --- Rang 4: Vizepräsidium -------------------------------------------------
  {
    id: 'efuhrpark',
    name: 'E-Dienstwagen ohne Ladesäulen',
    category: 'reisen',
    basePrice: 2_000_000,
    ratePerUnit: 1_900,
    visibility: 2,
    minRank: 4,
    flavor: 'Vierzig Elektro-Limousinen, null Ladesäulen. Geladen wird nachts am Dieselaggregat.',
  },
  {
    id: 'kantine',
    name: 'Kantinen-Neubau an beiden Dienstsitzen',
    category: 'bau',
    basePrice: 8_000_000,
    ratePerUnit: 7_400,
    visibility: 3,
    approvalFiles: 400,
    minRank: 4,
    flavor: 'Bonn und Berlin bekommen dieselbe Kantine. Der Speiseplan pendelt mit.',
  },
  {
    id: 'corporate',
    name: 'Corporate-Design-Relaunch (neue Türschilder)',
    category: 'oeffentlichkeit',
    basePrice: 32_000_000,
    ratePerUnit: 29_000,
    visibility: 3,
    approvalFiles: 800,
    minRank: 4,
    flavor:
      'Neues Logo: das alte, um zwei Grad gedreht. Alle Türschilder werden getauscht. Zweimal.',
  },
  {
    id: 'rechenzentrum',
    name: 'Rechenzentrum mit Cloud-Migration (zurück aufs Fax)',
    category: 'it',
    basePrice: 128_000_000,
    ratePerUnit: 112_000,
    visibility: 1,
    approvalFiles: 1_500,
    filesLossOnPurchase: 0.05,
    minRank: 4,
    flavor:
      'Alle Akten in die Cloud migriert, ausgedruckt und zurückgefaxt. Die Cloud steht im Keller.',
  },
  {
    id: 'aussenstelle',
    name: 'Außenstelle in Klein-Pendelitz (strukturschwache Region)',
    category: 'personal',
    basePrice: 512_000_000,
    ratePerUnit: 430_000,
    visibility: 2,
    filesPerUnit: 4,
    approvalFiles: 3_000,
    minRank: 4,
    flavor: 'Drei Stunden Regionalzug, zweimal umsteigen. Strukturförderung durch Dienstreisen.',
  },
  {
    id: 'digitaloffensive',
    name: 'Behördenweite Digitalisierungsoffensive',
    category: 'beratung',
    basePrice: 2_000_000_000,
    ratePerUnit: 1_600_000,
    visibility: 1,
    approvalFiles: 6_000,
    minRank: 4,
    flavor:
      'Zwölf Beratungshäuser, ein Zielbild, null Schnittstellen. Das Diensthandy vibriert durchgehend.',
  },
] as const satisfies readonly ChannelDef[];

/**
 * Sonderwirkung der Digitalisierungsoffensive (Rang 4): Jede Einheit erhöht Tagessätze und Diensthandy-SMS aller
 * Beraterverträge um diesen Anteil. Sie zieht Beratung an.
 */
export const DIGITAL_OFFENSIVE_CONSULTING = 0.1;

export type ChannelId = (typeof CHANNELS)[number]['id'];

export const CHANNEL_BY_ID: Readonly<Record<ChannelId, ChannelDef>> = Object.fromEntries(
  CHANNELS.map((c) => [c.id, c]),
) as Record<ChannelId, ChannelDef>;

export const CHANNEL_IDS: readonly ChannelId[] = CHANNELS.map((c) => c.id);

/** Kanäle, die im angegebenen Rang zur Verfügung stehen. */
export function channelsForRank(rank: number): readonly ChannelId[] {
  return CHANNEL_IDS.filter(
    (id) =>
      (CHANNEL_BY_ID[id].minRank ?? 1) <= rank && rank <= (CHANNEL_BY_ID[id].maxRank ?? Infinity),
  );
}
