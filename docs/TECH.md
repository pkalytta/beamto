# Amt für Mittelabfluss – Technisches Konzept

> Version 0.1 · Stand: 07.12.2026

## 1. Stack

| Bereich | Wahl | Begründung |
|---|---|---|
| Sprache | **TypeScript 5.9** (strict) | Typsichere Spielinhalte und Formeln |
| Build | **Vite 8** | Schneller Dev-Server mit HMR, einfaches statisches Deployment |
| Szene | **Phaser 3.90** | Iso-Szene, Sprites, Animationen, Input, Kamera |
| UI | **DOM-Overlay mit Preact 11 + @preact/signals** | Stitch liefert HTML und Tailwind, das lässt sich fast 1:1 in Komponenten übernehmen. Klein (~4 KB). |
| CSS | **Tailwind CSS 4** mit eigenen Design-Tokens | Stitch exportiert Tailwind, die Tokens kommen aus [STITCH.md](STITCH.md) |
| Tests | **Vitest** | Spielkern und Balancing headless testen |
| Qualität | ESLint + Prettier | |
| Deploy | **GitHub Pages** über GitHub Actions | Kostenlos und statisch |
| Pixel-Art | **Aseprite** (oder LibreSprite) | Spritesheets und Animationen, Export als JSON-Atlas für Phaser |

## 2. Architektur-Prinzip: Spielkern getrennt von der Darstellung

```
┌────────────────────────────────────────────────────────┐
│  core/   reine Spiellogik, KEIN Phaser, KEIN DOM       │
│          state · tick · economy · events · save        │
└───────────────▲──────────────────────────▲─────────────┘
                │ liest State / sendet     │ liest State /
                │ Aktionen                 │ sendet Aktionen
┌───────────────┴─────────┐   ┌────────────┴─────────────┐
│  scene/  Phaser         │   │  ui/  Preact (DOM)       │
│  Iso-Gebäude, Sprites,  │   │  Panels, Formulare,      │
│  Partikel, Klick-Ofen   │   │  Modals, Ticker, PC-Fenster│
└─────────────────────────┘   └──────────────────────────┘
```

- **Der Spielkern ist deterministisch und headless.** Damit lässt er sich testen, Balancing-Simulationen
  laufen im Zeitraffer, und Offline-Fortschritt ist einfach zu berechnen.
- **Aktionen** (`buyChannel`, `clickBurn`, `answerAudit`, …) sind die einzige Möglichkeit, den Zustand zu ändern.
- **Inhalte sind Daten:** Kanäle, Upgrades, Events, Schlagzeilen und Stufen liegen typisiert in `content/`.
  Neue Inhalte erfordern also keinen neuen Logik-Code.

## 3. Projektstruktur (geplant)

```
beamto/
├─ docs/                 GDD, Technik, Stitch-Briefing
├─ public/
│  └─ assets/            sprites/, fonts/, sfx/
├─ src/
│  ├─ main.ts            Bootstrapping: Phaser + UI mounten
│  ├─ core/
│  │  ├─ state.ts        GameState-Typ, Initialzustand
│  │  ├─ loop.ts         Fixed-Timestep-Tick (100 ms)
│  │  ├─ calendar.ts     Monate, Dezemberfieber, Jahresabschluss
│  │  ├─ economy.ts      Preise, Raten, Multiplikatoren, Budgetformel
│  │  ├─ scandal.ts      Skandal-Meter und Stufen
│  │  ├─ events.ts       Rechnungshof, Effizienz-Unfälle, Fördermittel
│  │  ├─ prestige.ts     Wegloben, Seilschaften, Netzwerk-Baum
│  │  ├─ orgchart.ts     Organigramm: OE-Baum, Leitungsaufwand, Mitzeichnung, Zuständigkeiten
│  │  ├─ offline.ts      Dienstschluss-Berechnung
│  │  ├─ save.ts         Serialisierung, Versionierung, Migrationen
│  │  ├─ rng.ts          Seedbarer Zufall (für Tests)
│  │  └─ format.ts       Deutsche Zahlenformatierung
│  ├─ content/
│  │  ├─ tiers.ts        Behördenstufen
│  │  ├─ channels.ts     Ausgabenkanäle je Stufe
│  │  ├─ upgrades.ts
│  │  ├─ events.ts       Event-Texte und -Optionen
│  │  ├─ headlines.ts    Ticker-Schlagzeilen je Skandal-Stufe
│  │  └─ achievements.ts Verdienstorden
│  ├─ scene/
│  │  ├─ BootScene.ts    Assets laden
│  │  ├─ OfficeScene.ts  Iso-Gebäude, Objekte je Kanal
│  │  ├─ iso.ts          Projektion (Kachel ↔ Bildschirm), Tiefensortierung
│  │  └─ fx.ts           Feuer, Rauch, fliegende Geldscheine
│  ├─ ui/
│  │  ├─ store.ts        Signals, die den Core-State spiegeln
│  │  ├─ components/     Stempel-Button, Formular, PC-Fenster, Aktenreiter …
│  │  └─ screens/        Hauptansicht, Jahresabschluss, Wegloben, Einstellungen …
│  └─ styles/
│     └─ tokens.css      Farben, Fonts, Abstände (aus dem Stitch-Design-System)
├─ tests/                Vitest
├─ scripts/
│  └─ sim.ts             Balancing-Bot: spielt N Jahre, gibt CSV aus
└─ index.html
```

