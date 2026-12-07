# UI-Briefing für Google Stitch – „Amt für Mittelabfluss“

> So benutzt du diese Datei: Stitch arbeitet am zuverlässigsten mit **englischen Prompts**. Darum sind die Prompts
> unten auf Englisch, alle **sichtbaren UI-Texte stehen aber auf Deutsch** in Anführungszeichen und sollen so übernommen werden.
>
> **Reihenfolge:** Zuerst den **Master-Prompt (Abschnitt 3)** in ein neues Stitch-Projekt geben, damit Stil und Design-System stehen.
> Danach die **Screen-Prompts (Abschnitt 4)** einzeln im selben Projekt ausführen.
> Stitch hält den Stil innerhalb eines Projekts, wenn man auf „same design system as before“ verweist.
>
> **Stand:** Der Hauptbildschirm wurde mit der Gemeinde-Version erzeugt und liegt unter [`stitch/`](stitch/). Seitdem spielt das
> Spiel in einer **Bundesbehörde**: Die Prompts unten sind darauf angepasst. Den Hauptbildschirm bitte mit dem neuen Prompt 4.1 noch einmal erzeugen.
>
> Die Iso-Spielszene selbst kann Stitch nicht sinnvoll pixeln. Wir lassen dafür einen **Platzhalter-Bereich** entwerfen.

---

## 1. Design-Konzept (Zusammenfassung)

Zwei Bildsprachen, ein Spiel:

| | **Amtsstube (Papier)** | **AmtOS 95 (Retro-Amts-PC)** |
|---|---|---|
| Wofür | Entscheidungen: kaufen, genehmigen, Events, Jahresabschluss, Beförderung | Daten: Statistiken, Haushaltsübersicht, Organigramm, Einstellungen, Spielstand |
| Look | Formulare, Umlaufmappen, Aktenreiter, Stempel, Büroklammern, Schreibmaschinenschrift | Fenster mit Titelleiste, graue Bevel-Buttons, Klötzchen-Fortschrittsbalken, grünes Terminal |
| Buttons | **Stempel**: rechteckig, doppelter Rand in Stempelrot oder -blau, leicht schräg, GROSSBUCHSTABEN | **Bevel-Buttons**: grau, 3D-Kante, gedrückt invertiert |

**Gesamteindruck:** Pixel-Art-Ästhetik, harte Kanten, **keine Rundungen, keine Verläufe, keine weichen Schatten**.
Schatten nur als harter Versatz (4 px, keine Unschärfe). Alle Maße sind Vielfache von 4 px. Bissiger, trockener Behördenhumor in den Texten.

---

## 2. Design-Tokens

### 2.1 Farben

**Amtsstube**

| Token | Hex | Verwendung |
|---|---|---|
| `paper` | `#F3EBD8` | Formularhintergrund |
| `paper-line` | `#CDBF9F` | Formularlinien, Trenner |
| `folder-beige` | `#D9C49A` | Aktendeckel, Karten |
| `folder-green` | `#3F6B4F` | Umlaufmappe, Panels, aktive Aktenreiter |
| `folder-green-dark` | `#2A4A36` | Ränder, Schatten von Grün |
| `ink` | `#2B2420` | Fließtext |
| `ink-blue` | `#24408E` | Kugelschreiber-Akzente, Links, Unterschriften |
| `stamp-red` | `#B8322A` | Stempel „ABGELEHNT“, Warnungen, Rechnungshof |
| `stamp-green` | `#2F7A44` | Stempel „GENEHMIGT“, „VOLLSTÄNDIG ABGEFLOSSEN“ |
| `desk-wood` | `#6B4A2F` | Seitenhintergrund (Schreibtisch), dunkle Rahmen |

**AmtOS 95**

| Token | Hex | Verwendung |
|---|---|---|
| `pc-face` | `#C3C3C3` | Fensterflächen, Buttons |
| `pc-highlight` | `#FFFFFF` | Bevel oben/links |
| `pc-shadow` | `#808080` | Bevel unten/rechts |
| `pc-dark` | `#3A3A3A` | äußere Kante |
| `pc-title` | `#1E3A6E` | Titelleiste aktiv (Amtsblau) |
| `pc-title-inactive` | `#7A8599` | Titelleiste inaktiv |
| `term-bg` | `#0E140F` | Terminal-Hintergrund |
| `term-green` | `#46E06A` | Terminal-Text, Charts |

