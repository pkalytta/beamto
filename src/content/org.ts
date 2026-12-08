import type { ChannelCategory } from './channels';

/**
 * Organigramm (GDD 8). Ab Rang 2 hängt man Organisationseinheiten (OE) an den eigenen Knoten:
 * Rang 2 Sachgebiete unter dem eigenen Referat, ab Rang 3 Referate (mit je 2 bis 4 Sachgebieten) und
 * befristete Arbeitsgruppen unter der eigenen Abteilung. Ab Rang 4 hängen unter dem Vizepräsidium Abteilungen (mit
 * je bis zu 4 Referaten, die alte Abteilung 2 eingerechnet), Stabsstellen und Arbeitsgruppen.
 */

export type OrgUnitType = 'sachgebiet' | 'referat' | 'arbeitsgruppe' | 'abteilung' | 'stabsstelle';

export interface OrgUnitTypeDef {
  readonly type: OrgUnitType;
  readonly name: string;
  /** Ab diesem Rang anhängbar. */
  readonly minRank: number;
  /** Preis der ersten OE in €. Jede weitere OE wird teurer (Parkinson). */
  readonly basePrice: number;
  readonly priceGrowth: number;
  /** Grundverbrennung in €/s, wenn besetzt. */
  readonly rate: number;
  /** Vorgänge/s, wenn besetzt. */
  readonly files: number;
  /** Plätze unter dem übergeordneten Knoten (Leitungsspanne): eigener Knoten bzw. Referat. */
  readonly slots: number;
}

export const ORG_UNIT_TYPES: Readonly<Record<OrgUnitType, OrgUnitTypeDef>> = {
  sachgebiet: {
    type: 'sachgebiet',
    name: 'Sachgebiet',
    minRank: 2,
    basePrice: 40_000,
    priceGrowth: 2.5,
    rate: 40,
    files: 0.4,
    slots: 4,
  },
  // Rang 3: Referate unter der eigenen Abteilung. Das alte eigene Referat Z 4 zählt als erstes (GDD 8.6).
  referat: {
    type: 'referat',
    name: 'Referat',
    minRank: 3,
    basePrice: 12_000_000,
    priceGrowth: 3,
    rate: 600,
    files: 1,
    slots: 4,
  },
  // Rang 3: Arbeitsgruppen quer zur Linie, befristet bis zum 31.12. (Abschlussbericht).
  arbeitsgruppe: {
    type: 'arbeitsgruppe',
    name: 'Arbeitsgruppe',
    minRank: 3,
    basePrice: 400_000,
    priceGrowth: 2,
    rate: 500,
    files: 2,
    slots: 3,
  },
  // Rang 4: Abteilungen unter dem Vizepräsidium. Die alte Abteilung 2 zählt als erste (GDD 8.6).
  abteilung: {
    type: 'abteilung',
    name: 'Abteilung',
    minRank: 4,
    basePrice: 400_000_000,
    priceGrowth: 3,
    rate: 6_000,
    files: 2,
    slots: 3,
  },
  // Rang 4: Stabsstellen und Beauftragte direkt unter der Leitung, je mit fester Zuständigkeit.
  stabsstelle: {
    type: 'stabsstelle',
    name: 'Stabsstelle',
    minRank: 4,
    basePrice: 60_000_000,
    priceGrowth: 2.5,
    rate: 5_000,
    files: 1,
    slots: 4,
  },
};

