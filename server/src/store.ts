import type { BoardRow, ScoreCategory, ScoreValues } from '../../src/net/scoreRules';

/*
 * Ablage der Bestenliste in SQL (SQLite-Dialekt). Läuft gleich auf Cloudflare D1 und auf `node:sqlite`; beide
 * werden über die kleine Schnittstelle `SqlDb` angesprochen (Adapter in worker.ts und nodeSqlite.ts).
 */

export type SqlValue = string | number | null;

/** Kleinste gemeinsame Schnittstelle von D1 und node:sqlite. */
export interface SqlDb {
  all<T>(sql: string, params?: readonly SqlValue[]): Promise<T[]>;
  run(sql: string, params?: readonly SqlValue[]): Promise<void>;
}

/** Ein Eintrag der Bestenliste: ein Spielstand. */
export interface Entry extends ScoreValues {
  /** Geheimer Spielstand-Schlüssel (nie ausgeliefert). */
  saveKey: string;
  /** Öffentliche Kennung, aus dem Schlüssel abgeleitet. */
  publicId: string;
  pseudonym: string;
  behoerde: string | null;
  version: string;
  createdAt: number;
  updatedAt: number;
}

interface Column {
  readonly column: string;
  readonly desc: boolean;
  readonly get: (e: Entry) => SqlValue;
}

interface CategorySql {
  /** Wer in dieser Kategorie mitspielt. */
  readonly where: string;
  /** Sortierschlüssel, wichtigster zuerst. Bei Gleichstand zählt, wer zuerst gemeldet hat. */
  readonly order: readonly Column[];
  /** Wert und Zusatz für die Anzeige. */
  readonly value: (e: Entry) => number;
  readonly extra: (e: Entry) => number | string | null;
}

const tieBreak: readonly Column[] = [
  { column: 'created_at', desc: false, get: (e) => e.createdAt },
  { column: 'public_id', desc: false, get: (e) => e.publicId },
];

export const CATEGORY_SQL: Readonly<Record<ScoreCategory, CategorySql>> = {
  gesamt: {
    where: 'gesamt IS NOT NULL',
    order: [{ column: 'gesamt', desc: true, get: (e) => e.gesamt }, ...tieBreak],
    value: (e) => e.gesamt ?? 0,
    extra: (e) => e.dienstjahre,
  },
  abfluss: {
    where: 'abfluss IS NOT NULL',
    order: [{ column: 'abfluss', desc: true, get: (e) => e.abfluss }, ...tieBreak],
    value: (e) => e.abfluss ?? 0,
    extra: (e) => e.abflussJahr,
  },
  dezember: {
    where: 'dezember IS NOT NULL',
    order: [{ column: 'dezember', desc: true, get: (e) => e.dezember }, ...tieBreak],
    value: (e) => e.dezember ?? 0,
    extra: (e) => e.dezemberJahr,
  },
  befoerderung: {
    where: 'rang IS NOT NULL',
    order: [
      { column: 'rang', desc: true, get: (e) => e.rang },
      { column: 'rang_jahre', desc: false, get: (e) => e.rangJahre },
      ...tieBreak,
    ],
    value: (e) => e.rang ?? 0,
    extra: (e) => e.rangJahre,
  },
  ruegen: {
    where: 'ruegen > 0',
    order: [{ column: 'ruegen', desc: true, get: (e) => e.ruegen }, ...tieBreak],
    value: (e) => e.ruegen,
    extra: (e) => e.dienstjahre,
  },
  grossprojekt: {
    where: 'projekt_jahre IS NOT NULL',
    order: [{ column: 'projekt_jahre', desc: true, get: (e) => e.projektJahre }, ...tieBreak],
    value: (e) => e.projektJahre ?? 0,
    extra: (e) => e.projekt,
  },
};

/** Nimmt `entry` in dieser Kategorie teil? (wie `where`, für Prüfungen ohne Datenbank) */
export function inCategory(category: ScoreCategory, e: Entry): boolean {
  switch (category) {
    case 'gesamt':
      return e.gesamt !== null;
    case 'abfluss':
      return e.abfluss !== null;
    case 'dezember':
      return e.dezember !== null;
    case 'befoerderung':
      return e.rang !== null;
    case 'ruegen':
      return e.ruegen > 0;
    case 'grossprojekt':
      return e.projektJahre !== null;
  }
}

function orderBy(category: ScoreCategory): string {
  return CATEGORY_SQL[category].order
    .map((c) => `${c.column} ${c.desc ? 'DESC' : 'ASC'}`)
    .join(', ');
}

/**
 * Bedingung „steht vor `entry`“ als lexikographischer Vergleich über die Sortierschlüssel, z. B.
 * `rang > ? OR (rang = ? AND (rang_jahre < ? OR …))`.
 */
function before(category: ScoreCategory, entry: Entry): { sql: string; params: SqlValue[] } {
  const cols = CATEGORY_SQL[category].order;
  const params: SqlValue[] = [];
  const build = (i: number): string => {
    const c = cols[i]!;
    const v = c.get(entry);
    const cmp = `${c.column} ${c.desc ? '>' : '<'} ?`;
    params.push(v);
    if (i === cols.length - 1) return cmp;
    params.push(v);
    return `(${cmp} OR (${c.column} = ? AND ${build(i + 1)}))`;
  };
  return { sql: build(0), params };
}

const COLUMNS = [
  'save_key',
  'public_id',
  'pseudonym',
  'behoerde',
  'version',
  'dienstjahre',
  'gesamt',
  'abfluss',
  'abfluss_jahr',
  'dezember',
  'dezember_jahr',
  'rang',
  'rang_jahre',
  'ruegen',
  'projekt_jahre',
  'projekt',
  'created_at',
  'updated_at',
] as const;

