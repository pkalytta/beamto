/**
 * Projekte (GDD 4.3 und 4.3a): IT-Projekte ab Rang 1, Bau-Großprojekte ab Rang 2.
 *
 * Beide nutzen dasselbe Gerüst (beauftragen, Phasen mit Rate, verzögern), IT-Projekte haben das Phasenmodell
 * „V-Modell XXL“ mit ewigem Pilotbetrieb, Anbieterwahl, Altsystemen und IT-Vorfällen. Alle Projekte, Firmen und
 * Produkte sind erfunden (GDD 1.2). Die Logik steht in src/core/projects.ts, hier nur Daten und Konstanten.
 */
import type { Visibility } from './channels';

export type ProjectType = 'it' | 'bau';

export interface ProjectDef {
  readonly id: string;
  readonly type: ProjectType;
  readonly name: string;
  /** Kurzname für Schilder in der Szene und schmale Listen. */
  readonly short: string;
  readonly flavor: string;
  /** Ab diesem Rang beauftragbar. Höhere Ränge sind schon als Daten da, aber gesperrt. */
  readonly minRank: number;
  /** Beauftragung in € (zählt als Mittelabfluss). */
  readonly cost: number;
  /** Beauftragung in Vorgängen (Vergabeakte). */
  readonly files: number;
  /** Grundrate in €/s (IT: Phase mit Anteil 1; Bau: erster Bauabschnitt). */
  readonly rate: number;
  /** IT: Faktor auf alle Phasendauern. Bau: Bauzeit in Sekunden Spielzeit ohne Verzögerung. */
  readonly tempo: number;
}

/** Phasen eines IT-Projekts („V-Modell XXL“). Nach dem Pilotbetrieb kommt der Go-Live. */
export interface ItPhaseDef {
  readonly id: 'bedarf' | 'lastenheft' | 'ausschreibung' | 'entwicklung' | 'pilot';
  readonly name: string;
  readonly short: string;
  /** Grunddauer in Sekunden Spielzeit (mal `tempo` des Projekts, ab Entwicklung mal Anbieter). */
  readonly seconds: number;
  /** Anteil der Grundrate des Projekts in dieser Phase. */
  readonly rateShare: number;
}

export const IT_PHASES: readonly ItPhaseDef[] = [
  { id: 'bedarf', name: 'Bedarfsanalyse', short: 'Bedarf', seconds: 45, rateShare: 0.3 },
  { id: 'lastenheft', name: 'Lastenheft', short: 'Lastenheft', seconds: 60, rateShare: 0.5 },
  { id: 'ausschreibung', name: 'Ausschreibung', short: 'Vergabe', seconds: 45, rateShare: 0.4 },
  { id: 'entwicklung', name: 'Entwicklung', short: 'Entwicklung', seconds: 120, rateShare: 1 },
  { id: 'pilot', name: 'Pilotbetrieb', short: 'Pilot', seconds: 90, rateShare: 1.2 },
];

/** Index der Phasen, auf die es ankommt. */
export const PHASE_AUSSCHREIBUNG = 2;
export const PHASE_ENTWICKLUNG = 3;
export const PHASE_PILOT = 4;

export interface VendorDef {
  readonly id: string;
  readonly name: string;
  readonly tagline: string;
  readonly pros: readonly string[];
  readonly cons: readonly string[];
  /** Faktor auf die Projektrate ab der Entwicklung. */
  readonly rate: number;
  /** Faktor auf die Dauer von Entwicklung und Pilot-Countdown. */
  readonly tempo: number;
  /** Faktor auf die Wartungskosten als Altsystem. */
  readonly legacy: number;
  /** Faktor auf die Wahrscheinlichkeit von IT-Vorfällen. */
  readonly incidents: number;
  /** Faktor auf die Vorgänge eines Change Requests. */
  readonly changeRequestFiles: number;
  /** Sichtbarkeit des Projekts ab dem Zuschlag (treibt den Skandal). */
  readonly visibility: Visibility;
  /** Kann pleitegehen (Projekt stirbt sofort als Altsystem ohne Support). */
  readonly insolvency: boolean;
  /** Hausintern: keine Ausschreibung nötig, dafür Warteschlange vor der Entwicklung. */
  readonly inhouse: boolean;
}