export const ORG = {
  /** Leitungsaufwand des eigenen Knotens in €/s ab Rang 2 (Vorzimmer, Dienstwagen, Jour fixe). */
  leadRate: 20,
  /** Parkinson-Effekt: Jede OE darunter erhöht die Verbrennung des Knotens um diesen Anteil. */
  parkinsonPerUnit: 0.15,
  /** Wiederbesetzung nach der Beförderung: Anteil des Neupreises. */
  restaffShare: 0.5,
  /** „Erbhof“: Jede erhaltene OE gibt dauerhaft diesen Anteil auf alle Raten. */
  heritagePerUnit: 0.01,
  /** Erste Zuständigkeit einer Kategorie: Bonus auf deren Kanäle. */
  responsibilityBonus: 0.25,
  /**
   * Jede weitere Zuständigkeit derselben Kategorie (Doppelzuständigkeit), ab Rang `duplicateBonusFromRank`. Im
   * Vizepräsidium mit Dutzenden OEs wäre ein höherer Satz die dominante Strategie (alles auf eine Kategorie).
   */
  duplicateBonus: 0.1,
  /** Davor (Rang 2 und 3, höchstens 4 bzw. 16 OEs) gilt der alte Satz. */
  duplicateBonusEarly: 0.5,
  duplicateBonusFromRank: 4,
  /**
   * Ab Rang 3: Jedes weitere Referat ist größer als das vorige (Parkinson). Seine Sachgebiete kosten und
   * verbrennen je Stufe so viel mehr (Referat Z 4 = Stufe 0, Referat 21 = Stufe 1 …) …
   */
  tierScale: 4,
  /** … und erzeugen je Stufe so viel mehr Vorgänge. */
  tierFilesScale: 1,
  /** Mitzeichnung (GDD 8.3): Vorgänge eines Sachgebiets unter einem besetzten Referat zählen so viel mehr. */
  cosignBonus: 0.5,
  /**
   * Ab Rang 4: Jede weitere Abteilung ist größer als die vorige. Ihre Referate beginnen so viele Stufen höher
   * (Abteilung 2 = Stufe 0, die nächste Abteilung beginnt bei Stufe 1 …), Referate verbrennen entsprechend mehr.
   */
  abteilungTierStep: 0.5,
} as const;

/** Bonus je weiterer Zuständigkeit derselben Kategorie im Rang (Doppelzuständigkeit). */
export function duplicateBonus(rank: number): number {
  return rank >= ORG.duplicateBonusFromRank ? ORG.duplicateBonus : ORG.duplicateBonusEarly;
}

/** Langnamen-Varianten einer Zuständigkeit für Referate und Sachgebiete (GDD 14, „Lustigere Abteilungsnamen“). */
export interface UnitNamePool {
  readonly referat: readonly string[];
  readonly sachgebiet: readonly string[];
}

/**
 * Zuständigkeiten (GDD 8.4) je Kanal-Kategorie. Je Zuständigkeit mehrere Langnamen, damit doppelte
 * Zuständigkeiten verschieden heißen (Auswahl deterministisch in `src/core/names.ts`). Alle Namen sind erfunden;
 * Ähnlichkeit mit echten Geschäftsverteilungsplänen ist Absicht, mit echten Referaten nicht.
 */
export const RESPONSIBILITIES: Readonly<
  Record<ChannelCategory, { label: string; names: UnitNamePool }>