**Spiel-Akzente**

| Token | Hex | Verwendung |
|---|---|---|
| `fire` | `#F07A22` | Verbrennung, Haupt-Aktion |
| `ember` | `#FFCF3F` | Highlights, Zahlen-Popups, Dezemberfieber |
| `money` | `#7FAF5A` | Haushaltsmittel, Geldbeträge |
| `scandal` | `#D7263D` | Skandal-Meter, Presse |
| `files` | `#C9A227` | Vorgänge (Aktenordner-Gelb) |
| `night` | `#23262B` | Hintergrund hinter der Iso-Szene |

### 2.2 Typografie (alle Google Fonts)

| Rolle | Schrift | Größen |
|---|---|---|
| Überschriften, Buttons, Stempel | **Pixelify Sans** | 32 / 24 / 16 px |
| Formular-Fließtext | **Courier Prime** | 16 / 14 px |
| Zahlen, Beträge, PC-Fenster, Terminal, Ticker | **VT323** | 40 / 32 / 20 / 16 px |

> **Lesbarkeit:** Pixelify Sans nur im **normalen Schnitt (400)** und in **16, 24 oder 32 px** verwenden.
> Im Fettschnitt (700) sieht das große „G“ wie ein „B“ aus („Bemeindeverwaltung“, „BENEHMIBEN“).
> Hervorhebung entsteht über Größe, Farbe und Stempelrahmen, nicht über Fettdruck.
>
> **Zahlen nie in Pixelify Sans:** Dort sind „5“ und „S“ praktisch gleich („2S.000 €“, „6S,3 %“).
> Alle Beträge, Prozente, Zähler und Datumsziffern stehen in **VT323**.

### 2.3 Formen und Effekte

- `border-radius: 0` überall
- Ränder 2 px durchgezogen, Stempel 3 px doppelt
- Schatten: `4px 4px 0 rgba(0,0,0,.35)`, keine Unschärfe
- Stempel leicht gedreht (−3° bis +3°), Tinte mit leicht „ausgefranstem“ Rand
- Papier optional mit dezentem Dither-Rauschen statt Verlauf
- Abstände: 4 / 8 / 12 / 16 / 24 / 32 px

### 2.4 Komponenten

1. **Stempel-Button**: primäre Aktion („GENEHMIGEN“, „VERBRENNEN“, „BEFÖRDERUNG ANNEHMEN“), Varianten Rot, Grün und Blau, deaktiviert verblasst
2. **Formular-Karte**: Papier mit Kopfzeile „Az.: MA-2026/0815“, Feldern mit Unterstrich-Linien und Kästchen zum Ankreuzen
3. **Umlaufmappe-Panel**: grüner Aktendeckel als Container, oben ein Etikett zum Beschriften
4. **Aktenreiter-Tabs**: farbige Reiter, die oben aus einem Ordner ragen
5. **Kanal-Zeile**: Icon (32×32 Pixel), Name, Anzahl, Rate €/s, Preis, Sichtbarkeits-Icon (Auge 1–3), Kaufen-Stempel
6. **AmtOS-Fenster**: Titelleiste mit Icon, Titel und den Buttons „_ □ ×“, Menüleiste „Datei Bearbeiten Ansicht ?“, Statuszeile unten
7. **Klötzchen-Fortschrittsbalken**: segmentierte Blöcke (für Jahresfortschritt, Quote)
8. **Skandal-Meter**: vertikales „Presse-Thermometer“ aus Zeitungsfetzen, vier Zonen, Spitze rot
9. **Abreißkalender**: zeigt Monat und Tag, im Dezember rot glühend
10. **Nachrichtenticker**: Zeitungsband unten, Laufschrift in VT323
11. **Amtliches Schreiben (Modal)**: Briefkopf mit Fantasie-Wappen, Aktenzeichen, Countdown, Antworten als Stempel
12. **Toast „Fördermittelbescheid“**: kleiner gelber Bescheid mit Büroklammer
13. **Mobile Reiterleiste**: Aktenreiter am unteren Rand auf Mappengrün, der aktive Reiter in Papier mit Tintenrand,
    darüber ein Pixel-Icon (12 × 12 Pixel, doppelt skaliert auf 24 px). Hinweis auf Neues als eckiger roter Punkt (12 px).

