# Amt für Mittelabfluss – Technisches Konzept

> Version 0.1 · Stand: 07.12.2026

## 1. Stack

| Bereich | Wahl | Begründung |
|---|---|---|
| Sprache | **TypeScript** (strict) | Typsichere Spielinhalte und Formeln |
| Build | **Vite** | Schneller Dev-Server mit HMR, einfaches statisches Deployment |
| Szene | **Phaser 3** (neueste 3.x) | Iso-Szene, Sprites, Animationen, Input, Kamera |
| UI | **DOM-Overlay mit Preact + @preact/signals** (Empfehlung) | Stitch liefert HTML und Tailwind, das lässt sich fast 1:1 in Komponenten übernehmen. Klein (~4 KB). |
| CSS | **Tailwind CSS v4** mit eigenen Design-Tokens | Stitch exportiert Tailwind, die Tokens kommen aus [STITCH.md](STITCH.md) |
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
│  │  └─ achievements.ts Ehrennadeln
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
  `1.234 €`, `12,3 Tsd. €`, `4,56 Mio. €`, `7,8 Mrd. €`, `1,2 Bio. €`, `3,4 Brd. €`, `5,6 Trio. €`,
  ab da `1,23 × 10²¹ €`. Basis ist `Intl.NumberFormat('de-DE')`.

## 6. Speichern

- **localStorage**, Schlüssel `amt-fuer-mittelabfluss/save`
- JSON mit `version`-Feld. Migrationen bei Strukturänderungen (`migrations[v] → v+1`).
- **Autosave** alle 30 s, außerdem bei `visibilitychange` und `pagehide`.
- **Export und Import** als Base64-String (zum Kopieren), dazu Spielstand zurücksetzen mit Sicherheitsabfrage.
- Ein Zeitstempel beim Speichern dient zur Offline-Berechnung (Dienstschluss).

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

## 11. Nächste Schritte (M0)

1. Vite-, TypeScript- und Phaser-Projekt anlegen, Ordnerstruktur wie oben
2. ESLint, Prettier und Vitest einrichten
3. GitHub-Actions-Workflow für Pages
4. `core/` mit Kalender und Budget und den ersten Tests
5. Leere OfficeScene mit Iso-Raster und einem klickbaren Platzhalter-Ofen
