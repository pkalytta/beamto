import type { ChannelCategory } from './channels';

/**
 * Organigramm (GDD 8). Ab Rang 2 hängt man Organisationseinheiten (OE) an den eigenen Knoten.
 * Bisher gibt es nur Sachgebiete unter dem eigenen Referat.
 */

export type OrgUnitType = 'sachgebiet';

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
  /** Plätze unter dem eigenen Knoten (Leitungsspanne). */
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

/** Bezeichnung des eigenen Knotens je Rang. */
export const OWN_UNIT = {
  2: { short: 'Z 4', name: 'Referat Z 4 „Grundsatzfragen des Mittelabflusses“' },
} as const;
