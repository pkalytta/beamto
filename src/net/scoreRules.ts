/*
 * Bestenliste (GDD 14, M10): gemeinsame Regeln für Spiel und Server.
 *
 * Rein und ohne Abhängigkeiten, damit der Server (Ordner `server/`) genau diese Datei einbinden kann: Kategorien,
 * Grenzwerte, Prüfung des Pseudonyms und der gemeldeten Kennzahlen, Formate der JSON-API. Es gibt nur eine
 * Plausibilitätsprüfung; wer schummeln will, kann das (GDD: „Schummeln wird hingenommen“).
 */

/** Die Kategorien der Bestenliste, in der Reihenfolge der Reiter. */
export const SCORE_CATEGORIES = [
  'gesamt',
  'abfluss',
  'dezember',
  'befoerderung',
  'ruegen',
  'grossprojekt',
] as const;

export type ScoreCategory = (typeof SCORE_CATEGORIES)[number];

export interface CategoryInfo {
  readonly id: ScoreCategory;
  /** Satirische Bezeichnung der Auszeichnung. */
  readonly title: string;
  /** Sachliche Bezeichnung der Kennzahl. */
  readonly subject: string;
  /** Kurzer Text unter dem Titel. */
  readonly description: string;
  /** Kurzname für den Reiter. */
  readonly short: string;
}

export const CATEGORY_INFO: Readonly<Record<ScoreCategory, CategoryInfo>> = {
  gesamt: {
    id: 'gesamt',
    title: 'Ewige Flamme des Haushaltsrechts',
    subject: 'Höchste Gesamtverbrennung',
    description:
      'Alles, was über die ganze Dienstzeit abgeflossen ist, einschließlich des laufenden Jahres.',
    short: 'Gesamt',
  },
  abfluss: {
    id: 'abfluss',
    title: 'Bundesverdienst um den Mittelabfluss',
    subject: 'Höchster Jahresabfluss',
    description:
      'Wer in einem einzigen Haushaltsjahr am meisten verausgabt hat. Rekordjahr in Klammern.',
    short: 'Jahresabfluss',
  },
  dezember: {
    id: 'dezember',
    title: 'Goldenes Dezemberfieber',
    subject: 'Bester Dezember',
    description: 'Mittelabfluss in den letzten 31 Tagen vor dem Verfall. Rekordjahr in Klammern.',
    short: 'Dezemberfieber',
  },
  befoerderung: {
    id: 'befoerderung',
    title: 'Senkrechtstarter-Plakette',
    subject: 'Schnellste Beförderung',
    description: 'Höchster erreichter Rang, bei Gleichstand die kürzeste Dienstzeit bis dorthin.',
    short: 'Beförderung',
  },
  ruegen: {
    id: 'ruegen',
    title: 'Teflon-Medaille am Bande',
    subject: 'Meiste Rügen ohne Entlassung',
    description:
      'Rügen des Rechnungshofs über die gesamte Dienstzeit. Entlassen wurde trotzdem niemand.',
    short: 'Rügen',
  },
  grossprojekt: {
    id: 'grossprojekt',
    title: 'Ewige Baustelle in Gold',
    subject: 'Längstes unfertiges Großprojekt',
    description:
      'Laufendes IT- oder Bauprojekt über die meisten Haushaltsjahre. Fertigstellung nicht absehbar.',
    short: 'Großprojekt',
  },
};

// --- Grenzwerte ---------------------------------------------------------------------

/** Erstes Haushaltsjahr des Spiels (muss `BALANCE.firstYear` entsprechen, siehe Test). */
export const FIRST_YEAR = 2027;
/** Höchster Dienstrang (muss `MAX_RANK` aus den Rängen entsprechen, siehe Test). */
export const MAX_RANK = 6;
/** Mehr Dienstjahre nimmt die Bestenliste nicht an. */
export const MAX_SERVICE_YEARS = 10_000;
/** Obergrenze für Beträge (1 Trillion €): Mehr gibt kein Bundeshaushalt her, auch kein erfundener. */
export const MAX_MONEY = 1e18;
/** Höchstens so viele Rügen je Dienstjahr gelten als plausibel. */
export const MAX_REPRIMANDS_PER_YEAR = 100;

