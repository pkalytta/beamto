/**
 * Affären und Sondervorhaben (GDD 14, „Skandal-Mechaniken“): fünf erfundene Analogien zu Fällen, die jede:r aus
 * der Zeitung kennt. Wiedererkennbar, aber erfunden (GDD 1.2): keine echten Personen, Parteien, Firmen,
 * Ministerien, Orte, Gerichte oder Schiffsnamen, keine Zitate realer Personen, keine Staatssymbole.
 *
 *  1. Infrastrukturabgabe: Betreiberverträge vor dem Urteil unterschreiben (oder abwarten).
 *  2. Schutzausrüstung per Direktvergabe: Angebot eines gut vernetzten Vermittlers, nur im Krisenjahr.
 *  3. Dividendenkarussell: Erstattungsanträge für nie gezahlte Steuern, prüfen oder bürgernah auszahlen.
 *  4. Schützenpanzer „Igel“: ausgeliefert, nicht einsatzbereit, endlose Nachrüstung.
 *  5. Segelschulschiff „Albatros“: Sanierung mit Kostenansatz ×20 und Werftinsolvenz.
 *
 * Die Logik steht in src/core/affairs.ts, der Zustand in src/core/affairsState.ts. Alle Beträge sind Anteile am
 * Haushaltsansatz (mit Mindestbeträgen), damit die Vorhaben in jedem Rang spürbar bleiben. Neue Zufallsentscheidungen
 * laufen über einen Hash aus Namens-Seed und Schlüssel, nie über `state.rng`.
 */
import { YEAR_SECONDS } from './balance';

export type AffairId = 'maut' | 'masken' | 'dividenden' | 'panzer' | 'schiff';

export const AFFAIR_IDS: readonly AffairId[] = ['maut', 'masken', 'dividenden', 'panzer', 'schiff'];

/** Kurzbezeichnung je Affäre (Personalakte, Orden, Dienstanweisung). */
export const AFFAIR_NAMES: Readonly<Record<AffairId, string>> = {
  maut: 'Infrastrukturabgabe',
  masken: 'Schutzausrüstung per Direktvergabe',
  dividenden: 'Dividendenkarussell',
  panzer: 'Schützenpanzer „Igel“',
  schiff: 'Segelschulschiff „Albatros“',
};

/** 1. Infrastrukturabgabe (Bau-/Großvorhaben ab Rang 3). */
export const MAUT = {
  minRank: 3,
  /** Planung und Gesetzgebung: Anteil am Ansatz (mindestens …), zählt als Abfluss. */
  planShare: 0.04,
  planMin: 20_000_000,
  planFiles: 2_500,
  /** So lange verhandelt das Gericht über die Klage (Spielsekunden). */
  courtSeconds: 300,
  /** Betreiberverträge vor dem Urteil: Anteil am Ansatz, Vorgänge, Skandal. */
  signShare: 0.12,
  signFiles: 800,
  signScandal: 0.05,
  /** Wahrscheinlichkeit, dass das Gericht die Abgabe kippt (Hash, nicht `state.rng`). */
  failChance: 0.5,
  /** Gekippt nach Unterschrift: Entschädigung der Betreiber (Anteil am Ansatz), Skandal bis zum U-Ausschuss. */
  compensationShare: 0.25,
  failScandal: 1,
  /** Bestätigt nach Unterschrift: Einführung (Anteil am Ansatz). */
  launchShare: 0.15,
  /** Bestätigt, aber erst nach dem Urteil unterschrieben: nur noch der Vertrag (weniger Abfluss). */
  lateShare: 0.08,
  /** Gekippt ohne Unterschrift: kleiner Skandal für die Planungskosten. */
  luckyScandal: 0.05,
} as const;

