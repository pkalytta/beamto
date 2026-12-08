/**
 * Namen (GDD 14, „Lustige Namen für alle Figuren“): Bausteine für den Namensgenerator in `src/core/names.ts`,
 * das feste Ensemble (GDD 1.3) und die Sprüche der Figuren in der Szene.
 *
 * Satire-Leitplanken (GDD 1.2): Alle Namen sind erfunden. Die Nachnamen sind „sprechend“ (Verwaltungsdeutsch),
 * die Vornamen gängig. Durch die Kombination entsteht keine reale Person; Namen, die an bekannte Politiker:innen
 * erinnern, stehen nicht in den Listen. Alle Zeichen müssen in der Pixelschrift der Szene vorkommen
 * (`src/scene/pixelFont.ts`, ein Test prüft das).
 */

/** Anrede: bestimmt Vornamen-Pool und Amtsbezeichnung (Referentin, Referent, Referent:in). */
export type NameForm = 'frau' | 'herr' | 'divers';

export const NAME_FORMS: readonly NameForm[] = ['frau', 'herr', 'divers'];

export const NAME_FORM_LABELS: Readonly<Record<NameForm, string>> = {
  frau: 'Frau',
  herr: 'Herr',
  divers: 'ohne Anrede',
};

export const FIRST_NAMES: Readonly<Record<NameForm, readonly string[]>> = {
  frau: [
    'Annegret',
    'Birte',
    'Dagmar',
    'Doris',
    'Edeltraud',
    'Elke',
    'Gisela',
    'Gudula',
    'Heike',
    'Ingrid',
    'Janine',
    'Jutta',
    'Karin',
    'Liselotte',
    'Mandy',
    'Marlies',
    'Monika',
    'Nadine',
    'Petra',
    'Renate',
    'Rosemarie',
    'Sabine',
    'Sieglinde',
    'Svenja',
    'Ulrike',
    'Waltraud',
    'Yvonne',
    'Hildegard',
  ],
  herr: [
    'Achim',
    'Bernd',
    'Bodo',
    'Detlef',
    'Dirk',
    'Eckhard',
    'Egon',
    'Friedhelm',
    'Gerd',
    'Hartmut',
    'Heiko',
    'Holger',
    'Jürgen',
    'Kai-Uwe',
    'Klaus-Dieter',
    'Lothar',
    'Manfred',
    'Norbert',
    'Rainer',
    'Ralf',
    'Rüdiger',
    'Siegfried',
    'Sven',
    'Thorsten',
    'Volker',
    'Wolfram',
    'Gottfried',
    'Hans-Peter',
  ],
  divers: [
    'Alex',
    'Charlie',
    'Eike',
    'Jo',
    'Kim',
    'Luca',
    'Maxi',
    'Mika',
    'Robin',
    'Sam',
    'Sascha',
    'Toni',
    'Ulli',
    'Wiebke-Jo',
  ],
};

/**
 * Sprechende Behörden-Nachnamen. Keiner davon gehört dem Ensemble oder einer Ministerfigur
 * (siehe `RESERVED_LAST_NAMES`, ein Test prüft das).
 */