export const PSEUDONYM_MIN = 3;
export const PSEUDONYM_MAX = 24;
/** Selbst gewählter Name der Behörde auf der Bestenliste. */
export const BEHOERDE_MIN = 3;
export const BEHOERDE_MAX = 40;
export const DEFAULT_BEHOERDE = 'Bundesamt für Mittelabfluss';
/** Größe eines Meldebogens in Bytes. Mehr nimmt der Server nicht an. */
export const MAX_BODY_BYTES = 2048;
/** Höchstzahl Einträge je Abruf. */
export const MAX_BOARD_LIMIT = 100;
export const DEFAULT_BOARD_LIMIT = 20;

/** Spielstand-Schlüssel: 32 Hex-Zeichen, vom Spiel zufällig erzeugt. */
export const SAVE_KEY_PATTERN = /^[0-9a-f]{32}$/;
/** Öffentliche Kennung eines Eintrags (aus dem Schlüssel abgeleitet, nicht umkehrbar). */
export const PUBLIC_ID_PATTERN = /^[0-9a-f]{20}$/;
const VERSION_PATTERN = /^[0-9A-Za-z.+-]{1,32}$/;
const PROJECT_PATTERN = /^[a-z0-9-]{1,32}$/;

// --- Datenformate -------------------------------------------------------------------

/** Kennzahlen eines Spielstands. null = (noch) kein Wert in dieser Kategorie. */
export interface ScoreValues {
  /** Abgeschlossene Haushaltsjahre. */
  dienstjahre: number;
  /** Gesamtverbrennung über die ganze Dienstzeit in € (ältere Versionen melden sie nicht: null). */
  gesamt: number | null;
  /** Höchster Jahresabfluss in € und das Jahr dazu. */
  abfluss: number | null;
  abflussJahr: number | null;
  /** Bester Dezember in € und das Jahr dazu. */
  dezember: number | null;
  dezemberJahr: number | null;
  /** Höchster erreichter Rang (ab 2) und Dienstjahre bis dorthin. */
  rang: number | null;
  rangJahre: number | null;
  /** Rügen über die gesamte Dienstzeit. */
  ruegen: number;
  /** Haushaltsjahre, die das älteste laufende Projekt schon läuft, und welches Projekt (Kennung). */
  projektJahre: number | null;
  projekt: string | null;
}

/** Meldebogen: POST /scores. */
export interface ScoreSubmission {
  /** Zufälliger Spielstand-Schlüssel: Derselbe Spielstand aktualisiert seinen Eintrag. */
  key: string;
  pseudonym: string;
  /** Selbst gewählter Behördenname, null oder fehlend = keiner (ältere Versionen). */
  behoerde?: string | null;
  /** Spielversion. */
  version: string;
  values: ScoreValues;
}

/** Zeile einer Bestenliste. `extra` je Kategorie: Rekordjahr, Dienstjahre bis zum Rang, Projekt. */
export interface BoardRow {
  place: number;
  id: string;
  pseudonym: string;
  /** Behördenname, null oder fehlend = keiner (ältere Server). */
  behoerde?: string | null;
  value: number;
  extra: number | string | null;
}

/** Antwort auf GET /scores. */
export interface BoardResponse {
  category: ScoreCategory;
  total: number;
  rows: BoardRow[];
  /** Eigene Zeile (über `?id=`), auch wenn sie nicht unter den ersten steht. */
  own: BoardRow | null;
}

/** Antwort auf POST /scores. */
export interface SubmitResponse {
  id: string;
  /** Platz je Kategorie, in der ein Wert gemeldet ist. */
  places: Partial<Record<ScoreCategory, number>>;
  totals: Partial<Record<ScoreCategory, number>>;
}

export type Check<T> = { ok: true; value: T } | { ok: false; error: string };

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

export function isScoreCategory(value: unknown): value is ScoreCategory {
  return typeof value === 'string' && (SCORE_CATEGORIES as readonly string[]).includes(value);
}