## 4. Spielschleife und Zeit

- **Fester Simulationstakt von 100 ms** (10 Ticks/s), unabhängig von den FPS.
  Phaser `update()` sammelt Delta-Zeit und ruft `core.advance(n Ticks)` auf.
- **Kalender:** 1 Monat = 60 s Echtzeit (konfigurierbar in `content/tiers.ts`).
- **UI-Aktualisierung** gedrosselt auf ca. 10 Hz über Signals, kein DOM-Update pro Frame.
- **Tab im Hintergrund:** Browser drosseln Timer. Wir rechnen mit echter verstrichener Zeit (`performance.now()`).
  Ist der Tab länger als 60 s inaktiv, wird das wie Offline behandelt (Dienstschluss), sonst nachsimuliert.

## 5. Zahlen

- **`number` (float64)** reicht für alle realistischen Beträge (bis ~10³⁰⁸).
  Alle Rechnungen mit Geld laufen über `core/economy.ts`. Sollte das Endgame noch größer werden,
  tauschen wir dort auf `break_eternity.js`.
- **Formatierung** mit deutschen Kurzformen:
  unter 1 Mio. ausgeschrieben (`18.420 €`), darüber `4,56 Mio. €`, `7,80 Mrd. €`, `1,20 Bio. €`, `3,40 Brd. €`, `5,60 Trio. €`,
  ab 10²¹ `1,23 × 10²¹ €`. Es wird abgerundet, damit nie „1.000,00 Mio.“ erscheint. Basis ist `Intl.NumberFormat('de-DE')`.

## 6. Speichern

- **`core/save.ts`** ist rein (kein DOM): Der Speicher wird als Parameter übergeben (`SaveStorage`,
  im Browser `localStorage`, in Tests eine Map). Schlüssel `amt-fuer-mittelabfluss/save`.
- **Format:** JSON-Umschlag `{ format, version, lastSeen, state }`. Maßgeblich ist `state.version`
  (der Umschlag trägt eine Kopie). `Infinity` (z. B. gesperrte Cooldowns) wird als Zeichenkette gespeichert.
- **Migrationen:** `MIGRATIONS[v]` hebt einen rohen Zustand von Version v auf v + 1 an. Bei Strukturänderungen
  `GameState['version']` erhöhen und einen Schritt eintragen. Stände aus neueren Versionen werden abgelehnt.
- **Prüfung:** Beim Laden wird jedes Feld geprüft. Fehlendes kommt aus dem Initialzustand, Unsinn wird korrigiert,
  unbekannte Kanäle fallen weg. Ist der Stand gar nicht lesbar, legt `loadGame` die Rohdaten unter
  `amt-fuer-mittelabfluss/save-beschaedigt` ab und beginnt ein neues Spiel (Meldung im Ticker).
- **Autosave** alle 30 s, außerdem bei `visibilitychange` (verborgen), `pagehide` und `beforeunload`
  (`GameController.attachToPage`).
- **Export und Import** als Base64-String (UTF-8-sicher, Leerzeichen beim Einfügen egal), dazu „Behörde auflösen“
  (Spielstand zurücksetzen) mit Bestätigung. Ein importierter Stand bekommt keine Offline-Zeit gutgeschrieben.
- **Zeitstempel `lastSeen`:** bis hierhin ist der Zustand fortgeschrieben. Bei verborgenem Tab ist das der Zeitpunkt
  des Verbergens, sonst die aktuelle Zeit.

### 6.1 Dienstschluss (Offline-Fortschritt, `core/offline.ts`)

- Beim Laden und bei Rückkehr in einen verborgenen Tab wird die Abwesenheit angerechnet:
  unter 60 s normal nachsimuliert (`advanceTicks`), ab 60 s als Dienstschluss (`applyOffline`).
- Angerechnet werden höchstens **8 h** (`OFFLINE.maxSeconds`, später verlängerbar durch „Vertrauensarbeitszeit“).
  Die angerechnete Zeit wird mit der **Homeoffice-Effizienz 25 %** in Spielzeit umgerechnet: Kalender, Verbrennung und
  Vorgänge laufen also mit einem Viertel des Tempos weiter. Damit ist die offene Frage aus GDD 14
  („Kalender steht oder läuft langsam weiter“) vorerst zugunsten von „läuft langsam“ entschieden.
