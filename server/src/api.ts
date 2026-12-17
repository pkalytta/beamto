import {
  checkSubmission,
  DEFAULT_BOARD_LIMIT,
  isScoreCategory,
  MAX_BOARD_LIMIT,
  MAX_BODY_BYTES,
  PUBLIC_ID_PATTERN,
  SAVE_KEY_PATTERN,
  SCORE_CATEGORIES,
  type BoardResponse,
  type ScoreCategory,
  type ScoreSubmission,
  type ScoreValues,
  type SubmitResponse,
} from '../../src/net/scoreRules';
import { boardRow, inCategory, type Entry, type ScoreStore } from './store';

/*
 * JSON-API der Bestenliste, unabhängig von der Laufzeit: Eine Anfrage geht als einfaches Objekt hinein, die Antwort
 * kommt als einfaches Objekt heraus. Cloudflare Worker (worker.ts) und Node-Server (node.ts) übersetzen nur.
 *
 *   GET    /scores?category=abfluss&limit=20&id=<öffentliche Kennung>
 *   POST   /scores   { key, pseudonym, behoerde, version, values }
 *   DELETE /scores   { key }
 */

export interface ApiRequest {
  method: string;
  /** Pfad ohne Abfrage, z. B. „/scores“. */
  path: string;
  query: URLSearchParams;
  /** Origin-Kopfzeile des Browsers (für CORS). */
  origin: string | null;
  /** Rohtext des Bodys (schon auf Größe geprüft) oder null. */
  body: string | null;
  /** IP-Adresse des Aufrufers; wird nur gehasht für das Rate-Limit verwendet. */
  ip: string | null;
}

export interface ApiResponse {
  status: number;
  headers: Record<string, string>;
  body: string;
}

export interface ApiConfig {
  /** Geheimes Salz für den IP-Hash. */
  ipSalt: string;
  /** Zusätzlich erlaubte Origins (außer https://amt.ky6.dev und localhost). */
  extraOrigins?: readonly string[];
  /** Uhr in ms (für Tests austauschbar). */
  now?: () => number;
  /** Schreibzugriffe je IP und Zeitfenster. */
  rateLimit?: number;
  /** Länge des Zeitfensters in ms. */
  rateWindowMs?: number;
}

export const DEFAULT_RATE_LIMIT = 10;
export const DEFAULT_RATE_WINDOW_MS = 10 * 60 * 1000;

export const GAME_ORIGIN = 'https://amt.ky6.dev';
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/;

/** Darf dieser Origin die API aus dem Browser benutzen? */
export function isAllowedOrigin(origin: string, extra: readonly string[] = []): boolean {
  return origin === GAME_ORIGIN || LOCAL_ORIGIN.test(origin) || extra.includes(origin);
}

function corsHeaders(origin: string | null, config: ApiConfig): Record<string, string> {
  if (!origin || !isAllowedOrigin(origin, config.extraOrigins)) return { Vary: 'Origin' };
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(
  status: number,
  data: unknown,
  cors: Record<string, string>,
  extra: Record<string, string> = {},
): ApiResponse {
  return {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      ...cors,
      ...extra,
    },
    body: JSON.stringify(data),
  };
}

const error = (status: number, message: string, cors: Record<string, string>): ApiResponse =>
  json(status, { error: message }, cors, { 'Cache-Control': 'no-store' });

/** SHA-256 als Hex (Web Crypto, in Workers und Node vorhanden). */
export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Öffentliche Kennung eines Eintrags: nicht umkehrbar aus dem geheimen Schlüssel abgeleitet. */
export async function publicIdOf(saveKey: string): Promise<string> {
  return (await sha256Hex(`bestenliste:${saveKey}`)).slice(0, 20);
}

/** Hash für das Rate-Limit. Das Zeitfenster geht mit ein: Über Fenster hinweg ist nichts verknüpfbar. */
export function ipHash(ip: string | null, salt: string, window: number): Promise<string> {
  return sha256Hex(`${salt}|${window}|${ip ?? 'unbekannt'}`);
}

/** Besserer Wert je Kategorie: Ein Spielstand verschlechtert sich auf der Liste nie (z. B. fertiges Projekt). */
export function better(category: ScoreCategory, a: ScoreValues, b: ScoreValues): boolean {
  switch (category) {
    case 'gesamt':
      return (a.gesamt ?? 0) > (b.gesamt ?? 0);
    case 'abfluss':
      return (a.abfluss ?? 0) > (b.abfluss ?? 0);
    case 'dezember':
      return (a.dezember ?? 0) > (b.dezember ?? 0);
    case 'befoerderung':
      if (a.rang === null) return false;
      if (b.rang === null) return true;
      return a.rang > b.rang || (a.rang === b.rang && (a.rangJahre ?? 0) < (b.rangJahre ?? 0));
    case 'ruegen':
      return a.ruegen > b.ruegen;
    case 'grossprojekt':
      return (a.projektJahre ?? 0) > (b.projektJahre ?? 0);
  }
}