> = {
  buero: {
    label: 'Büro & Beschaffung',
    names: {
      referat: [
        'Bürobedarf, Brandschutz, Ersatzbeschaffung',
        'Beschaffung der Beschaffung',
        'Verbrauchsmaterial und Verbrauchsmaterialverbrauch',
        'Ausstattung, Ausstattungsplanung, Ausstattungsnachplanung',
        'Möblierung, Ummöblierung, Rückmöblierung',
        'Tacker, Entklammerung und Wiederklammerung',
        'Formularwesen und Formularunwesen',
        'Ordnerrücken-Beschriftung (Grundsatz)',
        'Beschaffung von Beschaffungsanträgen',
        'Kopierer, Kopiererstau, Kopiererstauvermeidungskonzept',
      ],
      sachgebiet: [
        'Kugelschreiberbedarfsermittlung',
        'Heftklammer-Rückgewinnung',
        'Stempelkissen-Nachtränkung',
        'Ersatzteile für Ersatzteile',
        'Papierkorb-Leerungskoordinierung',
        'Bürostuhl-Höhenverstellung (Grundsatz)',
        'Radiergummi-Abriebkontrolle',
        'Locher-Lochabstandsnormierung',
        'Post-it-Haftkraftprüfung',
        'Büroklammer-Inventur (jährlich, händisch)',
        'Tesafilm-Abrollwiderstand',
        'Bleistiftspitzerei',
        'Ablagekorb-Stapelhöhenbegrenzung',
        'Kaffeefilter-Mittelbewirtschaftung',
      ],
    },
  },
  reisen: {
    label: 'Reisen & Doppelsitz',
    names: {
      referat: [
        'Bonn-Berlin-Angelegenheiten',
        'Dienstreisen, Dienstreiseanträge, Dienstreiserückfragen',
        'Pendelverkehr und Pendelverkehrsvermeidung (Pilot)',
        'Trennungsgeld, Umzugskosten, Heimfahrten',
        'Reisekosten und Reisekostenreisen',
        'Dienstreisen ohne erkennbaren Dienst',
        'Fahrtkosten, Flugkosten, Fluchtkosten',
        'Reiserücktrittsrücktritte',
      ],
      sachgebiet: [
        'Bahnkarten-Verwaltung, 1. Klasse',
        'Reisekostenabrechnung, Stufe 1 von 4',
        'Anschlusszugverpassungsbearbeitung',
        'Kilometerpauschalen-Nachberechnung',
        'Hotelkontingente Bonn und zurück',
        'Dienstreisegenehmigungsvorabgenehmigung',
        'Bonusmeilen-Verwahrung (streng vertraulich)',
        'Verspätungsbegründungen der Bahn, Archiv',
        'Koffer-Rückführung Bonn',
        'Hotelfrühstück-Erstattungsfähigkeitsprüfung',
        'Taxiquittungen, unleserlich',
        'Dienstreisen zur Dienstreiseplanung',
      ],
    },
  },
  personal: {
    label: 'Personal & Organisation',
    names: {
      referat: [
        'Organisation der Organisation',
        'Personal, Personalplanung, Personalplanungsplanung',
        'Stellenplan und Stellenplanfortschreibung',
        'Geschäftsverteilung und Geschäftsverteilungsplanänderung',
        'Zuständigkeiten für Zuständigkeiten',
        'Personalentwicklung und Personalabwicklung',
        'Arbeitszeit, Gleitzeit, Mittagspausenauslegung',
        'Wiederbesetzungssperre und Sperrenwiederbesetzung',
      ],
      sachgebiet: [
        'Türschilder und Türschildwechsel',
        'Stellenausschreibung (intern, extern, egal)',
        'Beurteilungsrichtlinien-Auslegung',
        'Urlaubsplanung und Urlaubsplanungsurlaub',
        'Mitbestimmung der Mitbestimmung',
        'Organigramm-Pflege',
        'Geburtstagskartenumlauf',
        'Abschiedsgeschenke (Sammelkasse)',
        'Zeiterfassung der Zeiterfassung',
        'Krankmeldungen, montags',
        'Dienstjubiläen und Jubiläumsdienste',
        'Topfpflanzenzuständigkeit',
      ],
    },
  },
  beratung: {
    label: 'Beratung & Gutachten',
    names: {
      referat: [
        'Externe Expertise',
        'Gutachten, Gegengutachten, Obergutachten',
        'Beratung zur Beratungsbedarfsermittlung',
        'Externe Expertise, interne Ratlosigkeit',
        'Vergabevermerke, nachträglich',
        'Studien, Machbarkeitsstudien, Unmachbarkeitsstudien',
        'Strategische Folienverwaltung',
        'Empfehlungsumsetzungsverhinderung',
      ],
      sachgebiet: [
        'Foliensatzauswertung',
        'Anschlussberatung',
        'Gutachtenablage (ungelesen)',
        'Rahmenvertragsabrufe',
        'Zielbildfortschreibung',
        'Handlungsempfehlungsempfang',
        'Buzzword-Übersetzung',
        'Executive Summary der Executive Summary',
        'Quick Wins, langfristig',
        'Beraterparkplätze',
        'Synergiehebung (manuell)',
        'Tagessatz-Kopfrechnen',
      ],
    },
  },
  it: {
    label: 'IT & Digitalisierung',
    names: {
      referat: [
        'Digitale Transformation (Fax)',
        'IT-Verfahren, Altverfahren, Uraltverfahren',
        'Digitalisierung analoger Digitalisierungsvorhaben',
        'Lizenzen und Lizenzverlängerungslizenzen',
        'Elektronische Akte (Papierfassung)',
        'Neuland-Erschließung',
        'Digitalisierung, Redigitalisierung, Ausdruck',
        'Künstliche Intelligenz (Arbeitstitel)',
      ],
      sachgebiet: [
        'Faxanbindung',
        'Druckertreiber-Grundsatzangelegenheiten',
        'Passwortrücksetzung mit Formblatt',
        'Datenträgervernichtung und -wiederbeschaffung',
        'Schnittstellen zu Schnittstellen',
        'Cloud (lokal)',
        'Bildschirmschoner-Richtlinien',
        'Kabelsalat-Entflechtung',
        'Faxgerät-Notfallreserve',
        'Excel-Makro-Archäologie',
        'WLAN-Passwort-Weitergabe (mündlich)',
        'Updates, später',
        'Diskettenlaufwerkspflege',
      ],
    },
  },
  bau: {
    label: 'Bau & Liegenschaften',
    names: {
      referat: [
        'Hochbau, Tiefbau, Umbau, Rückbau',
        'Liegenschaften und Liegenlassenschaften',
        'Bauunterhaltung, Bauverzögerung, Bauabnahmeverschiebung',
        'Interimsunterbringung (dauerhaft)',
        'Brandschutz, Brandschutzbegehung, Brandschutznachbesserung',
        'Baustellen ohne Bau',
        'Barrierefreiheit (Treppe folgt)',
        'Grundsteinlegungen und Grundsteinwiederfindung',
      ],
      sachgebiet: [
        'Bauzeitenplanfortschreibung',
        'Gerüstvorhaltung',
        'Fensterputzintervalle',
        'Schlüsselverwaltung und Schlüsselverlust',
        'Raumbedarf und Raumbedarfsbedarf',
        'Containerstellplätze',
        'Aufzugsstillstandsverwaltung',
        'Absperrband-Vorratshaltung',
        'Pförtnerloge-Nachrüstung',
        'Kaltwasserhahn-Warmlaufzeiten',
        'Fahrradständer-Bedarfsanalyse',
        'Richtfest-Wiederholung',
      ],
    },
  },
  oeffentlichkeit: {
    label: 'Öffentlichkeitsarbeit',
    names: {
      referat: [
        'Kommunikation & Narrative',
        'Presse, Pressespiegel, Pressespiegelspiegel',
        'Bürgernähe aus der Distanz',
        'Kampagnen, Kampagnenevaluation, Folgekampagnen',
        'Leitbild, Leitbildprozess, Leitbildprozessleitbild',
        'Transparenz (nicht öffentlich)',
        'Krisenkommunikation und Kommunikationskrisen',
        'Logos, Logovarianten, Logo-Relaunch',
      ],
      sachgebiet: [
        'Dementis',
        'Broschürenverteilung (Altpapier)',
        'Soziale Medien (Fax)',
        'Hochglanzerstellung',
        'Imagepflege nach Bedarf',
        'Pressemitteilungen über Pressemitteilungen',
        'Kugelschreiber mit Behördenlogo',
        'Pressefotos mit Spaten',
        'Bürgerdialog (einseitig)',
        'Hashtag-Genehmigung',
        'Tag der offenen Tür (geschlossen)',
        'Jutebeutel-Distribution',
      ],
    },
  },
};