### 2.5 Regeln für Mobil (unter 1024 px)

- Tap-Flächen mindestens **44 × 44 px** (Stempel und Bevel-Buttons bekommen mobil automatisch diese Mindestgröße).
- Die Iso-Szene bleibt oben sichtbar (40 % der Höhe), nur der Reiterinhalt scrollt. Keine waagerechte Scrollleiste.
- Amtliche Schreiben und Dialoge erscheinen als **Vollbild-Blatt** (Klasse `.sheet`) ohne Rand und Schatten.
- Einblendungen über der Szene dürfen den Verbrennen-Stempel nicht verdecken: mobil kürzere Texte, kein Icon.
- Safe Areas (`env(safe-area-inset-*)`) an Kopfzeile, Reiterleiste und Vollbild-Blättern einhalten.
- Zu welchem Reiter ein Element gehört, steht im Attribut `data-tab`. Auf dem Desktop haben diese Wrapper
  `display: contents` und ändern das Layout nicht.

---

## 3. Master-Prompt (zuerst in Stitch eingeben)

```
Design the UI for a browser idle/incremental game called "Amt für Mittelabfluss"
(German: "Office for Budget Outflow"). It is a biting political satire: the player starts as a
junior desk officer in a fictional German FEDERAL agency, the "Bundesamt für Mittelabfluss"
(seats in Bonn and Berlin), and climbs the career ladder up to state secretary. The only goal
is to spend (literally burn) all tax money before December 31st, otherwise next year's budget
gets cut. With each promotion the player controls a bigger part of the agency's org chart. The center of the screen shows an
isometric pixel-art building (leave a placeholder area for it). All visible UI text must be
in GERMAN, exactly as I write it in quotes.

VISUAL STYLE – pixel-art UI, two visual languages combined:
1) "Amtsstube" (paper bureaucracy) for decisions: cream paper forms (#F3EBD8), beige file
   folders (#D9C49A), green circulation folders (#3F6B4F, dark #2A4A36), typewriter text in
   Courier Prime (#2B2420), blue ballpoint accents (#24408E). Primary buttons look like RUBBER
   STAMPS: uppercase Pixelify Sans, double 3px border, red (#B8322A) or green (#2F7A44) ink,
   slightly rotated, inky edges.
2) "AmtOS 95" (retro 90s government PC) for data: Windows-95-like windows, grey face
   #C3C3C3 with white/grey bevels, title bar in office blue #1E3A6E, VT323 font, segmented
   block progress bars, green-on-black terminal panels (#46E06A on #0E140F).

Accents: fire orange #F07A22, ember yellow #FFCF3F, money green #7FAF5A, scandal red
#D7263D, file-folder yellow #C9A227. Page background: dark wood desk #6B4A2F; behind the
game scene: #23262B.

Rules: NO rounded corners, NO gradients, NO blurred shadows – only hard 4px offset shadows.
2px solid borders. Spacing in multiples of 4px. Crisp, pixelated look. Fonts: Pixelify Sans
in REGULAR weight only, never bold (headings, buttons, stamps; NEVER for digits, its 5 looks like S),
Courier Prime (form text), VT323 (ALL numbers and amounts, PC windows, ticker).
Use a fictional coat of arms (a burning banknote on a file binder, on a shield with stylized
black-red-gold horizontal bands in muted tones) – never real state eagles or the exact national flag.

First screen: the MAIN GAME SCREEN, desktop 1440x900, as described next.
```

---

## 4. Screen-Prompts

### 4.1 Hauptbildschirm Desktop

