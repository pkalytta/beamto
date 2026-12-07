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
├─ styles/    Tailwind mit den Design-Tokens aus Stitch
├─ game.ts    Verbindet Kern, Szene und UI
└─ main.tsx   Einstiegspunkt
tests/        Vitest
```

Der Spielkern darf weder Phaser noch Preact importieren. ESLint prüft das.

## Deployment

Pushes auf `main` werden per GitHub Actions auf GitHub Pages veröffentlicht
(einmalig in den Repo-Einstellungen aktivieren: Settings → Pages → Source: „GitHub Actions“).

## Dokumentation

- [Game Design Document](docs/GDD.md): Spielprinzip, Ressourcen, Inhalte, Karriere, Organigramm
- [Technisches Konzept](docs/TECH.md): Stack, Architektur, Projektstruktur
- [Balancing](docs/BALANCING.md): Bot-Simulation, Befunde und Vorschläge für Rang 1
- [UI-Briefing für Google Stitch](docs/STITCH.md): Design-System und Prompts
- [Stitch-Exporte](docs/stitch/): Entwürfe aus Stitch