/** Neue Meldung mit dem alten Stand zusammenführen: je Kategorie der bessere Wert. */
export function mergeBest(old: ScoreValues, next: ScoreValues): ScoreValues {
  // Bei Gleichstand bleibt der alte Wert (mit dem früheren Rekordjahr).
  const pick = (c: ScoreCategory): ScoreValues => (better(c, next, old) ? next : old);
  const a = pick('abfluss');
  const d = pick('dezember');
  const r = pick('befoerderung');
  const p = pick('grossprojekt');
  return {
    dienstjahre: Math.max(old.dienstjahre, next.dienstjahre),
    gesamt: pick('gesamt').gesamt,
    abfluss: a.abfluss,
    abflussJahr: a.abflussJahr,
    dezember: d.dezember,
    dezemberJahr: d.dezemberJahr,
    rang: r.rang,
    rangJahre: r.rangJahre,
    ruegen: Math.max(old.ruegen, next.ruegen),
    projektJahre: p.projektJahre,
    projekt: p.projekt,
  };
}

function parseJson(body: string | null): unknown {
  if (body === null) return null;
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

/** Die Anfrage beantworten. */
export async function handle(
  req: ApiRequest,
  store: ScoreStore,
  config: ApiConfig,
): Promise<ApiResponse> {
  const cors = corsHeaders(req.origin, config);
  const now = (config.now ?? Date.now)();
  const path = req.path.replace(/\/+$/, '') || '/';

  if (req.method === 'OPTIONS') {
    return { status: 204, headers: cors, body: '' };
  }
  if (path === '/') {
    return json(200, { name: 'Amt für Mittelabfluss – Bestenliste', ok: true }, cors);
  }
  if (path !== '/scores') return error(404, 'Nicht zuständig.', cors);

  if (req.method === 'GET') return getBoard(req, store, cors);
  if (req.method !== 'POST' && req.method !== 'DELETE') {
    return error(405, 'Dieses Verfahren ist nicht vorgesehen.', cors);
  }

  // Schreibzugriffe nur aus dem Spiel (Browser schicken immer einen Origin) oder ohne Origin (Werkzeuge).
  if (req.origin && !isAllowedOrigin(req.origin, config.extraOrigins)) {
    return error(403, 'Herkunft nicht zugelassen.', cors);
  }
  if (req.body !== null && new TextEncoder().encode(req.body).length > MAX_BODY_BYTES) {
    return error(413, 'Meldebogen zu umfangreich.', cors);
  }

  const windowMs = config.rateWindowMs ?? DEFAULT_RATE_WINDOW_MS;
  const window = Math.floor(now / windowMs);
  const hits = await store.hit(await ipHash(req.ip, config.ipSalt, window), window);
  if (hits > (config.rateLimit ?? DEFAULT_RATE_LIMIT)) {
    const retry = Math.ceil(((window + 1) * windowMs - now) / 1000);
    return json(429, { error: 'Zu viele Meldungen. Bitte später erneut versuchen.' }, cors, {
      'Retry-After': String(retry),
      'Cache-Control': 'no-store',
    });
  }

  const data = parseJson(req.body);
  if (req.method === 'DELETE') {
    const key = (data as { key?: unknown } | null)?.key;
    if (typeof key !== 'string' || !SAVE_KEY_PATTERN.test(key)) {
      return error(400, 'Spielstand-Schlüssel ungültig.', cors);
    }
    const deleted = await store.delete(key);
    return json(200, { deleted }, cors, { 'Cache-Control': 'no-store' });
  }

  const check = checkSubmission(data);
  if (!check.ok) return error(400, check.error, cors);
  const result = await submit(check.value, store, now);
  return json(200, result, cors, { 'Cache-Control': 'no-store' });
}

async function submit(s: ScoreSubmission, store: ScoreStore, now: number): Promise<SubmitResponse> {
  const old = await store.findByKey(s.key);
  const values = old ? mergeBest(old, s.values) : s.values;
  const entry: Entry = {
    ...values,
    saveKey: s.key,
    publicId: old?.publicId ?? (await publicIdOf(s.key)),
    pseudonym: s.pseudonym,
    behoerde: s.behoerde ?? null,
    version: s.version,
    createdAt: old?.createdAt ?? now,
    updatedAt: now,
  };
  await store.save(entry);

  const places: SubmitResponse['places'] = {};
  const totals: SubmitResponse['totals'] = {};
  for (const c of SCORE_CATEGORIES) {
    if (!inCategory(c, entry)) continue;
    const place = await store.place(c, entry);
    if (place !== null) places[c] = place;
    totals[c] = await store.count(c);
  }
  return { id: entry.publicId, places, totals };
}

async function getBoard(
  req: ApiRequest,
  store: ScoreStore,
  cors: Record<string, string>,
): Promise<ApiResponse> {
  const category = req.query.get('category') ?? 'abfluss';
  if (!isScoreCategory(category)) return error(400, 'Unbekannte Kategorie.', cors);
  const rawLimit = Number(req.query.get('limit') ?? DEFAULT_BOARD_LIMIT);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(Math.max(Math.floor(rawLimit), 1), MAX_BOARD_LIMIT)
    : DEFAULT_BOARD_LIMIT;

  const entries = await store.board(category, limit);
  const rows = entries.map((e, i) => boardRow(category, e, i + 1));
  const id = req.query.get('id');
  let own = null;
  if (id && PUBLIC_ID_PATTERN.test(id)) {
    const listed = rows.find((r) => r.id === id);
    if (listed) own = listed;
    else {
      const entry = await store.findById(id);
      const place = entry ? await store.place(category, entry) : null;
      if (entry && place !== null) own = boardRow(category, entry, place);
    }
  }
  const response: BoardResponse = { category, total: await store.count(category), rows, own };
  // Mit eigener Zeile persönlich, sonst kurz zwischenspeicherbar.
  const cache = id ? 'no-store' : 'public, max-age=30';
  return json(200, response, cors, { 'Cache-Control': cache });
}