/** Gibt es überhaupt etwas zu melden? */
export function hasAnyScore(v: ScoreValues): boolean {
  return (
    v.gesamt !== null ||
    v.abfluss !== null ||
    v.dezember !== null ||
    v.rang !== null ||
    v.ruegen > 0 ||
    v.projektJahre !== null
  );
}

// --- Pseudonym ----------------------------------------------------------------------

/** Buchstaben (auch Umlaute und Akzente), Ziffern, Leerzeichen und . - ' : _ */
const PSEUDONYM_CHARS = /^[A-Za-zÀ-ÖØ-öø-ÿ0-9 .'\-:_]+$/;
const LETTER = /[A-Za-zÀ-ÖØ-öø-ÿ]/g;

/** Adressen, Domains und Kontaktwege. */
const URL_LIKE =
  /(https?|www\.|\.(com|de|net|org|io|ru|xyz|info|biz|me|tv|gg|ly|co|app|dev|eu|at|ch|to|cc)\b|discord|telegram|onlyfans)/i;

/**
 * Wörter, die als ganzes Wort (oder Wortanfang) gesperrt sind. Absichtlich kurz: Es geht um grobe Ausfälle, nicht
 * um eine vollständige Liste. Ganze Wörter, damit erfundene Beamtennamen wie „Marschall“ durchgehen.
 */
const BLOCKED_WORDS = [
  'arsch',
  'fick',
  'fuck',
  'fotze',
  'hure',
  'nutte',
  'wichs',
  'schlampe',
  'spast',
  'mongo',
  'neger',
  'nigger',
  'nigga',
  'kanake',
  'schwuchtel',
  'faggot',
  'cunt',
  'bitch',
  'whore',
  'penis',
  'vagina',
  'porn',
  'porno',
  'sex',
  'nazi',
  'hitler',
  'ss',
  'nsdap',
  'kkk',
  'admin',
  'administrator',
  'moderator',
  'spielleitung',
];
/** Wortanfänge, die auch in Zusammensetzungen gesperrt sind (z. B. „Arschgeige“). */
const BLOCKED_PREFIXES = ['arsch', 'fick', 'fuck', 'fotze', 'wichs', 'hitler', 'nazi', 'porn'];
/** Zeichenfolgen, die überall gesperrt sind, auch mitten im Wort. */
const BLOCKED_ANYWHERE = [
  'hitler',
  'hurensohn',
  'arschloch',
  'wichser',
  'fotze',
  'nigger',
  'motherfuck',
  'siegheil',
];

const LEET: Readonly<Record<string, string>> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '8': 'b',
};

/** Kleinbuchstaben, Ziffern als Buchstaben gelesen, Akzente entfernt. */
function foldForCheck(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[0-9]/g, (d) => LEET[d] ?? d);
}

/** Enthält das Pseudonym ein gesperrtes Wort? */
export function isBlockedPseudonym(text: string): boolean {
  const folded = foldForCheck(text);
  const words = folded.split(/[^a-zß]+/).filter(Boolean);
  if (words.some((w) => BLOCKED_WORDS.includes(w))) return true;
  if (words.some((w) => BLOCKED_PREFIXES.some((p) => w.startsWith(p)))) return true;
  const joined = folded.replace(/[^a-zß]/g, '');
  return BLOCKED_ANYWHERE.some((b) => joined.includes(b));
}

/** Leerraum zusammenfassen und außen abschneiden, Unicode vereinheitlichen. */
export function normalizePseudonym(raw: string): string {
  return raw.normalize('NFC').replace(/\s+/g, ' ').trim();
}

