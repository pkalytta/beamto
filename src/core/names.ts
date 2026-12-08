import {
  DEGREES,
  ENSEMBLE,
  FIRST_NAMES,
  LAST_NAMES,
  NAME_FORMS,
  PLAYER_NAME_LIMITS,
  PLAYER_TITLES,
  SECOND_NAMES,
  TITLES,
  type EnsembleId,
  type NameForm,
} from '../content/names';
import {
  ABTEILUNGEN,
  GENERAL_NAMES,
  OWN_UNIT,
  REFERAT_CODES,
  RESPONSIBILITIES,
  STABSSTELLEN,
  WORKING_GROUP_NAMES,
  type OrgUnitType,
} from '../content/org';
import { rankDef } from '../content/ranks';
import type { OrgUnit } from './org';
import type { GameState } from './state';

/*
 * Namensgenerator (GDD 14, „Lustige Namen für alle Figuren“ und „Lustigere Abteilungsnamen“).
 *
 * Rein und deterministisch: Jeder Name ergibt sich aus einem Hash von Namens-Seed und Schlüssel. Der Spiel-Zufall
 * (`state.rng`) wird nie angefasst, damit Namen keine Simulationsergebnisse verschieben. Innerhalb eines
 * Namensraums (z. B. „oe“) sind die ersten Nachnamen eine Permutation des Pools: Kleine Mengen haben keine
 * Doppelungen.
 */

// --- Hash -------------------------------------------------------------------------