/** 2. Schutzausrüstung per Direktvergabe (Lobby-Angebot nur im Krisenjahr, ab Rang 2). */
export const MASKEN = {
  minRank: 2,
  /** Ab dem soundsovielten Haushaltsjahr kann ein Jahr Krisenjahr sein. */
  fromYearIndex: 4,
  /** Anteil der Krisenjahre (Hash aus Namens-Seed und Jahr). */
  crisisChance: 0.25,
  /** Das Angebot kommt frühestens im Monat 2 (März) plus Hash 0–3, spätestens bis Oktober. */
  firstMonth: 2,
  monthSpread: 4,
  lastMonth: 9,
  /** Kaufpreis: Anteil am Ansatz (mindestens …), zählt als Mittelabfluss. */
  priceShare: 0.1,
  priceMin: 20_000,
  /** Das Vielfache des Listenpreises (nur Anzeige). */
  markup: 8,
  /** Provision für den Bekannten: Anteil am Kaufpreis (nur Anzeige und Schlagzeilen). */
  commissionShare: 0.15,
  /** Lagerkosten je weiteres Haushaltsjahr (Anteil am Kaufpreis) und Lagerdauer, danach Entsorgung. */
  storageShare: 0.2,
  storageYears: 3,
  disposalShare: 0.4,
  /** Die Provision wird bekannt (Hash): Maskenaffäre nach `revealMin` bis `revealMin + revealSpread` Sekunden. */
  leakChance: 0.5,
  revealMin: YEAR_SECONDS / 2,
  revealSpread: YEAR_SECONDS,
  affairScandal: 0.35,
  affairLobby: 0.15,
} as const;

/** 3. Dividendenkarussell (Ereignis ab Rang 2). */
export const DIVIDENDEN = {
  minRank: 2,
  /** Anteil der Haushaltsjahre mit einem Erstattungsantrag (Hash). */
  claimChance: 0.6,
  /** Der Antrag kommt im Monat 1 (Februar) plus Hash 0–7. */
  firstMonth: 1,
  monthSpread: 8,
  /** Bearbeitungsfrist. Danach gilt der Antrag als genehmigt (Genehmigungsfiktion) und wird ausgezahlt. */
  deadlineSeconds: 40,
  /** Gründlich prüfen: Vorgänge (fest plus Anteil am Bestand), die Prüfgruppe bremst die Vorgänge eine Weile. */
  checkFiles: 40,
  checkFilesShare: 0.05,
  checkSeconds: 60,
  checkFilesFactor: 0.75,
  /** Bürgernah auszahlen: Anteil am Ansatz (mindestens …), zählt als Mittelabfluss. */
  payoutShare: 0.06,
  payoutMin: 5_000,
  payoutScandal: 0.02,
  /** Ab dieser Auszahlung ermittelt Jahre später die Staatsanwaltschaft. */
  investigationFrom: 3,
  /** Verzögerung der Ermittlung: zwei Haushaltsjahre plus Hash bis zu einem halben Jahr. */
  investigationDelay: 2 * YEAR_SECONDS,
  investigationSpread: YEAR_SECONDS / 2,
  investigationScandal: 0.4,
  investigationReprimands: 2,
} as const;

/** 4. Schützenpanzer „Igel“ (Beschaffung ab Rang 4). */
export const PANZER = {
  minRank: 4,
  /** Fahrzeuge im Los. */
  fleet: 18,
  costShare: 0.04,
  costMin: 200_000_000,
  files: 6_000,
  /** Auslieferung nach … Sekunden. */
  deliverySeconds: 240,
  /** Je Nachrüstungsrunde: Dauer und Kosten (Anteil am Ansatz, zählt als Abfluss). */
  roundSeconds: 120,
  roundShare: 0.015,
  /** Offene Mängel bei der Auslieferung. */
  startDefects: 7,
  /** Jede so vielte Runde meldet die Truppe die Einsatzbereitschaft. */
  reportEvery: 3,
  commissionScandal: 0.04,
  decommissionScandal: 0.06,
} as const;

/** 5. Segelschulschiff „Albatros“ (Sanierung ab Rang 2). */
export const SCHIFF = {
  minRank: 2,
  /** Kostenansatz: Anteil am Ansatz (mindestens …) bei der Beauftragung. */
  estimateShare: 0.02,
  estimateMin: 20_000,
  files: 120,
  /** Dauer einer Werftphase nach bewilligtem Nachtrag. */
  phaseSeconds: 90,
  /** Vorgänge eines Nachtrags: Grundwert, wächst je Phase. */
  nachtragFiles: 30,
  nachtragGrowth: 1.4,
  nachtragScandal: 0.03,
  insolvencyScandal: 0.08,
} as const;