export const LAST_NAMES = [
  'Stempelmann',
  'Fristlos',
  'Vorgangsberg',
  'Ablagerer',
  'Umlauf',
  'Mitzeichner',
  'Sachstand',
  'Durchschlag',
  'Abheftmann',
  'Locher',
  'Formblatt',
  'Dienstweg',
  'Laufzettel',
  'Federführer',
  'Löschblatt',
  'Durchschrift',
  'Registrator',
  'Gegenzeichner',
  'Kenntnisnahme',
  'Zwischenbescheid',
  'Fristwahrer',
  'Stichtag',
  'Posteingang',
  'Schnellhefter',
  'Hängeregister',
  'Aktenvermerker',
  'Niederschrift',
  'Rückfrage',
  'Erlaßmann',
  'Belegmann',
  'Deckungsfähig',
  'Übertragbar',
  'Pauschalke',
  'Amtsschimmel',
  'Ordnermann',
  'Pultordner',
  'Tagesordner',
  'Beschlussvorlage',
  'Sitzungsgeld',
  'Terminhuber',
  'Paragrafinger',
  'Zuständig',
  'Unzuständig',
  'Ordnungsgemäß',
  'Sachlich-Richtig',
  'Rechnerisch-Richtig',
  'Vorlauf',
  'Nachreicher',
  'Fehlanzeige',
  'Umlaufmappe',
  'Anlagenband',
  'Aktendeckel',
  'Heftstreifen',
  'Tintenfass',
  'Stempelkissen',
  'Siegellack',
  'Abzeichner',
  'Weiterleiter',
  'Kopfbogen',
  'Briefkopf',
  'Dienstsiegel',
  'Kanzleirat',
  'Faxmann',
  'Fernschreiber',
  'Querverweis',
  'Randziffer',
  'Fußnote',
  'Anlagenteil',
  'Vorblatt',
  'Mehrfertigung',
  'Aufbewahrungsfrist',
  'Mittelbinder',
  'Restemeyer',
  'Haushaltsvorbehalt',
  'Sperrvermerk',
  'Titelgruppe',
  'Spitzabrechner',
  'Kassenschluss',
  'Abschlagzahler',
  'Ermessensspiel',
  'Benehmen',
  'Einvernehmen',
  'Vorbehalt',
  'Nachgang',
  'Bezugnahme',
  'Hochachtung',
  'Oberhuber',
  'Wendeling',
  'Mückenhaupt',
  'Ziegenspeck',
  'Brösel',
  'Federlein-Moos',
  'Kleinschmidt-Bärwald',
] as const;

/**
 * Zweite Hälften für Doppelnamen („Umlauf-Hübner“). Gewöhnlich klingend, damit der Witz vorne steht. Ein Teil der
 * Doppelnamen kombiniert stattdessen zwei sprechende Namen („Fristlos-Stempelmann“), ganz selten gibt es einen
 * (seit 1993 eigentlich unzulässigen) Dreifachnamen.
 */
export const SECOND_NAMES = [
  'Hübner',
  'Moos',
  'Rühl',
  'Bärwald',
  'Pankratz',
  'Kötter',
  'Hollerbach',
  'Gansauge',
  'Pfefferkorn',
  'Dröge',
  'Schwalbach',
  'Liebig',
  'Kranepuhl',
  'Wiesenthal',
  'Dombrowski',
  'Hagedorn',
  'Kleinert',
  'Brinkmann',
  'Ostermann',
  'Pfannkuch',
  'Wiedemeyer',
  'Tiedemann',
  'Hinrichs',
  'Sommerfeld',
  'Lohmeyer',
  'Quast',
  'Reinecke',
  'Böttcher',
  'Trautwein',
  'Wessendorf',
  'Kaltenbach',
  'Nolte',
  'Grabowski',
  'Heitmann',
  'Uhlig',
  'Pötter',
  'Bruckhoff',
  'Zimmerling',
  'Ahlers',
  'Schnabel',
  'Wöhrle',
] as const;

/** Vorangestellte Titel. Leere Einträge = kein Titel (gewichtet: die meisten haben keinen). */
export const TITLES = ['', '', '', '', '', '', 'Dr.', 'Dr.', 'Prof. Dr.', 'Dr. Dr.'] as const;

/** Nachgestellte Abschlüsse; `:in` wird je Anrede aufgelöst. Leer = keiner. */
export const DEGREES = [
  '',
  '',
  '',
  '',
  '',
  'Dipl.-Verw.-Wirt:in (FH)',
  'Verwaltungsfachwirt:in',
  'Ass. jur.',
  'M. A. Public Management',
  'Dipl.-Verw.-Wirt:in (FH)',
] as const;

/** Titel, die die Spielfigur sich selbst geben darf (die Promotionsurkunde wird nachgereicht). */
export const PLAYER_TITLES = ['', 'Dr.', 'Dr. h. c.', 'Prof. Dr.'] as const;

/** Längen für selbst gewählte Namen. */
export const PLAYER_NAME_LIMITS = { first: 24, last: 32 } as const;

// --- Ensemble (GDD 1.3) -------------------------------------------------------

export interface EnsembleMember {
  readonly form: NameForm;
  readonly first: string;
  readonly last: string;
  readonly title: string;
  /** Rolle, wie sie vor dem Namen steht („Pressesprecher“). */
  readonly role: string;
}

