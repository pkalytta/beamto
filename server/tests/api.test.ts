import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  MAX_BODY_BYTES,
  type BoardResponse,
  type ScoreSubmission,
  type ScoreValues,
  type SubmitResponse,
} from '../../src/net/scoreRules';
import {
  handle,
  isAllowedOrigin,
  mergeBest,
  publicIdOf,
  type ApiConfig,
  type ApiRequest,
} from '../src/api';
import { readLimited, TOO_LARGE } from '../src/body';
import { openNodeDb } from '../src/nodeSqlite';
import { ScoreStore } from '../src/store';
import worker, { configFromEnv } from '../src/worker';

const ORIGIN = 'https://amt.ky6.dev';

function values(over: Partial<ScoreValues> = {}): ScoreValues {
  return {
    dienstjahre: 10,
    gesamt: null,
    abfluss: 1_000_000,
    abflussJahr: 2035,
    dezember: 200_000,
    dezemberJahr: 2034,
    rang: 2,
    rangJahre: 5,
    ruegen: 4,
    projektJahre: 2,
    projekt: 'flughafen',
    ...over,
  };
}

const key = (n: number): string => n.toString(16).padStart(32, '0');

function submission(n: number, over: Partial<ScoreSubmission> = {}): ScoreSubmission {
  return {
    key: key(n),
    pseudonym: `Kim Fristlos ${n}`,
    version: '0.0.1',
    values: values(),
    ...over,
  };
}

let store: ScoreStore;
let close: () => void;
let clock: number;
let config: ApiConfig;

beforeEach(() => {
  const opened = openNodeDb();
  store = new ScoreStore(opened.db);
  close = opened.close;
  clock = 1_800_000_000_000;
  config = { ipSalt: 'test', now: () => clock, rateLimit: 1000 };
});

afterEach(() => close());

function req(over: Partial<ApiRequest>): ApiRequest {
  return {
    method: 'GET',
    path: '/scores',
    query: new URLSearchParams(),
    origin: ORIGIN,
    body: null,
    ip: '203.0.113.7',
    ...over,
  };
}

async function post(body: unknown, over: Partial<ApiRequest> = {}) {
  const r = await handle(
    req({ method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), ...over }),
    store,
    config,
  );
  return { ...r, data: JSON.parse(r.body) as SubmitResponse & { error?: string } };
}

async function board(category: string, extra: Record<string, string> = {}) {
  const r = await handle(
    req({ query: new URLSearchParams({ category, ...extra }) }),
    store,
    config,
  );
  return { ...r, data: JSON.parse(r.body) as BoardResponse & { error?: string } };
}