/** Anbieter bei der Ausschreibung (GDD 4.3a). Alle Firmen sind erfunden. */
export const VENDORS = [
  {
    id: 'lizenzhaus',
    name: 'Lizenzhaus AG',
    tagline: 'Enterprise-Lösungen mit Lizenzmodell pro Mausklick',
    pros: ['hohe Rate ab der Entwicklung', 'sehr teure Wartung als Altsystem'],
    cons: ['schnell fertig (kurzer Pilot)', 'teure Change Requests', 'gut sichtbar'],
    rate: 1.5,
    tempo: 0.6,
    legacy: 3,
    incidents: 1,
    changeRequestFiles: 1.5,
    visibility: 3,
    insolvency: false,
    inhouse: false,
  },
  {
    id: 'agile',
    name: 'Agile Bürokratie GmbH',
    tagline: 'Zweiwöchige Sprints, vierteljährliche Lenkungskreise',
    pros: ['billige Change Requests („Sprints“)'],
    cons: ['häufige IT-Vorfälle („move fast“)'],
    rate: 1,
    tempo: 1,
    legacy: 1,
    incidents: 2,
    changeRequestFiles: 0.5,
    visibility: 2,
    insolvency: false,
    inhouse: false,
  },
  {
    id: 'grossrechner',
    name: 'Großrechner & Söhne KG',
    tagline: 'COBOL seit 1974. Läuft. Fragen Sie nicht, wie.',
    pros: ['Entwicklung und Pilot dauern ewig', 'kaum IT-Vorfälle'],
    cons: ['niedrige Rate („Großrechner ist abgeschrieben“)', 'billige Wartung'],
    rate: 0.7,
    tempo: 2,
    legacy: 0.5,
    incidents: 0.25,
    changeRequestFiles: 1,
    visibility: 2,
    insolvency: false,
    inhouse: false,
  },
  {
    id: 'behoerdly',
    name: 'Behördly (Start-up)',
    tagline: 'Disruptive GovTech, Seed-Runde läuft (seit 2021)',
    pros: ['bekommt ohne Entscheidung den Zuschlag nach Aktenlage'],
    cons: ['billig (niedrige Rate)', 'kann insolvent gehen: Altsystem ohne Support'],
    rate: 0.6,
    tempo: 0.8,
    legacy: 1,
    incidents: 1,
    changeRequestFiles: 1,
    visibility: 2,
    insolvency: true,
    inhouse: false,
  },
  {
    id: 'itdb',
    name: 'IT-Dienstleister des Bundes (inhouse)',
    tagline: 'Ihr Ticket wurde erfasst. Aktuelle Wartezeit: 14 Monate.',
    pros: ['keine Ausschreibung nötig', 'kaum sichtbar'],
    cons: ['Warteschlange vor der Entwicklung'],
    rate: 1,
    tempo: 1,
    legacy: 1,
    incidents: 1,
    changeRequestFiles: 1,
    visibility: 1,
    insolvency: false,
    inhouse: true,
  },
] as const satisfies readonly VendorDef[];

export type VendorId = (typeof VENDORS)[number]['id'];
export const VENDOR_IDS: readonly VendorId[] = VENDORS.map((v) => v.id);
export const VENDOR_BY_ID: Readonly<Record<VendorId, VendorDef>> = Object.fromEntries(
  VENDORS.map((v) => [v.id, v]),
) as unknown as Record<VendorId, VendorDef>;