/** Langnamen für OEs ohne Zuständigkeit. */
export const GENERAL_NAMES: UnitNamePool = {
  referat: [
    'Grundsatzfragen der Grundsätzlichkeit',
    'Allgemeine Angelegenheiten und besondere Allgemeinheiten',
    'Fristen, Fristverlängerung und Fristversäumnis',
    'Querschnittsaufgaben ohne Längsschnitt',
    'Koordinierung und Koordinierungskoordinierung',
    'Sonstiges, Übriges und Restliches',
    'Angelegenheiten, die sonst niemand will',
    'Vorläufigkeit und Endgültigkeitsvorbehalt',
    'Rückfragen zu Rückfragen',
    'Nichtzuständigkeit (zentral)',
    'Weitere Veranlassung',
  ],
  sachgebiet: [
    'Vorgangsbegleitende Vorgangsbegleitung',
    'Wiedervorlagen',
    'Mitzeichnungsrunden',
    'Umlaufverfahren',
    'Ablage, Zwischenablage, Endablage',
    'Eingangsstempel',
    'Zuständigkeitsklärung',
    'Allgemeines (Rest)',
    'Kenntnisnahme und Weiterleitung',
    'Eilt-Stempel (nicht eilig)',
    'Unterschriftenmappen-Logistik',
    'Durchschläge',
    'Aktenvermerke über Aktenvermerke',
    'Vorgänge ohne Vorgang',
    'Stellungnahmen zur Stellungnahme',
    'Erledigt-Vermerke (unerledigt)',
  ],
};

