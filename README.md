# Amt für Mittelabfluss

Ein Beamten-Simulator als Idle-Game im Browser. Du fängst als Referent:in im fiktiven
**Bundesamt für Mittelabfluss** an, und dein Budget muss bis zum 31.12. weg.
Isometrische Pixel-Grafik, bissige Politsatire, Behördendeutsch.

**Stand:** Rang 1 (Referent:in), Rang 2 (Referatsleitung), Rang 3 (Abteilungsleitung) und Rang 4
(Vizepräsidium, Teil 1) sind spielbar, mit Beförderung, Netzwerk-Baum und Organigramm (Meilensteine M0 bis M9, M11
und M13 Teil 1, siehe
[GDD, Abschnitt 13](docs/GDD.md#13-umfang-und-meilensteine)). Die Bestenliste (M10) ist fertig, ihr Server noch nicht
in Betrieb. Rang 4 Teil 2 (Haushaltsverhandlung) sowie Ränge 5 und 6 folgen.

<img src="docs/screenshots/mobile-iphone13-kanaele.png" alt="Dienstzimmer und Ausgabenkanäle auf dem Smartphone" width="300">

## Was es schon gibt

- **Haushaltsjahr in 12 Minuten:** Jeder Monat dauert eine Minute. Am 31.12. folgt der Jahresabschluss mit
  Mittelabflussquote und neuem Haushaltsansatz. Wer alles ausgibt, bekommt mehr; ein Haushaltsrest wird gekürzt.
  Die **Bedarfsanmeldung** sorgt dafür, dass der Ansatz mit der Behörde wächst. Ist die Kasse leer, herrscht
  Haushaltssperre.
- **Geldscheine verbrennen** per Stempel oder Klick auf den Ofen.
- **26 Ausgabenkanäle:** 8 in Rang 1 vom Papierkorb-Feuer bis zu ungenutzten Software-Lizenzen, 6 weitere in Rang 2
  von der externen Moderation bis zum Dienstwagen-Pool, 6 in Rang 3 vom Rahmenvertrag bis zum Interimsquartier im
  Containerdorf, 6 in Rang 4 von E-Dienstwagen ohne Ladesäulen bis zur behördenweiten Digitalisierungsoffensive. Jeder Kauf zählt schon als Abfluss.
  Die Sachbearbeitung erzeugt **Vorgänge**; jeder Kauf braucht einen **Vergabevermerk** (Vorgänge je 150 €, in Rang 3
  dank Zeichnungsbefugnis je 1.500 €), große Kanäle zusätzlich eine einmalige **Genehmigung**.
- **Dezemberfieber:** Im Dezember verbrennen alle Kanäle doppelt so schnell.
- **Gegenkräfte:** Skandal-Meter mit Presse-Stufen und **Untersuchungsausschuss** (samt Erinnerungslücke),
  Gegenmaßnahmen (Gutachten, Arbeitskreis), **Rechnungshof-Prüfungen** als amtliches Schreiben mit Frist,
  **Effizienz-Unfälle**, bei denen ein Kanal versehentlich spart, und der **Fördermittelbescheid** mit Abfluss-Rausch,
  Zusatzmitteln oder Vorgängen. **Sondermittel** gibt es, wenn die Kasse fast leer ist (gegen Vorgänge und etwas Skandal).
- **Anträge & Upgrades:** 18 Verbesserungen, die bis zur nächsten Beförderung gelten (danach neu beantragen).
- **Beförderung („Wegloben“):** Die dienstliche Beurteilung richtet sich nach dem Abfluss im Rang. Zum Jahreswechsel
  gibt es die **Ernennungsurkunde**: Kanäle, Anträge und Budget übernimmt die Nachfolge, dafür gibt es
  **Seilschaften**. Die schaltet man im **Netzwerk-Baum** frei (Parteibuch, Stammtisch, Golfclub, Drehtür …), und jede
  bringt passiv +2 % auf alle Raten.
- **Organigramm „ORGA-PLAN 2.0“** ab Rang 2: Sachgebiete einrichten, Zuständigkeiten vergeben
  (Doppelzuständigkeit inklusive), Parkinson-Effekt beim Leitungsaufwand. Ab Rang 3 Referate mit eigenen
  Sachgebieten (das alte Referat Z 4 wird eines davon) und befristete Arbeitsgruppen, die sich zum Jahreswechsel
  auflösen. Ab Rang 4 Abteilungen mit eigenen Referaten und Stabsstellen mit fester Zuständigkeit.
  Nach jeder Beförderung bleibt die Struktur,
  aber die Stellen sind unbesetzt („Stelle ausschreiben“).
- **Stellenplan mit Laufbahnen** ab Rang 2 (ersetzt den Kanal „Bürosachbearbeitung (A6)“): Planstellen im
  Organigramm vom einfachen Dienst (Hausmeisterei, Botendienst, Poststelle als weiche Bremse) über Sachbearbeitung
  (A6, A8), Zeichnungsbefugnis (A11, A12) und Referent:innen (A13, A14) bis zu B-Stellen ab Rang 3 (Stabsstelle,
  Beauftragte für Beauftragte). Ausschreiben dauert einen Monat, befristet nach Tarif geht sofort, läuft aber nach
  einem Jahr aus (Kettenbefristung). In der Haushaltssperre gilt die Stellenbesetzungssperre.
- **Wahljahre & Haushaltsereignisse:** Alle vier Jahre Wahlabend mit Hochrechnung; eine von sechs erfundenen Parteien
  (oder die Große Koalition) übernimmt die Hausleitung und bringt per Koalitionsvertrag Vor- und Nachteile. Zum
  Jahresbeginn kommt das **Haushaltsrundschreiben**: vorläufige Haushaltsführung, Nachtragshaushalt, Schuldenbremse,
  Jubiläumsjahr mit Festschrift. Bei hohem Skandal droht eine Haushaltssperre.
- **Lobby:** Erfundene Verbände legen Visitenkarten und Präsentkörbe ab. Angebote bringen Boni, füllen aber die
  „Besucherliste am Empfang“; bei 100 % folgt die **Lobbyaffäre**. Dagegen helfen Lobbyregister und Compliance-Schulung.
- **Projekte im „PROJEKT-PORTAL“:** IT-Projekte ab Rang 1 im V-Modell XXL mit Anbieterwahl (fünf erfundene Firmen),
  ewigem Pilotbetrieb per Change Request, IT-Vorfällen und Altsystemen, die für immer Wartung kosten. Ab Rang 2
  Bau-Großprojekte mit Planänderung, Nachtrag und Brandschutzgutachten bis zur Einweihungsfeier. Projekte laufen über
  Beförderungen weiter; in der Szene stehen Racks mit „PILOT“-Schild, der Keller und Baustellen mit Kran.
- **Beratung im „BERATUNGSPORTAL“:** Rahmenvertrag mit erfundenen Beratungshäusern (McKonsult & Partner, Synergon,
  Dr. Folie & Partner, Kosten-Kreativ, Prüf & Plausibel), ab Rang 2 mit Starterangebot. Verträge verbrennen einen
  Tagessatz, fallen kaum auf, liefern Foliensätze und Testate und verlängern sich von selbst, wenn man die
  Kündigungsfrist verpasst. Jeder Vertrag füllt das **Diensthandy**; bei 100 % folgt die **Berateraffäre** mit
  Untersuchungsausschuss „Diensthandy“. Dagegen helfen Handy-Reset und der nachträgliche Vergabevermerk. In der Szene
  zieht ein gläserner Projektraum mit Flipchart „SYNERGIEN“ in den Leerstand.
- **Iso-Szene wächst mit:** In Rang 2 zoomt die Kamera heraus auf den ganzen Flur mit Büros je Sachgebiet, in Rang 3
  auf die ganze Etage mit einem Flur je Referat, Abteilungsleitung mit Vorzimmer, Foyer und Containerdorf, in Rang 4
  auf einen Gebäudeflügel mit drei aufgeschnittenen Geschossen, Kantine und Pendelbus; ein Klick
  auf ein Objekt in der Szene markiert den passenden Kanal und spielt seinen Effekt ab.
- **Lebendiges Amt:** Geldscheine fliegen in Öfen und Papierkörbe, und jedes Objekt verbraucht Geld auf seine Art:
  Stempel und Vorgänge am Schreibtisch, Flugtickets an der Reisestelle, Broschüren direkt ins Altpapier, Dienstwagen
  auf Ehrenrunde. Kleine Figuren tippen, moderieren, filmen und ducken sich, wenn die Presse vor der Tür steht.
- **Namen für alle:** Die Spielfigur heißt, wie sie will (oder wie die Personalstelle würfelt), und steht so in Kopfzeile,
  Urkunde, Beurteilung und Schlagzeilen. Sprechende Namen für Leitungen und Figuren (Antippen zeigt ein Namensschild
  mit Spruch), Satire-Langnamen für Referate, Sachgebiete und Arbeitsgruppen („SG 22.3 – Vorgangsbegleitende
  Vorgangsbegleitung“), auch auf den Türschildern der Szene.
- **Umgebung des Amts:** Rund um das Gebäude wächst mit dem Rang eine Pixel-Stadt mit: erst der Innenhof des
  Altbaus, dann Vorplatz mit Zaun, Pforte, Fahnenmasten, Bushaltestelle „Amtsweg“ und Straße, ab Rang 3 die
  Nachbarämter (Bundesamt für Vorläufigkeit und Kolleg:innen). Die Jahreszeiten folgen dem Spielkalender, mit
  Herbstlaub und im Dezember Schnee und Lichterketten; dazu ein vorbeifahrendes Auto und Tauben.
- **Flurfunk:** Das Personal sagt ab und zu etwas in kleinen Pixel-Sprechblasen (über 350 Sprüche je Tätigkeit und Lage:
  Dezemberfieber, leere Kasse, Presse vor der Tür, Skandal, Wahljahr …) und kommentiert, was man kauft und beschließt
  („Ein weiterer Berater wird sicher helfen.“). Abschaltbar in den Einstellungen.
- **Verdienstorden** (33 Erfolge in drei Stufen: Ehrennadeln +2 % Vorgänge, Verdienstmedaillen +3 % Verbrennung,
  Verdienstkreuze je ein Sondereffekt wie stärkeres Dezemberfieber oder billigere Kanäle) und die **Personalakte** mit
  Statistik und Beurteilungen.
- **Bestenliste** (freiwillig, aus der Personalakte): Pseudonym plus Rekorde in fünf Kategorien, vom „Bundesverdienst
  um den Mittelabfluss“ (höchster Jahresabfluss) bis zur „Ewigen Baustelle in Gold“ (längstes unfertiges Projekt).
  Gesendet wird nur nach ausdrücklichem Klick; kein Konto, keine Daten außer dem Pseudonym. Ohne Server
  (`VITE_SCORES_URL`) bleibt sie unsichtbar. Server: [server/README.md](server/README.md).
- **Einarbeitungs-Mappe** als kurzes Tutorial für die ersten Schritte.
- **Dienstanweisung:** Hilfe mit Kapiteln zu allen Systemen und Glossar der Haushaltsbegriffe (Zahlen direkt aus dem
  Spielkern), Kontext-„?“ an Kennzahlen, „Warum ist mein Ansatz so?“ mit der echten Rechnung am Jahresabschluss und
  einmalige Umlaufzettel beim ersten Kontakt mit neuen Systemen.
- **Eilmeldungen-Ticker** mit über 180 Vorlagen, die auf das Spielgeschehen reagieren.
- **Advent:** Im Dezember des Spielkalenders lässt sich einmal je Haushaltsjahr die **Weihnachtsfeier** beantragen
  (zählt als Abfluss, danach Glühweinrausch, manchmal Pressefotos). Vom 1. bis 26.12. (echtes Datum) steht vor dem
  Amt ein Weihnachtsbaum, der mit dem Rang wächst, das Personal trägt Mützen, Flurfunk und Ticker sind
  weihnachtlich. Im Dev-Server schaltet `?xmas=1` das auch außerhalb des Advents ein.
- **Dienstschluss:** Offline läuft das Amt mit 25 % weiter (bis zu 8 h), Bericht bei der Rückkehr.
- **Speichern** automatisch alle 30 Sekunden und beim Verlassen der Seite, dazu **Export und Import** als Code.
- **Mobil:** Szene oben fest, Reiterleiste unten (Kanäle, Haushalt, Presse, Akte).
- **Hinweis-Punkte:** kleine rote Punkte an Knöpfen, Karten und Reitern, wo es Neues gibt (Projekt live, Seilschaften
  ausgebbar, neuer Kanal, neuer Orden …). Verschwinden beim Ansehen, gemerkt je Gerät, abschaltbar.
- **Ton:** selbst erzeugte Soundeffekte und Warteschleifenmusik. Standard: alle Stücke im Wechsel in zufälliger
  Reihenfolge; ein einzelnes Stück lässt sich auch festlegen.

## Entwicklung

Voraussetzung: Node.js 22.

```bash
npm install
```

```bash
npm run dev
```

Dann http://localhost:5173 öffnen. Im Dev-Server steht der Spielzustand zum Ausprobieren als `window.game` in der Browser-Konsole bereit,
z. B. `game.state.elapsedInYear = 11 * 60` springt in den Dezember. Der Ton steckt in `window.audio`.

| Befehl               | Zweck                                                      |
| -------------------- | ---------------------------------------------------------- |
| `npm run dev`        | Dev-Server mit Hot Reload                                  |
| `npm test`           | Unit-Tests (Vitest)                                        |
| `npm run lint`       | ESLint                                                     |
| `npm run format`     | Prettier                                                   |
| `npm run typecheck`  | TypeScript für Spiel und Skripte                           |
| `npm run check`      | Alles, was die CI prüft: Lint, Format, Typen, Tests        |
| `npm run build`      | Produktions-Build nach `dist/`                             |
| `npm run preview`    | Produktions-Build lokal ansehen                            |
| `npm run sim`        | Balancing-Simulation mit Bots (`idle`, `greedy`, `active`) |
| `npm run scores:dev` | Bestenlisten-Server lokal (Node mit SQLite, Port 8787)     |

### Balancing-Simulation

Die Bots spielen ganze Haushaltsjahre durch den echten Spielkern, deterministisch je Seed. Details und Ergebnisse
stehen in [BALANCING.md](docs/BALANCING.md).

```bash
npm run sim                                    # 3 Strategien × Seeds 1–3 × 6 Jahre
npm run sim -- --seeds 7 --summary             # nur die Median-Tabelle über Seeds 1–7
npm run sim -- --set BALANCE.eurosPerFile=200  # Konstante nur für diesen Lauf ändern
npm run sim -- --what-if unitRetention=0.8     # Regel, die es im Kern (noch) nicht gibt
npm run sim -- --preset alt                    # alte Konstanten zum Vergleich
npm run sim -- --start-rank 3                  # gleich im Rang 3 beginnen (mit dessen Startansatz)
npm run sim -- --markdown                      # Tabellen für die Doku
```

`--set`, `--what-if` und `--preset` ändern nur den laufenden Prozess, nie `src/`.

## Aufbau

```
src/
├─ core/      Spielkern: Zustand, Kalender, Wirtschaft, Ereignisse, Skandal, Speichern, Offline
│             (rein und deterministisch, seedbarer Zufall, ohne Phaser und ohne DOM)
├─ content/   Spielinhalte und Balancing-Werte (Daten, keine Logik)
├─ scene/     Phaser: isometrisches Dienstzimmer
├─ ui/        Preact: Panels, Formulare, Modals, mobile Reiter
├─ net/       Bestenliste: gemeinsame Regeln mit dem Server, Kennzahlen, Verbindung (einziger Netzcode)
├─ audio/     Soundeffekte (Mini-Synth), Musik und Audio-Steuerung
├─ styles/    Tailwind mit den Design-Tokens aus Stitch
├─ game.ts    Verbindet Kern, Szene und UI (Spielschleife, Autosave)
└─ main.tsx   Einstiegspunkt
scripts/
├─ sim.ts     Balancing-Simulation (Kommandozeile)
└─ sim/       Bots, Presets, Überschreiben von Konstanten
server/       Bestenlisten-Server: Cloudflare Worker mit D1 oder Node mit SQLite (eigene Anleitung)
tests/        Vitest (dazu server/tests/)
public/audio/ Musikdateien
```

Der Spielkern darf weder Phaser noch Preact importieren. ESLint prüft das.

## Deployment

Pushes auf `main` werden per GitHub Actions auf GitHub Pages veröffentlicht
(einmalig in den Repo-Einstellungen aktivieren: Settings → Pages → Source: „GitHub Actions“).

Die Bestenliste erscheint nur, wenn beim Build `VITE_SCORES_URL` gesetzt ist. Der Deploy-Workflow liest sie aus der
Repository-Variable `SCORES_URL` (Settings → Secrets and variables → Actions → Variables), z. B.
`https://scores.amt.ky6.dev`. Lokal: `VITE_SCORES_URL=http://localhost:8787 npm run dev` neben `npm run scores:dev`.

## Mitwirkende / Lizenzen

**Musik:** von Kevin MacLeod, jeweils lizenziert unter
[Creative Commons: By Attribution 4.0 (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/):

- „Local Forecast - Elevator“ ([incompetech.com](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1300012))
- „Airport Lounge“ ([incompetech.com](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100806))
- „Covert Affair“ ([incompetech.com](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100795))

Im Spiel steht die Namensnennung unter „Dienstvorschrift → Mitwirkende“. In der Systemsteuerung unter
„Audio → Warteschleifenmusik“ laufen standardmäßig alle Stücke im Wechsel (zufällige Reihenfolge, jedes Stück einmal,
dann neu gemischt); alternativ läuft ein festgelegtes Stück in Dauerschleife.

Die Musikdateien liegen unter `public/audio/` (`local-forecast-elevator.mp3`, `airport-lounge.mp3`,
`covert-affair.mp3`; Mono, 64 kbit/s). Pfade, Titel und Quellen stehen in `src/audio/music.ts`
(`MUSIC_TRACKS`). Lässt sich ein Stück nicht abspielen, kommt das nächste; geht keins, spielt das Spiel eine selbst
erzeugte Ersatz-Warteschleife.

**Soundeffekte:** selbst erzeugt im Browser mit einem kleinen Synthesizer nach dem Vorbild von jsfxr
(`src/audio/synth.ts`, `src/audio/sfx.ts`).

**Schriften:** Pixelify Sans, Courier Prime und VT323, jeweils unter der SIL Open Font License 1.1 (über Fontsource).

**Software:** Phaser, Preact und Tailwind CSS unter der MIT-Lizenz.

Ton gibt es erst nach dem ersten Klick oder Tastendruck (Autoplay-Regeln der Browser). Lautstärke für Musik und
Effekte, Musikauswahl sowie Stummschaltung stehen in der Systemsteuerung unter „Audio“ und werden getrennt vom Spielstand gespeichert.

## Satire

Alle Behörden, Figuren, Orte und Schlagzeilen sind erfunden. Das Spiel nennt keine echten Personen, keine echten
Parteien und keine Hoheitszeichen (Leitplanken in [GDD, Abschnitt 1.2](docs/GDD.md#12-satire-leitplanken)).

## Dokumentation

- [Game Design Document](docs/GDD.md): Spielprinzip, Ressourcen, Inhalte, Karriere, Organigramm, Meilensteine
- [Technisches Konzept](docs/TECH.md): Stack, Architektur, Projektstruktur
- [Balancing](docs/BALANCING.md): Bot-Simulation, Befunde und übernommene Werte für Rang 1
- [UI-Briefing für Google Stitch](docs/STITCH.md): Design-System und Prompts
- [Stitch-Exporte](docs/stitch/): Entwürfe aus Stitch
- [Screenshots](docs/screenshots/)
