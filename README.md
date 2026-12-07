# Amt für Mittelabfluss

Ein Beamten-Simulator als Idle-Game im Browser. Du fängst als Referent:in im fiktiven
**Bundesamt für Mittelabfluss** an, und dein Budget muss bis zum 31.12. weg.
Isometrische Pixel-Grafik, bissige Politsatire, Behördendeutsch.

**Stand:** Meilenstein M0 (Projekt-Setup) ist fertig. Rang 1 ist rudimentär spielbar:
Geldscheine verbrennen, Kanäle kaufen und genehmigen, Jahresabschluss mit neuem Haushaltsansatz.

![Stand M0](docs/screenshots/m0-desktop.png)

## Entwicklung

Voraussetzung: Node.js 22.

```bash
npm install
```

```bash
npm run dev
```

Dann http://localhost:5173 öffnen. Im Dev-Server steht der Spielzustand zum Ausprobieren als `window.game` in der Browser-Konsole bereit,
z. B. `game.state.elapsedInYear = 11 * 60` springt in den Dezember.

| Befehl            | Zweck                                                                   |
| ----------------- | ----------------------------------------------------------------------- |
| `npm run dev`     | Dev-Server mit Hot Reload                                               |
| `npm test`        | Unit-Tests (Vitest) für den Spielkern                                   |
| `npm run lint`    | ESLint                                                                  |
| `npm run format`  | Prettier                                                                |
| `npm run check`   | Alles, was die CI prüft                                                 |
| `npm run build`   | Produktions-Build nach `dist/`                                          |
| `npm run preview` | Produktions-Build lokal ansehen                                         |
| `npm run sim`     | Balancing-Simulation mit Bots (siehe [BALANCING.md](docs/BALANCING.md)) |

## Aufbau

```
src/
├─ content/   Spielinhalte und Balancing-Werte (Daten, keine Logik)
├─ core/      Spielkern: Zustand, Kalender, Wirtschaft, Simulation, Zahlenformat (ohne Phaser, ohne DOM)
├─ scene/     Phaser: isometrische Szene
├─ ui/        Preact: Panels, Formulare, Modals
├─ audio/     Soundeffekte (Mini-Synth), Musik und Audio-Steuerung
├─ styles/    Tailwind mit den Design-Tokens aus Stitch
├─ game.ts    Verbindet Kern, Szene und UI
└─ main.tsx   Einstiegspunkt
tests/        Vitest
```

Der Spielkern darf weder Phaser noch Preact importieren. ESLint prüft das.

## Deployment

Pushes auf `main` werden per GitHub Actions auf GitHub Pages veröffentlicht
(einmalig in den Repo-Einstellungen aktivieren: Settings → Pages → Source: „GitHub Actions“).

## Mitwirkende / Lizenzen

**Musik:** von Kevin MacLeod, jeweils lizenziert unter
[Creative Commons: By Attribution 4.0 (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/):

- „Local Forecast - Elevator“ ([incompetech.com](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1300012))
- „Airport Lounge“ ([incompetech.com](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100806))
- „Covert Affair“ ([incompetech.com](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100795))

Im Spiel steht die Namensnennung unter „Dienstvorschrift → Mitwirkende“. Das Stück lässt sich in der
Systemsteuerung unter „Audio → Warteschleifenmusik“ wählen (Standard: „Local Forecast - Elevator“).

Die Musikdateien liegen unter `public/audio/` (`local-forecast-elevator.mp3`, `airport-lounge.mp3`,
`covert-affair.mp3`; Mono, 64 kbit/s). Pfade, Titel und Quellen stehen in `src/audio/music.ts`
(`MUSIC_TRACKS`). Fehlt eine Datei, spielt das Spiel eine selbst erzeugte Ersatz-Warteschleife.

**Soundeffekte:** selbst erzeugt im Browser mit einem kleinen Synthesizer nach dem Vorbild von jsfxr
(`src/audio/synth.ts`, `src/audio/sfx.ts`).

**Schriften:** Pixelify Sans, Courier Prime und VT323, jeweils unter der SIL Open Font License 1.1 (über Fontsource).

**Software:** Phaser, Preact und Tailwind CSS unter der MIT-Lizenz.

Ton gibt es erst nach dem ersten Klick oder Tastendruck (Autoplay-Regeln der Browser). Lautstärke für Musik und
Effekte, Musikauswahl sowie Stummschaltung stehen in der Systemsteuerung unter „Audio“ und werden getrennt vom Spielstand gespeichert.

## Dokumentation

- [Game Design Document](docs/GDD.md): Spielprinzip, Ressourcen, Inhalte, Karriere, Organigramm
- [Technisches Konzept](docs/TECH.md): Stack, Architektur, Projektstruktur
- [Balancing](docs/BALANCING.md): Bot-Simulation, Befunde und Vorschläge für Rang 1
- [UI-Briefing für Google Stitch](docs/STITCH.md): Design-System und Prompts
- [Stitch-Exporte](docs/stitch/): Entwürfe aus Stitch
