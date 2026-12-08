import type { OrgUnitType } from './org';

/**
 * Stellenplan (GDD 14, „Verschiedene Stellen“): Planstellen im Organigramm ab Rang 2. Der eigene Knoten (Referat Z 4,
 * ab Rang 3 die Abteilung) hat den Inneren Dienst und einige Sonderstellen, jedes Sachgebiet und jedes Referat feste
 * Planstellen. Besetzt wird per Ausschreibung (Beamtenstelle, dauert) oder befristet nach Tarif (sofort, läuft ab).
 * Konstanten der Mechanik in `STAFFING` (src/content/balance.ts).
 */

export type Laufbahn = 'einfach' | 'mittel' | 'gehoben' | 'hoeher' | 'b';

export interface LaufbahnDef {
  readonly name: string;
  /** Besoldungsgruppen der Laufbahn. */
  readonly range: string;
  /** Was die Laufbahn im Spiel tut (eine Zeile). */
  readonly role: string;
}

export const LAUFBAHNEN: Readonly<Record<Laufbahn, LaufbahnDef>> = {
  einfach: {
    name: 'Einfacher Dienst',
    range: 'A3–A5',
    role: 'billig, kaum Abfluss, löst die weiche Bremse',
  },
  mittel: {
    name: 'Mittlerer Dienst',
    range: 'A6–A9',
    role: 'Sachbearbeitung: erzeugt Vorgänge',
  },
  gehoben: {
    name: 'Gehobener Dienst',
    range: 'A9–A13',
    role: 'Zeichnungsbefugnis: Genehmigungen kosten weniger Vorgänge',
  },
  hoeher: {
    name: 'Höherer Dienst',
    range: 'A13–A16',
    role: 'Referent:innen: hoher Abfluss pro Kopf',
  },
  b: {
    name: 'B-Besoldung',
    range: 'B1–B11',
    role: 'Leitungs- und Stabsstellen ab Rang 3: sehr hoher Abfluss, keine Befristung',
  },
};

/** Weiche Bremse, die eine Stelle des einfachen Dienstes löst. */
export type Brake = 'hausmeisterei' | 'botendienst' | 'poststelle';

export interface PostDef {
  readonly id: string;
  /** Funktion auf dem Türschild, `:in` wird je Anrede aufgelöst. */
  readonly title: string;
  readonly laufbahn: Laufbahn;
  /** Besoldungsgruppe der Beamtenstelle, z. B. „A6“. */
  readonly grade: string;
  /** Entgeltgruppe bei befristeter Einstellung (null = nur Beamtenstelle). */
  readonly tarif: string | null;
  /** Einstellung in € (Ausschreibung bzw. Arbeitsvertrag), zählt als Mittelabfluss. */
  readonly price: number;
  /** Besoldung in €/s, solange besetzt. */
  readonly rate: number;
  /** Vorgänge/s, solange besetzt. */
  readonly files: number;
  /** Löst eine weiche Bremse (einfacher Dienst). */
  readonly brake?: Brake;
  /** Zeichnungsbefugnis: senkt die Vorgänge je Genehmigung. */
  readonly signing?: boolean;
  readonly flavor: string;
}