interface EntryRow {
  save_key: string;
  public_id: string;
  pseudonym: string;
  behoerde: string | null;
  version: string;
  dienstjahre: number;
  gesamt: number | null;
  abfluss: number | null;
  abfluss_jahr: number | null;
  dezember: number | null;
  dezember_jahr: number | null;
  rang: number | null;
  rang_jahre: number | null;
  ruegen: number;
  projekt_jahre: number | null;
  projekt: string | null;
  created_at: number;
  updated_at: number;
}

function fromRow(r: EntryRow): Entry {
  return {
    saveKey: r.save_key,
    publicId: r.public_id,
    pseudonym: r.pseudonym,
    behoerde: r.behoerde,
    version: r.version,
    dienstjahre: r.dienstjahre,
    gesamt: r.gesamt,
    abfluss: r.abfluss,
    abflussJahr: r.abfluss_jahr,
    dezember: r.dezember,
    dezemberJahr: r.dezember_jahr,
    rang: r.rang,
    rangJahre: r.rang_jahre,
    ruegen: r.ruegen,
    projektJahre: r.projekt_jahre,
    projekt: r.projekt,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function toParams(e: Entry): SqlValue[] {
  return [
    e.saveKey,
    e.publicId,
    e.pseudonym,
    e.behoerde,
    e.version,
    e.dienstjahre,
    e.gesamt,
    e.abfluss,
    e.abflussJahr,
    e.dezember,
    e.dezemberJahr,
    e.rang,
    e.rangJahre,
    e.ruegen,
    e.projektJahre,
    e.projekt,
    e.createdAt,
    e.updatedAt,
  ];
}

/** Zeile für die Anzeige. */
export function boardRow(category: ScoreCategory, e: Entry, place: number): BoardRow {
  const sql = CATEGORY_SQL[category];
  return {
    place,
    id: e.publicId,
    pseudonym: e.pseudonym,
    behoerde: e.behoerde,
    value: sql.value(e),
    extra: sql.extra(e),
  };
}

/** Zugriff auf Einträge und Rate-Limit-Zähler. */
export class ScoreStore {
  constructor(private readonly db: SqlDb) {}

  async findByKey(saveKey: string): Promise<Entry | null> {
    const rows = await this.db.all<EntryRow>('SELECT * FROM entries WHERE save_key = ?', [saveKey]);
    return rows[0] ? fromRow(rows[0]) : null;
  }

  async findById(publicId: string): Promise<Entry | null> {
    const rows = await this.db.all<EntryRow>('SELECT * FROM entries WHERE public_id = ?', [
      publicId,
    ]);
    return rows[0] ? fromRow(rows[0]) : null;
  }

  /** Legt an oder überschreibt (derselbe Spielstand-Schlüssel). */
  async save(e: Entry): Promise<void> {
    const updates = COLUMNS.filter((c) => c !== 'save_key' && c !== 'created_at')
      .map((c) => `${c} = excluded.${c}`)
      .join(', ');
    await this.db.run(
      `INSERT INTO entries (${COLUMNS.join(', ')}) VALUES (${COLUMNS.map(() => '?').join(', ')})
       ON CONFLICT(save_key) DO UPDATE SET ${updates}`,
      toParams(e),
    );
  }

  async delete(saveKey: string): Promise<boolean> {
    const found = await this.findByKey(saveKey);
    if (!found) return false;
    await this.db.run('DELETE FROM entries WHERE save_key = ?', [saveKey]);
    return true;
  }

  /** Die ersten `limit` Einträge einer Kategorie. */
  async board(category: ScoreCategory, limit: number): Promise<Entry[]> {
    const rows = await this.db.all<EntryRow>(
      `SELECT * FROM entries WHERE ${CATEGORY_SQL[category].where} ORDER BY ${orderBy(category)} LIMIT ?`,
      [limit],
    );
    return rows.map(fromRow);
  }

  async count(category: ScoreCategory): Promise<number> {
    const rows = await this.db.all<{ n: number }>(
      `SELECT COUNT(*) AS n FROM entries WHERE ${CATEGORY_SQL[category].where}`,
    );
    return Number(rows[0]?.n ?? 0);
  }

  /** Platz eines Eintrags (1 = vorn). null = nimmt in dieser Kategorie nicht teil. */
  async place(category: ScoreCategory, e: Entry): Promise<number | null> {
    if (!inCategory(category, e)) return null;
    const cond = before(category, e);
    const rows = await this.db.all<{ n: number }>(
      `SELECT COUNT(*) AS n FROM entries WHERE ${CATEGORY_SQL[category].where} AND ${cond.sql}`,
      cond.params,
    );
    return Number(rows[0]?.n ?? 0) + 1;
  }

  /** Zählt einen Zugriff im Zeitfenster und liefert den neuen Stand. Ältere Fenster werden gelöscht. */
  async hit(ipHash: string, window: number): Promise<number> {
    await this.db.run('DELETE FROM rate_limits WHERE time_window < ?', [window]);
    const rows = await this.db.all<{ hits: number }>(
      `INSERT INTO rate_limits (ip_hash, time_window, hits) VALUES (?, ?, 1)
       ON CONFLICT(ip_hash, time_window) DO UPDATE SET hits = hits + 1
       RETURNING hits`,
      [ipHash, window],
    );
    return Number(rows[0]?.hits ?? 1);
  }
}