/** Gemeinsame Prüfung für Pseudonym und Behördenname. */
function checkName(raw: unknown, min: number, max: number, what: string): Check<string> {
  if (typeof raw !== 'string') return fail(`Bitte ${what} angeben.`);
  const name = normalizePseudonym(raw);
  const The = what.replace(/^(ein|einen) /, '');
  if (name.length < min) return fail(`${The} braucht mindestens ${min} Zeichen.`);
  if (name.length > max) return fail(`${The} darf höchstens ${max} Zeichen haben.`);
  if (!PSEUDONYM_CHARS.test(name)) {
    return fail("Erlaubt sind Buchstaben, Ziffern, Leerzeichen und . - ' : _");
  }
  if ((name.match(LETTER) ?? []).length < 2) {
    return fail(`${The} braucht mindestens zwei Buchstaben.`);
  }
  if (URL_LIKE.test(name)) return fail('Adressen und Kontaktangaben sind nicht erlaubt.');
  if (isBlockedPseudonym(name)) {
    return fail('Das hat die Gleichstellungs- und Anstandsstelle abgelehnt.');
  }
  return { ok: true, value: name };
}

/** Prüft ein Pseudonym. Liefert die bereinigte Fassung oder eine Fehlermeldung zum Anzeigen. */
export function checkPseudonym(raw: unknown): Check<string> {
  const r = checkName(raw, PSEUDONYM_MIN, PSEUDONYM_MAX, 'ein Pseudonym');
  if (!r.ok) return { ok: false, error: r.error.replace(/^Pseudonym/, 'Das Pseudonym') };
  return r;
}

/** Prüft den Behördennamen. Leer oder fehlend: keiner (null). */
export function checkBehoerde(raw: unknown): Check<string | null> {
  if (raw === undefined || raw === null) return { ok: true, value: null };
  if (typeof raw === 'string' && normalizePseudonym(raw) === '') return { ok: true, value: null };
  const r = checkName(raw, BEHOERDE_MIN, BEHOERDE_MAX, 'einen Behördennamen');
  if (!r.ok) return { ok: false, error: r.error.replace(/^Behördennamen/, 'Der Behördenname') };
  return r;
}

/**
 * Vorschlag aus dem Namen der Spielfigur: unerlaubte Zeichen fallen weg, zu lange Namen werden an einer Wortgrenze
 * gekürzt (erst ohne Titel). Ist das Ergebnis unbrauchbar, gibt es einen neutralen Vorschlag.
 */
export function suggestPseudonym(fullName: string, lastName = ''): string {
  const clean = (s: string): string =>
    normalizePseudonym(
      s
        .normalize('NFC')
        .split('')
        .filter((c) => PSEUDONYM_CHARS.test(c))
        .join(''),
    );
  const candidates: string[] = [];
  const full = clean(fullName);
  candidates.push(full);
  // Ohne akademische Titel („Dr.“, „Prof.“, „h. c.“).
  const plain = clean(full.replace(/\b(Prof|Dr|h\. ?c)\.\s*/g, ''));
  candidates.push(plain);
  // Erst so viele Wörter wie passen.
  const words = plain.split(' ');
  for (let n = words.length - 1; n >= 1; n--) candidates.push(words.slice(0, n).join(' '));
  if (lastName) candidates.push(clean(lastName).slice(0, PSEUDONYM_MAX).trim());
  for (const c of candidates) {
    if (checkPseudonym(c).ok) return c;
  }
  return 'Amtsperson';
}

// --- Kennzahlen ---------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isInt(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function isMoney(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= MAX_MONEY;
}

/**
 * Plausibilitätsprüfung der Kennzahlen: Wertebereiche je Kategorie und ein paar Zusammenhänge (der beste Dezember
 * ist nicht größer als der beste Jahresabfluss, jede Beförderung dauert mindestens ein Jahr …).
 */
