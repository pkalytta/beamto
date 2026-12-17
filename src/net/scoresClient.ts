import {
  checkSubmission,
  DEFAULT_BOARD_LIMIT,
  PUBLIC_ID_PATTERN,
  SAVE_KEY_PATTERN,
  type BoardResponse,
  type ScoreCategory,
  type ScoreSubmission,
  type SubmitResponse,
} from './scoreRules';

/*
 * Verbindung zur Bestenliste (M10). Nur hier spricht das Spiel mit dem Netz, und nur nach ausdrücklichem Klick.
 * Ohne `VITE_SCORES_URL` gibt es keine Bestenliste; das Spiel läuft ohne Server unverändert weiter.
 */

/** Adresse des Bestenlisten-Servers ohne abschließenden Schrägstrich. Leer = keine Bestenliste. */
export function scoresUrl(env: { VITE_SCORES_URL?: string } = import.meta.env): string {
  const raw = (env.VITE_SCORES_URL ?? '').trim();
  return /^https?:\/\/[^\s]+$/.test(raw) ? raw.replace(/\/+$/, '') : '';
}

export const SCORES_URL = scoresUrl();

/** Ist eine Bestenliste eingerichtet? */
export function scoresEnabled(): boolean {
  return SCORES_URL !== '';
}

/** Spielversion für den Meldebogen. */
export const GAME_VERSION: string = typeof __GAME_VERSION__ === 'string' ? __GAME_VERSION__ : 'dev';

/** Wartezeit, bis eine Anfrage als gescheitert gilt. */
export const SCORES_TIMEOUT_MS = 8000;

/** Fehler mit einer Meldung zum Anzeigen. */
export class ScoresError extends Error {
  constructor(
    message: string,
    readonly status: number | null = null,
  ) {
    super(message);
    this.name = 'ScoresError';
  }
}

export const UNREACHABLE =
  'Bestenliste derzeit nicht erreichbar. Das Amt arbeitet ungestört weiter.';

/** Meldung zu einer Server-Antwort mit Fehlerstatus. */
export function errorMessage(status: number, serverMessage: string | null): string {
  if (status === 429) {
    return 'Zu viele Meldungen auf einmal. Der Dienstweg verlangt etwa zehn Minuten Wartezeit.';
  }
  if (status === 400 || status === 413 || status === 422) {
    return serverMessage ?? 'Der Meldebogen wurde nicht angenommen.';
  }
  return UNREACHABLE;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE';
  body?: unknown;
  base?: string;
  fetchFn?: FetchLike;
  timeoutMs?: number;
}

/** JSON-Anfrage mit Zeitlimit. Wirft `ScoresError` mit anzeigbarer Meldung. */
async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const base = options.base ?? SCORES_URL;
  if (!base) throw new ScoresError(UNREACHABLE);
  const fetchFn = options.fetchFn ?? ((input, init) => fetch(input, init));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? SCORES_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetchFn(`${base}${path}`, {
      method: options.method ?? 'GET',
      headers: options.body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: options.body === undefined ? null : JSON.stringify(options.body),
      signal: controller.signal,
      credentials: 'omit',
      cache: 'no-store',
    });
  } catch {
    throw new ScoresError(UNREACHABLE);
  } finally {
    clearTimeout(timer);
  }
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      typeof data === 'object' &&
      data !== null &&
      typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : null;
    throw new ScoresError(errorMessage(response.status, message), response.status);
  }
  if (typeof data !== 'object' || data === null) throw new ScoresError(UNREACHABLE);
  return data as T;
}

/** Bestenliste einer Kategorie abrufen, optional mit der eigenen Zeile. */
export function fetchBoard(
  category: ScoreCategory,
  ownId: string | null,
  options: Omit<RequestOptions, 'method' | 'body'> = {},
): Promise<BoardResponse> {
  const params = new URLSearchParams({ category, limit: String(DEFAULT_BOARD_LIMIT) });
  if (ownId && PUBLIC_ID_PATTERN.test(ownId)) params.set('id', ownId);
  return request<BoardResponse>(`/scores?${params.toString()}`, options);
}

/** Meldebogen absenden. Prüft vorher selbst, damit Fehler ohne Netz sofort erscheinen. */
export function submitScores(
  submission: ScoreSubmission,
  options: Omit<RequestOptions, 'method' | 'body'> = {},
): Promise<SubmitResponse> {
  const check = checkSubmission(submission);
  if (!check.ok) return Promise.reject(new ScoresError(check.error));
  return request<SubmitResponse>('/scores', { ...options, method: 'POST', body: check.value });
}