export interface ShipPhaseDef {
  readonly name: string;
  /** Kosten der Phase als Vielfaches des Kostenansatzes. */
  readonly factor: number;
  readonly flavor: string;
}

/** Werftphasen. Die Faktoren summieren sich auf das Zwanzigfache des Kostenansatzes. */
export const SHIP_PHASES: readonly ShipPhaseDef[] = [
  {
    name: 'Bestandsaufnahme im Dock',
    factor: 1,
    flavor: 'Ein Gutachter klopft den Rumpf ab. Es klingt hohl, aber das soll so.',
  },
  {
    name: 'Rumpf öffnen',
    factor: 1,
    flavor: 'Unter der Farbe: Muscheln. Unter den Muscheln: weitere Muscheln.',
  },
  {
    name: 'Rumpfsanierung',
    factor: 1.5,
    flavor: 'Jede Planke wird einzeln ersetzt. Die alten kommen ins Marinemuseum.',
  },
  {
    name: 'Werftinsolvenz: Teile sichern',
    factor: 2,
    flavor:
      'Die Werft ist pleite. Der Rumpf liegt im Insolvenzverfahren, die Masten bei einem Gläubiger.',
  },
  {
    name: 'Neue Werft, Neuvergabe',
    factor: 2.5,
    flavor:
      'Die neue Werft möchte erst einmal alles neu vermessen. Auch das, was schon vermessen ist.',
  },
  {
    name: 'Takelage und Masten',
    factor: 3,
    flavor: 'Der Rumpf ist jetzt schöner als neu. Leider passt der alte Mast nicht mehr.',
  },
  {
    name: 'Probefahrten',
    factor: 4,
    flavor: 'Probefahrt bis zur Hafeneinfahrt. Dort wird umgedreht, aus Haftungsgründen.',
  },
  {
    name: 'Indienststellung',
    factor: 5,
    flavor: 'Festakt mit Blaskapelle, Bordkapelle und einer Kapelle für den Festakt.',
  },
];

/** Index der Phase, in der die Werft pleitegeht (die Meldung kommt beim Erreichen). */
export const SHIP_INSOLVENCY_PHASE = 3;
/** Ab dieser Phase ist der Rumpf „schöner als neu“ (eigene Schlagzeile). */
export const SHIP_HULL_PHASE = 5;

/** Mängelliste des Schützenpanzers. Wird reihum abgearbeitet und ergänzt. */
export const PANZER_DEFECTS: readonly string[] = [
  'Kabelbaum verlegt wie Weihnachtsbeleuchtung',
  'Klimaanlage nicht für Schwangere zugelassen',
  'Funkgerät spricht nur mit Funkgeräten derselben Charge',
  'Sichtluke beschlägt bei Sicht',
  'Bordcomputer verlangt Update über Faxgerät',
  'Rückspiegel ohne Prüfsiegel',
  'Kette rasselt außerhalb der Ruhezeiten',
  'Feuerlöscher löst Brandmelder aus',
  'Sitzpolster nicht schwer entflammbar, nur schwer bequem',
  'Bedienungsanleitung nur in Fachsprache „Beschaffungsdeutsch“',
  'Tankdeckel passt nur an der Teststrecke',
  'Bremsen ziehen nach links, Lenkung nach rechts',
  'Kaffeemaschine nicht ergonomisch erreichbar',
  'Nebelwerfer bei Nebel außer Betrieb',
  'Navigationsgerät kennt nur Kasernen bis 1998',
  'Ersatzteil wird nur noch als Ersatzteil geliefert',
];

/** Ausgang des Gerichtsverfahrens zur Infrastrukturabgabe. */
export type MautStatus = 'klage' | 'eingefuehrt' | 'gekippt';

/** Umlauf zu einer Affäre (Ereignis-Modal). */
export type AffairNoticeKind = 'maut' | 'masken' | 'dividenden' | 'werft';