```
Same design system. MAIN GAME SCREEN, desktop 1440x900.

TOP BAR (AmtOS-style strip across the full width):
- left: fictional coat of arms + "Bundesamt für Mittelabfluss" + subline "Referent:in · Titel 526 01"
  + rank badge "A13"
- tear-off calendar widget: "Haushaltsjahr 2027" / "MÄRZ" / "14"
- big number "Haushaltsmittel: 18.420 €" (money green)
- "Mittelabfluss: 6.580 € (26,3 %)" with a segmented block progress bar
- "Vorgänge: 142" with a yellow folder icon
- "Verbrennung: 312 €/s" with a flame icon

CENTER (about 55% width): placeholder area with dark background #23262B labeled
"Iso-Szene (Phaser) – Dienstzimmer, Dienstsitz Bonn". Overlay a large square stamp-style action button at the
bottom center: "GELDSCHEIN VERBRENNEN" with a small flame icon and "−10 €" hint (money leaves, so always a minus).

LEFT PANEL – green circulation folder labeled "Ausgabenkanäle" with file tabs on top:
"Kanäle", "Personal", "Projekte". List rows (pixel icon, name, owned count, rate, price,
visibility eye icons 1-3, stamp button "KAUFEN"):
- "Papierkorb-Feuer" ×12 · 24 €/s · 202 € · eye 3
- "Kanonenofen im Dienstzimmer" ×5 · 60 €/s · 805 € · eye 2
- "Dienstreise Bonn–Berlin" ×3 · 90 €/s · 2.281 € · eye 1
- "Fortbildung im Tagungshotel" ×1 · 90 €/s · 6.900 € · eye 2
- "Gutachten (klein)" locked: "Genehmigung erforderlich: 50 Vorgänge"

RIGHT PANEL – stack of paper forms "Anträge & Upgrades", each a small form card with an
"Az." number, title, effect line, cost, and a "GENEHMIGEN" stamp button, e.g.
"Brennstoffverordnung (Novelle) – Öfen ×2 – 500 €".
Below: vertical "Skandal-Meter" thermometer, filled from the bottom up to 34 %, with zone
labels "Ruhig", "Lokalpresse" (current), "Hauptstadtpresse", "Untersuchungsausschuss".

BOTTOM: newspaper-style news ticker in VT323: "+++ Bonner wundern sich über Rauch aus
Bundesbehörde +++ Dienstreise nach Berlin für 20-Minuten-Termin +++ Haushaltsausschuss
will Antworten +++".
```

### 4.2 Hauptbildschirm Mobil

```
Same design system. MAIN GAME SCREEN for MOBILE portrait 390x844.
- Compact top bar: "Haushaltsmittel 18.420 €", "MÄRZ" calendar chip, small scandal meter
  bar, "Vorgänge 142".
- Upper 45%: isometric scene placeholder "Iso-Szene" with the stamp button
  "VERBRENNEN" overlapping its bottom edge.
- Lower part: green folder panel with scrollable list of spending channels (same rows as
  desktop, condensed: icon, name, count, price, "KAUFEN" stamp).
- Bottom fixed navigation as file-folder tabs: "Kanäle", "Anträge", "Presse", "Amt-PC".
- Single-line news ticker above the tabs.
```

### 4.3 Event: Rechnungshof-Prüfung (Modal)

```
Same design system. MODAL over the dimmed main screen: an official letter.
Letterhead: fictional coat of arms, "Rechnungshof – Prüfungsgebiet III",
"Az.: RH-III/2027-0412", date "14.03.2027". Red stamp top-right: "EILT!".
Title: "Ankündigung einer Prüfung der Haushalts- und Wirtschaftsführung".
Body text (Courier Prime): "Sehr geehrte Damen und Herren, im Rahmen unserer
Prüfungstätigkeit haben wir Auffälligkeiten bei Titel 526 01, Position
‚Dienstreise Bonn–Berlin‘ festgestellt. Wir bitten um Stellungnahme."
Countdown in a red box: "Frist: 0:27".
Four answer stamps in a 2x2 grid, each with cost line:
"AKTEN SCHREDDERN" (−40 Vorgänge, Risiko: Skandal),
"GEGENGUTACHTEN BEAUFTRAGEN" (−5.000 €),
"ZUSTÄNDIGKEIT KLÄREN" (−20 Vorgänge, verschiebt 2 Monate),
"IGNORIEREN" (red, "Folge: Rüge").
Paperclip graphic on top edge.
```