describe('Bestenliste: Melden', () => {
  it('legt einen Eintrag an und liefert öffentliche Kennung und Plätze', async () => {
    const r = await post(submission(1));
    expect(r.status).toBe(200);
    expect(r.data.id).toBe(await publicIdOf(key(1)));
    expect(r.data.id).toMatch(/^[0-9a-f]{20}$/);
    expect(r.data.places).toEqual({
      abfluss: 1,
      dezember: 1,
      befoerderung: 1,
      ruegen: 1,
      grossprojekt: 1,
    });
    expect(r.headers['Access-Control-Allow-Origin']).toBe(ORIGIN);
  });

  it('aktualisiert denselben Spielstand statt einen neuen Eintrag anzulegen', async () => {
    await post(submission(1));
    clock += 60_000;
    const r = await post(
      submission(1, { pseudonym: 'Neuer Name', values: values({ abfluss: 5_000_000 }) }),
    );
    expect(r.status).toBe(200);
    const b = await board('abfluss');
    expect(b.data.total).toBe(1);
    expect(b.data.rows[0]).toMatchObject({ pseudonym: 'Neuer Name', value: 5_000_000 });
  });

  it('Gesamtverbrennung und Behördenname', async () => {
    await post(
      submission(1, { behoerde: 'Landesamt für Restmittel', values: values({ gesamt: 9e6 }) }),
    );
    await post(submission(2, { values: values({ gesamt: 2e7 }) }));
    const b = await board('gesamt');
    expect(b.data.total).toBe(2);
    expect(b.data.rows.map((r) => [r.value, r.behoerde, r.extra])).toEqual([
      [2e7, null, 10],
      [9e6, 'Landesamt für Restmittel', 10],
    ]);
    // Eine Meldung ohne Gesamtwert (ältere Version) löscht ihn nicht.
    await post(submission(1, { behoerde: 'Neues Amt', values: values() }));
    const e = await store.findByKey(key(1));
    expect(e).toMatchObject({ gesamt: 9e6, behoerde: 'Neues Amt' });
  });

  it('behält je Kategorie den besseren Wert (fertiges Projekt verschwindet nicht)', async () => {
    await post(submission(1, { values: values({ projektJahre: 4, projekt: 'flughafen' }) }));
    await post(
      submission(1, {
        values: values({
          projektJahre: null,
          projekt: null,
          abfluss: 500,
          dezember: null,
          dezemberJahr: null,
        }),
      }),
    );
    const entry = await store.findByKey(key(1));
    expect(entry).toMatchObject({ projektJahre: 4, projekt: 'flughafen', abfluss: 1_000_000 });
    expect(entry?.dezember).toBe(200_000);
  });

  it('lehnt unplausible Meldebögen mit verständlicher Meldung ab', async () => {
    const cases: unknown[] = [
      'kein json',
      { ...submission(1), key: 'abc' },
      { ...submission(1), pseudonym: 'ab' },
      { ...submission(1), pseudonym: 'www.beispiel.de' },
      { ...submission(1), values: values({ abfluss: -5 }) },
      { ...submission(1), values: values({ abfluss: 1e30 }) },
      { ...submission(1), values: values({ rang: 9 }) },
      { ...submission(1), values: values({ rang: 4, rangJahre: 2 }) },
      { ...submission(1), values: values({ dezember: 2_000_000 }) },
      { ...submission(1), values: values({ abflussJahr: 2099 }) },
    ];
    for (const c of cases) {
      const r = await post(c);
      expect(r.status, JSON.stringify(c)).toBe(400);
      expect(r.data.error).toEqual(expect.any(String));
    }
    expect(await store.count('abfluss')).toBe(0);
  });

  it('begrenzt die Größe des Meldebogens', async () => {
    const r = await post({ ...submission(1), pad: 'x'.repeat(MAX_BODY_BYTES) });
    expect(r.status).toBe(413);
  });

  it('begrenzt Schreibzugriffe je IP und Zeitfenster und speichert keine IP', async () => {
    config = { ...config, rateLimit: 3 };
    for (let i = 1; i <= 3; i++) expect((await post(submission(i))).status).toBe(200);
    const blocked = await post(submission(4));
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers['Retry-After'])).toBeGreaterThan(0);
    // Andere Adresse: eigenes Kontingent.
    expect((await post(submission(5), { ip: '198.51.100.1' })).status).toBe(200);
    // Nächstes Zeitfenster: wieder frei.
    clock += 10 * 60 * 1000;
    expect((await post(submission(6))).status).toBe(200);

    const dump = JSON.stringify(await store['db'].all('SELECT * FROM rate_limits'));
    expect(dump).not.toContain('203.0.113.7');
    const entries = JSON.stringify(await store['db'].all('SELECT * FROM entries'));
    expect(entries).not.toContain('203.0.113.7');
  });

  it('weist Schreibzugriffe fremder Origins ab, localhost ist erlaubt', async () => {
    expect((await post(submission(1), { origin: 'https://boese.example' })).status).toBe(403);
    expect((await post(submission(1), { origin: 'http://localhost:5204' })).status).toBe(200);
    expect(isAllowedOrigin('http://127.0.0.1:8080')).toBe(true);
    expect(isAllowedOrigin('https://amt.ky6.dev.boese.example')).toBe(false);
    expect(isAllowedOrigin('http://amt.ky6.dev')).toBe(false);
    expect(isAllowedOrigin('https://vorschau.example', ['https://vorschau.example'])).toBe(true);
  });

  it('löscht den eigenen Eintrag über den Schlüssel', async () => {
    await post(submission(1));
    const r = await handle(
      req({ method: 'DELETE', body: JSON.stringify({ key: key(1) }) }),
      store,
      config,
    );
    expect(JSON.parse(r.body)).toEqual({ deleted: true });
    expect(await store.count('abfluss')).toBe(0);
  });
});