export function checkValues(raw: unknown): Check<ScoreValues> {
  if (!isRecord(raw)) return fail('Kennzahlen fehlen.');
  const years = raw.dienstjahre;
  if (!isInt(years, 0, MAX_SERVICE_YEARS)) return fail('Dienstjahre nicht plausibel.');
  const lastYear = FIRST_YEAR + years - 1;
  const nullable = (key: string): unknown => (raw[key] === undefined ? null : raw[key]);

  const abfluss = nullable('abfluss');
  const abflussJahr = nullable('abflussJahr');
  if ((abfluss === null) !== (abflussJahr === null)) return fail('Jahresabfluss unvollständig.');
  if (abfluss !== null && (!isMoney(abfluss) || !isInt(abflussJahr, FIRST_YEAR, lastYear))) {
    return fail('Jahresabfluss nicht plausibel.');
  }

  const dezember = nullable('dezember');
  const dezemberJahr = nullable('dezemberJahr');
  if ((dezember === null) !== (dezemberJahr === null)) return fail('Dezember unvollständig.');
  if (dezember !== null) {
    if (!isMoney(dezember) || !isInt(dezemberJahr, FIRST_YEAR, lastYear)) {
      return fail('Dezember nicht plausibel.');
    }
    if (abfluss === null || dezember > (abfluss as number) * (1 + 1e-9)) {
      return fail('Der Dezember ist größer als das ganze Jahr. Selbst für dieses Amt zu viel.');
    }
  }

  const gesamt = nullable('gesamt');
  if (gesamt !== null) {
    if (!isMoney(gesamt)) return fail('Gesamtverbrennung nicht plausibel.');
    if (abfluss !== null && (gesamt as number) < (abfluss as number) * (1 - 1e-9)) {
      return fail('Die Gesamtverbrennung ist kleiner als ein einzelnes Jahr.');
    }
  }

  const rang = nullable('rang');
  const rangJahre = nullable('rangJahre');
  if ((rang === null) !== (rangJahre === null)) return fail('Beförderung unvollständig.');
  if (rang !== null) {
    if (!isInt(rang, 2, MAX_RANK) || !isInt(rangJahre, rang - 1, years)) {
      return fail('Beförderung nicht plausibel.');
    }
  }

  const ruegen = raw.ruegen;
  if (!isInt(ruegen, 0, MAX_REPRIMANDS_PER_YEAR * (years + 1))) {
    return fail('Rügen nicht plausibel.');
  }

  const projektJahre = nullable('projektJahre');
  const projekt = nullable('projekt');
  if ((projektJahre === null) !== (projekt === null)) return fail('Großprojekt unvollständig.');
  if (projektJahre !== null) {
    if (
      !isInt(projektJahre, 1, years + 1) ||
      typeof projekt !== 'string' ||
      !PROJECT_PATTERN.test(projekt)
    ) {
      return fail('Großprojekt nicht plausibel.');
    }
  }

  return {
    ok: true,
    value: {
      dienstjahre: years,
      gesamt: gesamt as number | null,
      abfluss: abfluss as number | null,
      abflussJahr: abflussJahr as number | null,
      dezember: dezember as number | null,
      dezemberJahr: dezemberJahr as number | null,
      rang: rang as number | null,
      rangJahre: rangJahre as number | null,
      ruegen,
      projektJahre: projektJahre as number | null,
      projekt: projekt as string | null,
    },
  };
}

/** Prüft einen ganzen Meldebogen (Server und Spiel vor dem Absenden). */
export function checkSubmission(raw: unknown): Check<ScoreSubmission> {
  if (!isRecord(raw)) return fail('Meldebogen unleserlich.');
  if (typeof raw.key !== 'string' || !SAVE_KEY_PATTERN.test(raw.key)) {
    return fail('Spielstand-Schlüssel ungültig.');
  }
  if (typeof raw.version !== 'string' || !VERSION_PATTERN.test(raw.version)) {
    return fail('Spielversion ungültig.');
  }
  const pseudonym = checkPseudonym(raw.pseudonym);
  if (!pseudonym.ok) return pseudonym;
  const behoerde = checkBehoerde(raw.behoerde);
  if (!behoerde.ok) return behoerde;
  const values = checkValues(raw.values);
  if (!values.ok) return values;
  if (!hasAnyScore(values.value)) {
    return fail('Noch nichts zu melden. Erst ein Haushaltsjahr abschließen.');
  }
  return {
    ok: true,
    value: {
      key: raw.key,
      pseudonym: pseudonym.value,
      ...(behoerde.value === null ? {} : { behoerde: behoerde.value }),
      version: raw.version,
      values: values.value,
    },
  };
}