/** Verzögerungen eines Bauprojekts (GDD 4.3). */
export interface DelayDef {
  readonly id: 'planaenderung' | 'nachtrag' | 'brandschutz';
  readonly name: string;
  readonly flavor: string;
  /** Vorgänge (wachsen mit jeder Verzögerung des Projekts). */
  readonly files: number;
  /** Zusätzlich € als Anteil an den Baukosten (zählt als Abfluss). */
  readonly costShare: number;
  /** Rückschritt im Baufortschritt (1 = zurück auf null). */
  readonly setback: number;
  /** Zuschlag auf die Rate des Projekts (additiv). */
  readonly rate: number;
  readonly scandal: number;
}

export const DELAYS: readonly DelayDef[] = [
  {
    id: 'planaenderung',
    name: 'Planänderung',
    flavor: 'Der Bauherr wünscht die Fenster nun doch auf der anderen Seite.',
    files: 30,
    costShare: 0,
    setback: 0.25,
    rate: 0.1,
    scandal: 0.02,
  },
  {
    id: 'nachtrag',
    name: 'Nachtragsangebot',
    flavor: 'Die Baufirma hat „unvorhersehbaren Baugrund“ gefunden. Schon wieder.',
    files: 15,
    costShare: 0.1,
    setback: 0.4,
    rate: 0.15,
    scandal: 0.04,
  },
  {
    id: 'brandschutz',
    name: 'Brandschutzgutachten',
    flavor: 'Die Entrauchungsanlage entraucht nach oben. Alles zurück auf Anfang.',
    files: 120,
    costShare: 0,
    setback: 1,
    rate: 0.25,
    scandal: 0.08,
  },
];

export type DelayId = DelayDef['id'];