/** Eigenen Eintrag löschen. */
export function deleteScores(
  key: string,
  options: Omit<RequestOptions, 'method' | 'body'> = {},
): Promise<{ deleted: boolean }> {
  return request<{ deleted: boolean }>('/scores', { ...options, method: 'DELETE', body: { key } });
}

// --- Meldung im Browser merken -------------------------------------------------------

/** Was das Spiel über die eigene Meldung weiß, je Spiel (Namens-Seed). */
export interface Registration {
  /** Geheimer Spielstand-Schlüssel (geht nur an den eigenen Server). */
  key: string;
  /** Öffentliche Kennung des Eintrags, null = noch nie gemeldet. */
  id: string | null;
  pseudonym: string | null;
  /** Gewählter Behördenname (fehlt bei älteren Meldungen). */
  behoerde?: string | null;
  /** Zeitpunkt der letzten Meldung (ms seit 1970). */
  at: number | null;
}

export interface Registrations {
  games: Record<string, Registration>;
}

export const REGISTRATION_STORAGE_KEY = 'amt-fuer-mittelabfluss.bestenliste';
/** So viele Spiele merkt sich der Browser höchstens (die ältesten fallen weg). */
const MAX_GAMES = 20;

/** Liest gemerkte Meldungen. Kaputtes fällt weg. */
export function parseRegistrations(raw: string | null): Registrations {
  const result: Registrations = { games: {} };
  if (!raw) return result;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return result;
  }
  if (typeof data !== 'object' || data === null) return result;
  const games = (data as { games?: unknown }).games;
  if (typeof games !== 'object' || games === null || Array.isArray(games)) return result;
  for (const [game, value] of Object.entries(games as Record<string, unknown>)) {
    if (typeof value !== 'object' || value === null) continue;
    const r = value as Record<string, unknown>;
    if (typeof r.key !== 'string' || !SAVE_KEY_PATTERN.test(r.key)) continue;
    result.games[game] = {
      key: r.key,
      id: typeof r.id === 'string' && PUBLIC_ID_PATTERN.test(r.id) ? r.id : null,
      pseudonym: typeof r.pseudonym === 'string' ? r.pseudonym : null,
      ...(typeof r.behoerde === 'string' ? { behoerde: r.behoerde } : {}),
      at: typeof r.at === 'number' && Number.isFinite(r.at) ? r.at : null,
    };
  }
  return result;
}

/** Trägt eine Meldung ein und hält die Liste kurz. */
export function withRegistration(
  all: Registrations,
  game: string,
  registration: Registration,
): Registrations {
  const games = { ...all.games };
  delete games[game];
  games[game] = registration;
  const keys = Object.keys(games);
  for (const old of keys.slice(0, Math.max(keys.length - MAX_GAMES, 0))) delete games[old];
  return { games };
}

/** Neuer zufälliger Spielstand-Schlüssel (32 Hex-Zeichen). */
export function newSaveKey(
  random: (bytes: Uint8Array) => Uint8Array = (b) => crypto.getRandomValues(b),
): string {
  return Array.from(random(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
}

interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function browserStorage(): KeyValueStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Gemerkte Meldung zu einem Spiel, null = noch keine. */
export function findRegistration(
  game: string,
  storage: KeyValueStorage | null = browserStorage(),
): Registration | null {
  let raw: string | null;
  try {
    raw = storage?.getItem(REGISTRATION_STORAGE_KEY) ?? null;
  } catch {
    raw = null;
  }
  return parseRegistrations(raw).games[game] ?? null;
}

/** Gemerkte Meldung zu einem Spiel; sonst eine neue mit frischem Schlüssel (noch ohne etwas zu senden). */
export function loadRegistration(
  game: string,
  storage: KeyValueStorage | null = browserStorage(),
): Registration {
  return (
    findRegistration(game, storage) ?? { key: newSaveKey(), id: null, pseudonym: null, at: null }
  );
}

/** Meldung merken. */
export function saveRegistration(
  game: string,
  registration: Registration,
  storage: KeyValueStorage | null = browserStorage(),
): void {
  if (!storage) return;
  try {
    const all = parseRegistrations(storage.getItem(REGISTRATION_STORAGE_KEY));
    storage.setItem(
      REGISTRATION_STORAGE_KEY,
      JSON.stringify(withRegistration(all, game, registration)),
    );
  } catch {
    // Voller oder gesperrter Speicher: Dann wird beim nächsten Mal eben ein neuer Eintrag angelegt.
  }
}