describe('Bestenliste: Abrufen', () => {
  it('sortiert je Kategorie, bei Gleichstand zählt die frühere Meldung', async () => {
    await post(
      submission(1, { values: values({ abfluss: 300, dezember: null, dezemberJahr: null }) }),
    );
    clock += 1000;
    await post(
      submission(2, { values: values({ abfluss: 900, dezember: null, dezemberJahr: null }) }),
    );
    clock += 1000;
    await post(
      submission(3, { values: values({ abfluss: 300, dezember: null, dezemberJahr: null }) }),
    );
    const b = await board('abfluss');
    expect(b.data.rows.map((r) => [r.place, r.pseudonym, r.value])).toEqual([
      [1, 'Kim Fristlos 2', 900],
      [2, 'Kim Fristlos 1', 300],
      [3, 'Kim Fristlos 3', 300],
    ]);
    expect(b.data.rows[0]?.extra).toBe(2035);
    expect(b.headers['Cache-Control']).toContain('max-age');
    // Den geheimen Schlüssel liefert die Liste nie aus.
    expect(b.body).not.toContain(key(1));
  });

  it('Beförderung: höherer Rang vor kürzerer Dienstzeit', async () => {
    await post(submission(1, { values: values({ rang: 2, rangJahre: 2 }) }));
    await post(submission(2, { values: values({ rang: 3, rangJahre: 9 }) }));
    await post(submission(3, { values: values({ rang: 3, rangJahre: 6 }) }));
    await post(submission(4, { values: values({ rang: null, rangJahre: null }) }));
    const b = await board('befoerderung');
    expect(b.data.total).toBe(3);
    expect(b.data.rows.map((r) => [r.pseudonym, r.value, r.extra])).toEqual([
      ['Kim Fristlos 3', 3, 6],
      ['Kim Fristlos 2', 3, 9],
      ['Kim Fristlos 1', 2, 2],
    ]);
  });

  it('liefert die eigene Zeile auch außerhalb der ersten Plätze', async () => {
    for (let i = 1; i <= 5; i++) {
      await post(submission(i, { values: values({ ruegen: 10 * i }) }));
    }
    const ownId = await publicIdOf(key(1));
    const b = await board('ruegen', { limit: '2', id: ownId });
    expect(b.data.rows).toHaveLength(2);
    expect(b.data.own).toMatchObject({ place: 5, value: 10, id: ownId });
    expect(b.headers['Cache-Control']).toBe('no-store');
    const p = await post(submission(1, { values: values({ ruegen: 10 }) }));
    expect(p.data.places.ruegen).toBe(5);
    expect(p.data.totals.ruegen).toBe(5);
  });

  it('prüft Kategorie und Begrenzung', async () => {
    expect((await board('quatsch')).status).toBe(400);
    for (let i = 1; i <= 3; i++) await post(submission(i));
    expect((await board('abfluss', { limit: '0' })).data.rows).toHaveLength(1);
    expect((await board('abfluss', { limit: 'viel' })).data.rows).toHaveLength(3);
  });

  it('beantwortet CORS-Vorabanfragen und unbekannte Pfade', async () => {
    const pre = await handle(req({ method: 'OPTIONS' }), store, config);
    expect(pre.status).toBe(204);
    expect(pre.headers['Access-Control-Allow-Methods']).toContain('POST');
    const foreign = await handle(
      req({ method: 'OPTIONS', origin: 'https://x.example' }),
      store,
      config,
    );
    expect(foreign.headers['Access-Control-Allow-Origin']).toBeUndefined();
    expect((await handle(req({ path: '/admin' }), store, config)).status).toBe(404);
    expect((await handle(req({ method: 'PUT' }), store, config)).status).toBe(405);
  });
});

describe('Bestenliste: Hilfsfunktionen', () => {
  it('mergeBest nimmt je Kategorie den besseren Wert', () => {
    const merged = mergeBest(
      values({ rang: 3, rangJahre: 8, abfluss: 10, abflussJahr: 2030 }),
      values({ rang: 3, rangJahre: 6, abfluss: 5, abflussJahr: 2031, ruegen: 2 }),
    );
    expect(merged).toMatchObject({
      rang: 3,
      rangJahre: 6,
      abfluss: 10,
      abflussJahr: 2030,
      ruegen: 4,
    });
  });

  it('readLimited bricht zu große Bodys ab', async () => {
    const stream = (text: string) => new Blob([text]).stream();
    expect(await readLimited(stream('{"a":1}'))).toBe('{"a":1}');
    expect(await readLimited(stream('x'.repeat(MAX_BODY_BYTES + 1)))).toBe(TOO_LARGE);
    expect(await readLimited(null)).toBeNull();
  });

  it('Worker übersetzt Fetch-Anfragen (mit D1-Attrappe)', async () => {
    const opened = openNodeDb();
    // D1-Attrappe über node:sqlite: prepare().bind().all()/run().
    const fakeD1 = {
      prepare: (sql: string) => {
        const stmt = {
          params: [] as (string | number | null)[],
          bind(...p: (string | number | null)[]) {
            stmt.params = p;
            return stmt;
          },
          all: async <T>() => ({ results: await opened.db.all<T>(sql, stmt.params) }),
          run: async () => opened.db.run(sql, stmt.params),
        };
        return stmt;
      },
    };
    const env = { DB: fakeD1, IP_SALT: 'salz' };
    const res = await worker.fetch(
      new Request('https://scores.amt.ky6.dev/scores', {
        method: 'POST',
        headers: {
          Origin: ORIGIN,
          'Content-Type': 'application/json',
          'CF-Connecting-IP': '192.0.2.1',
        },
        body: JSON.stringify(submission(7)),
      }),
      env,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    const list = await worker.fetch(
      new Request('https://scores.amt.ky6.dev/scores?category=abfluss', {
        headers: { Origin: ORIGIN },
      }),
      env,
    );
    const data = (await list.json()) as BoardResponse;
    expect(data.rows[0]?.pseudonym).toBe('Kim Fristlos 7');
    const big = await worker.fetch(
      new Request('https://scores.amt.ky6.dev/scores', {
        method: 'POST',
        body: 'x'.repeat(MAX_BODY_BYTES + 10),
      }),
      env,
    );
    expect(big.status).toBe(413);
    opened.close();
    expect(
      configFromEnv({ EXTRA_ORIGINS: ' https://a.example, ,https://b.example' }).extraOrigins,
    ).toEqual(['https://a.example', 'https://b.example']);
  });
});