/** Projektkatalog. Rang 4+ ist schon als Daten da, aber gesperrt („Stellenplan noch nicht genehmigt“). */
export const PROJECTS = [
  // --- IT, Rang 1 -------------------------------------------------------------
  {
    id: 'passwort',
    type: 'it',
    name: 'Passwortrichtlinie 2.0',
    short: 'PW 2.0',
    flavor: '32 Zeichen, monatlich zu ändern, auf Post-it am Monitor.',
    minRank: 1,
    cost: 2_500,
    files: 20,
    rate: 3,
    tempo: 1,
  },
  {
    id: 'excel',
    type: 'it',
    name: 'Tabellen-Makro „Haushalt_final_FINAL2.xlsm“',
    short: 'FINAL2',
    flavor: 'Läuft nur auf einem Rechner, mit deaktivierten Sicherheitswarnungen.',
    minRank: 1,
    cost: 15_000,
    files: 60,
    rate: 12,
    tempo: 1,
  },
  {
    id: 'drucker',
    type: 'it',
    name: 'Druckertreiber-Rollout',
    short: 'DRUCK',
    flavor: '412 Drucker, 9 Modelle, 1 Treiber, der bei keinem funktioniert.',
    minRank: 1,
    cost: 60_000,
    files: 150,
    rate: 40,
    tempo: 1.2,
  },
  // --- IT, Rang 2 -------------------------------------------------------------
  {
    id: 'opendata',
    type: 'it',
    name: 'Open-Data-Portal',
    short: 'OPEN DATA',
    flavor: 'Drei Datensätze, davon zwei Kantinenpläne. Als PDF.',
    minRank: 2,
    cost: 200_000,
    files: 300,
    rate: 150,
    tempo: 1.5,
  },
  {
    id: 'videokonferenz',
    type: 'it',
    name: 'Videokonferenz-Lösung Nr. 7',
    short: 'VIKO 7',
    flavor: '„Hören Sie mich?“ – Nein. Aber die Lizenz läuft bis 2034.',
    minRank: 2,
    cost: 800_000,
    files: 600,
    rate: 500,
    tempo: 1.5,
  },
  {
    id: 'intranet',
    type: 'it',
    name: 'Intranet-Relaunch auf „TeilPunkt“',
    short: 'INTRANET',
    flavor: 'Neue Startseite, alte Links. Die Suche findet nur die Kantinenpläne.',
    minRank: 2,
    cost: 3_000_000,
    files: 1_200,
    rate: 1_800,
    tempo: 2,
  },
  // --- IT, Rang 3+ (gesperrt) -------------------------------------------------
  {
    id: 'aktex',
    type: 'it',
    name: 'Fachverfahren „AKTE-X“',
    short: 'AKTE-X',
    flavor: 'Seit 2009 kurz vor dem Go-Live. Die Wahrheit ist irgendwo im Lastenheft.',
    minRank: 3,
    cost: 20_000_000,
    files: 3_000,
    rate: 9_000,
    tempo: 2.5,
  },
  {
    id: 'eakte',
    type: 'it',
    name: 'E-Akte Bund',
    short: 'E-AKTE',
    flavor: 'Jede elektronische Akte wird zur Sicherheit ausgedruckt und abgeheftet.',
    minRank: 3,
    cost: 40_000_000,
    files: 4_000,
    rate: 16_000,
    tempo: 2.5,
  },
  {
    id: 'buergerportal',
    type: 'it',
    name: 'BürgerPortal Plus+ (Beta)',
    short: 'PORTAL+',
    flavor: 'Erzeugt ein PDF zum Ausdrucken, Unterschreiben und Faxen.',
    minRank: 4,
    cost: 120_000_000,
    files: 8_000,
    rate: 45_000,
    tempo: 3,
  },
  {
    id: 'amtine',
    type: 'it',
    name: 'KI-Assistent „Amtine“',
    short: 'AMTINE',
    flavor: 'Antwortet auf jede Frage mit „Dafür bin ich nicht zuständig“. Sehr zuverlässig.',
    minRank: 4,
    cost: 250_000_000,
    files: 12_000,
    rate: 90_000,
    tempo: 3,
  },
  {
    id: 'cloud',
    type: 'it',
    name: 'Cloud-Migration (danach zurück aufs Fax)',
    short: 'CLOUD',
    flavor: 'Die Cloud steht im Keller. Das Fax daneben ist das Backup.',
    minRank: 5,
    cost: 800_000_000,
    files: 20_000,
    rate: 300_000,
    tempo: 3,
  },
  {
    id: 'rechenzentrum',
    type: 'it',
    name: 'Rechenzentrums-Konsolidierung (aus 3 mach 5)',
    short: 'RZ 5',
    flavor: 'Konsolidiert wird, indem man zwei neue Rechenzentren für die Übergangszeit baut.',
    minRank: 5,
    cost: 2_000_000_000,
    files: 30_000,
    rate: 700_000,
    tempo: 3.5,
  },
  {
    id: 'tablets',
    type: 'it',
    name: 'Digitalisierungsoffensive (Tablets ohne WLAN)',
    short: 'TABLETS',
    flavor: '40.000 Tablets, Netzanbindung folgt im nächsten Haushalt.',
    minRank: 6,
    cost: 6_000_000_000,
    files: 50_000,
    rate: 2_000_000,
    tempo: 4,
  },
  // --- Bau, Rang 2 ------------------------------------------------------------
  {
    id: 'fahrrad',
    type: 'bau',
    name: 'Fahrradunterstand mit Gründach',
    short: 'RADDACH',
    flavor: 'Planfeststellungsverfahren mit Umweltverträglichkeitsprüfung für acht Stellplätze.',
    minRank: 2,
    cost: 250_000,
    files: 400,
    rate: 200,
    tempo: 480,
  },
  {
    id: 'tiefbahnhof',
    type: 'bau',
    name: 'Tiefbahnhof Neustadt 21+ (Bauabschnitt Fahrkartenautomat)',
    short: 'NEUSTADT 21+',
    flavor: 'Der Automat kommt 14 Meter unter die Erde. Der Bahnsteig vielleicht später.',
    minRank: 2,
    cost: 1_200_000,
    files: 800,
    rate: 900,
    tempo: 720,
  },
  {
    id: 'flughafen',
    type: 'bau',
    name: 'Hauptstadtflughafen Berlin-Brandenbau (Terminal-WC Ost)',
    short: 'BRANDENBAU',
    flavor: 'Die Spülung ist an die Entrauchungsanlage angeschlossen. Eröffnung: demnächst.',
    minRank: 2,
    cost: 5_000_000,
    files: 1_500,
    rate: 3_000,
    tempo: 960,
  },
  // --- Bau, Rang 3+ (gesperrt) ------------------------------------------------
  {
    id: 'philharmonie',
    type: 'bau',
    name: 'Rheinphilharmonie Bonn (Kopie, nur teurer)',
    short: 'PHILHARMONIE',
    flavor: 'Akustik weltklasse, Zufahrt nur per Fähre.',
    minRank: 3,
    cost: 30_000_000,
    files: 4_000,
    rate: 15_000,
    tempo: 1_200,
  },
  {
    id: 'kuppel',
    type: 'bau',
    name: 'Behördenneubau mit Kuppel',
    short: 'KUPPEL',
    flavor: 'Die Kuppel ist begehbar. Der Rest des Gebäudes nicht.',
    minRank: 5,
    cost: 900_000_000,
    files: 25_000,
    rate: 400_000,
    tempo: 1_800,
  },
  {
    id: 'flughafen-komplett',
    type: 'bau',
    name: 'Hauptstadtflughafen Berlin-Brandenbau (komplett)',
    short: 'BRANDENBAU+',
    flavor: 'Jetzt auch mit Landebahn. Vielleicht.',
    minRank: 6,
    cost: 8_000_000_000,
    files: 60_000,
    rate: 3_000_000,
    tempo: 2_400,
  },
] as const satisfies readonly ProjectDef[];