/** Das feste Ensemble. Schlagzeilen, Zitate und Szene beziehen ihre Namen von hier. */
export const ENSEMBLE = {
  sparbier: {
    form: 'frau',
    first: 'Hiltrud',
    last: 'Sparbier',
    title: 'Dr.',
    role: 'Amtsleiterin',
  },
  kassenwart: {
    form: 'frau',
    first: 'Kerstin',
    last: 'Kassenwart',
    title: '',
    role: 'Haushaltsreferentin',
  },
  einspruch: {
    form: 'herr',
    first: 'Uwe',
    last: 'Einspruch',
    title: '',
    role: 'Personalratschef',
  },
  kowalski: { form: 'herr', first: '', last: 'Kowalski', title: '', role: 'Hausmeister' },
  glattzunge: {
    form: 'herr',
    first: 'Jens',
    last: 'Glattzunge',
    title: '',
    role: 'Pressesprecher',
  },
} as const satisfies Record<string, EnsembleMember>;

export type EnsembleId = keyof typeof ENSEMBLE;

/** „Pressesprecher Jens Glattzunge“, „Amtsleiterin Dr. Hiltrud Sparbier“ */
export function ensembleFull(id: EnsembleId): string {
  const m: EnsembleMember = ENSEMBLE[id];
  return [m.role, m.title, m.first, m.last].filter(Boolean).join(' ');
}

/** „Pressesprecher Glattzunge“, „Amtsleiterin Dr. Sparbier“ */
export function ensembleShort(id: EnsembleId): string {
  const m: EnsembleMember = ENSEMBLE[id];
  return [m.role, m.title, m.last].filter(Boolean).join(' ');
}

/** Hausleitung über dem eigenen Bereich (grau im ORGA-PLAN). */
export const HOUSE_LEADERSHIP = {
  praesidium: 'Präsidentin Prof. Dr. Ottilie Siegelbrecht',
  vizepraesidium: 'Vizepräsident Dr. Eberhard Umlauf-Wittkopp',
  abteilung: 'Abteilungsleiterin Hannelore Tackert',
} as const;

/**
 * Nachnamen, die schon fest vergeben sind (Ensemble, Sprecher:innen, Minister:innen, Hausleitung,
 * Referatsleitungen). Der Generator erzeugt sie nie, damit niemand doppelt im Amt sitzt.
 */
export const RESERVED_LAST_NAMES = [
  'Sparbier',
  'Kassenwart',
  'Einspruch',
  'Kowalski',
  'Glattzunge',
  'Taktung',
  'Randvermerk',
  'Deckungsvermerk',
  'Bindungsermächtigung',
  'Groschen',
  'Ausgewogen',
  'Tablet',
  'Rotstift',
  'Kachel',
  'Buffet',
  'Offenherz',
  'Übergang',
  'Siegelbrecht',
  'Umlauf-Wittkopp',
  'Tackert',
  'Aktenbach-Rühl',
  'Wiedervorlage',
  'Rücklauf',
  'Querschnitt-Abel',
  // Abteilungsleitungen ab Rang 4 (src/content/org.ts, ABTEILUNGEN)
  'Nachrück',
  'Zentralkamp',
  'Ressortkreis',
  'Folie',
  'Zielbild',
  'Schnittmenge',
  'Nebenkost',
  'Testat',
  // Komet-Team (Easter Egg, src/content/consulting.ts): nie in anderen, gar negativen Rollen
  'Wippe',
  'Anti-Kanow',
  'Davids',
  'Stüber',
  'Fromm',
] as const;

// --- Figuren in der Szene ----------------------------------------------------------

/** Rollen der Figuren mit Namensschild (Figuren aus `src/scene/figures.ts` plus Schreibtische). */
export type NamedRole =
  | 'clerk'
  | 'referent'
  | 'speaker'
  | 'moderatorin'
  | 'presenter'
  | 'camera'
  | 'coffee'
  | 'desk'
  | 'chef'
  | 'vorzimmer';

