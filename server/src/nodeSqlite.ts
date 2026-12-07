import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import type { SqlDb, SqlValue } from './store';

/*
 * `node:sqlite` als `SqlDb`: für die Tests und den kleinen Node-Server (node.ts). Ab Node 22.13 ohne Schalter
 * verfügbar (mit Hinweis „experimental“).
 */

const MIGRATION = new URL('../migrations/0001_init.sql', import.meta.url);

/** Öffnet eine Datenbank (Datei oder „:memory:“) und spielt die Migration ein. */
export function openNodeDb(file = ':memory:'): { db: SqlDb; close: () => void } {
  const raw = new DatabaseSync(file);
  raw.exec(readFileSync(MIGRATION, 'utf8'));
  return { db: nodeDb(raw), close: () => raw.close() };
}

export function nodeDb(raw: DatabaseSync): SqlDb {
  return {
    async all<T>(sql: string, params: readonly SqlValue[] = []): Promise<T[]> {
      return raw.prepare(sql).all(...params) as T[];
    },
    async run(sql: string, params: readonly SqlValue[] = []): Promise<void> {
      raw.prepare(sql).run(...params);
    },
  };
}