export type ProjectId = (typeof PROJECTS)[number]['id'];
export const PROJECT_IDS: readonly ProjectId[] = PROJECTS.map((p) => p.id);
export const PROJECT_BY_ID: Readonly<Record<ProjectId, ProjectDef>> = Object.fromEntries(
  PROJECTS.map((p) => [p.id, p]),
) as unknown as Record<ProjectId, ProjectDef>;

/** Kleinster Rang, ab dem es überhaupt Projekte einer Art gibt. */
export const MIN_RANK: Readonly<Record<ProjectType, number>> = {
  it: Math.min(...PROJECTS.filter((p) => p.type === 'it').map((p) => p.minRank)),
  bau: Math.min(...PROJECTS.filter((p) => p.type === 'bau').map((p) => p.minRank)),
};

/** Balancing der Projekte (BALANCING.md, Abschnitt 11). */
export const PROJECT_BALANCE = {
  /** Jede erneute Beauftragung desselben Projekts („Nachfolgeprojekt“) kostet so viel mehr. */
  repeatCostGrowth: 1.5,
  /** Change Request: Vorgänge, wachsen mit jedem weiteren Change Request desselben Projekts. */
  changeRequestFiles: 15,
  changeRequestGrowth: 1.3,
  /** Jeder Change Request erhöht die Rate des Projekts um diesen Anteil (additiv). */
  changeRequestRate: 0.2,
  changeRequestScandal: 0.03,
  /** Go-Live-Feier: einmaliger Abfluss als Anteil der Beauftragungskosten. */
  goLiveShare: 0.25,
  /** Wartung des Altsystems als Anteil der Grundrate (mal Anbieter). */
  legacyShare: 0.15,
  /**
   * Die Wartung steigt mit jedem Haushaltsjahr im Keller um diesen Anteil (Zinseszins): Wartungsverträge werden
   * nachverhandelt, und wer die alte Programmiersprache noch kann, geht bald in Pension.
   */
  legacyGrowth: 0.3,
  /** Projektabbruch: Skandal (das Projekt wird trotzdem Altsystem). */
  abortScandal: 0.05,
  /** Ohne Zuschlag vergibt die Vergabestelle so lange nach Ende der Ausschreibung nach Aktenlage. */
  vendorDeadlineSeconds: 60,
  /** Zuschlag nach Aktenlage: das wirtschaftlichste (billigste) Angebot. */
  defaultVendor: 'behoerdly' as VendorId,
  /** Inhouse: Warteschlange vor der Entwicklung in Sekunden und Rate darin (Anteil der Grundrate). */
  inhouseQueueSeconds: 90,
  inhouseQueueRate: 0.2,
  /** Behördly: Insolvenz je Sekunde in Entwicklung und Pilotbetrieb. */
  insolvencyChancePerSecond: 1 / 360,
  /** Altsystem ohne Support: Notfall-Dienstleister kostet mehr, und es fällt öfter aus. */
  orphanMaintenance: 1.5,
  orphanIncidents: 2,
  /** Sichtbarkeit: IT-Projekt vor dem Zuschlag, Altsystem (im Keller), Baustelle. */
  visibility: { it: 2, legacy: 1, bau: 3 } as Readonly<Record<'it' | 'legacy' | 'bau', Visibility>>,
  /** Bau: Bauabschnitte; jeder erreichte Abschnitt erhöht die Rate um `sectionRate`. */
  sections: 4,
  sectionRate: 0.25,
  /** Bau: Verzögerungen werden je Projekt teurer (Vorgänge). */
  delayGrowth: 1.25,
  /** Einweihungsfeier: einmaliger Abfluss als Anteil der Baukosten. */
  inaugurationShare: 0.3,
} as const;

