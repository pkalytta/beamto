import type { ChannelCategory } from './channels';

/**
 * Organigramm (GDD 8). Ab Rang 2 hängt man Organisationseinheiten (OE) an den eigenen Knoten:
 * Rang 2 Sachgebiete unter dem eigenen Referat, ab Rang 3 Referate (mit je 2 bis 4 Sachgebieten) und
 * befristete Arbeitsgruppen unter der eigenen Abteilung.
 */

export type OrgUnitType = 'sachgebiet' | 'referat' | 'arbeitsgruppe';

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
  /** Jede weitere Zuständigkeit derselben Kategorie (Doppelzuständigkeit). */
  duplicateBonus: 0.5,
  /**
   * Ab Rang 3: Jedes weitere Referat ist größer als das vorige (Parkinson). Seine Sachgebiete kosten und
   * verbrennen je Stufe so viel mehr (Referat Z 4 = Stufe 0, Referat 21 = Stufe 1 …) …
   */
  tierScale: 4,
  /** … und erzeugen je Stufe so viel mehr Vorgänge. */
  tierFilesScale: 1,
  /** Mitzeichnung (GDD 8.3): Vorgänge eines Sachgebiets unter einem besetzten Referat zählen so viel mehr. */
  cosignBonus: 0.5,
} as const;

/** Zuständigkeiten (GDD 8.4) je Kanal-Kategorie mit Beispiel-Bezeichnung. */
export const RESPONSIBILITIES: Readonly<
  Record<ChannelCategory, { label: string; unitName: string }>
> = {
  buero: { label: 'Büro & Beschaffung', unitName: 'Bürobedarf, Brandschutz, Ersatzbeschaffung' },
  reisen: { label: 'Reisen & Doppelsitz', unitName: 'Bonn-Berlin-Angelegenheiten' },
  personal: { label: 'Personal & Organisation', unitName: 'Organisation der Organisation' },
  beratung: { label: 'Beratung & Gutachten', unitName: 'Externe Expertise' },
  it: { label: 'IT & Digitalisierung', unitName: 'Digitale Transformation (Fax)' },
  bau: { label: 'Bau & Liegenschaften', unitName: 'Hochbau, Tiefbau, Umbau, Rückbau' },
  oeffentlichkeit: { label: 'Öffentlichkeitsarbeit', unitName: 'Kommunikation & Narrative' },
};

/** Fantasienamen für die Leitung neuer OEs (keine realen Personen). */
export const ORG_LEADS = [
  'Frau Kleinschmidt-Bärwald',
  'Herr Dr. Federlein-Moos',
  'Frau Oberhuber',
  'Herr Wendeling',
  'Frau Dr. Sauerbier',
  'Herr Mückenhaupt',
  'Frau Ziegenspeck',
  'Herr Brösel',
] as const;

/** Fantasienamen der Referatsleitungen ab Rang 3 (keine realen Personen). */
export const REFERAT_LEADS = [
  'Herr Dr. Aktenbach-Rühl',
  'Frau Wiedervorlage',
  'Herr Dr. Rücklauf',
  'Frau Prof. Dr. Querschnitt-Abel',
] as const;

/** Kürzel der Referate ab Rang 3 nach Stufe (Stufe 0 ist das alte eigene Referat). */
export const REFERAT_CODES = ['Z 4', '21', '22', '23'] as const;

/** Arbeitsgruppen (Titel nach Gründungsreihenfolge im Jahr). */
export const WORKING_GROUP_NAMES = [
  'Synergien',
  'Schnittstellen',
  'Leitbild-Umsetzung',
  'Abstimmung der Abstimmung',
  'Doppelsitz',
  'Agilität',
] as const;

/** Bezeichnung des eigenen Knotens je Rang und sein Leitungsaufwand in €/s. */
export const OWN_UNIT = {
  2: {
    short: 'Z 4',
    name: 'Referat Z 4 „Grundsatzfragen des Mittelabflusses“',
    leadRate: ORG.leadRate,
  },
  3: {
    short: 'Abt. 2',
    name: 'Abteilung 2 „Steuerung und Strategie“',
    leadRate: 400,
  },
} as const;
