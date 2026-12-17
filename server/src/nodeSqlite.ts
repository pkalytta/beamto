import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import type { SqlDb, SqlValue } from './store';

/*
 * `node:sqlite` als `SqlDb`: für die Tests und den kleinen Node-Server (node.ts). Ab Node 22.13 ohne Schalter
 * verfügbar (mit Hinweis „experimental“).
 */

const MIGRATIONS = ['0001_init.sql', '0002_gesamt_behoerde.sql'].map(
  (f) => new URL(`../migrations/${f}`, import.meta.url),
);

/**
 * Spielt die Migrationen der Reihe nach ein. Jede Anweisung einzeln; eine Spalte, die es schon gibt (Datei, die mit
 * einer älteren Fassung angelegt wurde und schon migriert ist), wird übersprungen.
 */
function migrate(raw: DatabaseSync): void {
  for (const url of MIGRATIONS) {
    const statements = readFileSync(url, 'utf8')
      .split('\n')
      .filter((line) => !line.trim().startsWith('--'))
      .join('\n')
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const sql of statements) {
      try {
        raw.exec(sql);
      } catch (err) {
        if (!/duplicate column/i.test(String(err))) throw err;
      }
    }
  }
}

/** Öffnet eine Datenbank (Datei oder „:memory:“) und spielt die Migrationen ein. */
export function openNodeDb(file = ':memory:'): { db: SqlDb; close: () => void } {
  const raw = new DatabaseSync(file);
  migrate(raw);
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
