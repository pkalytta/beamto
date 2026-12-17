/**
 * Eilmeldungen für den Nachrichtenticker (GDD 14, „Dynamische, lustige Eilmeldungen“).
 *
 * Ton: trocken-bissig im Stil politischer Satiremagazine, Verwaltungssprache auf die Spitze getrieben.
 * Alle Orte, Personen, Firmen und Vereine sind erfunden (GDD 1.2). Echte Muster dürfen anklingen,
 * aber nur verfremdet.
 *
 * Platzhalter in geschweiften Klammern füllt der Generator (src/core/headlines.ts):
 * - immer verfügbar (GLOBAL_PLACEHOLDERS): {monat} {jahr} {quote} {ort} {sprecher} {zitat}
 *   {abfluss} {budget} {kasse} {vorgaenge} {tage} {zahl} {spieler}
 *   ({spieler} = Amtsbezeichnung und Name der Spielfigur, z. B. „Referatsleiterin Fristlos“)
 * - nur bei passendem Auslöser (TRIGGER_PARAMS): {kanal} {anzahl} {betrag} {n} {projekt} {firma}
 */
import {
  POLITICS_HEADLINES,
  POLITICS_TRIGGER_PARAMS,
  POLITICS_TRIGGERS,
} from './politicsHeadlines';
import {
  CONSULTING_HEADLINES,
  CONSULTING_TRIGGER_PARAMS,
  CONSULTING_TRIGGERS,
} from './consultingHeadlines';
import { ensembleFull, ensembleShort } from './names';
import { XMAS_HEADLINES, XMAS_TRIGGER_PARAMS, XMAS_TRIGGERS } from './xmasHeadlines';
import { AFFAIR_HEADLINES, AFFAIR_TRIGGER_PARAMS, AFFAIR_TRIGGERS } from './affairHeadlines';

/** Skandal-Stufe: 0 = ruhig, 1 = Lokalpresse, 2 = Hauptstadtpresse, 3 = Untersuchungsausschuss. */
export type HeadlineLevel = 0 | 1 | 2 | 3;

export const HEADLINE_TRIGGERS = [
  'idle',
  'milestone-spent',
  'milestone-quota',
  'purchase-first',
  'purchase-count',
  // Rang 3: erste Einheit eines Abteilungs-Kanals, Beförderung zur Abteilungsleitung
  'purchase-first-rank3',
  'promotion-rank3',
  // Rang 4: erste Einheit eines Kanals im Vizepräsidium, Beförderung zur Vizepräsidentin
  'purchase-first-rank4',
  'promotion-rank4',
  'accident-start',
  'accident-fix',
  'audit-start',
  'audit-shred',
  'audit-leak',
  'audit-counter',
  'audit-counter-failed',
  'audit-postpone',
  'audit-reprimand',
  'scandal-up',
  'scandal-down',
  'inquiry-start',
  'inquiry-end',
  'memory-gap',
  'report',
  'working-group',
  'special-funds',
  'skip-to-year-end',
  'grant-rush',
  'grant-funds',
  'grant-files',
  'december',
  'year-end-complete',
  'year-end-rest',
  // Lobby (GDD 6.4)
  'lobby-accept',
  'lobby-affair',
  'lobby-register',
  'lobby-training',
  ...POLITICS_TRIGGERS,
  // Projekte (GDD 4.3, 4.3a)
  'project-start',
  'project-vendor',
  'project-change',
  'project-golive',
  'project-abort',
  'project-insolvency',
  'it-incident',
  'it-incident-fix',
  'bau-delay',
  'bau-finish',
  // Beratung (GDD 14)
  ...CONSULTING_TRIGGERS,
  // Weihnachtsfeier (GDD 14)
  ...XMAS_TRIGGERS,
  // Affären und Sondervorhaben (src/content/affairs.ts)
  ...AFFAIR_TRIGGERS,
] as const;

export type HeadlineTrigger = (typeof HEADLINE_TRIGGERS)[number];

/** Platzhalter, die der Generator immer aus dem Spielstand oder den Zufallsbausteinen füllen kann. */
export const GLOBAL_PLACEHOLDERS = [
  'monat',
  'jahr',
  'quote',
  'ort',
  'sprecher',
  'zitat',
  'abfluss',
  'budget',
  'kasse',
  'vorgaenge',
  'tage',
  'zahl',
  'spieler',
] as const;

/** Platzhalter, die nur der jeweilige Auslöser mitliefert. */
export type HeadlineParam = 'kanal' | 'anzahl' | 'betrag' | 'n' | 'projekt' | 'firma';

/** Welche Werte ein Auslöser mitliefert. Vorlagen dürfen nur diese (plus die globalen) verwenden. */
export const TRIGGER_PARAMS: Readonly<Record<HeadlineTrigger, readonly HeadlineParam[]>> = {
  idle: [],
  'milestone-spent': ['betrag'],
  'milestone-quota': [],
  'purchase-first': ['kanal', 'betrag'],
  'purchase-count': ['kanal', 'anzahl'],
  'purchase-first-rank3': ['kanal', 'betrag'],
  'promotion-rank3': [],
  'purchase-first-rank4': ['kanal', 'betrag'],
  'promotion-rank4': [],
  'accident-start': ['kanal'],
  'accident-fix': ['kanal'],
  'audit-start': ['kanal'],
  'audit-shred': ['kanal'],
  'audit-leak': ['kanal'],
  'audit-counter': ['kanal', 'betrag'],
  'audit-counter-failed': ['kanal', 'betrag'],
  'audit-postpone': ['kanal'],
  'audit-reprimand': ['kanal', 'n'],
  'scandal-up': [],
  'scandal-down': [],
  'inquiry-start': [],
  'inquiry-end': [],
  'memory-gap': [],
  report: ['betrag'],
  'working-group': [],
  'special-funds': ['betrag', 'n'],
  'skip-to-year-end': ['anzahl'],
  'grant-rush': [],
  'grant-funds': ['betrag'],
  'grant-files': ['anzahl'],
  december: [],
  'year-end-complete': ['betrag'],
  'year-end-rest': ['betrag'],
  'lobby-accept': [],
  'lobby-affair': [],
  'lobby-register': [],
  'lobby-training': ['betrag'],
  ...POLITICS_TRIGGER_PARAMS,
  'project-start': ['projekt', 'betrag'],
  'project-vendor': ['projekt'],
  'project-change': ['projekt', 'n'],
  'project-golive': ['projekt', 'betrag'],
  'project-abort': ['projekt'],
  'project-insolvency': ['projekt'],
  'it-incident': ['projekt'],
  'it-incident-fix': ['projekt'],
  'bau-delay': ['projekt', 'n'],
  'bau-finish': ['projekt', 'betrag'],
  ...CONSULTING_TRIGGER_PARAMS,
  ...XMAS_TRIGGER_PARAMS,
  ...AFFAIR_TRIGGER_PARAMS,
};