/**
 * Fantasienamen der Referatsleitungen ab Rang 3 (keine realen Personen). Die Leitungen aller übrigen OEs
 * würfelt der Namensgenerator (`unitLeadName` in src/core/names.ts).
 */
export const REFERAT_LEADS = [
  'Herr Dr. Aktenbach-Rühl',
  'Frau Wiedervorlage',
  'Herr Dr. Rücklauf',
  'Frau Prof. Dr. Querschnitt-Abel',
] as const;

/** Kürzel der Referate ab Rang 3 nach Stufe (Stufe 0 ist das alte eigene Referat). */
export const REFERAT_CODES = ['Z 4', '21', '22', '23'] as const;

/**
 * Ab Rang 4: Abteilungen in der Reihenfolge, in der sie entstehen. Die erste ist die alte Abteilung 2 aus Rang 3,
 * ihre Referate behalten die Kürzel aus `REFERAT_CODES`.
 */
export const ABTEILUNGEN = [
  {
    code: 'Abt. 2',
    long: 'Mittelabfluss, Mittelrückfluss und Mittelverbleib',
    lead: 'Herr Ministerialdirigent Bernd Nachrück',
    referate: REFERAT_CODES,
  },
  {
    code: 'Abt. 1',
    long: 'Zentralabteilung: Verwaltung der Verwaltung und Zentralisierung der Zentrale',
    lead: 'Herr Ministerialdirigent Dr. Gerold Zentralkamp',
    referate: ['11', '12', '13', '14'],
  },
  {
    code: 'Abt. 3',
    long: 'Grundsatz, Strategie und Strategiegrundsätze (Querschnitt)',
    lead: 'Frau Ministerialdirigentin Dr. Sieglinde Ressortkreis',
    referate: ['31', '32', '33', '34'],
  },
] as const;

/**
 * Ab Rang 4: Stabsstellen und Beauftragte in der Reihenfolge, in der sie eingerichtet werden. Jede hat eine feste
 * Zuständigkeit, die wie ein zuständiges Sachgebiet wirkt (behördenweit, Doppelzuständigkeit inklusive).
 */
export const STABSSTELLEN = [
  {
    code: 'Stab Z',
    long: 'Stabsstelle „Zukunft“ (Gegenwart in Vorbereitung)',
    responsibility: 'beratung',
  },
  {
    code: 'BfD',
    long: 'Beauftragte:r für Digitales und digitale Beauftragung (Faxanschluss)',
    responsibility: 'it',
  },
  {
    code: 'BfN',
    long: 'Beauftragte:r für Nachhaltigkeit, nachhaltig befristet',
    responsibility: 'bau',
  },
  {
    code: 'BfB',
    long: 'Beauftragte:r für Beauftragte (Koordinierung der Koordinierung)',
    responsibility: 'personal',
  },
] as const satisfies readonly { code: string; long: string; responsibility: ChannelCategory }[];

/**
 * Arbeitsgruppen: Kurzname fürs Kürzel („AG Synergien“) und Langname. Die Reihenfolge der ersten sechs bleibt,
 * damit Kürzel aus älteren Spielständen ihren Langnamen finden.
 */