/** IT-Vorfälle (GDD 4.3a): wie Effizienz-Unfälle, aber für Projekte und Altsysteme. */
export const IT_INCIDENTS = {
  /** Wahrscheinlichkeit je Sekunde bei Gewicht 1 (ein laufendes IT-Projekt). */
  chancePerSecond: 1 / 300,
  /** Gewicht eines Altsystems (mal Anbieter, ohne Support mal `orphanIncidents`). */
  legacyWeight: 0.5,
  /** Mehr Gewicht zählt nicht (sonst brennt der Keller im Minutentakt). */
  maxWeight: 6,
  cooldownSeconds: 60,
  /** Anteil der Rate, der statt verbrannt eingespart wird. */
  savingsShare: 0.5,
  /** Ticket wird nach SLA von selbst geschlossen. */
  autoFixSeconds: 180,
  /** Beheben mit Vorgängen … */
  fixFiles: 20,
  /** … oder mit Geld: so viele Sekunden der Rate des betroffenen Systems, mindestens … */
  fixEuroSeconds: 90,
  fixEuroMin: 500,
} as const;

/** Texte der IT-Vorfälle. `fix` ist der Knopf für die Behebung mit Vorgängen. */
export const IT_INCIDENT_TEXTS: readonly { text: string; fix: string }[] = [
  {
    text: 'Zertifikat abgelaufen (seit 2019). Der Browser warnt, alle klicken auf „Trotzdem fortfahren“.',
    fix: 'Zertifikat selbst signieren',
  },
  {
    text: 'Server im Keller überflutet. Das Backup lag auf dem Server daneben.',
    fix: 'Eimerkette anordnen',
  },
  {
    text: 'Verschlüsselungstrojaner über Faxanhang. Niemand weiß, wie das technisch ging.',
    fix: 'Fax vom Netz nehmen',
  },
  {
    text: 'Admin im Urlaub, Passwort auf dem Post-it unleserlich.',
    fix: 'Post-it forensisch untersuchen',
  },
  {
    text: 'Pflicht-Update für den Amtsbrowser „Netz-Erkunder 6“. Er startet nicht mehr, auch nicht zum Deinstallieren.',
    fix: 'Kompatibilitätsmodus erzwingen',
  },
  {
    text: 'Ticket #4711 (offen seit 2016) eskaliert. Es wurde versehentlich gelöst.',
    fix: 'Ticket wieder öffnen',
  },
  {
    text: 'Jemand hat den Stecker gezogen, um das Handy zu laden. Das System läuft jetzt stromsparend.',
    fix: 'Stecker zurück, Handy ins Fax',
  },
  {
    text: 'Das System läuft fehlerfrei und spart Papier. Ein Skandal.',
    fix: 'Druckdialog reaktivieren',
  },
];
