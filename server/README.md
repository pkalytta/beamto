# Bestenliste – Server (M10)

Kleine JSON-API für die Fun-Bestenliste des Spiels. Gedacht als **Cloudflare Worker mit D1** (SQLite); dieselbe Logik
läuft auch als **Node-Server mit SQLite** (`node:sqlite`). Das Spiel funktioniert ohne Server weiter: Ohne
`VITE_SCORES_URL` beim Build ist die Bestenliste unsichtbar, ist der Server weg, zeigt das Fenster „Bestenliste derzeit
nicht erreichbar“.

## Aufbau

| Datei                           | Inhalt                                                                        |
| ------------------------------- | ----------------------------------------------------------------------------- |
| `../src/net/scoreRules.ts`      | Gemeinsame Regeln mit dem Spiel: Kategorien, Grenzwerte, Pseudonym-Prüfung    |
| `src/api.ts`                    | Laufzeitunabhängige API: Routing, CORS, Rate-Limit, Prüfung, Zusammenführen   |
| `src/store.ts`                  | SQL-Zugriff über eine kleine Schnittstelle (`SqlDb`), Sortierung je Kategorie |
| `src/worker.ts`                 | Cloudflare Worker (Fetch-Handler, D1-Adapter)                                 |
| `src/node.ts`, `nodeSqlite.ts`  | Node-Server mit `node:sqlite` (lokal und als Alternative zum Worker)          |
| `migrations/0001_init.sql`      | Tabellen `entries` und `rate_limits`                                          |
| `migrations/0002_…behoerde.sql` | Spalten `gesamt` (Gesamtverbrennung) und `behoerde` (selbst gewählter Name)   |
| `tests/api.test.ts`             | Tests gegen eine echte SQLite-Datenbank im Speicher (laufen mit `npm test`)   |

Die Tests und die Typprüfung laufen im Hauptprojekt mit (`npm run check` im Wurzelordner). In diesem Ordner wird nur
`wrangler` für den Deploy gebraucht.

## API

```
GET    /scores?category=abfluss&limit=20&id=<öffentliche Kennung>
POST   /scores   { "key": "<32 Hex>", "pseudonym": "Kim Fristlos", "version": "0.0.1", "values": { … } }
DELETE /scores   { "key": "<32 Hex>" }
```

- **Kategorien:** `abfluss` (höchster Jahresabfluss), `dezember` (bester Dezember), `befoerderung` (höchster Rang,
  bei Gleichstand kürzeste Dienstzeit), `ruegen` (Rügen insgesamt), `grossprojekt` (Haushaltsjahre des ältesten
  laufenden Projekts). Bei Gleichstand zählt, wer zuerst gemeldet hat.
- **Ein Eintrag je Spielstand:** Der Schlüssel `key` erzeugt das Spiel zufällig. Eine neue Meldung mit demselben
  Schlüssel aktualisiert den Eintrag; je Kategorie bleibt der bessere Wert. Der Schlüssel wird nie ausgeliefert, die
  Liste zeigt nur eine daraus abgeleitete öffentliche Kennung (`id`), mit der das Spiel die eigene Zeile hervorhebt.
- **Plausibilität statt Betrugsschutz:** Wertebereiche je Kategorie, Zusammenhänge (Dezember ≤ Jahresabfluss,
  Rang 3 frühestens nach zwei Jahren …), Pseudonym 3–24 Zeichen aus Buchstaben, Ziffern, Leerzeichen und `. - ' : _`,
  Sperre für Adressen und grobe Wörter, Meldebogen höchstens 2 KB. Schummeln wird hingenommen.
- **Rate-Limit:** 10 Schreibzugriffe je IP und 10 Minuten. Gezählt wird unter SHA-256(Salz | Zeitfenster | IP); die
  Adresse selbst wird nie gespeichert, alte Zeitfenster werden gelöscht.
- **CORS:** `https://amt.ky6.dev` und `http://localhost:*` bzw. `http://127.0.0.1:*`, weitere über `EXTRA_ORIGINS`.

## Datenschutz

Gespeichert werden nur Pseudonym, Kennzahlen, Spielversion, der zufällige Spielstand-Schlüssel und Zeitstempel. Kein
Konto, keine E-Mail, keine IP-Adresse (nur der kurzlebige Hash fürs Rate-Limit). Spieler:innen können ihren Eintrag im
Spiel jederzeit löschen (`DELETE /scores`).

## Deploy auf Cloudflare (Worker + D1)

Voraussetzung: Cloudflare-Konto; für die Subdomain liegt die Zone `ky6.dev` bei Cloudflare.

```bash
cd server
npm install
npx wrangler login

# 1. Datenbank anlegen; die ausgegebene database_id in wrangler.toml eintragen.
npx wrangler d1 create amt-bestenliste

# 2. Tabellen anlegen (Migrationen; spielt nur noch fehlende ein, auch nach Updates erneut ausführen).
npm run db:migrate

# 3. Geheimes Salz für den IP-Hash setzen (beliebige lange Zufallszeichenfolge).
openssl rand -hex 32 | npx wrangler secret put IP_SALT

# 4. Veröffentlichen.
npm run deploy
```

**Subdomain `scores.amt.ky6.dev`:** in `wrangler.toml` die Zeile
`routes = [{ pattern = "scores.amt.ky6.dev", custom_domain = true }]` einkommentieren und erneut `npm run deploy`, oder
im Dashboard unter Workers & Pages → `amt-bestenliste` → Settings → Domains & Routes → „Custom Domain“ hinzufügen.
Cloudflare legt DNS-Eintrag und Zertifikat selbst an. Bis dahin ist der Worker unter
`https://amt-bestenliste.<konto>.workers.dev` erreichbar.

**Spiel anbinden:** im GitHub-Repository unter Settings → Secrets and variables → Actions → Variables die Variable
`SCORES_URL` = `https://scores.amt.ky6.dev` anlegen. Der Deploy-Workflow setzt sie beim Build als `VITE_SCORES_URL`;
beim nächsten Push auf `main` erscheint die Bestenliste in der Personalakte (Reiter „Rekorde“).

Prüfen:

```bash
curl https://scores.amt.ky6.dev/
curl "https://scores.amt.ky6.dev/scores?category=abfluss&limit=5"
```

Lokal mit Wrangler: `npm run db:migrate:local`, dann `npm run dev` (Port 8787).

## Alternative: Node mit SQLite

Ohne Cloudflare reicht Node 22.13 oder neuer (für `node:sqlite`), z. B. auf einem kleinen VPS hinter einem
Reverse-Proxy mit HTTPS. Aus dem Wurzelordner des Repositorys:

```bash
npm install
PORT=8787 SCORES_DB=/var/lib/amt/scores.sqlite IP_SALT=<zufall> TRUST_PROXY=1 npm run scores:dev
```

`TRUST_PROXY=1` nimmt die Adresse aus `X-Forwarded-For` (nur hinter einem eigenen Proxy setzen). Die Migration läuft
beim Start automatisch.

## Lokal ausprobieren

```bash
npm run scores:dev                                   # Server auf http://localhost:8787, Daten im Speicher
VITE_SCORES_URL=http://localhost:8787 npm run dev    # Spiel mit Bestenliste
```