- Offline entstehen **keine Zufallsereignisse** (Rechnungshof, Unfälle, Fördermittel), die Presse berichtet nicht
  (der Skandal klingt nur ab). Laufende Ereignisse enden planmäßig, Fristen des Rechnungshofs ruhen.
- Am **31.12.** endet die Simulation, der Jahresabschluss bleibt offen.
- Simuliert wird in Schritten von höchstens 1 s Spielzeit, an Monatsgrenzen geteilt. Ein ganzes Jahr sind
  also rund 720 Schritte. Alles ist deterministisch (Zufall steckt im Spielstand).
- Der Bericht (`OfflineReport`: Abwesenheit, angerechnete Sekunden, Spielzeit, Mittelabfluss, Vorgänge,
  Jahresende ja/nein, nicht erreichbare Mitarbeitende) liegt in `game.offlineReport` und wird im
  „Dienstschluss-Bericht“ (`ui/WelcomeBackModal.tsx`) angezeigt.

## 7. Iso-Rendering

- **Kachel-Footprint: 32×16 px** als Raute, so wie bei 32er-Iso üblich. Objekt-Sprites sind 32×32 oder höher (Wände, Gebäude).
- Projektion: `screenX = (x − y) × 16`, `screenY = (x + y) × 8 − z`
- Tiefensortierung über `depth = x + y (+ Layer-Offset)`
- Phaser-Konfiguration: `pixelArt: true`, `roundPixels: true`, **ganzzahliger Zoom** (×2/×3/×4 je nach Viewport)
- Das Gebäude besteht aus **Modulen** (Räume oder Außenobjekte), die zu Kanälen gehören. Mit der Stückzahl
  wechseln sie die Ausbaustufe (z. B. Feuertonne: 1 → 10 → 50 → 100 Einheiten mit je eigenem Sprite).
- **Platzhalter zuerst:** farbige Iso-Klötze mit Beschriftung, bis die Pixel-Art fertig ist.

## 8. Layout und Responsivität

- **Desktop (≥ 1024 px):** Iso-Szene in der Mitte, Panels links und rechts, Statusleiste oben, Ticker unten.
- **Mobil (< 1024 px, Hochformat):** Szene oben (ca. 45 % der Höhe), darunter ein Panel mit Reiter-Navigation
  (Aktenreiter-Tabs) unten fixiert.
- Das Phaser-Canvas skaliert mit `Scale.RESIZE`, der Zoom wird ganzzahlig gewählt.
- Touch: Tippen ersetzt Klicken. Hover-Infos werden auf Mobilgeräten zu Long-Press oder Info-Buttons.

## 9. Balancing-Werkzeug

`npm run sim`: Ein Bot spielt mit einer einfachen Strategie (immer den Kanal mit dem besten Verhältnis aus Preis und Rate kaufen)
im Zeitraffer und gibt aus:

- Zeit bis zu Meilensteinen (erste Million, Stufe freigeschaltet)
- Mittelabflussquote pro Jahr
- Skandal-Verlauf

Damit sehen wir objektiv, ob Kurven zu steil oder zu flach sind.

## 10. Assets und Rechtliches

- Schriften nur von **Google Fonts** (OFL-Lizenz). Auswahl siehe [STITCH.md](STITCH.md).
- Eigene Pixel-Palette mit ca. 32 Farben, abgeleitet aus den UI-Farben.
- **Keine Hoheitszeichen** (Bundesadler, Landeswappen), stattdessen ein eigenes Fantasie-Wappen.
- Keine realen Personen, keine Partei-Logos.

## 11. Meilenstein M0 (erledigt)

- [x] Vite-, TypeScript- und Phaser-Projekt mit Preact und Tailwind
- [x] ESLint (inkl. Regel: `core/` und `content/` dürfen weder Phaser noch Preact importieren), Prettier, Vitest
- [x] GitHub Actions: CI für jeden Push, Deployment auf Pages bei Push auf `main`
- [x] `core/` mit Kalender, Budget, Kanälen, Genehmigungen, Jahresabschluss und 32 Tests
- [x] OfficeScene: Dienstzimmer als Iso-Raster, klickbarer Platzhalter-Ofen, Rauch, Feuer wächst mit den Kanälen
- [x] Erstes DOM-UI: Statusleiste, Kanalliste, Haushaltsüberwachung, Ticker, Jahresabschluss-Dialog

Abweichungen von der Planung:
- `src/game.ts` (Controller zwischen Kern, Szene und UI) und `src/core/simulation.ts` (alle Zustandsänderungen)
  ersetzen vorerst `core/loop.ts`.
- Pixelify Sans wird nur im Schnitt 400 verwendet. Im Fettschnitt sieht das „G“ wie ein „B“ aus.