### 4.4 Event: Effizienz-Unfall (Toast/Banner)

```
Same design system. Small urgent alert card sliding in from the top right, styled as an
AmtOS 95 error dialog: title bar "Störungsmeldung", warning icon, text
"Ein Praktikant hat das Fachverfahren versehentlich fertiggestellt! Es werden jetzt 120 €/s
EINGESPART." Animated-looking red minus value "−120 €/s". One bevel button:
"Change Request einreichen". Also show a second variant: a yellow paper slip with paperclip
"Fördermittelbescheid! – Jetzt abrufen" as a positive clickable bonus.
```

### 4.5 Jahresabschluss

```
Same design system. Full-screen YEAR-END REPORT as a long paper form on a wooden desk.
Header: "Haushaltsabschlussbericht 2027", "Bundesamt für Mittelabfluss · Titel 526 01",
"Az.: HH-2027/ABSCHLUSS".
Table rows with dotted leaders:
"Haushaltsansatz ........ 25.000 €", "Mittelabfluss ........ 25.000 €",
"Mittelabflussquote ........ 100,00 %", "Haushaltsrest ........ 0 €".
Big rotated green stamp across the table: "VOLLSTÄNDIG ABGEFLOSSEN".
Section "Bemerkungen des Rechnungshofs" with two handwritten-style blue ballpoint notes.
Section "Jahresstatistik": biggest channel, burned banknotes "2.318 Scheine", files
"1.204 Vorgänge". Small badge: "Erwähnung im Graubuch der Steuerverschwendung".
Result box: "Neuer Haushaltsansatz 2028: 31.250 € (+25 %)".
Line "Beitrag zur dienstlichen Beurteilung: übertrifft die Anforderungen".
Primary stamp button: "NEUES HAUSHALTSJAHR BEGINNEN".
Also show the failure variant thumbnail: red stamp "HAUSHALTSREST – KÜRZUNG".
```

### 4.6 Beförderung (Prestige)

```
Same design system. PROMOTION / PRESTIGE SCREEN split in two:
LEFT: an ornate but pixel-art certificate "Ernennungsurkunde": "Im Namen der Verwaltung wird
Ihnen hiermit die Leitung des Referats Z 4 ‚Grundsatzfragen des Mittelabflusses‘ im
Bundesamt für Mittelabfluss übertragen. Besoldungsgruppe A16." Seal with the fictional coat
of arms, signature line. Small career ladder graphic: "Referent:in → Referatsleitung →
Abteilungsleitung → Vizepräsidium → Präsidium → Staatssekretariat" with the current step
highlighted. Text block: "Dienstliche Beurteilung: übertrifft die Anforderungen in
herausragender Weise. Sie werden weggelobt. Ihr Nachfolger übernimmt Ihren bisherigen Titel."
Gain line: "+14 Seilschaften". Big stamp button "BEFÖRDERUNG ANNEHMEN".
RIGHT: "Netzwerk" skill tree drawn like a corkboard with red strings connecting pinned
index cards: "Parteibuch", "Stammtisch", "Golfclub", "Schwager im Bauamt",
"Drehtür in die Wirtschaft", "Fraktionsdisziplin", "Ausgabereste übertragen",
"Doppelhaushalt". Each card shows cost in Seilschaften and short effect, unlocked vs locked
states.
```

### 4.7 Amt-PC: Statistik (Fachverfahren)

```
Same design system. AmtOS 95 desktop screen with an office-blue (#1E3A6E) desktop background
with pixel icons "Fachverfahren HAUSHALT-PRO", "Spielstand", "Verdienstorden", "Papierkorb".
One open window "HAUSHALT-PRO v3.11 – Mittelabfluss-Statistik" with menu bar
"Datei Bearbeiten Ansicht ?", tabs "Übersicht | Kanäle | Historie".
Inside: green-on-black terminal chart of yearly budget growth (bar chart, VT323 labels
2027-2034), a table of channels with share of total burn in %, and a status bar
"Benutzer: SB_MEIER · Verbindung: Fax · Letzte Sicherung: 14.03.2027 10:42".
Taskbar at bottom with "Start" button labeled "Dienstbeginn" and a clock.
```