/** FNV-1a über die UTF-16-Einheiten eines Texts (32 Bit, vorzeichenlos). */
export function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Durchmischt 32 Bit (Finalizer von MurmurHash3). */
function mix(value: number): number {
  let h = value >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Hash aus Namens-Seed und Schlüssel (vorzeichenlos). Gleiche Eingabe, gleiches Ergebnis. */
export function nameHash(seed: number, key: string): number {
  return mix((seed >>> 0) ^ mix(hashString(key)));
}

function gcd(a: number, b: number): number {
  while (b !== 0) [a, b] = [b, a % b];
  return a;
}

/** Bijektive Abbildung 0..n-1 → 0..n-1 (affin, Schritt teilerfremd zu n), gewählt durch den Hash. */
function permute(index: number, n: number, hash: number): number {
  if (n <= 1) return 0;
  let step = 1 + ((hash >>> 8) % (n - 1));
  while (gcd(step, n) !== 1) step = (step % (n - 1)) + 1;
  const i = ((index % n) + n) % n;
  return (step * i + (hash % n)) % n;
}

// --- Personen ---------------------------------------------------------------------

export interface Person {
  readonly form: NameForm;
  readonly first: string;
  readonly last: string;
  /** Vorangestellter Titel („Dr.“), leer = keiner. */
  readonly title: string;
  /** Nachgestellter Abschluss („Dipl.-Verw.-Wirtin (FH)“), leer = keiner. */
  readonly degree: string;
}

/** Gendergerecht gemischt: in jedem Siebenerblock drei Frauen, drei Männer, eine Person ohne Anrede. */
const FORM_CYCLE: readonly NameForm[] = ['frau', 'herr', 'frau', 'herr', 'divers', 'frau', 'herr'];

/** Gendersternchen-freie Form: „Referent:in“ wird zu Referentin, Referent oder bleibt Referent:in. */
export function genderize(text: string, form: NameForm): string {
  if (form === 'divers') return text;
  return text.replace(/:in\b/g, form === 'frau' ? 'in' : '');
}

/** Zweiter Name aus den sprechenden Nachnamen (ohne Bindestrich, nicht derselbe wie der erste). */
function spokenPartner(first: string, r: number): string {
  for (let i = 0; i < LAST_NAMES.length; i++) {
    const candidate = LAST_NAMES[(r + i * 7) % LAST_NAMES.length]!;
    if (candidate !== first && !candidate.includes('-')) return candidate;
  }
  return SECOND_NAMES[0];
}

/**
 * Doppelname zu `last`: meist mit gewöhnlicher zweiter Hälfte („Umlauf-Hübner“), jeder dritte aus zwei sprechenden
 * Namen („Fristlos-Stempelmann“), ganz selten ein Dreifachname („Vorgangsberg-Hübner-Zwischenbescheid“).
 */
function doubleName(last: string, r: number): string {
  const second = SECOND_NAMES[(r >>> 4) % SECOND_NAMES.length]!;
  const spoken = spokenPartner(last, r >>> 10);
  if ((r >>> 20) % 25 === 0) return `${last}-${second}-${spoken}`;
  return (r >>> 24) % 3 === 0 ? `${last}-${spoken}` : `${last}-${second}`;
}

/**
 * Person Nummer `index` im Namensraum `ns`. Nachname, Vorname und Anrede laufen je Namensraum als Permutation,
 * Titel, Abschluss und Doppelname kommen aus einem eigenen Hash je Person. `form` legt die Anrede fest.
 */
export function personAt(
  seed: number,
  ns: string,
  index: number,
  form?: NameForm,
  options: { titles?: boolean } = {},
): Person {
  const h = nameHash(seed, ns);
  const r = nameHash(seed, `${ns}#${index}`);
  const f = form ?? FORM_CYCLE[(index + (h % FORM_CYCLE.length)) % FORM_CYCLE.length]!;
  let last: string = LAST_NAMES[permute(index, LAST_NAMES.length, h)]!;
  if (!last.includes('-') && r % 3 === 0) last = doubleName(last, r);
  const pool = FIRST_NAMES[f];
  // Vornamen laufen je Anrede gegeneinander versetzt, damit gleiche Nachnamen-Positionen nicht gleiche Vornamen haben.
  const first = pool[permute(Math.floor(index / 2) + index, pool.length, mix(h ^ 0x5bd1e995))]!;
  const titles = options.titles ?? true;
  return {
    form: f,
    first,
    last,
    title: titles ? TITLES[(r >>> 8) % TITLES.length]! : '',
    degree: titles ? genderize(DEGREES[(r >>> 16) % DEGREES.length]!, f) : '',
  };
}

/** „Dr. Hiltrud Sparbier“ */
export function fullName(p: Pick<Person, 'first' | 'last' | 'title'>): string {
  return [p.title, p.first, p.last].filter(Boolean).join(' ');
}

/** „Frau Dr. Sparbier“, „Herr Fristlos“; ohne Anrede der volle Name. */
export function formalName(p: Pick<Person, 'form' | 'first' | 'last' | 'title'>): string {
  if (p.form === 'divers') return fullName(p);
  return [p.form === 'frau' ? 'Frau' : 'Herr', p.title, p.last].filter(Boolean).join(' ');
}

/** „Dr. Hiltrud Sparbier, Dipl.-Verw.-Wirtin (FH)“ */
export function nameWithDegree(p: Person): string {
  return p.degree ? `${fullName(p)}, ${p.degree}` : fullName(p);
}

/** Amtsbezeichnung vor dem Namen: „Referentin Fristlos“, „Abteilungsleiter Dr. Stempelmann“, „Referent:in Kim Umlauf“. */
export function roleName(
  role: string,
  p: Pick<Person, 'form' | 'first' | 'last' | 'title'>,
): string {
  const name = p.form === 'divers' ? fullName(p) : [p.title, p.last].filter(Boolean).join(' ');
  return `${genderize(role, p.form)} ${name}`;
}

/** Ensemble-Figur als Person (GDD 1.3). */
export function ensemblePerson(id: EnsembleId): Person {
  const m = ENSEMBLE[id];
  return { form: m.form, first: m.first, last: m.last, title: m.title, degree: '' };
}

// --- Spielfigur -------------------------------------------------------------------

export interface PlayerName {
  form: NameForm;
  first: string;
  last: string;
  /** Selbst gewählter Titel (`PLAYER_TITLES`), leer = keiner. */
  title: string;
}

/** Namen im Spielstand: eigener Seed (unabhängig vom laufenden Spiel-Zufall) und die Spielfigur. */
export interface NamesState {
  /** Fester Namens-Seed: Alle Figuren-, Leitungs- und Abteilungsnamen ergeben sich daraus. */
  seed: number;
  player: PlayerName;
  /** Name beim Dienstantritt eingetragen oder bestätigt? Sonst fragt die Einarbeitungs-Mappe danach. */
  chosen: boolean;
  /** Wie oft „Neu würfeln“ gedrückt wurde (Schlüssel für den nächsten Vorschlag). */
  rolls: number;
}

/** Vorschlag Nummer `roll` für die Spielfigur, ohne Titel (den muss man sich erst verdienen). */
export function rollPlayerName(seed: number, roll: number, form?: NameForm): PlayerName {
  const p = personAt(seed, 'spieler', roll, form, { titles: false });
  return { form: p.form, first: p.first, last: p.last, title: '' };
}

export function createNamesState(gameSeed: number): NamesState {
  const seed = nameHash(gameSeed >>> 0, 'namen');
  return { seed, player: rollPlayerName(seed, 0), chosen: false, rolls: 0 };
}

export function playerPerson(state: GameState): Person {
  return { ...state.names.player, degree: '' };
}

/** „Kim Fristlos“, „Dr. Annegret Stempelmann“ */
export function playerFullName(state: GameState): string {
  return fullName(state.names.player);
}

/** „Frau Stempelmann“ */
export function playerFormalName(state: GameState): string {
  return formalName(state.names.player);
}

/** Amtsbezeichnung der Spielfigur im Rang, passend zur Anrede („Referentin“). */
export function playerRankTitle(state: GameState, rank: number = state.rank): string {
  return genderize(rankDef(rank).title, state.names.player.form);
}

/** Für Schlagzeilen: „Referatsleiterin Stempelmann“. */
export function playerByline(state: GameState): string {
  return roleName(playerRankTitle(state), state.names.player);
}

/** Wer in der Personalstelle Urkunden zeichnet („Herr Ablagerer“). */
export function personnelOfficer(state: GameState): string {
  return formalName(personAt(state.names.seed, 'personalstelle', 0));
}

/** Erlaubte Zeichen in selbst gewählten Namen: Buchstaben, Leerzeichen, Bindestrich, Punkt, Apostroph. */
export function cleanNamePart(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value
    .normalize('NFC')
    .replace(/[^\p{L}\p{M} .'-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .trim();
}

export interface PlayerNameInput {
  readonly form: NameForm;
  readonly first: string;
  readonly last: string;
  readonly title?: string;
  /** Nummer des zuletzt gewürfelten Vorschlags (der nächste Wurf beginnt danach). */
  readonly roll?: number;
}

/** Prüft einen selbst gewählten Namen. null = unbrauchbar (Vor- oder Nachname fehlt). */
export function validPlayerName(input: PlayerNameInput): PlayerName | null {
  const first = cleanNamePart(input.first, PLAYER_NAME_LIMITS.first);
  const last = cleanNamePart(input.last, PLAYER_NAME_LIMITS.last);
  if (!first || !last || !NAME_FORMS.includes(input.form)) return null;
  const title = (PLAYER_TITLES as readonly string[]).includes(input.title ?? '')
    ? (input.title ?? '')
    : '';
  return { form: input.form, first, last, title };
}

/** Namen eintragen (Einstieg oder Personalakte). Liefert false bei unbrauchbarem Namen. */
export function setPlayerName(state: GameState, input: PlayerNameInput): boolean {
  const name = validPlayerName(input);
  if (!name) return false;
  state.names.player = name;
  state.names.chosen = true;
  if (typeof input.roll === 'number' && Number.isFinite(input.roll)) {
    state.names.rolls = Math.min(Math.max(state.names.rolls, Math.floor(input.roll)), 1_000_000);
  }
  return true;
}

/** Neuen Vorschlag würfeln (optional mit anderer Anrede). Verbraucht keinen Spiel-Zufall. */
export function rerollPlayerName(state: GameState, form?: NameForm): PlayerName {
  const n = state.names;
  n.rolls += 1;
  n.player = rollPlayerName(n.seed, n.rolls, form ?? n.player.form);
  return n.player;
}

/** Den gewürfelten Namen so übernehmen. */
export function confirmPlayerName(state: GameState): void {
  state.names.chosen = true;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Sanitizer für den Spielstand. Spielstände von vor den Namen bekommen den aus ihrem Seed gewürfelten Namen
 * und gelten als eingetragen (wer schon im Dienst ist, füllt keinen Personalbogen mehr aus).
 */
export function sanitizeNames(value: unknown, base: NamesState): NamesState {
  if (!isRecord(value)) return { ...base, player: { ...base.player }, chosen: true };
  const seed =
    typeof value.seed === 'number' && Number.isFinite(value.seed) ? value.seed >>> 0 : base.seed;
  const rolls =
    typeof value.rolls === 'number' && Number.isFinite(value.rolls) && value.rolls >= 0
      ? Math.min(Math.floor(value.rolls), 1_000_000)
      : 0;
  const raw = isRecord(value.player) ? value.player : {};
  const form = NAME_FORMS.includes(raw.form as NameForm) ? (raw.form as NameForm) : undefined;
  const player =
    validPlayerName({
      form: form ?? 'divers',
      first: raw.first as string,
      last: raw.last as string,
      title: raw.title as string,
    }) ?? rollPlayerName(seed, rolls, form);
  return { seed, player, chosen: value.chosen === true, rolls };
}

// --- Organisationseinheiten ----------------------------------------------------

/** Leitung einer neuen OE („Frau Dr. Fristlos“), fest aus Namens-Seed und OE-Nummer. */
export function unitLeadName(seed: number, unitId: number): string {
  return formalName(personAt(seed, 'oe', unitId));
}

/** Langname des alten eigenen Referats (Rang 2), solange es keine Zuständigkeit hat. */
const Z4_LONG = 'Grundsatzfragen des Mittelabflusses';

function namePool(type: OrgUnitType, unit: OrgUnit): readonly string[] {
  if (type === 'arbeitsgruppe') return [];
  const kind = type === 'referat' ? 'referat' : 'sachgebiet';
  return unit.responsibility
    ? RESPONSIBILITIES[unit.responsibility].names[kind]
    : GENERAL_NAMES[kind];
}

/**
 * Satire-Langname einer OE zum Kürzel, z. B. „Vorgangsbegleitende Vorgangsbegleitung“. Je Zuständigkeit gibt es
 * mehrere Varianten; OEs gleicher Art und Zuständigkeit bekommen der Reihe nach verschiedene.
 */
export function unitLongName(state: GameState, unit: OrgUnit): string {
  if (unit.type === 'arbeitsgruppe') {
    const short = unit.code.replace(/^AG /, '');
    const def = WORKING_GROUP_NAMES.find((g) => g.name === short);
    return def ? def.long : `Arbeitsgruppe ${short}`;
  }
  // Abteilungen und Stabsstellen (ab Rang 4) haben feste Langnamen.
  if (unit.type === 'abteilung') {
    return ABTEILUNGEN.find((a) => a.code === unit.code)?.long ?? 'Abteilung ohne Eigenschaften';
  }
  if (unit.type === 'stabsstelle') {
    return STABSSTELLEN.find((a) => a.code === unit.code)?.long ?? 'Stabsstelle für Sonderaufgaben';
  }
  if (unit.type === 'referat' && unit.code === `Ref. ${REFERAT_CODES[0]}` && !unit.responsibility) {
    return Z4_LONG;
  }
  const pool = namePool(unit.type, unit);
  const siblings = state.org.units.filter(
    (u) =>
      u.type === unit.type &&
      u.responsibility === unit.responsibility &&
      !(u.type === 'referat' && u.code === `Ref. ${REFERAT_CODES[0]}` && !u.responsibility),
  );
  const k = Math.max(siblings.indexOf(unit), 0);
  const offset = nameHash(state.names.seed, `${unit.type}:${unit.responsibility ?? '-'}`);
  return pool[(offset + k) % pool.length] ?? '';
}

/** „Ref. 21 – Grundsatzfragen der Grundsätzlichkeit“ */
export function unitTitle(state: GameState, unit: OrgUnit): string {
  return `${unit.code} – ${unitLongName(state, unit)}`;
}

/** Eigener Knoten mit Langname („Abteilung 2 – Mittelabfluss, Mittelrückfluss und Mittelverbleib“). */
export function ownUnitTitle(rank: number): string {
  if (rank >= 3) return OWN_UNIT[3].name;
  if (rank >= 2) return OWN_UNIT[2].name;
  return 'Referat Z 4';
}