export const WORKING_GROUP_NAMES = [
  { name: 'Synergien', long: 'Arbeitsgruppe zur Hebung von Synergien' },
  { name: 'Schnittstellen', long: 'Arbeitsgruppe Schnittstellen zwischen Schnittstellen' },
  { name: 'Leitbild-Umsetzung', long: 'Arbeitsgruppe Umsetzung des Leitbilds zur Umsetzung' },
  { name: 'Abstimmung der Abstimmung', long: 'Unterarbeitsgruppe Abstimmung (Abstimmung offen)' },
  { name: 'Doppelsitz', long: 'Arbeitsgruppe Doppelsitz Bonn-Berlin-Bonn' },
  { name: 'Agilität', long: 'Arbeitsgruppe Agilität (tagt quartalsweise)' },
  { name: 'Koordinierung', long: 'AG Arbeitsgruppenkoordinierung' },
  { name: 'Lenkung', long: 'Interministerielle Lenkungsgruppe Lenkung' },
  {
    name: 'Entbürokratisierung',
    long: 'Arbeitsgruppe Entbürokratisierung (Formblatt E-1 bis E-14)',
  },
  { name: 'Zukunft', long: 'Arbeitsgruppe Zukunft, nächste Sitzung vertagt' },
  { name: 'Bürgernähe', long: 'Arbeitsgruppe Bürgernähe (nichtöffentlich)' },
  { name: 'Prozessoptimierung', long: 'Arbeitsgruppe Optimierung des Optimierungsprozesses' },
  { name: 'Papierlos', long: 'Arbeitsgruppe papierloses Büro (Tischvorlage, 80 Seiten)' },
  { name: 'Kaffeekasse', long: 'Arbeitsgruppe Kaffeekasse und Teeküchenordnung' },
  { name: 'Evaluation', long: 'Arbeitsgruppe Evaluation der Evaluation' },
  { name: 'Erfahrungswissen', long: 'Arbeitsgruppe Lehren aus den Lehren (nicht gezogen)' },
  { name: 'Meetingkultur', long: 'Arbeitsgruppe weniger Meetings (tagt täglich)' },
  { name: 'Fehlerkultur', long: 'Arbeitsgruppe Fehlerkultur (Protokoll verloren)' },
  { name: 'Homeoffice', long: 'Arbeitsgruppe Homeoffice (Präsenzpflicht)' },
  {
    name: 'Nachhaltigkeit',
    long: 'Arbeitsgruppe Nachhaltigkeit (Handreichung, 300 Seiten, farbig)',
  },
  { name: 'Innovation', long: 'Arbeitsgruppe Innovation, wie bisher' },
  { name: 'Weihnachtsfeier', long: 'Arbeitsgruppe Weihnachtsfeier, Unterarbeitsgruppe Wichteln' },
  { name: 'Parkplatz', long: 'Arbeitsgruppe Parkplatzvergabe nach Besoldungsgruppe' },
  { name: 'Kommunikation', long: 'Arbeitsgruppe interne Kommunikation (nicht informiert)' },
] as const;

/**
 * Langnamen der festen Räume in der Szene (Türschild beim Antippen oder Heranzoomen), je Raumart.
 * Räume der Organisationseinheiten tragen den Langnamen ihrer OE (src/scene/doorNames.ts).
 */