export interface HeadlineTemplate {
  /** Stabile Kennung (für die Sperre gegen Wiederholungen im Spielstand). */
  readonly id: string;
  readonly triggers: readonly HeadlineTrigger[];
  /** Skandal-Stufen, bei denen die Vorlage passt. */
  readonly levels: readonly HeadlineLevel[];
  readonly text: string;
}

const ALL: readonly HeadlineLevel[] = [0, 1, 2, 3];

/** Baut eine Gruppe von Vorlagen mit gleichen Auslösern und Stufen. Kennung: `${name}-${Nummer}`. */
function group(
  name: string,
  triggers: HeadlineTrigger | readonly HeadlineTrigger[],
  levels: readonly HeadlineLevel[],
  texts: readonly string[],
): HeadlineTemplate[] {
  const list = typeof triggers === 'string' ? [triggers] : triggers;
  return texts.map((text, i) => ({ id: `${name}-${i + 1}`, triggers: list, levels, text }));
}

// --- Zufallsbausteine -------------------------------------------------------

/** Erfundene Orte. Bonn und Berlin sind die Dienstsitze (GDD 1.1) und daher erlaubt. */
export const PLACES = [
  'Bad Vorgangsbrunn',
  'Stempelfeld an der Ablage',
  'Kleinaktenhausen',
  'Paragrafenbach',
  'Umlaufstedt',
  'Hinterwiedervorlage',
  'Neu-Zuständigkeitshausen',
  'Gremienbüttel',
  'Fristhagen',
  'Berlin-Brandenbau',
  'Mittelabflussheim am Rhein',
  'Sankt Haushaltsrest',
  'Bonn-Pendelsdorf',
  'Oberverteiler',
] as const;

/** Erfundene Sprecher:innen und Fachleute, jeweils mit Rolle. Taugen auch am Satzanfang. */
export const SPEAKERS: readonly string[] = [
  ensembleFull('glattzunge'),
  ensembleFull('sparbier'),
  ensembleFull('kassenwart'),
  ensembleFull('einspruch'),
  'Ministeriumssprecher Torsten Taktung',
  'Ministerialdirigentin a. D. Roswitha Randvermerk',
  'Haushaltsexperte Prof. Detlef Deckungsvermerk',
  'Verwaltungsforscherin Dr. Bettina Bindungsermächtigung',
  'Vereinssprecher Horst Groschen (Gesellschaft für ordentliche Mittelverwendung e. V.)',
];

export interface EnsembleQuote {
  /** Rolle und Name, wie sie vor dem Zitat stehen. */
  readonly who: string;
  readonly text: string;
  readonly levels: readonly HeadlineLevel[];
}

// Namen und Rollen kommen aus dem Ensemble (src/content/names.ts), damit sie überall gleich lauten.
const GLATTZUNGE = ensembleShort('glattzunge');
const SPARBIER = ensembleShort('sparbier');
const KASSENWART = ensembleShort('kassenwart');
const EINSPRUCH = ensembleShort('einspruch');
const KOWALSKI = ensembleShort('kowalski');

/** Zitate des Ensembles (GDD 1.3). Der Generator setzt sie als {zitat} ein. */
export const QUOTES: readonly EnsembleQuote[] = [
  { who: GLATTZUNGE, text: 'Wir prüfen das.', levels: ALL },
  { who: GLATTZUNGE, text: 'Das dementieren wir vorsorglich.', levels: ALL },
  { who: GLATTZUNGE, text: 'Kein Kommentar. Den aber gern ausführlich.', levels: ALL },
  {
    who: GLATTZUNGE,
    text: 'Die Vorwürfe sind haltlos, soweit wir sie verstanden haben.',
    levels: [1, 2, 3],
  },
  { who: GLATTZUNGE, text: 'Es handelt sich um einen bedauerlichen Einzelfall.', levels: [1, 2] },
  {
    who: GLATTZUNGE,
    text: 'Wir begrüßen jede Form der Aufklärung, die zeitnah endet.',
    levels: [2, 3],
  },
  { who: SPARBIER, text: 'Ich lese davon heute zum ersten Mal.', levels: [1, 2, 3] },
  {
    who: SPARBIER,
    text: 'Wir haben alles richtig gemacht und werden das auch weiterhin tun.',
    levels: ALL,
  },
  { who: SPARBIER, text: 'Daran habe ich keine Erinnerung.', levels: [3] },
  {
    who: KASSENWART,
    text: 'Jeder nicht ausgegebene Euro fehlt uns im nächsten Jahr!',
    levels: [0, 1],
  },
  { who: KASSENWART, text: 'Ich sehe überall Haushaltsreste.', levels: [0, 1] },
  { who: EINSPRUCH, text: 'Dazu wurde der Personalrat nicht angehört.', levels: ALL },
  { who: EINSPRUCH, text: 'Das ist mitbestimmungspflichtig.', levels: ALL },
  { who: KOWALSKI, text: 'Ich hab nur die Klappe zugemacht.', levels: [0, 1] },
  { who: KOWALSKI, text: 'Brennt doch prima.', levels: [0, 1, 2] },
];

// --- Vorlagen ---------------------------------------------------------------