/** Sprüche der Figuren. Kurz, damit das Schild in der Szene zweizeilig bleibt. */
export const SAYINGS: Readonly<Record<NamedRole, readonly string[]>> = {
  clerk: [
    'Bitte ziehen Sie eine Nummer.',
    'Dafür bin ich nicht zuständig.',
    'Das Formular gibt es nur auf Papier.',
    'Haben Sie einen Termin?',
    'Da müssen Sie ins Zimmer nebenan.',
  ],
  referent: [
    'Wir sammeln erst mal alles.',
    'Bitte die Kärtchen leserlich.',
    'Gleich kommt die Kaffeepause.',
    'Das nehmen wir in Modul 4 mit.',
  ],
  speaker: [
    'Ich fasse mich kurz. Erstens ...',
    'Wir sind auf einem guten Weg.',
    'Ich begrüße auch alle, die noch kommen.',
    'Ein herzliches Dankeschön an alle Beteiligten.',
  ],
  moderatorin: [
    'Wir parken das im Themenspeicher.',
    'Pro Karte nur ein Gedanke.',
    'Gibt es Wortmeldungen? Gut, dann Pause.',
    'Das clustern wir später.',
  ],
  presenter: [
    'Lächeln, wir sind bürgernah.',
    'Noch mal, diesmal mit Aufbruchstimmung.',
    'Das schneiden wir raus.',
  ],
  camera: ['Läuft. Seit drei Stunden.', 'Der Greenscreen ist eigentlich grau.', 'Ton ab!'],
  coffee: [
    'Wer hat die Kaffeekasse geleert?',
    'Ich bin nur kurz hier. Seit 9 Uhr.',
    'Die Milch ist nicht für alle.',
    'Hier wird nicht über Arbeit gesprochen.',
  ],
  desk: [
    'Das haben wir schon immer so gemacht.',
    'Da könnte ja jeder kommen.',
    'Das muss erst mitgezeichnet werden.',
    'Der Vorgang liegt auf Wiedervorlage.',
    'Das geht nur über den Dienstweg.',
    'Fax ist doch auch digital.',
    'Ab 14 Uhr bin ich im Homeoffice.',
    'Das klären wir im Umlaufverfahren.',
  ],
  chef: [
    'Legen Sie es mir in die Mappe.',
    'Darüber reden wir im Jour fixe.',
    'Ich zeichne mit, aber ohne Gewähr.',
    'Mein Vorzimmer meldet sich.',
  ],
  vorzimmer: [
    'Termine nur über das Vorzimmer.',
    'Die Leitung ist in einer Besprechung.',
    'Ich trage Sie ein. Für März.',
  ],
};

/** Funktion auf dem Namensschild je Raumart und Rolle (Schlüssel `raumart:rolle`). */
export const FIGURE_FUNCTIONS: Readonly<Record<string, string>> = {
  'reisestelle:clerk': 'Reisestelle, Abrechnung',
  'antragsportal:clerk': 'Servicestelle Antragsportal',
  'seminarraum:referent': 'Referent, Fortbildung',
  'konferenzsaal:speaker': 'Festvortrag, Fachtagung',
  'foyer:speaker': 'Grußwort, Jahresempfang',
  'moderationsraum:moderatorin': 'Moderation (extern)',
  'strategieraum:moderatorin': 'Leitbild-Coaching (extern)',
  'filmstudio:presenter': 'Moderation, Imagefilm',
  'filmstudio:camera': 'Kamerateam, Imagefilm',
  'teekueche:coffee': 'Teeküche, Kaffeekasse',
  'agraum:coffee': 'Geschäftsstelle der Arbeitsgruppen',
};

/**
 * Figuren, die das Ensemble spielt (Schlüssel `raumart:rolle`): Die Amtsleitung hält den Festvortrag,
 * der Pressesprecher moderiert den Imagefilm, die Haushaltsreferentin bewacht die Kaffeekasse.
 */
export const ENSEMBLE_FIGURES: Readonly<Record<string, EnsembleId>> = {
  'konferenzsaal:speaker': 'sparbier',
  'filmstudio:presenter': 'glattzunge',
  'teekueche:coffee': 'kassenwart',
};

/** Rollen, deren Figur auf ein Geschlecht festgelegt ist (die Pixel-Kunst zeigt es). */
export const FIGURE_FORMS: Partial<Readonly<Record<NamedRole, NameForm>>> = {
  referent: 'herr',
  speaker: 'frau',
  moderatorin: 'frau',
};
