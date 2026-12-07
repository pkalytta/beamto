import { createServer } from 'node:http';
import { MAX_BODY_BYTES } from '../../src/net/scoreRules';
import { handle, type ApiResponse } from './api';
import { openNodeDb } from './nodeSqlite';
import { ScoreStore } from './store';

/*
 * Die Bestenliste als kleiner Node-Server mit SQLite: zum lokalen Ausprobieren und als Alternative zum Worker.
 *
 *   npm run scores:dev                               (Port 8787, Datenbank im Speicher)
 *   PORT=8080 SCORES_DB=scores.sqlite IP_SALT=… npx tsx server/src/node.ts
 *
 * Hinter einem Proxy liefert TRUST_PROXY=1 die Adresse aus X-Forwarded-For (nur für das Rate-Limit, gehasht).
 */

const port = Number(process.env.PORT ?? 8787);
const { db } = openNodeDb(process.env.SCORES_DB ?? ':memory:');
const store = new ScoreStore(db);
const config = {
  ipSalt: process.env.IP_SALT ?? 'lokal',
  extraOrigins: (process.env.EXTRA_ORIGINS ?? '').split(',').filter(Boolean),
};

const TOO_LARGE: ApiResponse = {
  status: 413,
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ error: 'Meldebogen zu umfangreich.' }),
};

const server = createServer((req, res) => {
  const chunks: Buffer[] = [];
  let size = 0;
  req.on('data', (chunk: Buffer) => {
    size += chunk.length;
    if (size <= MAX_BODY_BYTES) chunks.push(chunk);
  });
  req.on('end', () => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const forwarded = String(req.headers['x-forwarded-for'] ?? '')
      .split(',')[0]
      ?.trim();
    const ip =
      process.env.TRUST_PROXY && forwarded ? forwarded : (req.socket.remoteAddress ?? null);
    const body =
      req.method === 'GET' || req.method === 'OPTIONS' || size === 0
        ? null
        : Buffer.concat(chunks).toString('utf8');
    const respond =
      size > MAX_BODY_BYTES
        ? Promise.resolve(TOO_LARGE)
        : handle(
            {
              method: req.method ?? 'GET',
              path: url.pathname,
              query: url.searchParams,
              origin: typeof req.headers.origin === 'string' ? req.headers.origin : null,
              body,
              ip,
            },
            store,
            config,
          );
    respond
      .then((r) => {
        res.writeHead(r.status, r.headers);
        res.end(r.status === 204 ? undefined : r.body);
      })
      .catch((err: unknown) => {
        console.error(err);
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Interner Fehler in der Registratur.' }));
      });
  });
});

server.listen(port, () => {
  console.log(`Bestenliste läuft auf http://localhost:${port}`);
});