export const HEADLINE_TEMPLATES: readonly HeadlineTemplate[] = [
  // Füllmeldungen je Skandal-Stufe
  ...group(
    'ruhig',
    'idle',
    [0],
    [
      'BAMA veröffentlicht Jahresbericht: {zahl} Seiten, davon die Hälfte Inhaltsverzeichnis',
      'Kantine am Dienstsitz Bonn führt vegetarischen Donnerstag ein, Personalrat prüft Mitbestimmung',
      'Rauchmelder im BAMA weiterhin „in Beschaffung“',
      'Behörde lobt eigene Bürgernähe in Pressemitteilung an sich selbst',
      'Arbeitsgruppe „Entbürokratisierung“ legt {zahl}-seitigen Zwischenbericht vor',
      'Neues Formular in {ort} ersetzt drei alte Formulare und ein Formular zum Formularwechsel',
      'Mittelabfluss im {monat} „im Rahmen der Erwartungen“, Erwartungen werden noch festgelegt',
      'Hausmeister Kowalski meldet: Faxgerät läuft wieder. Wofür, ist nicht bekannt',
      'Pendelverkehr Bonn–Berlin: Bedienstete sammeln Bonusmeilen für drei Weltumrundungen',
      'Umlaufmappe Nr. {zahl} erreicht nach elf Wochen ihr Ziel: den Absender',
      '{sprecher}: „Unser Haushalt ist ein lernendes System.“',
      'Neue Dienstvereinbarung regelt Zuständigkeit für die Kaffeemaschine in {zahl} Paragrafen',
      'Haushaltsjahr {jahr}: BAMA plant „ambitionierten, aber realistischen Mittelabfluss“',
      'Bürgertelefon des BAMA erstmals erreichbar, Anrufer legt vor Schreck auf',
      'Tag der offenen Tür in {ort}: Besucher dürfen einmal stempeln',
      'Noch {tage} Tage bis zum 31.12.: Haushaltsreferat bleibt „verhalten optimistisch“',
      'Studie: Aktenberg in Dienstzimmer 4.117 wächst schneller als die Wirtschaft',
      'BAMA meldet {vorgaenge} offene Vorgänge und nennt das „solide Auslastung“',
      '{spieler} zeichnet heute {zahl} Vorgänge ab, gelesen wurde keiner',
    ],
  ),
  ...group(
    'lokal',
    'idle',
    [1],
    [
      'Bonner wundern sich über Rauch aus Bundesbehörde',
      'Lokalblatt fragt: Was macht eigentlich das Bundesamt für Mittelabfluss?',
      'Anwohner beschweren sich über Aschewolken über dem Dienstsitz',
      'Dienstreise nach Berlin für 20-Minuten-Termin, Rückreise mit Übernachtung',
      'Lokalzeitung aus {ort} rechnet nach: {abfluss} seit Januar, „für Dinge“',
      'Leserbrief der Woche: „Ich habe auch einen Ofen, aber ich verbrenne darin Holz“',
      'Freiwillige Feuerwehr {ort} fragt beim BAMA nach einem Dauerauftrag',
      'Kreisblatt: Mittelabflussquote von {quote} „liegt im Rahmen“, Rahmen unbekannt',
      'Gemeinderat in {ort} will auch so einen Haushalt',
      '{sprecher}: „Der Rauch über dem Amt ist rein symbolisch.“',
      'Umfrage des Lokalradios: Mehrheit hält BAMA für eine Kunstinstallation',
      'Heimatverein {ort} beantragt Denkmalschutz für den Kanonenofen',
      'Altpapiercontainer am Dienstsitz seit Wochen leer, Verbleib des Papiers ungeklärt',
      'Lokalreporter zählt {zahl} Taxiquittungen in einer Woche, BAMA zählt mit',
      '{zitat}',
    ],
  ),
  ...group(
    'hauptstadt',
    'idle',
    [2],
    [
      'Haushaltsausschuss will Antworten, BAMA liefert eine Gliederung',
      'Talkshow-Thema: Wo ist das Geld hin? BAMA schickt einen Pappaufsteller',
      'Opposition fordert Akteneinsicht, Akten „gerade im Umlauf“',
      'Hauptstadtpresse belagert den Dienstsitz Bonn, Pförtner verteilt Wartenummern',
      'Hauptstadtmagazin rechnet vor: {abfluss} verbrannt, Quote {quote}, Scham 0 %',
      'Recherche enthüllt: Kanonenofen des BAMA hat eine eigene Kostenstelle',
      'Leitartikel: „Das Amt, das sich selbst verbrennt“',
      'Kommentar: Wer das BAMA kritisieren will, braucht erst ein Gutachten',
      'Ministerium für Haushaltsvollzug lässt prüfen, ob es zuständig ist',
      'Haushälter aller Fraktionen einig: Man müsse „genauer hinschauen“, aber nicht jetzt',
      'Graubuch der Steuerverschwendung reserviert vorsorglich ein ganzes Kapitel',
      'Exklusiv: Interner Vermerk spricht von „kontrolliertem Abbrennen“',
      'Kamerateams filmen Geldtransporter vor dem Heizungskeller',
      '{sprecher} sieht „keinerlei Anlass“ für Anlass',
      '{zitat}',
    ],
  ),
  ...group(
    'ausschuss',
    'idle',
    [3],
    [
      'U-Ausschuss: Amtsleitung kann sich an nichts erinnern',
      'Akten im Untersuchungsausschuss „versehentlich“ geschwärzt',
      'Zeugin: „Das Feuer war schon da, als ich kam“',
      'U-Ausschuss, Sitzung {zahl}: Zeuge verweist auf ein Referat, das es nie gab',
      'Ausschuss erhält {zahl} Aktenordner, davon zwei mit Deckblatt',
      'Zeuge Kowalski: „Ich habe nur die Klappe aufgemacht“',
      'Vorsitzende rügt: Geschwärzte Akten wurden mit Korrekturflüssigkeit nachgeschwärzt',
      'U-Ausschuss tagt im BAMA-Konferenzraum, Raummiete aus Haushaltsmitteln',
      '{sprecher} kündigt „lückenlose Aufklärung“ an, Lücken folgen',
      'Sachverständiger: Kanonenofen „technisch einwandfrei, haushaltsrechtlich bedenklich“',
      'Ausschuss beantragt Fristverlängerung, um eine Fristverlängerung zu prüfen',
      'Zeugin aus dem Haushaltsreferat: „Wir haben nur den Ansatz ausgeschöpft“',
      '{zitat}',
    ],
  ),

  // Meilensteine
  ...group('meilenstein', 'milestone-spent', ALL, [
    'Meilenstein: BAMA lässt insgesamt {betrag} abfließen. Festakt in Planung, Kosten offen',
    'Historische Marke: {betrag} verbrannt. Haushaltsreferat bestellt Sekt, aber nur zum Löschen',
    '{betrag} Mittelabfluss seit Amtsgründung: {sprecher} spricht von „solider Grundlast“',
    'Rekord: Erstmals {betrag} durch den Schornstein, Schornsteinfeger beantragt Zulage',
    'BAMA knackt {betrag}. Gedenkplakette wird ausgeschrieben, Vergabe dauert drei Jahre',
    'Rauchzeichen über {ort}: {betrag} Gesamtabfluss erreicht, Festschrift in Auftrag gegeben',
    '{spieler} lässt insgesamt {betrag} abfließen und spricht von „Grundrauschen“',
  ]),
  ...group('vollzug', 'milestone-quota', ALL, [
    'Vollständig abgeflossen im {monat}: Kerstin Kassenwart weint vor Glück in den Haushaltsplan',
    'Vollzug gemeldet: Ansatz {jahr} restlos verausgabt. Kasse leer, Gewissen rein',
    'Quote {quote}: BAMA erreicht Planziel, Ministerium prüft Beförderungen und Feuerlöscher',
    'Mittel komplett weg! {sprecher}: „Ein Erfolg für die Verlässlichkeit staatlichen Handelns“',
    'Kasse leer schon im {monat}: Haushälter sprechen von „vorbildlicher Bewirtschaftung“',
    'Vollzug gemeldet: {spieler} hat den Ansatz {jahr} im {monat} restlos verausgabt',
  ]),

  // Käufe
  ...group('erstkauf', 'purchase-first', ALL, [
    'Neu im Portfolio: {kanal}. Kosten {betrag}, Nutzen in Prüfung',
    'BAMA erschließt neues Handlungsfeld {kanal}, Erstbeschaffung für {betrag}',
    '{kanal}: Pilotphase gestartet, Evaluation der Pilotphase in Planung',
    'Premiere im Amt: {kanal} in Betrieb genommen, Bedienungsanleitung in Beschaffung',
    'Vergabevermerk Nr. {zahl}: Zuschlag für {kanal} ohne Gegenangebot, weil keins gesucht wurde',
    'Eingeführt: {kanal}. {zitat}',
    'Haushaltsreferat jubelt: {kanal} bindet ab sofort Mittel, „nachhaltig und verlässlich“',
    'Erstbeschaffung {kanal}: Angebot von McKonsult & Partner passt zufällig auf den Cent',
    '{spieler} führt {kanal} ein: „Darauf haben die Bürgerinnen und Bürger lange gewartet“',
  ]),
  ...group('stueckzahl', 'purchase-count', ALL, [
    '{kanal}: {anzahl} Exemplare angeschafft, Nutzung unklar',
    'Bestandsaufnahme: BAMA verfügt jetzt über {anzahl}× {kanal}, Inventarliste umfasst {zahl} Seiten',
    'Inventur in {ort}: {anzahl} Einheiten {kanal} gezählt, Zählung wird nachgezählt',
    '{anzahl}× {kanal}: Abteilung spricht von „bedarfsgerechter Grundausstattung“',
    'Sammelbestellung: {anzahl}× {kanal}, Rahmenvertrag läuft bis auf Weiteres und darüber hinaus',
    'Hausmeister Kowalski: „{anzahl} Stück {kanal}? Wo soll ich die denn hinstellen?“',
    'Stückzahl {anzahl} erreicht: {kanal} bekommt ein eigenes Referat',
    'Rechnungsprüfung fragt nach Bedarf für {anzahl}× {kanal}, BAMA antwortet mit Bedarfsanalyse',
  ]),

  // Rang 3: Abteilungsleitung
  ...group('abteilung-erstkauf', 'purchase-first-rank3', ALL, [
    'Abteilung 2 setzt Maßstäbe: {kanal} für {betrag}, Maßstäbe werden noch festgelegt',
    'Strategische Weichenstellung: {kanal} startet, Weiche führt laut Plan „nach vorn“',
    '{kanal}: Abteilungsleitung zeichnet im Sammelvermerk, Vermerk kürzer als die Überschrift',
    'Großbeschaffung {kanal} ({betrag}) ohne Ausschreibung, „weil es ja schon einen Rahmen gibt“',
    'Kapitel 1234 im Aufbruch: {kanal} eröffnet, Eröffnungsfeier für {betrag} folgt',
    'Steuerungsgruppe begrüßt {kanal}, Steuerungsgruppe zur Steuerungsgruppe in Gründung',
  ]),
  ...group('abteilung-ernennung', 'promotion-rank3', ALL, [
    'Neue Abteilungsleitung im BAMA übernimmt ganze Etage, erste Amtshandlung: Türschilder bestellen',
    'Abteilung 2 „Mittelabfluss, Mittelrückfluss und Mittelverbleib“ unter neuer Leitung, Verbleib ungeklärt',
    '{spieler} übernimmt Abteilung 2 und lässt als Erstes alle Türschilder um einen Langnamen verlängern',
    'Personalie: Referat Z 4 bekommt eine Abteilung über sich und nennt das Aufstieg',
    'Etagenwechsel im BAMA: Neue Abteilungsleitung bezieht Eckbüro mit Vorzimmer und Vorzimmer-Vorzimmer',
  ]),

  // Rang 4: Vizepräsidium
  ...group('vize-erstkauf', 'purchase-first-rank4', ALL, [
    'Vizepräsidium startet {kanal} für {betrag}, behördenweit und ohne Rückfrage',
    'Leuchtturmprojekt {kanal}: Der Leuchtturm wird noch gebaut, der Strom fehlt',
    '{kanal} ({betrag}): Hausleitung spricht von „Zukunftsinvestition“, Zukunft unbekannt',
    'Behördenhaushalt im Wandel: {kanal} eröffnet, Wandel in Klein-Pendelitz noch nicht angekommen',
    '{spieler} zeichnet {kanal} im Sammelvermerk, Vermerk passt auf einen Bierdeckel',
    'Neuer Flügel, neue Pläne: {kanal} kostet {betrag}, Folgekosten „im Rahmen“',
  ]),
  ...group('vize-ernennung', 'promotion-rank4', ALL, [
    '{spieler} übernimmt das Vizepräsidium, erste Amtshandlung: ein eigener Gebäudeflügel',
    '{spieler} zieht in den Leitungsflügel, Abteilung 2 bleibt im Erdgeschoss und trägt es mit Fassung',
    'Vizepräsidium gründet Stabsstelle „Zukunft“, Zukunft zunächst kommissarisch besetzt',
    'Personalie: Vom Referat Z 4 bis ins Vizepräsidium, Türschild inzwischen zweizeilig',
    'BAMA-Kantine meldet Rekord: Zur Ernennung im Vizepräsidium gab es Häppchen für drei Abteilungen',
  ]),

  // Effizienz-Unfälle
  ...group('unfall', 'accident-start', ALL, [
    'Effizienz-Alarm bei {kanal}: Es wird gespart! Krisenstab tagt',
    'Panne in {ort}: {kanal} arbeitet plötzlich wirtschaftlich',
    'Schock im Amt: {kanal} erfüllt seinen Zweck zu niedrigen Kosten. {zitat}',
    '{kanal} spart Geld, Haushaltsreferat ruft Notfallplan „Rückfluss“ aus',
    'Vorfall bei {kanal}: Verdacht auf Sparsamkeit, Personalrat fordert Aufklärung',
    'Hausmeister Kowalski hat wieder repariert: {kanal} läuft effizient',
  ]),
  ...group('behoben', 'accident-fix', ALL, [
    'Effizienz-Problem bei {kanal} gelöst: Verantwortlicher Praktikant wurde versetzt',
    'Entwarnung bei {kanal}: Mittelabfluss wieder auf Normalniveau',
    '{kanal} wieder unwirtschaftlich, Krisenstab geht in einen Arbeitskreis über',
    'Sparvorfall bei {kanal} behoben, Ursachenforschung an Gutachter vergeben',
    '{kanal}: Ordnungsgemäße Verschwendung wiederhergestellt. {zitat}',
    'Nach Panne bei {kanal}: BAMA führt Pflichtschulung „Sparsamkeit erkennen und vermeiden“ ein',
  ]),

  // Rechnungshof
  ...group('pruefung', 'audit-start', ALL, [
    'Rechnungshof prüft Position {kanal}',
    'Prüfer verlangen Belege zu {kanal}, Belege liegen „im Keller, hinten rechts“',
    'Rechnungshof kündigt Prüfung von {kanal} an. {zitat}',
    'Prüfungsmitteilung zu {kanal} eingegangen, Eingangsstempel bereits verschmiert',
    'Prüfauftrag {kanal}: Rechnungshof bittet um „vollständige“ Unterlagen, BAMA klärt den Begriff',
    'Rechnungshof interessiert sich für {kanal}, BAMA bildet sofort eine Projektgruppe',
  ]),
  ...group(
    'pruefung-presse',
    'audit-start',
    [2, 3],
    ['Kamerateams begleiten Rechnungshofprüfer zu {kanal}, BAMA verdunkelt Fenster'],
  ),
  ...group('reisswolf', 'audit-shred', ALL, [
    'Aktenvernichter im BAMA läuft heiß: Unterlagen zu {kanal} „routinemäßig ausgesondert“',
    'Rechnungshof findet zu {kanal} nur Konfetti. BAMA: „Aufbewahrungsfrist abgelaufen“',
    'Reißwolf im Dauerbetrieb: Akten zu {kanal} gemäß Aussonderungsplan vorzeitig ausgesondert',
    'Prüfung von {kanal} ergebnislos, Belege „in einem bedauerlichen Einzelfall“ geschreddert',
  ]),
  ...group('leck', 'audit-leak', ALL, [
    'Reißwolf-Affäre: Mitarbeiter plaudert aus dem Nähkästchen',
    'Reißwolf-Affäre: Lokalzeitung druckt zusammengeklebte Akten zu {kanal}',
    'Schredder-Skandal: Praktikant sortiert Papierstreifen zu {kanal} nach Datum',
    'Informant aus {ort} übergibt der Presse 40 Säcke Aktenschnipsel, Puzzle läuft',
  ]),
  ...group('gegengutachten', 'audit-counter', ALL, [
    'Gegengutachten entlastet Bundesamt vollumfänglich',
    'Gegengutachten für {betrag}: {kanal} „ohne jeden Zweifel wirtschaftlich“',
    'McKonsult & Partner bestätigen für {betrag}: Kritik des Rechnungshofs „methodisch unterkomplex“',
    'Gegengutachten zu {kanal} umfasst {zahl} Seiten, das Ergebnis steht in einer Fußnote',
  ]),
  ...group('gefaelligkeitsgutachten', 'audit-counter-failed', ALL, [
    'Gefälligkeitsgutachten: Gutachter bestätigt Gutachten des Gutachters',
    'Rechnungshof entdeckt im Gegengutachten zu {kanal} wörtlich den eigenen Auftrag',
    'Gegengutachten für {betrag} enthält Satz „Hier bitte noch etwas Positives einfügen“',
    'Gutachter zu {kanal}: „Ich wusste nicht, dass ich das Ergebnis nicht vorher kennen durfte“',
  ]),
  ...group('vertagt', 'audit-postpone', ALL, [
    'Zuständigkeit für Prüfung ungeklärt',
    'Prüfung von {kanal} vertagt: Zuständigkeit pendelt zwischen Bonn und Berlin',
    'Rechnungshof wartet auf Ansprechpartner, Ansprechpartner wartet auf Zuständigkeit',
    'Prüfanfrage zu {kanal} an „zuständige Stelle“ weitergeleitet, Stelle unbesetzt',
  ]),
  ...group('ruege', 'audit-reprimand', ALL, [
    'Rechnungshof rügt {kanal}, die {n}. Rüge in diesem Jahr',
    'Der Rechnungshof rügt die Haushaltsführung bei {kanal}',
    'Rüge Nr. {n}: Rechnungshof vermisst Wirtschaftlichkeitsnachweis für {kanal}',
    'Rechnungshof vermisst einen Vermerk zu {kanal}. BAMA vermisst den Rechnungshof nicht',
    '{n}. Rüge des Jahres: {sprecher}: „Wir nehmen das sehr ernst und legen es ab“',
    'Rechnungshof rügt {kanal}, BAMA lässt Rüge Nr. {n} rahmen und im Foyer aufhängen',
    'Rüge Nr. {n} zu {kanal}: {spieler} nimmt sie „zur Kenntnis und zu den Akten“',
  ]),

  // Skandal-Stufen
  ...group(
    'aufwind-lokal',
    'scandal-up',
    [1],
    [
      'Lokalpresse wird aufmerksam: Rauch über dem BAMA „kein Wetterphänomen“',
      'Erste Leserbriefe: Bürger fragen, wo ihr Geld bleibt. BAMA: „Im Kreislauf“',
      '{sprecher}: „Wir sind für Kritik offen, bitte schriftlich in dreifacher Ausfertigung“',
      'Lokalblatt aus {ort} widmet dem BAMA die Titelseite, Kleinanzeigen rutschen nach hinten',
      'Lokalblatt porträtiert {spieler}: „Ein Mensch, der Mittel abfließen lässt“',
    ],
  ),
  ...group(
    'aufwind-hauptstadt',
    'scandal-up',
    [2],
    [
      'Eilmeldung: Hauptstadtpresse greift die BAMA-Affäre auf',
      'Abendnachrichten zeigen den Kanonenofen in Großaufnahme',
      'Haushaltsausschuss setzt BAMA auf die Tagesordnung, Tagesordnung wird verlängert',
      'Hauptstadtpresse vor Ort: {sprecher} dementiert Vorwürfe, bevor sie erhoben werden',
      'Skandal erreicht Berlin. {zitat}',
      'Hauptstadtpresse fragt: Wer ist eigentlich {spieler}? Die Personalstelle weiß es auch nicht',
    ],
  ),
  ...group(
    'abflauen-ruhig',
    'scandal-down',
    [0],
    [
      'Ruhe kehrt ein: Presse verliert das Interesse am BAMA, BAMA verliert ein paar Akten',
      'Entwarnung: Skandal „abgeklungen“, Haushaltsreferat zündet zur Feier etwas an',
      'Neues Thema in der Presse: BAMA dankt dem Sommerloch, egal in welchem Monat',
      'Lokalzeitung stellt Berichterstattung ein. {zitat}',
    ],
  ),
  ...group(
    'abflauen-lokal',
    'scandal-down',
    [1],
    [
      'Hauptstadtpresse zieht ab, Lokalpresse bleibt noch auf einen Kaffee',
      'Haushaltsausschuss vertagt BAMA auf „nach der Sommerpause“, egal welcher',
      'Hauptstadtmedien finden einen neuen Skandal, BAMA fühlt sich übergangen',
    ],
  ),

  // Untersuchungsausschuss
  ...group('ausschuss-start', 'inquiry-start', ALL, [
    'Eilmeldung: Untersuchungsausschuss zum BAMA eingesetzt',
    'U-Ausschuss konstituiert sich, erster Beschluss betrifft das Catering',
    'Parlament setzt Untersuchungsausschuss ein, Amtsleitung entdeckt plötzlich Resturlaub',
    '{sprecher}: „Wir begrüßen den Ausschuss und haben ihm einen Raum ohne Fenster reserviert“',
    'Ausschuss fordert alle Akten seit {jahr}, BAMA liefert eine',
    'U-Ausschuss lädt {spieler} vor, Terminvorschlag aus dem Vorzimmer: „nach Rücksprache“',
  ]),
  ...group('ausschuss-ende', 'inquiry-end', ALL, [
    'U-Ausschuss beendet: Abschlussbericht empfiehlt einen weiteren Ausschuss',
    'Ausschuss schließt die Akten. Fazit: „Fehler wurden gemacht, aber nicht von jemandem“',
    'Untersuchungsausschuss legt {zahl}-seitigen Bericht vor, Zusammenfassung: „Unklar“',
    'Nach U-Ausschuss: Amtsleitung erinnert sich wieder an alles, nur nicht an den Ausschuss',
  ]),
  ...group('erinnerungsluecke', 'memory-gap', ALL, [
    'Amtsleitung: „Daran habe ich keine Erinnerung“',
    'Dr. Sparbier im Ausschuss: „Ich kann mich an meine Erinnerungslücke nicht erinnern“',
    'Zeugin beruft sich auf Gedächtnislücke, Ausschuss kürzt Sitzung aus Mitgefühl',
  ]),

  // Gegenmaßnahmen
  ...group('gutachten', 'report', ALL, [
    'Gutachten bestätigt: Bundesamt arbeitet wirtschaftlich',
    'Gutachten für {betrag} belegt: BAMA arbeitet sparsam',
    'Unabhängiges Gutachten (Auftraggeber: BAMA) entlastet BAMA',
    'Gutachter kommen nach {zahl} Seiten zum Schluss: „Alles in Ordnung, Anschlussauftrag empfohlen“',
  ]),
  ...group('arbeitskreis', 'working-group', ALL, [
    'Arbeitskreis soll Vorwürfe „ergebnisoffen“ prüfen',
    'Arbeitskreis gegründet, erste Sitzung klärt die Sitzordnung',
    'BAMA richtet Arbeitskreis „Transparenz“ ein, Sitzungen nichtöffentlich',
    'Lenkungsgruppe, Arbeitskreis, Unterarbeitskreis: Aufklärung auf drei Ebenen gestartet',
  ]),

  // Haushalt
  ...group('sondermittel', 'special-funds', ALL, [
    'Bundesamt beantragt Sondermittel, Haushaltsausschuss nickt ab',
    'Überplanmäßige Ausgabe genehmigt: {betrag} zusätzlich, „weil das Geld ja weg ist“',
    'Kasse leer, Antrag voll: {n}. Sondermittelantrag des Jahres bringt {betrag}',
    '{sprecher}: „Die Sondermittel sind alternativlos, wir haben ja schon alles ausgegeben“',
    'Sondermittel über {betrag}: Kerstin Kassenwart atmet auf und bestellt neue Öfen',
    '{spieler} beantragt Sondermittel, Begründung in einem Satz: „Das Geld ist ja schon weg“',
  ]),
  ...group('dienstschluss', 'skip-to-year-end', ALL, [
    'Kasse leer, Büros zu: Bundesamt macht {anzahl} Tage früher Dienstschluss',
    '{spieler} schickt das Amt ins Homeoffice, Rückkehr „nach Zuweisung neuer Mittel“',
    'Ohne Geld kein Abfluss: BAMA verabschiedet sich für {anzahl} Tage in die Haushaltspause',
    '{sprecher}: „Wir sparen nicht, wir warten nur auf das neue Haushaltsjahr“',
    'Abwesenheitsnotiz im Bundesamt: „Wegen Mittelerschöpfung bis 31.12. nicht erreichbar“',
  ]),
  ...group('rausch', 'grant-rush', ALL, [
    'Mittelabfluss-Rausch! Alle Kanäle unter Volllast',
    'Fördermittelbescheid entfesselt Ausgabefreude: Behörde im Mittelabfluss-Rausch',
    'Rauschzustand im Haushaltsreferat: Alles muss raus, und zwar sofort',
  ]),
  ...group('foerdermittel', 'grant-funds', ALL, [
    'Fördermittel über {betrag} nachbewilligt, und die müssen bis Silvester weg',
    'Förderbescheid aus {ort}: {betrag} zusätzlich, Zweckbindung „irgendwas mit Zukunft“',
    'Ministerium überweist {betrag} Restmittel, damit es selbst keinen Haushaltsrest hat',
  ]),
  ...group('vorgaenge', 'grant-files', ALL, [
    'Vorgänge-Regen: Förderantrag erzeugt {anzahl} Folgevorgänge',
    'Förderprogramm verlangt Nachweis über den Verwendungsnachweis: {anzahl} neue Vorgänge',
    'Registratur meldet {anzahl} neue Vorgänge aus einem einzigen Förderbescheid',
  ]),
  ...group('dezember', 'december', ALL, [
    'Dezemberfieber bricht aus: BAMA verdoppelt das Ausgabetempo, noch {tage} Tage',
    'Es ist Dezember: Haushaltsreferat ruft „Alles muss raus“ aus',
    'Dezemberfieber: Beschaffung bestellt Laminiergeräte auf Vorrat für die nächsten {zahl} Jahre',
    'Kerstin Kassenwart: „Noch {kasse} in der Kasse. Das ist eine Schande!“',
    'Advent im Amt: Statt Kerzen brennen Haushaltsmittel',
    '{spieler} ruft das Dezemberfieber aus: „Noch {kasse}, das schaffen wir“',
  ]),
  ...group('abschluss', 'year-end-complete', ALL, [
    'Jahresabschluss {jahr}: {betrag} restlos abgeflossen, nächster Ansatz wächst',
    'Punktlandung: BAMA meldet Quote {quote} und keinen Cent Haushaltsrest',
    'Silvester im Amt: Letzter Geldschein um 23:59 Uhr verbrannt, Feuerwerk aus Restbeständen',
    '{sprecher} lobt „vorbildliche Haushaltsdisziplin“: {betrag} fristgerecht ausgegeben',
    'Jahresabschluss {jahr}: {spieler} meldet Vollzug, Personalstelle legt die Beurteilung bereit',
  ]),
  ...group('haushaltsrest', 'year-end-rest', ALL, [
    'Schande am 31.12.: BAMA lässt {betrag} Haushaltsrest verfallen',
    'Haushaltsrest von {betrag}: Ministerium lobt Sparsamkeit, Amtsleitung kündigt Konsequenzen an',
    'Quote nur {quote}: Kerstin Kassenwart meldet sich krank',
    'Jahresabschluss {jahr}: {betrag} nicht ausgegeben, Ansatz wird gekürzt. {zitat}',
    '{spieler} lässt {betrag} verfallen, Personalakte bekommt einen gelben Klebezettel',
  ]),

  // Lobby (GDD 6.4). Alle Verbände sind erfunden.
  ...group('lobby-angenommen', 'lobby-accept', ALL, [
    'Präsentkorb im BAMA eingetroffen, Inhalt „rein dienstlich“',
    'Verbandsvertreter am Empfang gesichtet, Besucherliste „gerade in der Ablage“',
    '{sprecher}: „Wir sprechen mit allen. Mit manchen eben öfter und mit Häppchen“',
    'BAMA nimmt Angebot an, Gegenleistung laut Pressestelle „nicht erkennbar“',
    'Visitenkarte im Posteingang, Folgeauftrag im Postausgang',
    'Lobbytermin im Kalender eingetragen als „Austausch mit der Zivilgesellschaft“',
  ]),
  ...group('lobby-affaere', 'lobby-affair', ALL, [
    'Eilmeldung: Lobbyaffäre im BAMA – Besucherliste geleakt, {zahl} Präsentkörbe aufgelistet',
    'Lobbyaffäre: Jens Glattzunge dementiert die Häppchen, die Fotos dementiert er nicht',
    'Besucherliste des BAMA aufgetaucht: Verbände gingen ein und aus, teils mit Hausausweis',
    'Lobbyaffäre in Bonn: Vergabesperre verhängt, Präsentkörbe beschlagnahmt',
    'Recherche in {ort}: Verband schrieb BAMA-Vermerke gleich selbst, mit Briefkopf',
    'Lobbyaffäre: Amtsleitung „war bei dem Abend nur wegen der Garderobe“',
  ]),
  ...group('lobbyregister', 'lobby-register', ALL, [
    'BAMA trägt Verbandskontakte ins Lobbyregister ein, Spalte „Zweck“ bleibt leer',
    'Lobbyregister ergänzt: Eintrag lautet „Gespräche, allgemein, mehrfach“',
    'Transparenzoffensive: BAMA veröffentlicht Besucherliste mit {zahl} Schwärzungen',
  ]),
  ...group('compliance', 'lobby-training', ALL, [
    'Compliance-Schulung für {betrag}, Teilnehmende erhalten Präsentkorb',
    'Pflichtschulung „Integrität im Amt“: drei Tage, Tagungshotel, {betrag}',
    'Compliance-Schulung abgeschlossen, Zertifikat gesponsert von einem Verband',
  ]),
  // Wahlen und Haushaltsereignisse (GDD 2.3)
  ...POLITICS_HEADLINES,
  // Projekte (GDD 4.3, 4.3a): nerdig, technisch, alle Firmen und Produkte erfunden
  ...group('projekt-start', 'project-start', ALL, [
    'Kick-off für „{projekt}“: {betrag} bewilligt, Lastenheft noch in „AmtWort 97“',
    'BAMA startet „{projekt}“, erste Deliverable: ein Projekthandbuch über das Projekthandbuch',
    '„{projekt}“ beauftragt. {sprecher}: „Agil, aber mit Mitzeichnung“',
    'Projektstart „{projekt}“: Steering Committee tagt, Stakeholder-Matrix hat {zahl} Zeilen',
    '„{projekt}“: Bedarfsanalyse ergibt Bedarf an weiterer Bedarfsanalyse',
  ]),
  ...group('projekt-vergabe', 'project-vendor', ALL, [
    'Zuschlag für „{projekt}“ erteilt, unterlegene Bieter rügen die Vergabe per Fax',
    'Vergabe „{projekt}“ abgeschlossen: Pflichtenheft umfasst {zahl} Seiten, davon 3 lesbar',
    '„{projekt}“: Anbieter verspricht Go-Live „im nächsten Quartal“, nennt aber kein Jahr',
  ]),
  ...group('projekt-change', 'project-change', ALL, [
    'Change Advisory Board tagt: „{projekt}“ bleibt im Pilotbetrieb ({n}. Verlängerung)',
    'Change Request Nr. {n} für „{projekt}“: Button soll doch blau sein',
    '„{projekt}“: Pilotphase verlängert, Go-Live-Termin jetzt „rollierend“',
    '„{projekt}“ geht nicht live, sondern in Sprint {zahl}. {zitat}',
    'Feature-Freeze für „{projekt}“ aufgetaut: {n} Change Requests, kein Ende in Sicht',
  ]),
  ...group('projekt-golive', 'project-golive', ALL, [
    'Go-Live! „{projekt}“ läuft produktiv, Feier für {betrag}, Hotline bricht zusammen',
    '„{projekt}“ live: Erstes Ticket nach 4 Minuten, Titel „Geht nicht“',
    'Go-Live-Feier für „{projekt}“ ({betrag}): Sekt, Häppchen und ein Rollback-Plan',
    '„{projekt}“ in Produktion, Altsystem zieht in den Keller zu den anderen',
  ]),
  ...group('projekt-abbruch', 'project-abort', ALL, [
    '„{projekt}“ abgebrochen, Lizenzen laufen weiter. {sprecher}: „Wichtige Erkenntnisse gewonnen“',
    'Projektstopp für „{projekt}“: Server bleibt an, „falls doch noch jemand was braucht“',
    '„{projekt}“ eingestellt, die Testumgebung ist jetzt Produktion',
  ]),
  ...group('projekt-insolvenz', 'project-insolvency', ALL, [
    'Behördly insolvent: „{projekt}“ läuft weiter, Quellcode liegt beim Insolvenzverwalter',
    'Start-up hinter „{projekt}“ pleite, Gründer jetzt Berater für digitale Souveränität',
    '„{projekt}“ ohne Support: Letztes Update kam per Diskette',
  ]),
  ...group('it-vorfall', 'it-incident', ALL, [
    'IT-Störung bei „{projekt}“: Es wird versehentlich gespart',
    '„{projekt}“ ausgefallen, Mitarbeitende arbeiten wieder mit Papier und sind schneller',
    'Ticket #{zahl} zu „{projekt}“: Priorität „sehr hoch“, Bearbeitung „nach Ostern“',
    'Störung in „{projekt}“: Neustart empfohlen, Neustart des Neustarts beantragt',
    '„{projekt}“ meldet Fehler 0x{zahl}: „Ein unbekannter Fehler ist aufgetreten“',
  ]),
  ...group('it-vorfall-behoben', 'it-incident-fix', ALL, [
    '„{projekt}“ wieder online, Ursache: Kabel. Lessons Learned: mehr Kabel',
    'Störung behoben: „{projekt}“ verbrennt wieder planmäßig',
    'IT meldet: „{projekt}“ läuft wieder, das Ticket bleibt aus Gewohnheit offen',
  ]),
  ...group('bau-verzug', 'bau-delay', ALL, [
    '„{projekt}“: {n}. Verzögerung, neuer Eröffnungstermin „zeitnah“',
    'Brandschutz bemängelt Brandschutz: „{projekt}“ verschiebt sich erneut',
    'Nachtrag für „{projekt}“: Der Baugrund ist schon wieder unvorhersehbar',
    'Planänderung bei „{projekt}“: Treppe führt jetzt in die andere Richtung ins Nichts',
    '„{projekt}“: Kosten verdoppelt, Bauzeit verdreifacht, Zuversicht ungebrochen',
  ]),
  ...group('bau-fertig', 'bau-finish', ALL, [
    'Sensation: „{projekt}“ fertig! Einweihungsfeier für {betrag}, Band wird zweimal durchgeschnitten',
    '„{projekt}“ eröffnet, Pressesprecher dementiert Fertigstellung vorsorglich',
    'Einweihung von „{projekt}“: Schlüsselübergabe, Schlüssel passt nicht',
  ]),
  // Beratung (GDD 14): alle Häuser erfunden
  ...CONSULTING_HEADLINES,
  ...XMAS_HEADLINES,
  ...AFFAIR_HEADLINES,
];