export const POSTS = [
  // --- Innerer Dienst am eigenen Knoten (einfacher Dienst) ---------------------
  {
    id: 'hausmeisterei',
    title: 'Hausmeisterei',
    laufbahn: 'einfach',
    grade: 'A4',
    tarif: 'E3',
    price: 2_000,
    rate: 2,
    files: 0,
    brake: 'hausmeisterei',
    flavor: 'Hat den einzigen Schlüssel zum Heizungskeller. Und zum Kanonenofen.',
  },
  {
    id: 'botendienst',
    title: 'Botendienst',
    laufbahn: 'einfach',
    grade: 'A3',
    tarif: 'E2',
    price: 1_500,
    rate: 1.5,
    files: 0,
    brake: 'botendienst',
    flavor: 'Bringt die Umlaufmappe. Irgendwann. Mit Rollwagen.',
  },
  {
    id: 'poststelle',
    title: 'Poststelle',
    laufbahn: 'einfach',
    grade: 'A5',
    tarif: 'E4',
    price: 2_500,
    rate: 2.5,
    files: 0.05,
    brake: 'poststelle',
    flavor: 'Eingangsstempel mit dem Datum von gestern, aus Prinzip.',
  },
  // --- Sonderstellen am eigenen Knoten -----------------------------------------
  {
    id: 'geschaeftszimmer',
    title: 'Geschäftszimmer',
    laufbahn: 'mittel',
    grade: 'A7',
    tarif: 'E6',
    price: 4_000,
    rate: 3,
    files: 0.15,
    flavor: 'Führt den Kalender, in dem Ihre Termine stehen, bevor Sie davon wissen.',
  },
  {
    id: 'grundsatz',
    title: 'Referent:in für Grundsatzfragen',
    laufbahn: 'hoeher',
    grade: 'A13',
    tarif: 'E13',
    price: 40_000,
    rate: 40,
    files: 0.05,
    flavor: 'Schreibt Vermerke, die Vermerke ankündigen.',
  },
  {
    id: 'vorzimmer',
    title: 'Vorzimmer',
    laufbahn: 'mittel',
    grade: 'A9',
    tarif: 'E9',
    price: 8_000,
    rate: 6,
    files: 0.3,
    flavor: 'Termine nur über das Vorzimmer des Vorzimmers.',
  },
  {
    id: 'stabsstelle',
    title: 'Leitung Stabsstelle Strategie',
    laufbahn: 'b',
    grade: 'B3',
    tarif: null,
    price: 3_000_000,
    rate: 3_000,
    files: 0.5,
    flavor: 'Entstanden durch Umbenennung eines Referats. Stellenhebung inklusive.',
  },
  {
    id: 'beauftragte',
    title: 'Beauftragte:r für Beauftragte',
    laufbahn: 'b',
    grade: 'B2',
    tarif: null,
    price: 1_500_000,
    rate: 1_500,
    files: 0.3,
    flavor: 'Koordiniert die Beauftragten für Digitales, Nachhaltigkeit und Koordinierung.',
  },
  // --- Sachgebiete -----------------------------------------------------------
  {
    id: 'sb-a6',
    title: 'Sachbearbeitung',
    laufbahn: 'mittel',
    grade: 'A6',
    tarif: 'E5',
    price: 3_000,
    rate: 3,
    files: 0.15,
    flavor: 'Tasse mit Aufschrift „Ich bin nicht zuständig“.',
  },
  {
    id: 'sb-a8',
    title: 'Sachbearbeitung',
    laufbahn: 'mittel',
    grade: 'A8',
    tarif: 'E8',
    price: 6_000,
    rate: 4,
    files: 0.2,
    flavor: 'Hat die Wiedervorlage erfunden und legt sie täglich wieder vor.',
  },
  {
    id: 'sb-a11',
    title: 'Sachbearbeitung mit Zeichnungsbefugnis',
    laufbahn: 'gehoben',
    grade: 'A11',
    tarif: 'E11',
    price: 15_000,
    rate: 8,
    files: 0.05,
    signing: true,
    flavor: 'Zeichnet „i. A.“, meint aber „i. V.“.',
  },
  // --- Referate (ab Rang 3) ------------------------------------------------------
  {
    id: 'ref-a12',
    title: 'Sachbearbeitung mit Zeichnungsbefugnis',
    laufbahn: 'gehoben',
    grade: 'A12',
    tarif: 'E12',
    price: 20_000,
    rate: 10,
    files: 0.05,
    signing: true,
    flavor: 'Paraphiert schneller, als andere lesen.',
  },
  {
    id: 'ref-a13',
    title: 'Referent:in',
    laufbahn: 'hoeher',
    grade: 'A13',
    tarif: 'E13',
    price: 50_000,
    rate: 50,
    files: 0.05,
    flavor: 'Eigene Konzepte, eigene Kaffeemaschine.',
  },
  {
    id: 'ref-a14',
    title: 'Referent:in',
    laufbahn: 'hoeher',
    grade: 'A14',
    tarif: 'E14',
    price: 80_000,
    rate: 80,
    files: 0.05,
    flavor: 'Hat das Leitbild mitgeschrieben und zitiert es auswendig.',
  },
  // --- Rang 4: Vizepräsidium, Abteilungen, Stabsstellen ---------------------------
  {
    id: 'persreferent',
    title: 'Persönliche:r Referent:in',
    laufbahn: 'hoeher',
    grade: 'A15',
    tarif: 'E15',
    price: 2_000_000,
    rate: 1_600,
    files: 0.2,
    flavor: 'Trägt die Mappe, kennt die Sprechzettel und spricht nie zuerst.',
  },
  {
    id: 'vp-buero',
    title: 'Leitung Büro Vizepräsidium',
    laufbahn: 'b',
    grade: 'B3',
    tarif: null,
    price: 30_000_000,
    rate: 24_000,
    files: 0.5,
    flavor: 'Plant Termine, die andere absagen. Hat einen eigenen Briefkopf.',
  },
  {
    id: 'stab-leitung',
    title: 'Stabsstellenleitung',
    laufbahn: 'b',
    grade: 'B2',
    tarif: null,
    price: 20_000_000,
    rate: 16_000,
    files: 0.3,
    flavor:
      'Untersteht direkt der Leitung, berichtet direkt der Leitung, wird direkt nicht gelesen.',
  },
  {
    id: 'stab-referent',
    title: 'Referent:in im Stab',
    laufbahn: 'hoeher',
    grade: 'A15',
    tarif: 'E15',
    price: 1_500_000,
    rate: 1_200,
    files: 0.1,
    flavor: 'Schreibt Positionspapiere zu Positionspapieren.',
  },
] as const satisfies readonly PostDef[];

