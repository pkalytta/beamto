import { MAX_BODY_BYTES } from '../../src/net/scoreRules';
import { handle, type ApiConfig } from './api';
import { readLimited, TOO_LARGE } from './body';
import { ScoreStore, type SqlDb, type SqlValue } from './store';

/*
 * Cloudflare Worker der Bestenliste (Einstieg für `wrangler deploy`). Übersetzt nur zwischen Fetch-API und der
 * laufzeitunabhängigen Logik in api.ts; die Daten liegen in D1 (SQLite).
 */

/** Ausschnitt der D1-Schnittstelle, den die Bestenliste braucht. */
interface D1PreparedStatement {
  bind(...values: SqlValue[]): D1PreparedStatement;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

export interface Env {
  DB: D1Database;
  /** Geheimes Salz für den IP-Hash (`wrangler secret put IP_SALT`). */
  IP_SALT?: string;
  /** Weitere erlaubte Origins, durch Kommas getrennt (optional). */
  EXTRA_ORIGINS?: string;
}

/** D1 als `SqlDb`. */
export function d1Db(db: D1Database): SqlDb {
  return {
    async all<T>(sql: string, params: readonly SqlValue[] = []): Promise<T[]> {
      return (
        await db
          .prepare(sql)
          .bind(...params)
          .all<T>()
      ).results;
    },
    async run(sql: string, params: readonly SqlValue[] = []): Promise<void> {
      await db
        .prepare(sql)
        .bind(...params)
        .run();
    },
  };
}

export function configFromEnv(env: Pick<Env, 'IP_SALT' | 'EXTRA_ORIGINS'>): ApiConfig {
  return {
    ipSalt: env.IP_SALT || 'bitte-IP_SALT-als-Secret-setzen',
    extraOrigins: (env.EXTRA_ORIGINS ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  };
}

const TOO_LARGE_RESPONSE = JSON.stringify({ error: 'Meldebogen zu umfangreich.' });

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const length = Number(request.headers.get('Content-Length') ?? 0);
    const body =
      request.method === 'GET' || request.method === 'OPTIONS'
        ? null
        : length > MAX_BODY_BYTES
          ? TOO_LARGE
          : await readLimited(request.body);
    if (body === TOO_LARGE) {
      return new Response(TOO_LARGE_RESPONSE, {
        status: 413,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }
    const result = await handle(
      {
        method: request.method,
        path: url.pathname,
        query: url.searchParams,
        origin: request.headers.get('Origin'),
        body,
        ip: request.headers.get('CF-Connecting-IP'),
      },
      new ScoreStore(d1Db(env.DB)),
      configFromEnv(env),
    );
    return new Response(result.status === 204 ? null : result.body, {
      status: result.status,
      headers: result.headers,
    });
  },
};