### 4.8 Einstellungen und Spielstand

```
Same design system. AmtOS 95 dialog window "Systemsteuerung – Dienstvorschrift".
Tabs: "Allgemein", "Ton", "Spielstand". Visible tab "Spielstand":
buttons "Jetzt speichern", "Spielstand exportieren", "Spielstand importieren",
a read-only text field with a long base64 save code, a red-bordered danger area
"Behörde auflösen (Spielstand löschen)" with a confirmation checkbox
"Ich bestätige die Auflösung in dreifacher Ausfertigung".
Other tabs hint: sliders "Musik", "Effekte"; checkbox "Zahlen ausschreiben".
Buttons bottom right: "OK", "Abbrechen", "Übernehmen".
```

### 4.9 Titelbildschirm

```
Same design system. TITLE SCREEN, desktop 1440x900. Dark night sky, center: big pixel
logo "Amt für Mittelabfluss" in Pixelify Sans, with a burning banknote and smoke. Under it
a subtitle on a paper strip: "Ein Beamten-Simulator. Ihr Budget muss weg."
Menu as stamps on a paper form: "DIENST ANTRETEN" (continue), "NEUE BEHÖRDE GRÜNDEN",
"DIENSTVORSCHRIFT" (settings). Footer small: "Alle Ähnlichkeiten mit realen Behörden sind
rein zufällig und bedauerlicherweise unvermeidbar."
```

---

### 4.10 Organigramm (ab Rang 2)

```
Same design system. ORG CHART SCREEN, desktop 1440x900, inside an AmtOS 95 window titled
"ORGA-PLAN 2.0 – Organigramm Bundesamt für Mittelabfluss".
A hierarchical org chart drawn with 2px pixel lines: top box "Präsident:in" (greyed out,
not the player's area), below it the highlighted player box "Vizepräsident:in (Sie)",
side box "Stabsstelle Zukunft" (dashed border), below "Abteilung Z – Zentrale Dienste" and
"Abteilung 2 – Steuerung & Strategie", below them "Ref. Z 2 Organisation",
"Ref. Z 6 Bonn-Berlin", "Ref. 21 Fachverfahren", "Ref. 22 Fachverfahren" (both
Fachverfahren boxes with an orange warning badge "Doppelzuständigkeit +50 %"), and
"SG Z 2.1 Türschilder", "SG 21.1 Fax-Anbindung" etc. The player's own subtree is
highlighted, the rest of the agency is grey. Each box: short code, unit name,
small pixel portrait of the head with fictional name, "€/s" and "Vorgänge/s" values.
Empty slots shown as dashed boxes with "+ Referat anhängen". One box is being dragged
(ghost outline). A cross-cutting dotted line labeled "PG Digitale Bürgernähe".
Right sidebar as green folder "Organisationseinheiten": purchasable unit cards
"Abteilung", "Referat", "Sachgebiet", "Stabsstelle", "Arbeitsgruppe",
"Beauftragte:r für …" each with price and "ANHÄNGEN" stamp.
Bottom bar: button "UMORGANISATION DURCHFÜHREN (−12.000 €)" and status
"Leitungsaufwand: +45 %".
```

---

## 5. Was wir von Stitch zurück brauchen

- **HTML/Tailwind-Export** aller Screens (wird in Preact-Komponenten übernommen)
- **Design-System bzw. Theme** (Farben und Fonts), damit wir es mit `src/styles/tokens.css` abgleichen können
- **Screenshots** der Screens in diesem Repo unter `docs/stitch/`

**Hinweis:** Wenn Stitch Rundungen, Verläufe oder weiche Schatten einbaut, mit diesem Satz nachschärfen:
`Remove all rounded corners, gradients and blurred shadows; use hard 4px offset shadows and 2px borders only.`