export type PostId = (typeof POSTS)[number]['id'];

export const POST_BY_ID: Readonly<Record<PostId, PostDef>> = Object.fromEntries(
  POSTS.map((p) => [p.id, p]),
) as Record<PostId, PostDef>;

export const POST_IDS: readonly PostId[] = POSTS.map((p) => p.id);

/** Planstellen des eigenen Knotens je Rang (Rang 2: Referat Z 4, Rang 3: Abteilung 2, ab Rang 4: Vizepräsidium). */
export const OWN_POSTS: Readonly<Record<2 | 3 | 4, readonly PostId[]>> = {
  2: ['hausmeisterei', 'botendienst', 'poststelle', 'geschaeftszimmer', 'grundsatz'],
  3: ['hausmeisterei', 'botendienst', 'poststelle', 'vorzimmer', 'stabsstelle', 'beauftragte'],
  4: ['hausmeisterei', 'botendienst', 'poststelle', 'vorzimmer', 'persreferent', 'vp-buero'],
};

/**
 * Planstellen je OE-Art. Arbeitsgruppen sind befristet und haben keine eigenen Planstellen. Abteilungen (ab Rang 4)
 * behalten Vorzimmer und Stabsstelle Strategie der alten Abteilungsleitung, Stabsstellen haben eine B-Leitung.
 */
export const UNIT_POSTS: Readonly<Record<OrgUnitType, readonly PostId[]>> = {
  sachgebiet: ['sb-a6', 'sb-a8', 'sb-a11'],
  referat: ['ref-a12', 'ref-a13', 'ref-a14'],
  arbeitsgruppe: [],
  abteilung: ['vorzimmer', 'stabsstelle'],
  stabsstelle: ['stab-leitung', 'stab-referent'],
};