export const ROOM_TITLES: Readonly<Record<string, string>> = {
  dienstzimmer: 'Grundsatzfragen des Mittelabflusses',
  heizraum: 'Thermische Mittelverwertung',
  buero: 'Vorgangserzeugung und Vorgangsverwahrung',
  reisestelle: 'Reisestelle, Bonn-Berlin-Pendelangelegenheiten',
  seminarraum: 'Fortbildung zur Fortbildungsplanung',
  registratur: 'Registratur: Gutachten, Gegengutachten, Obergutachten',
  konferenzsaal: 'Konferenzsaal: Tagungen über Tagungen',
  serverraum: 'Lizenzen und Lizenzverwaltungslizenzen',
  moderationsraum: 'Kartenabfrage und Kartenablage',
  workshopraum: 'Ergebnissicherung ohne Ergebnis',
  broschuerenlager: 'Broschüren, Faltblätter, Altpapier (vorsortiert)',
  filmstudio: 'Imagepflege in Bewegtbild',
  messegelaende: 'Präsenz zeigen, Präsenz zählen',
  parkplatz: 'Fahrbereitschaft: Dienstwagen und Begleitfahrzeuge',
  teekueche: 'Koordinierungsstelle Heißgetränke (Kaffeekasse nicht zuständig)',
  kartonlager: 'Zentrallager Rahmenvertrag: Kartonage, Vorhaltung, Nachbestellung',
  foyer: 'Repräsentation, Häppchen und Stehtischlogistik',
  strategieraum: 'Leitbild 2040 und Leitbildfortschreibung',
  antragsportal: 'Servicestelle Antragsportal (Papieranträge bitte nebenan)',
  modellraum: 'Modellregion, Modellprojekte, Modellmodelle',
  containerdorf: 'Interimsquartier (vorübergehend seit 2009)',
  abteilungsleitung: 'Mittelabfluss, Mittelrückfluss und Mittelverbleib',
  vorzimmer: 'Terminvergabe, Terminverschiebung, Terminabsage',
  agraum: 'Abstimmungen über Abstimmungen',
  kantine: 'Verpflegung, Doppelverpflegung und Speiseplanpendelverkehr',
  ladeplatz: 'Fahrbereitschaft Elektromobilität (Ladesäulen in Planung)',
  markenbuero: 'Markenführung, Markenumführung und Türschildlogistik',
  rechenzentrum: 'Cloud-Betrieb (Keller) und Faxrückführung',
  pendlerbus: 'Pendelverkehr Klein-Pendelitz, Abfahrt nach Bedarf',
  digitallabor: 'Digitalisierung der Digitalisierungsoffensive',
  vizepraesidium: 'Haushaltsvollzug, Haushaltsvollzugsvollzug und Bonn-Berlin-Fragen',
  stabsflur: 'Stabsstellen, Beauftragte und Beauftragtenbeauftragte',
};

/** Bezeichnung des eigenen Knotens je Rang und sein Leitungsaufwand in €/s. */
export const OWN_UNIT = {
  2: {
    short: 'Z 4',
    name: 'Referat Z 4 „Grundsatzfragen des Mittelabflusses“',
    leadRate: ORG.leadRate,
  },
  3: {
    short: 'Abt. 2',
    name: 'Abteilung 2 – Mittelabfluss, Mittelrückfluss und Mittelverbleib',
    leadRate: 400,
  },
  4: {
    short: 'VP',
    name: 'Vizepräsidium – Haushaltsvollzug, Haushaltsvollzugsvollzug und Bonn-Berlin-Fragen',
    leadRate: 6_000,
  },
} as const;

/**
 * Langnamen der Sachbearbeitungs-Büros (Z 5, Z 6 …), damit nicht jedes Büro gleich heißt. Auswahl nach
 * Raumnummer und Spielstand (src/scene/nameTexts.ts).
 */
export const OFFICE_TITLES = [
  'Vorgangserzeugung und Vorgangsverwahrung',
  'Eingang, Ausgang, Zwischengang',
  'Wiedervorlage und Wiederwiedervorlage',
  'Aktenbildung und Aktenverdichtung',
  'Sachbearbeitung (allgemein), Sachbearbeitung (besonders)',
  'Bearbeitung unbearbeiteter Bearbeitungen',
  'Vorgänge in Vorbereitung',
  'Mitzeichnung, Gegenzeichnung, Abzeichnung',
  'Laufmappen-Logistik',
  'Posteingang (geöffnet), Postausgang (geschlossen)',
  'Fristennotierung und Fristennotierungsfristen',
  'Akten ohne Aktenzeichen',
  'Vermerke zu Vermerken',
  'Stempelwesen, Abteilung Eingangsstempel',
  'Ablage A bis K',
  'Ablage L bis Z (vorläufig unbesetzt)',
] as const;

/** Langnamen der Heizräume (HR 1, HR 2 …), Auswahl wie bei den Büros. */
export const BOILER_TITLES = [
  'Thermische Mittelverwertung',
  'Wärmeerzeugung aus Haushaltsmitteln',
  'Brennstoffbeschaffung (Papier)',
  'Ofenaufsicht und Ofenaufsichtsaufsicht',
  'Ascheverwaltung und Ascheablage',
  'Heizkostenabrechnung, rückwirkend',
  'Rauchgasvermerke',
  'Thermische Aktenvernichtung, Abteilung Wärme',
  'Kaminzug-Koordinierung',
  'Glutnachweis (dreifach)',
  'Feuerstättenschau ohne Befund',
  'Brandlastmanagement',
] as const;
