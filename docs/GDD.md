# Amt für Mittelabfluss – Game Design Document

> Version 0.4 · Stand: 07.12.2026 · Status: Entwurf zur Abstimmung
> Änderung gegenüber 0.1: Das Spiel spielt komplett in **einer Bundesbehörde**. Prestige ist die **eigene Karriere** darin,
> das **Organigramm** ist die zentrale Ausbauachse.
> Änderung in 0.3: Das Organigramm bleibt bei einer Beförderung als Struktur erhalten. Die Zuordnung von Kanälen zu Referaten gibt nur einen Bonus.
> Änderung in 0.4: Lobby als zweite Gegenkraft, Ensemble, mobile Reiterleiste, Großprojekte, Haushaltsereignisse und Wahljahre, Einarbeitungs-Mappe,
> Verdienstorden und Personalakte, Offline-Kalender läuft langsam weiter, Audio- und Grafik-Entscheidungen.

## 1. Pitch

Du fängst als kleine:r **Referent:in im Bundesamt für Mittelabfluss** an und verwaltest einen einzigen Haushaltstitel.
Deine einzige Aufgabe: **Das Budget muss bis zum 31.12. weg.** Wer Mittel übrig lässt, bekommt im nächsten Jahr weniger.

Also verbrennst du Steuergeld. Erst ganz wörtlich im Kanonenofen deines Dienstzimmers, später mit Dienstreisen
zwischen Bonn und Berlin, Fachtagungen, Beraterverträgen, Fachverfahren und Behördenneubauten. Wer das gut macht,
wird **befördert** (bzw. weggelobt): Referatsleitung → Abteilungsleitung → Vizepräsidium → Präsidium → Staatssekretariat.
Mit jedem Rang wächst dein Teil des **Organigramms**, und die Kamera zoomt vom Dienstzimmer bis auf den ganzen Behördencampus.

- **Genre:** Incremental- oder Idle-Game mit aktiven Anteilen
- **Darstellung:** Isometrische Pixel-Grafik (2.5D, 32×32-Tiles), UI als HTML-Overlay
- **Ton:** Bissige Politsatire, Behördendeutsch als Stilmittel
- **Plattform:** Browser, Desktop zuerst, auf dem Smartphone spielbar
- **Sprache:** Nur Deutsch

### 1.1 Schauplatz

**Bundesamt für Mittelabfluss (BAMA)**, eine fiktive Bundesoberbehörde.

- **Dienstsitz Bonn, zweiter Dienstsitz Berlin.** Der Doppelsitz ist ein eigener Running Gag (Pendel-Dienstreisen, doppelte Kantinen).
- Darüber steht das fiktive **Bundesministerium für Haushaltsvollzug (BMHV)** mit Fachaufsicht, Erlassen und Berichtspflichten.
- Gegenspieler: der **Rechnungshof**, der **Haushaltsausschuss**, die **Presse**.

### 1.2 Satire-Leitplanken

- Reale Projekte und Skandale werden **verfremdet**: „Hauptstadtflughafen Berlin-Brandenbau“, „McKonsult & Partner“, „Bundesportal 2.0“.
- **Keine realen Personen**, keine realen Parteinamen und -logos. Alle Vorgesetzten und Kolleg:innen tragen Fantasienamen.
- **Keine echten Hoheitszeichen** (Bundesadler, Bundeswappen, Bundes-Corporate-Design). Wir verwenden ein eigenes Fantasie-Wappen:
  ein brennender Geldschein auf einem Aktenordner, auf einem Schild in stilisiertem Schwarz-Rot-Gold (drei Querbalken
  in den gedeckten Spielfarben, nicht die exakten Flaggenfarben, kein Adler).
- Ziel des Spotts sind Strukturen und Mechanismen (Dezemberfieber, Beraterunwesen, IT-Großprojekte, Doppelsitz),
  nicht einzelne Gruppen.

### 1.3 Ensemble (wiederkehrende Figuren)

Ein kleines, festes Ensemble kommentiert Ereignisse in kurzen Sprechblasen (Pixel-Porträt plus ein Satz). Alle Figuren
sind erfunden und stehen für Typen, nicht für reale Personen.

| Figur | Rolle | Taucht auf bei |
|---|---|---|
| **Dr. Hiltrud Sparbier**, Amtsleitung | Will Ruhe, liebt Pressemitteilungen | Jahresabschluss, Beförderung, U-Ausschuss |
| **Kerstin Kassenwart**, Haushaltsreferentin | Übereifrig, warnt vor jedem Haushaltsrest | Quote unter Soll, Dezemberfieber, Sondermittel |
| **Uwe Einspruch**, Personalratsvorsitzender | Blockiert alles, was nach Arbeit aussieht | Personal einstellen, Umorganisation, Homeoffice |
| **Herr Kowalski**, Hausmeister | Macht Öfen kaputt (also „effizient“) | Effizienz-Unfälle, neue Räume |
| **Jens Glattzunge**, Pressesprecher | Dementiert alles, auch Wahres | Skandal-Stufen, Gutachten, Lobbyaffäre |

Die Kommentare ersetzen nicht die Mechanik-Texte, sie würzen sie. Später können Figuren auch eigene kleine Ereignisse
auslösen (z. B. „Personalrat verlangt Mitbestimmung“: Kauf eines Kanals verzögert sich um 30 s).

---

## 2. Kernkreislauf: Dezemberfieber

```
   Haushaltsjahr beginnt ──► Mittel werden zugewiesen (Titel → Titelgruppe → Kapitel → Einzelplan)
            │
            ▼
   Ausgabenkanäle kaufen / ausbauen  ◄──────────┐
   (jeder Kauf zählt bereits als Ausgabe!)      │
            │                                   │
            ▼                                   │
   Kanäle verbrennen € pro Sekunde ─────────────┘
   Organisationseinheiten hängen am Organigramm ──► Personal erzeugt Vorgänge ──► Genehmigungen
            │
            ▼
   Sichtbare Verschwendung ──► Skandal-Meter steigt ──► Gegenmaßnahmen
            │
            ▼
   31.12.: Jahresabschluss ──► Mittelabflussquote ──► Budget fürs nächste Jahr
            │
            ▼
   Gute Beurteilung erreicht? ──► Beförderung (Prestige) ──► nächster Rang, größerer Verantwortungsbereich
```

### 2.1 Der Kalender

- Ein **Haushaltsjahr** hat 12 Monate. Anfangs entspricht **1 Monat 60 Sekunden Echtzeit**, ein Jahr dauert also etwa 12 Minuten.
- **Dezember = Dezemberfieber:** Alle Kanäle verbrennen doppelt so viel (×2). Die Musik wird hektischer, die Beamten rennen.
- **31.12., Jahresabschluss:** Das Spiel pausiert und zeigt den *Haushaltsabschlussbericht* (siehe 2.4).

### 2.2 Budget und Mittelabflussquote

Der eigene **Verantwortungsbereich im Bundeshaushalt** wächst mit dem Rang. Das ist auch ein Satire-Element, weil die Haushaltssystematik echt ist:

| Rang | Verantwortungsbereich | Beispiel |
|---|---|---|
| Referent:in | ein **Titel** | „Titel 526 01 – Gutachten und Untersuchungen“ |
| Referatsleitung | eine **Titelgruppe** | „TGr. 05 – Öffentlichkeitsarbeit und Sonstiges“ |
| Abteilungsleitung | ein **Kapitel** | „Kapitel 1234 – Bundesamt für Mittelabfluss, Abt. 2“ |
| Vizepräsidium und Präsidium | der **Behördenhaushalt** | alle Kapitel des BAMA |
| Staatssekretariat | ein **Einzelplan** | „Einzelplan 33 – Haushaltsvollzug“ |

| Begriff | Bedeutung |
|---|---|
| **Haushaltsansatz** | Budget, das zu Jahresbeginn zugewiesen wird |
| **Kassenbestand** | Was davon noch übrig ist |
| **Mittelabfluss** | Was in diesem Jahr ausgegeben wurde |
| **Mittelabflussquote** | Mittelabfluss ÷ Haushaltsansatz |
| **Haushaltsrest** | Was am 31.12. übrig ist. Er verfällt und gilt als Schande. |

**Budgetformel (nach der zweiten Balancing-Runde, siehe [BALANCING.md](BALANCING.md)):**

- Quote ≥ 100 %: `Ansatz_neu = Mittelabfluss × 2`. Ein Rest unter 1 € gilt als vollständig abgeflossen.
- Quote < 100 %: `Ansatz_neu = max(Mittelabfluss, Ansatz_alt × 0,5)`, also eine Kürzung um den Haushaltsrest, höchstens
  um die Hälfte. Das Finanzministerium lobt die „Sparsamkeit“, was im Spiel eine Strafe ist.
- **Bedarfsanmeldung** (zweite Balancing-Runde): Der neue Ansatz beträgt in beiden Fällen mindestens
  `Grundrate × Jahreslänge × 2,5`. Die Grundrate ist die Verbrennung aller Kanäle mit Anträgen und Orden, ohne
  Dezemberfieber, Skandal, Rausch und Unfälle. Die Behörde meldet an, was sie verbrennen kann, und bekommt es auch.
- Jede Rüge des Rechnungshofs kürzt den neuen Ansatz zusätzlich um 5 %.

**Kasse leer vor Jahresende** (also Haushaltssperre):

- Die Kanäle stehen still. Die Beamten spielen Solitär.
- Man kann **Sondermittel beantragen** (haushaltsrechtlich überplanmäßige Ausgaben, in späteren Rängen ein
  **Nachtragshaushalt**). Der Stempel erscheint, sobald die Kasse unter 2 % des Ansatzes fällt, und ersetzt dann den
  Verbrennen-Knopf. Das kostet Vorgänge (jedes Mal ×1,5 teurer), erhöht den Skandal um 10 % und bringt +10 % Budget. Weil der Mittelabfluss dadurch über 100 % steigt, wächst auch der nächste Ansatz.

Damit entsteht die zentrale Spannung: Die Verbrennungsleistung (€/s) muss mit dem jedes Jahr
wachsenden Budget mithalten, ohne dass der Skandal explodiert.

### 2.3 Haushaltsereignisse und Wahljahre

Über dem BAMA steht das Ministerium, und das Ministerium führt eine **erfundene Partei**. Zum Jahreswechsel kann ein
**Haushaltsrundschreiben** kommen. Die Uhr steht, bis es abgezeichnet ist. Alle Werte stehen in
`src/content/politics.ts`, die Hilfe (Kapitel 2a) liest sie von dort. Der Zufall kommt aus einem eigenen Strom
(`state.politics.rng`, aus dem Seed), damit Wahlen den übrigen Spielablauf nicht verschieben.

| Ereignis | Wann | Wirkung |
|---|---|---|
| **Wahl** | alle 4 Haushaltsjahre am 31.12., erstmals 2030 | Neue Hausleitung (Partei) für 4 Jahre ab dem 1.1. |
| **Wahlkampf** | im Wahljahr ab Juli | Skandal steigt doppelt so schnell |
| **Vorläufige Haushaltsführung** | im Jahr nach einer Wahl, 50 % | Bis Ende Februar keine neuen Kanäle und keine Anträge, laufende Kanäle −50 %. Begonnene Kanäle dürfen ausgebaut werden, Personal ist unabweisbar |
| **Nachtragshaushalt** | ab Rang 2, 25 % | Ab Juli einmal abrufbar: +25 % Ansatz und Kasse, die bis Silvester zusätzlich abfließen müssen |
| **Schuldenbremse** | selten: 8 % je Jahr (unter LHD 16 %), ab dem 3. Jahr | Ansatz −20 %. Je 10 % des Ansatzes, die am 31.12. übrig sind, eine Seilschaft, höchstens 2. Der Rest kürzt trotzdem den nächsten Ansatz |
| **Haushaltssperre** | ab 60 % Skandal, im Mittel alle 300 s, höchstens einmal im Jahr, bis September | 2 Monate keine Käufe und keine Anträge, nur Klicks und laufende Kanäle |
| **Jubiläumsjahr** | alle 25 Jahre seit der Gründung 1958 (2033, 2058) | Festschrift (15 % des Ansatzes, 20 Vorgänge) und Festakt (30 %, 50 Vorgänge, Skandal +10 %) je einmal beschaffbar |

- Nie zweimal Schuldenbremse in Folge und keine Schuldenbremse zusammen mit Nachtragshaushalt oder Jubiläum.
- Kürzungen des Ansatzes (Schuldenbremse, Liga für Haushaltsdisziplin) gelten zu Jahresbeginn, solange noch nichts
  abgeflossen ist. Nach einer Beförderung gelten sie auch für den neuen Startansatz.
- Alle Ereignisse erscheinen im Ticker, in der Anzeige „Hausleitung“ in der rechten Spalte und in der Personalakte
  (Lebenslauf, Abschnitt „Wahlen und Haushaltsereignisse“).

#### Hausleitung in Parteien-Hand

Keine echten Parteinamen, Farben-Kombinationen oder Logos. Die Parteien stehen für Haltungen zum Geldausgeben, nicht
für reale Vorbilder. Jede bringt einen Lieblingskanal, ein Motto und eine erfundene Ministerfigur mit.

| Partei (erfunden) | Vorteil | Nachteil |
|---|---|---|
| **Partei der Sachlichen Mitte (PSM)** | Gutachten und Beratung ×1,5 | Skandal-Anstieg +20 % („Berateraffäre“) |
| **Bündnis Zukunft Digital (BZD)** | IT und Lizenzen ×2, ohne Genehmigung | Effizienz-Unfälle ×2 |
| **Liga für Haushaltsdisziplin (LHD)** | Rechnungshof-Prüfungen −50 % | Ansatz zu Jahresbeginn −20 % (Globale Minderausgabe) |
| **Liste Warme Stube (LWS)** | Öfen und Papierkörbe ×1,5, Euro je Schein ×2 | Fortbildung und Dienstreise ×0,5 |
| **Union der Tagungsfreunde (UdT)** | Fachtagung und Messestand ×2, Reisen ×1,5 | Vorgänge −25 % (alle sind unterwegs) |
| **Bewegung Neue Ehrlichkeit (BNE)** | Skandal klingt doppelt so schnell ab | Sondermittel gesperrt, Gutachten „Wirtschaftlichkeit bestätigt“ wirkt halb |

- **Würfeln:** Jede Partei hat ein Grundgewicht (15 bis 17), die regierende +4 Amtsbonus. Der Skandal-Höchststand im
  Wahljahr stärkt die Sparsamen (je 100 % Skandal BNE +8, LHD +4). Jedes Gewicht wird mit einem Zufall zwischen 0,2
  und 1,8 multipliziert, dazu 2 bis 6 % „Sonstige“.
- **Große Koalition:** Liegt die stärkste Partei unter 22 %, regiert sie mit der zweitstärksten. Alle Faktoren gelten
  zur Hälfte (×2 wird ×1,5, −20 % wird −10 %), Schalter wie „Sondermittel gesperrt“ oder „ohne Genehmigung“ entfallen.
- **Vor der ersten Wahl** führt eine kommissarische Hausleitung ohne Wirkungen. Alte Spielstände laden so.
- **Parteibuch (Netzwerk):** Es wird zweimal ausgezählt. „Besser“ ist die Auszählung, unter der die eigene Behörde die
  höhere Grundrate (€/s mit allen Faktoren, ohne Dezember, Skandal und Unfall) hätte. Bei Gleichstand gilt die erste.
- **Darstellung:**
  - Wahlabend als AmtOS-Fenster „Wahlstudio 95“: Prognose, Hochrechnung und Endergebnis als Balken.
  - Danach der Koalitionsvertrag als Umlauf mit Pixel-Porträt der Ministerfigur und allen Wirkungen.
  - Ticker: Wahlkampfauftakt, Wahlergebnis und ein Schwerpunkt der neuen Hausleitung zu Jahresbeginn.
  - Umlaufzettel beim ersten Wahlkampf.
- **Später:** Gewichte vor der Wahl mit Seilschaften oder Lobbykontakten verschieben.

### 2.4 Jahresabschluss (Haushaltsabschlussbericht)

Wird als amtliches Formular angezeigt:

- Mittelabflussquote mit Stempel: **„VOLLSTÄNDIG ABGEFLOSSEN“** (grün) oder **„HAUSHALTSREST“** (rot)
- Neuer Haushaltsansatz
- Bemerkungen des Rechnungshofs (zufällige Satire-Zeilen)
- Erwähnung im **„Graubuch der Steuerverschwendung“**, wenn der Skandal hoch war. Das bringt eine Ehrennadel.
- Jahresstatistik: größter Kanal, verbrannte Geldscheine, erzeugte Vorgänge
- **Beitrag zur dienstlichen Beurteilung** (siehe Abschnitt 7)

---

## 3. Ressourcen

| Ressource | Symbol | Woher | Wofür |
|---|---|---|---|
| **Haushaltsmittel (€)** | 💶 | Jahresbudget, Sondermittel, Fördermittel | Kanäle und Organisationseinheiten kaufen, Gegenmaßnahmen |
| **Mittelabfluss (€)** | 🔥 | Jeder ausgegebene Euro | Quote, Budgetwachstum, Beurteilung |
| **Vorgänge** | 📁 | Personal in den Organisationseinheiten | Genehmigungen, Sondermittel, Rechnungshof abwehren |
| **Skandal (0–100 %)** | 📰 | Sichtbare Verschwendung | Gegenkraft (siehe Abschnitt 6) |
| **Seilschaften** | 🤝 | Beförderung (Prestige) | Dauerhafte Boni im Netzwerk-Baum |

**Wichtig:** Jeder Kauf zählt als Ausgabe. Einen neuen Kanonenofen zu kaufen ist also bereits Verschwendung.
Investitionen werden doppelt belohnt.

**Vergabevermerk:** Damit man das Budget nicht am 1. Januar „wegkaufen“ kann, kostet jeder Kauf zusätzlich
**1 Vorgang je angefangene 150 €** Kaufpreis. Vorgänge sind damit der Engpass beim Ausbau. Zum Jahreswechsel werden
Akten ausgesondert: **Höchstens 20 Vorgänge** gehen ins neue Jahr.

---

## 4. Ausgabenkanäle (die „Generatoren“)

Jeder Kanal hat:

- **Grundpreis**, der pro gekaufter Einheit um ×1,15 steigt (Standard bei Idle-Games)
- **Verbrennungsrate** (€/s pro Einheit)
- **Sichtbarkeit** (niedrig, mittel, hoch): Wie stark der Kanal den Skandal antreibt
- **Kategorie** (Büro, Reisen, Personal, Beratung, IT, Bau, Öffentlichkeitsarbeit). Sie ist wichtig für die Zuständigkeiten im Organigramm.
- optional **Genehmigung** (einmalig Vorgänge zum Freischalten)
- eine **sichtbare Darstellung** in der Iso-Szene

### 4.1 Rang 1: Referent:in (MVP, mit Startwerten)

Verantwortungsbereich „Titel 526 01“. Schauplatz ist das eigene **Dienstzimmer** im BAMA in Bonn, mit Innenhof und Teeküche.
Startbudget im Jahr 1: **40.000 €**

| Kanal | Kat. | Preis | €/s | Sichtb. | Genehm. | Gag / Optik |
|---|---|---|---|---|---|---|
| **Geldschein verbrennen** (Klick) | – | – | 5 €/Klick | hoch | – | Ein Schein flattert in den Ofen. Upgrades: 20er → 50er → 100er → 500er („Sonderanfertigung“) |
| **Papierkorb-Feuer** | Büro | 50 € | 0,2 | hoch | – | Der Rauchmelder ist seit 2014 „in Beschaffung“ |
| **Kanonenofen im Dienstzimmer** | Büro | 400 € | 1,2 | mittel | – | Steht neben dem Faxgerät |
| **Bürosachbearbeitung (A6)** | Personal | 900 € | 1,5 | niedrig | – | Erzeugt +0,05 Vorgänge/s. Tasse mit Aufschrift „Ich bin nicht zuständig“ |
| **Dienstreise Bonn–Berlin** | Reisen | 1.500 € | 3 | niedrig | – | Für eine 20-minütige Besprechung, 1. Klasse, mit Übernachtung |
| **Fortbildung im Tagungshotel** | Personal | 6.000 € | 9 | mittel | – | „Resilienz im Homeoffice“, am See, drei Tage |
| **Gutachten (klein)** | Beratung | 25.000 € | 30 | niedrig | 50 📁 | Ergebnis: „Weiterer Untersuchungsbedarf“ |
| **Fachtagung „Verwaltung 2040“** | Öffentl. | 100.000 € | 100 | mittel | 200 📁 | Catering, Moderation, Graphic Recording, 14 Teilnehmende |
| **Software-Lizenzen (ungenutzt)** | IT | 400.000 € | 400 | niedrig | 500 📁 | 300 Lizenzen für 12 Mitarbeitende |

In Rang 1 gibt es noch **kein Organigramm**: Es gibt nur dich. Vorgänge erzeugst du selbst langsam
(+0,1/s), oder du stellst eine **Bürosachbearbeitung** ein (Personal-Kanal, +0,05 Vorgänge/s).

### 4.2 Weitere Ränge (Inhalte, Zahlen folgen)

**Rang 2: Referatsleitung (Referat Z 4 „Grundsatzfragen des Mittelabflusses“)**
Eigenes Personal (Referent:innen, Sachbearbeitung), externe Moderation, Workshops mit Post-its,
Broschüre (Auflage 50.000, direkt ins Altpapier), Imagefilm, Messestand, Dienstwagen-Pool.

**Rang 3: Abteilungsleitung (Abteilung 2 „Mittelabfluss, Mittelrückfluss und Mittelverbleib“)**
Eigenentwickeltes Fachverfahren (seit 2009 „kurz vor Go-Live“), Beraterverträge mit *McKonsult & Partner*
(sehr hohe Rate, sehr niedrige Sichtbarkeit), Rahmenvertrag, Förderprogramm mit Antragsportal ohne Anträge,
Pilotprojekte, die nie in den Regelbetrieb gehen.
Die Beraterverträge sind als eigene Mechanik umgesetzt (siehe 14, „Beratungsfirmen und Berater:innen“): Ab Rang 2
gibt es den Rahmenvertrag mit dem Starterangebot von *Dr. Folie & Partner*, ab Rang 3 alle fünf Häuser.

**Umsetzung in M11 (Stand 07.12.2026, Werte in `src/content/channels.ts`):** Sechs Kanäle der Abteilung, Preise
etwa ×4 je Stufe, alle mit Sichtbarkeit und fast alle mit einmaliger Genehmigung:

| Kanal | Kategorie | Preis | Rate | Sichtbarkeit | Genehmigung |
|---|---|---|---|---|---|
| Rahmenvertrag (Abrufe, die niemand bestellt hat) | Büro | 200.000 € | 300 €/s | niedrig | – |
| Jahresempfang mit Buffet | Öffentlichkeit | 900.000 € | 1.100 €/s | hoch | – |
| Leitbildprozess (+1 Vorgang/s je Einheit) | Personal | 4 Mio. € | 4.400 €/s | niedrig | 300 Vorgänge |
| Förderprogramm mit Antragsportal ohne Anträge | IT | 16 Mio. € | 16.000 €/s | mittel | 800 Vorgänge |
| Modellregion (Pilot, nie Regelbetrieb) | Reisen | 60 Mio. € | 57.000 €/s | mittel | 1.500 Vorgänge |
| Interimsquartier im Containerdorf | Bau | 250 Mio. € | 225.000 €/s | hoch | 3.000 Vorgänge |

Die Rang-3-IT-Projekte (Fachverfahren „AKTE-X“, E-Akte Bund) und die Philharmonie sind ab Rang 3 frei. Beraterverträge sind eine eigene
Mechanik (Beratungsfirmen, M11 Teil 2) und keine Kanäle.

**Rang 4: Vizepräsidium**
Rechenzentrum, Cloud-Migration (danach zurück aufs Fax), Außenstelle in einer strukturschwachen Region,
Kantinen-Neubau an beiden Dienstsitzen, behördenweite Digitalisierungsoffensive.

**Umsetzung in M13 Teil 1 (Stand 08.12.2026, Werte in `src/content/channels.ts`):** Sechs Kanäle, Preise ×4 je
Stufe ab 2 Mio. €: E-Dienstwagen ohne Ladesäulen (Reisen), Kantinen-Neubau an beiden Dienstsitzen (Bau),
Corporate-Design-Relaunch (Öffentlichkeit, färbt in der Szene alle Türschilder um), Rechenzentrum mit
Cloud-Migration (IT, jeder Kauf kostet 5 % der Vorgänge: zurück aufs Fax), Außenstelle in Klein-Pendelitz
(Personal, erfundener Ort mit Pendelbus) und die behördenweite Digitalisierungsoffensive (Beratung, je Stufe +10 %
auf Beraterverträge, aber auch mehr Affärenrisiko).

**Rang 5: Präsidium**
Behördenneubau mit Kuppel (zehn Jahre Verzug), Umzug der gesamten Behörde Bonn → Berlin → Bonn,
„Bundesportal 2.0“, Masken-Großbestellung, eine neue Corporate Identity (inklusive neuer Türschilder an beiden Sitzen).

**Rang 6 (Endgame): Staatssekretariat**
Projekte über das eigene Ressort hinaus: Hauptstadtflughafen Berlin-Brandenbau, Maut-Konzept (EU-rechtswidrig,
Schadensersatz inklusive), Beschaffung eines Sturmgewehrs, das um die Ecke schießt, Segelschulschiff-Sanierung,
**neue Bundesämter gründen** (siehe Organigramm). Ganz am Ende steht der **Dyson-Ofen**:
Das Weltraumprogramm verbrennt das Geld direkt in der Sonne.

### 4.3 Großprojekte

Großprojekte sind **Mehrjahres-Kanäle**: Man beauftragt sie einmal, danach schlucken sie über mehrere Haushaltsjahre
Geld. Sie haben Bauabschnitte, und jeder Abschnitt erhöht die Rate. Der Witz: **Fertig werden darf ein Großprojekt nie.**
Wird es fertig, fällt die Rate weg und es gibt nur eine Einweihungsfeier (einmaliger Abfluss plus Ehrennadel).

- Beispiele (alle erfunden): „Hauptstadtflughafen Berlin-Brandenbau“, „Bundesportal 2.0“, „Tiefbahnhof Neustadt 21+“,
  „Elbphilharmonie-Nachbau in Bonn“, „E-Akte (Pilotphase, 12. Verlängerung)“.
- **Mechaniken:**
  - Ein Fortschrittsbalken wächst automatisch.
  - Mit Vorgängen (Planänderung, Nachtragsangebot, Brandschutzgutachten) setzt man ihn zurück; jede Verzögerung
    erhöht Rate und Skandal.
  - Nach einer Beförderung laufen Großprojekte weiter (als Erblast für die Nachfolge, satirisch passend).
- Großprojekte sind ab Rang 2 verfügbar und erscheinen als eigene Baustellen in der Iso-Szene.

**Umsetzung in M9 (Stand 07.12.2026, Werte in `src/content/projects.ts`):** Bau-Großprojekte teilen sich das
Projekt-Gerüst mit den IT-Projekten (`state.projects`, `src/core/projects.ts`). Rang 2: „Fahrradunterstand mit
Gründach“, „Tiefbahnhof Neustadt 21+ (Bauabschnitt Fahrkartenautomat)“ und „Hauptstadtflughafen Berlin-Brandenbau
(Terminal-WC Ost)“, ab Rang 3 als Ausblick im Katalog. Der Balken wächst in 480 bis 960 s auf 100 %. Jeder der 4
Bauabschnitte erhöht die Rate um 25 %. Planänderung, Nachtragsangebot (kostet zusätzlich 10 % der Baukosten) und
Brandschutzgutachten (zurück auf 0 %) setzen ihn zurück und erhöhen Rate und Skandal dauerhaft. Bei 100 % gibt es die
Einweihungsfeier (30 % der Baukosten) und die Ehrennadel „Ehrennadel am roten Band“, die Rate endet. Der Knoten
„Schwager im Bauamt“ verbilligt auch die Beauftragung, die Zuständigkeit Bau erhöht die Rate. In der Szene: Baustelle
mit Bauzaun, Kran und Rohbau, der mit jedem Bauabschnitt um ein Geschoss wächst.

### 4.3a IT-Projekte (umgesetzt in M9, Stand 07.12.2026)

IT-Projekte sind eine **eigene Projektart** neben den Bau-Großprojekten. Beide nutzen dasselbe Projekt-Gerüst
(Beauftragen, Phasen, Rate, Verzögern), IT-Projekte haben aber ein eigenes Phasenmodell und eigene Mechaniken.
Sie gibt es **schon ab Rang 1** als Mini-Projekte. Der Ton ist **nerdig und technisch**: IT-Insider-Gags,
alle Projekte, Firmen und Produkte erfunden.

**Phasenmodell („V-Modell XXL“):** Bedarfsanalyse → Lastenheft → Ausschreibung (Anbieterwahl) → Entwicklung →
**Pilotbetrieb** → Go-Live. Jede Phase läuft automatisch und verbrennt Geld, spätere Phasen mehr.

- **Ewiger Pilot:** Im Pilotbetrieb läuft ein Go-Live-Countdown. Ein Go-Live beendet die Projektrate (Go-Live-Feier
  als einmaliger Abfluss). Mit einem **Change Request** (kostet Vorgänge, das Change Advisory Board tagt) springt der
  Countdown zurück. Jeder Change Request erhöht die Rate, aber auch den Skandal („Pilotphase, 12. Verlängerung“).
- **Altsysteme:** Jedes Projekt, das live geht oder abgebrochen wird, hinterlässt ein **Altsystem**. Es verbrennt für
  immer Wartungskosten, auch über Beförderungen hinweg, und lässt sich nie abschalten („läuft noch auf dem
  XP-Rechner im Keller“). Jedes Altsystem erhöht die Wahrscheinlichkeit von IT-Vorfällen.
- **Anbieterwahl** bei der Ausschreibung (alle Firmen erfunden):

| Anbieter | Vorteil | Nachteil |
|---|---|---|
| **Lizenzhaus AG** | schnell, hohe Rate | sehr hohe Wartungskosten als Altsystem |
| **Agile Bürokratie GmbH** | Change Requests halb so teuer („Sprints“) | IT-Vorfälle häufiger |
| **Großrechner & Söhne KG** | COBOL, ewig stabil: kaum Vorfälle | langsam, jede Phase dauert doppelt |
| **Behördly (Start-up)** | billig | kann insolvent gehen: Projekt stirbt sofort als Altsystem ohne Support |
| **IT-Dienstleister des Bundes (inhouse)** | keine Ausschreibung nötig | Warteschlange vor dem Start |

- **IT-Vorfälle** (Zufallsereignisse, wie Effizienz-Unfälle): Ein Projekt oder Altsystem steht, es wird
  ungewollt gespart, bis man es behebt (Vorgänge oder Geld). Beispiele: „Zertifikat abgelaufen (seit 2019)“,
  „Server im Keller überflutet“, „Verschlüsselungstrojaner über Faxanhang“, „Admin im Urlaub, Passwort auf dem
  Post-it unleserlich“, „Pflicht-Update für den Amtsbrowser“, „Ticket #4711 (offen seit 2016) eskaliert“.

**Projekte nach Rang (Entwurf, alle erfunden):**

| Rang | Projekte |
|---|---|
| 1 | „Passwortrichtlinie 2.0“ (32 Zeichen, monatlich, auf Post-it), Tabellen-Makro „Haushalt_final_FINAL2.xlsm“, Druckertreiber-Rollout |
| 2 | Open-Data-Portal (3 Datensätze, davon 2 Kantinenpläne), Videokonferenz-Lösung Nr. 7, Intranet-Relaunch auf „TeilPunkt“ |
| 3+ | Fachverfahren „AKTE-X“ (seit 2009 kurz vor Go-Live), E-Akte Bund, BürgerPortal Plus+ (Beta, erzeugt PDF zum Ausdrucken), KI-Assistent „Amtine“ („Dafür bin ich nicht zuständig“), Cloud-Migration (danach zurück aufs Fax), Rechenzentrums-Konsolidierung (aus 3 mach 5), Digitalisierungsoffensive (Tablets ohne WLAN) |

**Zusammenspiel:** Zuständigkeit „IT & Digitalisierung“ im Organigramm stärkt IT-Projekte und Altsysteme;
die erfundene Partei mit Digital-Schwerpunkt (2.3), die Lobby-Initiative zur „Digitalen Souveränität“ (6.4) und
die Beratungsfirmen (siehe 14) greifen hier ein. In der Iso-Szene: Serverschrank mit blinkenden LEDs, Schild „PILOT“,
Kabelsalat; Altsysteme stapeln sich im Keller.

**Umsetzung in M9:** Phasen 45 / 60 / 45 / 120 / 90 s (mal Projekt-Tempo und ab der Entwicklung mal Anbieter) mit
30 / 50 / 40 / 100 / 120 % der Projektrate. Wer in der Ausschreibung nicht wählt, bekommt 60 s nach Fristende den
Zuschlag nach Aktenlage (Behördly). Change Request: 15 Vorgänge (×1,3 je weiterem), +20 % Rate, +3 % Skandal.
Go-Live-Feier: 25 % der Beauftragung. Altsystem: 15 % der Projektrate als Wartung (mal Anbieter: Lizenzhaus ×3,
Großrechner ×0,5; verwaist ×1,5). Behördly geht im Mittel alle 360 s Entwicklung oder Pilot pleite. IT-Vorfälle: im
Mittel alle 300 s je laufendem Projekt (Altsystem ×0,5, gedeckelt), das System steht und spart 50 % seiner Rate;
beheben mit 20 Vorgängen oder 90 s Rate in €, nach 180 s schließt sich das Ticket von selbst. Projekte laufen über
Jahre und Beförderungen weiter. UI: AmtOS-Programm „PROJEKT-PORTAL“ (Karte im Haushaltsüberblick, mobil im Reiter
„Haushalt“) mit V-Modell-Zeitstrahl, Go-Live-Countdown, Anbieter-Karten und „Keller-Inventar“. Balancing:
BALANCING.md, Abschnitt 11.

### 4.4 Upgrades

Upgrades heißen im Spiel **„Anträge“**. Sie erscheinen in der rechten Spalte als **Formblätter** („Formblatt BAMA U 07,
Antrag auf …“), die man per Stempel **„Bewilligen“** genehmigt. Bewilligte Anträge stehen darunter mit dem Stempel
**„BEWILLIGT“**. Sie kosten € (und zählen damit wie Kanalkäufe als **Mittelabfluss**) und Vorgänge. Ein Antrag wird
einmal bewilligt und wirkt danach dauerhaft (bis zur Beförderung, M8).

- **Sichtbarkeit:** Die Liste zeigt nicht alles auf einmal, sondern nur Anträge, deren Voraussetzungen erfüllt sind:
  alle, die gerade bezahlbar sind, dazu die **zwei nächsten** (nach Preis) als Ausblick. Voraussetzung ist entweder ein
  vorheriger Antrag oder ein Mindestbestand eines Kanals.
- **Wirkungsarten:** Kanalrate × (einzelne Kanäle oder alle), Euro je Klick ×, Vorgänge/s ×, Skandal-Anstieg ×,
  Preisnachlass auf Kanäle, Vorgänge je Kauf × (Vergabevermerk), Bonus auf das Dezemberfieber, längerer Dienstschluss.
  Faktoren mehrerer Anträge werden multipliziert.
- **Datenquelle:** `src/content/upgrades.ts`, Logik in `src/core/upgrades.ts`. Die Kosten in Vorgängen liegen bei
  kleinen Anträgen etwa beim Vergabevermerk (250 € je Vorgang), bei großen deutlich darunter (bis 1.000 € je Vorgang).
  So sind die teuren Anträge ab Jahr 4 eine Geldsenke, die nicht am Vergabevermerk scheitert (siehe BALANCING.md, 8).

| Nr. | Antrag auf … | Kosten | Voraussetzung | Wirkung |
|---|---|---|---|---|
| U 01 | Ausgabe größerer Scheine | 750 € · 3 V. | – | Euro je Klick ×2 |
| U 02 | Normung des Papierkorbs (Großbauform) | 1.500 € · 6 V. | 5 Papierkörbe | Papierkorb-Feuer ×2 |
| U 03 | Formulare mit Durchschlag | 2.500 € · 10 V. | – | Vorgänge ×1,5 |
| U 04 | Novellierung der Brennstoffverordnung | 4.000 € · 15 V. | 3 Kanonenöfen | Kanonenofen ×2 |
| U 05 | Verbuchung als „Sonstiges“ | 6.000 € · 25 V. | – | Skandal-Anstieg −30 % |
| U 06 | Einführung der Zweihandverbrennung | 8.000 € · 30 V. | U 01 | Euro je Klick ×2 |
| U 07 | Vertrauensarbeitszeit | 10.000 € · 40 V. | – | Dienstschluss +8 h (16 h statt 8 h) |
| U 08 | Großzügige Auslegung der Reisekostenrichtlinie | 12.000 € · 40 V. | 3 Dienstreisen | Dienstreise ×2 |
| U 09 | Rahmenvertrag für Bürobedarf und Verwandtes | 15.000 € · 50 V. | – | Kanalpreise −10 % |
| U 10 | Ausfertigung in dreifacher Form | 20.000 € · 60 V. | U 03 | Vorgänge ×2 (mit U 03 zusammen ×3) |
| U 11 | Haushaltsvermerk „gegenseitig deckungsfähig“ | 25.000 € · 70 V. | – | Alle Kanäle ×1,25 |
| U 12 | Freihändige Vergabe | 30.000 € · 80 V. | – | Vorgänge je Kauf −40 %, aber Skandal-Anstieg +15 % |
| U 13 | Fortbildungsoffensive „Lebenslanges Lernen“ | 40.000 € · 100 V. | 2 Fortbildungen | Fortbildung ×2 |
| U 14 | Erlass zur Mittelbindung im vierten Quartal | 60.000 € · 120 V. | – | Dezemberfieber ×3 statt ×2 |
| U 15 | Sammelverbrennung per Umlaufmappe | 80.000 € · 150 V. | U 06 | Euro je Klick ×2,5 (zusammen ×10: 50 € je Schein) |
| U 16 | Anschlussgutachten von Amts wegen | 100.000 € · 150 V. | 2 Gutachten | Gutachten ×2 |
| U 17 | Einrichtung einer Stabsstelle Mittelabflusssteuerung | 150.000 € · 200 V. | U 11 | Alle Kanäle ×1,5 |
| U 18 | Cateringrichtlinie „Wertschätzung“ | 250.000 € · 250 V. | 1 Fachtagung | Fachtagung ×2 |

Noch nicht umgesetzt (Ideen für spätere Ränge): **Synergien** wie „jede Fortbildung macht Dienstreisen um +1 %
stärker“, „Hausinterne Ausschreibung“ (Wiederbesetzung automatisch, siehe 8.6), „Leitungsspanne erweitern“ (siehe 8.3).

---

## 5. Aktives Spielen

Am Anfang klickt man viel, später übernehmen Automatisierung und Entscheidungen.

| Element | Beschreibung |
|---|---|
| **Geldschein-Klick** | Großer Ofen oder Stempel-Button. Der Schein fliegt animiert ins Feuer. Mit dem Rang wächst das Brenngut, dazu Ausrüstung der Belegschaft, Kombo und Sonderscheine (5.2). |
| **Fördermittelbescheid** (entspricht dem „goldenen Keks“) | Ein Bescheid flattert über den Bildschirm. Wer klickt, bekommt einen zufälligen Effekt: sofortiges Budget plus Abfluss, oder **„Mittelabfluss-Rausch“** (×7 für 30 s), oder Vorgänge-Regen. |
| **Erlass aus dem Ministerium** | Eine Aufgabe mit Frist („Bericht zum Sachstand bis Freitag“): Wer sie erfüllt, bekommt einen Bonus. |
| **Spatenstich** | Event bei neuen Großprojekten: Mehrfach klicken (Schaufel ins Gold), das gibt einen Burst. |
| **Effizienz-Unfälle** | siehe 6.3, müssen schnell weggeklickt werden |
| **Rechnungshof-Prüfung** | siehe 6.2, Entscheidung unter Zeitdruck |
| **Dezemberfieber** | Hektischer Endspurt: Letzte Ausgaben platzieren, damit kein Haushaltsrest übrig bleibt |
| **Organigramm umbauen** | siehe Abschnitt 8 |

---

### 5.1 Einarbeitung (Tutorial)

Neue Spieler:innen bekommen eine **Einarbeitungs-Mappe**: ein Umlaufschreiben „Einarbeitung neuer Bediensteter“
mit Abzeichnungsfeldern. Jeder Schritt wird abgehakt und abgestempelt:

1. Geldschein im Ofen verbrennen („Erstkontakt mit Haushaltsmitteln“)
2. Ersten Papierkorb anschaffen
3. Mittelabflussquote verstehen (Hinweis auf die Leiste oben)
4. Ersten Kanal mit Genehmigung freischalten (Vorgänge)
5. Ersten Dezember erleben
6. Ersten Jahresabschluss abzeichnen

Die Mappe ist jederzeit überspringbar („Kenntnisnahme ohne Lektüre“, eine eigene Ehrennadel) und über die
Dienstvorschrift erneut aufrufbar. Weitere Mechaniken (Rechnungshof, Skandal, Sondermittel) erklären sich beim ersten
Auftreten mit einem kurzen Merkblatt.

**Umgesetzt (M7):**

- Zustandsmaschine in `src/core/tutorial.ts`, Texte in `src/content/tutorial.ts`. `GameState.tutorial` hält
  `step` (Zahl der abgezeichneten Schritte), `open`, `skipped` und `quotaSeen`.
- Ein Schritt wird abgezeichnet, sobald seine Bedingung im Spielstand erfüllt ist und alle vorigen erledigt sind:
  `clicks > 0` → Papierkorb-Feuer gekauft (Hinweis auf den Vergabevermerk) → Quote abgezeichnet (Knopf „Zur Kenntnis
  genommen“, die Quote-Leiste oben wird hervorgehoben) → irgendein Kanal genehmigt → Dezember erreicht →
  erster Jahresabschluss abgezeichnet (neues Jahr begonnen). Wer vorgreift, bekommt die Stempel nachgereicht.
- Die Mappe blockiert nichts: kleines Umlaufschreiben unten links mit Kästchen und „erl.“-Stempeln, einklappbar.
  Geprüft wird nach jeder Aktion und einmal je Sekunde Spielzeit.
- Nur neue Spiele starten mit offener Mappe. Ältere Spielstände gelten als eingearbeitet (Mappe erledigt, zu).
- „Kenntnisnahme ohne Lektüre“ klappt die Mappe zu und verleiht die gleichnamige Ehrennadel. Über die Dienstvorschrift
  („Einarbeitungs-Mappe erneut aufrufen“) kommt sie zurück; eine fertige Mappe beginnt dann von vorn.
- Die Merkblätter beim ersten Auftreten weiterer Mechaniken sind noch offen.

### 5.2 Handarbeit am Ofen (umgesetzt 17.12.2026)

Problem: Der Klick brachte höchstens rund 100 € (5 € × Anträge × Hausleitung), die Haushalte liegen ab Rang 2 bei
Millionen bis 10¹¹ €. Wie bei Cookie Clicker soll der Knopf mitwachsen, aber bewusst nicht als „Klick = % der €/s“.
Vier Bausteine (Regeln in `src/core/handwork.ts`, Inhalte in `src/content/handwork.ts`, Zahlen in `HANDWORK`):

- **Brenngut je Rang:** Der Knopf heißt „Geldschein verbrennen“ (Rang 1), „Bündel …“ (2), „Koffer …“ (3),
  „Palette …“ (4), „Anordnung …“ (ab 5). In der Szene fliegt beim Klick das passende Brenngut in den Ofen.
- **Ausrüstung der Belegschaft:** je Rang zwei Stufen (Schaufel, Schubkarre · Gabelstapler, Förderband · Muldenkipper,
  Schaufelradbagger · Rohrpost-Großanlage, Mittelabfluss-Pipeline), Karte unter der Haushaltsüberwachung. Jeder Klick
  verbrennt zusätzlich je Kopf einen Bruchteil der Sollrate (Ansatz ÷ Jahreslänge), so wächst der Anteil mit dem
  Haushalt. Köpfe: Sie selbst plus Bürosachbearbeitung (Rang 1) bzw. besetzte Planstellen (ab Rang 2). Der Preis ist
  ein Anteil am aktuellen Ansatz (zählt als Abfluss); bei der Beförderung bleibt die Ausrüstung im alten Referat. In
  der Szene schaufeln dann bei jedem Klick bis zu drei sichtbare Leute kurz Brenngut Richtung Ofen (Pool, gedrosselt,
  aus bei „Bewegung reduzieren“). Das Verdienstkreuz „Goldene Schaufel“ (Dezemberfieber +0,25, unverändert) lässt
  die Ausrüstung zusätzlich 25 % mehr schaufeln; die Werkzeuge glänzen dann golden.
- **Kombo „Dezemberfieber von Hand“:** Jeder zählende Klick legt einen Stapel auf, die Stapel bauen sich mit 3,5 je
  Sekunde ab und verfallen nach 2 s ohne Klick. Ab dem zweiten Stapel steigt der Multiplikator linear bis ×3 bei 10
  Stapeln (wer langsamer als etwa 3,5 Klicks/s klickt, baut nichts auf). Im Dezember bis ×4, dann zählt die Kombo
  auch beim Skandal. Gegen Autoklicker zählt höchstens ein Klick je 0,1 s. Anzeige als Stempel über dem Knopf.
- **Sonderschein** (der „goldene Schein“): alle 2–5 Spielminuten flattert „Nachtragshaushalt“, „Eilerlass“ oder
  „Restmittel-Erlass“ 10 s durch die Szene (großer Knopf, mobil gut zu treffen). Klick: Klickrausch ×7 für 15 s oder
  Sofortabfluss von 60 s der aktuellen Verbrennung (mindestens 10 s Sollrate, höchstens die Kasse). Zeitpunkt, Art
  und Wirkung folgen aus einem Hash von Namens-Seed und laufender Nummer, nicht aus `state.rng`.
- **Skandal:** Nur der Grundanteil (5 € × Anträge × Hausleitung) ist sichtbare Handarbeit; Schaufeln, Rausch und
  Sofortabfluss treiben den Skandal nicht. Im Dezember zählt die Kombo mit.
- **Klick-Formel:** (Grundanteil + Köpfe × Anteil je Kopf × Sollrate) × Kombo × Klickrausch.
- Spielstand: Teilzustand `handwork` (Stufe, Kombo, Sonderschein, Rausch) mit Sanitizer; ältere Stände laden ohne
  Ausrüstung, der erste Sonderschein kommt 150 s nach dem Laden.

## 6. Gegenkräfte

### 6.1 Skandal-Meter (Presse)

- Steigt mit der **Sichtbarkeit** der aktiven Kanäle und mit Klick-Verbrennung (das Feuer sieht man).
- Fällt langsam von selbst. Gegenmaßnahmen beschleunigen das.
- Ein **Nachrichtenticker** unten im Bild zeigt passende Schlagzeilen.

| Stufe | Bereich | Effekt | Beispiel-Schlagzeile |
|---|---|---|---|
| Ruhig | 0–30 % | – | „Bundesamt veröffentlicht Jahresbericht (148 Seiten)“ |
| Lokalpresse | 30–60 % | Kanäle −10 % | „Bonner wundern sich über Rauch aus Bundesbehörde“ |
| Hauptstadtpresse | 60–90 % | Kanäle −25 %, Rechnungshof kommt öfter | „Haushaltsausschuss will Antworten“, „Talkshow: Wo ist das Geld hin?“ |
| **Untersuchungsausschuss** | 100 % | Alle Kanäle −50 % für 2 Monate, danach Skandal auf 50 % | „U-Ausschuss: Amtsleitung kann sich an nichts erinnern“ |

**Gegenmaßnahmen** (die oft selbst Geld verbrennen, also doppelt nützlich sind):

- **Pressestelle** (Organisationseinheit): senkt den Skandal dauerhaft
- **Imagekampagne**: verbrennt viel € und senkt den Skandal
- **Gutachten „Wirtschaftlichkeit bestätigt“**: einmalig −20 %, kostet €
- **Arbeitskreis gründen**: kostet Vorgänge, friert den Skandal 1 Monat ein
- Im U-Ausschuss: Button **„Erinnerungslücke geltend machen“** verkürzt die Strafe

### 6.2 Rechnungshof-Prüfung

Ein Zufallsevent, das bei hohem Skandal häufiger auftritt. Es kommt als **amtliches Schreiben**
mit Countdown (30 s). Antwortmöglichkeiten als Stempel:

| Antwort | Kosten | Effekt |
|---|---|---|
| **Akten schreddern** | Vorgänge | Prüfung abgewendet, 20 % Risiko auf +15 % Skandal |
| **Gegengutachten beauftragen** | € (zählt als Abfluss) | sicher abgewendet |
| **Zuständigkeit klären lassen** | Vorgänge | Prüfung um 2 Monate verschoben |
| **Ignorieren** / Zeit abgelaufen | – | **Rüge**: +20 % Skandal, nächster Ansatz −5 %, Beurteilung schlechter |

### 6.3 Effizienz-Unfälle

Etwas funktioniert aus Versehen. Ein Kanal **spart plötzlich Geld**: Er erzeugt negativen
Abfluss, das Geld fließt zurück in die Kasse und senkt die Quote. Man muss es schnell beheben.

| Unfall | Fix-Button |
|---|---|
| „Ein Praktikant hat das Fachverfahren versehentlich fertiggestellt.“ | „Change Request einreichen“ |
| „Die Besprechung in Berlin fand per Videokonferenz statt.“ | „Präsenztermin anberaumen“ |
| „Ein Bürger hat einen Verbesserungsvorschlag eingereicht, der 40 % spart.“ | „An Arbeitskreis überweisen“ |
| „Die Software ist kompatibel zur Nachbarbehörde.“ | „Update einspielen“ |
| „Der Berater hat eine kurze, verständliche Empfehlung abgegeben.“ | „Anschlussauftrag vergeben“ |

---

### 6.4 Lobby (Gegenkraft mit Nutzen)

Erfundene Interessenverbände machen **Angebote**, die beim Geldausgeben helfen, aber ein zweites Risiko aufbauen: das
**Lobby-Meter** (neben dem Skandal-Meter, Darstellung als „Besucherliste am Empfang“).

- **Angebote** erscheinen als Visitenkarten oder Präsentkörbe, z. B.:
  - „Verband der Tagungshotellerie e. V.“: Fachtagungen kosten das Doppelte (mehr Abfluss), Lobby +10 %
  - „Bundesvereinigung Beratender Berater“: Gutachten sofort genehmigt, Lobby +15 %
  - „Initiative Digitale Souveränität (gesponsert von Lizenzhaus AG)“: Lizenzkanal +50 % für ein Jahr, Lobby +20 %
  - „Parlamentarischer Abend“: ein Jahr lang weniger Skandal, Lobby +25 %
- Das Lobby-Meter **sinkt langsam** und mit Gegenmaßnahmen („Lobbyregister-Eintrag“, „Compliance-Schulung“).
- **Bei 100 %: „Lobbyaffäre“.** Skandal +50 %, alle Lobby-Boni entfallen, und ein Kanal wird für ein Jahr gesperrt.
- Später (Endgame) sind die Drehtür-Angebote eine Brücke zum Postgame „Ruhestand“.
- Alle Verbände und Firmen sind erfunden; Namen echter Verbände werden nicht verwendet.

**Umgesetzt (M9):** 10 Angebote (Rang 1 und 2) und Konstanten in `src/content/lobby.ts`, Ablauf in `src/core/lobby.ts`,
Zustand `state.lobby`. Angebote erst ab Jahr 2, mit Pause danach und Verfall nach 40 s. Absage kostet 2 Vorgänge.
Gegenmaßnahmen werden je Jahr teurer. Gesperrt wird der größte begünstigte Kanal. Die Tagungshotellerie verdoppelt den
Abfluss der Fachtagung, statt den Preis zu erhöhen. Balancing siehe `docs/BALANCING.md` Abschnitt 11.

### 6.5 Affären und Sondervorhaben (umgesetzt 17.12.2026)

Fünf Skandale nach bekannten Mustern, verfremdet: keine echten Personen, Parteien, Firmen, Ministerien, Gerichte, Orte
oder Schiffsnamen, keine Zitate realer Personen, keine Hoheitszeichen. Die großen Vorhaben stehen im Projekt-Portal
(Reiter „Sondervorhaben“), die übrigen kommen über bestehende Wege (Lobby-Postfach, Ereignis-Modal). Jedes gibt es einmal
je Laufbahn; sie bleiben über Beförderungen erhalten. Zahlen in `src/content/affairs.ts`, Regeln in
`src/core/affairs.ts`, Zustand `state.affairs`. Zufall nur über Hash aus Namens-Seed und Schlüssel, nie `state.rng`.

1. **Infrastrukturabgabe** (ab Rang 3): Planung und Gesetz kosten 4 % des Ansatzes (mindestens 20 Mio. €) und
   2.500 Vorgänge, danach verhandelt das Gericht 300 s. Wer die Betreiberverträge vorher unterschreibt (12 %, Skandal
   +5 %), bekommt bei Bestand die Einführung (15 %); kippt das Gericht die Abgabe („nicht vereinbar mit höherrangigem
   Recht“, Wahrscheinlichkeit 50 %), zahlt das Haus 25 % Entschädigung ohne Gegenwert, der Skandal springt auf 100 %
   (U-Ausschuss), Umlauf und Vermerk in der Personalakte. Abwarten: nach positivem Urteil nur 8 %, kein Risiko.
2. **Schutzausrüstung per Direktvergabe** (ab Rang 2): Ab dem 4. Haushaltsjahr ist etwa jedes 4. Jahr ein Krisenjahr
   (Hash). Dann bietet ein gut vernetztes Vermittlungsbüro im Lobby-Postfach Schutzausrüstung an: 10 % des Ansatzes
   sofort als Abfluss, achtfacher Preis, 15 % Provision für einen Bekannten. Die Kisten stehen danach auf dem Vorplatz,
   kosten 3 Jahre lang je 20 % des Kaufpreises Lager, dann 40 % Entsorgung. In der Hälfte der Fälle wird die Provision
   bekannt (0,5 bis 1,5 Jahre später): Maskenaffäre, Skandal +35 %, Lobby-Meter +15 %.
3. **Dividendenkarussell** (ab Rang 2): In etwa 60 % der Jahre ein Erstattungsantrag (Ereignis-Modal, Frist 40 s, die
   Zeit läuft weiter). „Gründlich prüfen“ kostet Vorgänge und bremst die Vorgänge 60 s auf 75 %; „bürgernah auszahlen“
   bringt 6 % des Ansatzes. Wer nicht entscheidet, zahlt aus (Genehmigungsfiktion). Ab der 3. Auszahlung in Folge
   ermittelt zwei Jahre später die Staatsanwaltschaft: Skandal +40 %, zwei Rügen, Befragungsprotokoll mit „Daran habe
   ich keine Erinnerung.“ (erfundene Leitung).
4. **Schützenpanzer „Igel“** (ab Rang 4): 18 Fahrzeuge, 4 % des Ansatzes (mindestens 200 Mio. €), 6.000 Vorgänge. Nach
   240 s Auslieferung mit Mängelliste (Kabelbaum, Klimaanlage nicht für Schwangere zugelassen, Funk inkompatibel …),
   dann alle 120 s eine Nachrüstungsrunde (1,5 % des Ansatzes); jede 3. Runde meldet die Truppe „Einsatzbereitschaft:
   0 von 18“. Ausmustern beendet die Nachrüstung (Skandal +6 %). Steht mit Warnkegel auf dem Vorplatz.
5. **Segelschulschiff „Albatros“** (ab Rang 2): kleiner Kostenansatz (2 % des Ansatzes), dann 8 Werftphasen zu je
   90 s mit Nachträgen (Vorgänge, Skandal +3 %), Werftinsolvenz in Phase 4, „Rumpf schöner als neu“ in Phase 6, nach
   der Indienststellung das 20-Fache des Kostenansatzes und der Orden „Schöner als neu“. Liegt auf Pallungen auf dem
   Vorplatz (bis zur Rumpfsanierung grundiert mit Gerüst, danach weiß).

Dazu eigene Eilmeldungen je Ereignis, Flurfunk, Kapitel 18b der Dienstanweisung und der versteckte Orden
**„Systemrelevant“** (Ehrennadel, mindestens 3 der 5 Affären mitgemacht: früh unterschrieben, Schutzausrüstung
gekauft, ausgezahlt, Panzer beschafft, Schiff saniert). Der Simulations-Bot macht Schiff, Abgabe (ohne frühe
Unterschrift) und Panzer mit, zahlt Erstattungen nur außerhalb der Ermittlungsgefahr aus und lehnt Schutzausrüstung
ab, wenn der Skandal schon hoch ist. Balancing siehe `docs/BALANCING.md` Abschnitt 26.

## 7. Prestige: Beförderung („Wegloben“)

Man bleibt immer im **selben Bundesamt** und steigt darin auf. Voraussetzung ist eine
**dienstliche Beurteilung**, die sich aus dem Lebenszeit-Mittelabfluss im aktuellen Rang ergibt:

> „entspricht den Anforderungen“ → „übertrifft die Anforderungen“ → **„übertrifft die Anforderungen in herausragender Weise“** (Beförderung möglich)

Bei der **Beförderung** übernimmt ein:e Nachfolger:in den alten Bereich und streicht alles zusammen.
**Kanäle und Budget werden zurückgesetzt, das Organigramm bleibt als Struktur erhalten** (siehe 8.6). Man bekommt:

- einen **höheren Rang** mit größerem Verantwortungsbereich (siehe 2.2), neuen Kanälen und neuen Organigramm-Rechten (siehe 8.1)
- eine **neue Besoldungsgruppe** als Rang-Anzeige
- eine **neue Kamera-Ebene** in der Iso-Szene (siehe Tabelle)
- **Seilschaften** (Prestige-Währung), Formel-Entwurf `floor( sqrt(Lebenszeit-Abfluss / 1 Mio. €) )`

| Rang | Titel | Besoldung | Iso-Szene (Kamera zoomt heraus) |
|---|---|---|---|
| 1 | Referent:in | A13 | Ein Dienstzimmer mit Innenhof-Ecke |
| 2 | Referatsleiter:in | A16 | Ein Flur mit mehreren Büros und Teeküche |
| 3 | Abteilungsleiter:in | B3 | Eine ganze Etage |
| 4 | Vizepräsident:in | B6 | Ein Gebäudeflügel, Parkplatz, Kantine |
| 5 | Präsident:in | B8 | Der ganze Campus am Dienstsitz Bonn plus ein Fenster nach Berlin |
| 6 | Staatssekretär:in | B11 | Das Regierungsviertel mit beiden Dienstsitzen und neuen Bundesämtern |

Die Beförderung richtet sich **nach Leistung, nicht nach Zeit**: Es gibt kein Zeitziel pro Rang. Die Beurteilungsstufen
sind feste Schwellen des Lebenszeit-Abflusses im Rang. Wie schnell man sie erreicht, hängt allein von der Spielweise ab.
Der Balancing-Bot misst die Dauer nur zur Kontrolle (Richtwert für Rang 1: unter einer Stunde aktiv gespielt).

Wer will, kann auch früh befördert werden (weniger Seilschaften), um schneller voranzukommen.
Nach Rang 6 folgt das **Postgame „Ruhestand“**: Mit Aufsichtsratsposten und Beraterverträgen spielt man als
Externe:r weiter und verkauft dem BAMA Gutachten (ein neuer Spielmodus, nur als Idee).

**Umsetzung in M8 (Stand 07.12.2026, Werte in `src/content/ranks.ts`):**

- Befördert wird **zum Jahreswechsel**: Der Jahresabschluss bietet die Beförderung an, sobald die Beurteilung
  mindestens „übertrifft die Anforderungen“ lautet („Wegloben“). Bei „herausragend“ gibt es eine Seilschaft extra.
- Schwellen (Abfluss im Rang): Rang 1 300.000 € / 1,2 Mio. €, Rang 2 15 Mio. € / 60 Mio. €.
- Seilschaften: `floor( sqrt(Abfluss im Rang / 100.000 €) )`, also etwa 3 bis 4 nach Rang 1.
- Startansatz: Rang 1 40.000 €, Rang 2 750.000 €.
- Rang 4 bis 6 (Zahlen seit 07.12.2026 nach [ENTWURF-RANG4.md](ENTWURF-RANG4.md)): Start 5 Mrd. €,
  100 Mrd. €, 2 Bio. €; Schwellen 60 / 240 Mrd. €, 1,2 / 5 Bio. €, 25 / 100 Bio. €. Rang 4 ist seit M13 Teil 1
  spielbar (Variante A, Gebäudeflügel), Rang 5 und 6 bleiben gesperrt.
- Seilschaften ab Rang 3: Der Teiler wächst mit dem Startansatz des Rangs (`100.000 € × Startansatz ÷ 15 Mio. €`,
  in Rang 3 also 2 Mio. €). Mit dem festen Teiler brachte Rang 3 rund 400 Seilschaften (×9 auf alle Raten), Rang 4
  hätte vom ersten Tag an das Zehnfache verbrannt.
- Sondermittel kosten in Rang 4 das Hundertfache an Vorgängen (`specialFundsFiles` in `ranks.ts`): Das ganze Haus
  zeichnet mit. Sonst bezahlt die Vorgangsproduktion der Abteilungen jeden Antrag aus der Portokasse, und die
  Zuweisungen verdreifachen den Startansatz schon im ersten Jahr.
- Zurückgesetzt werden Kanäle, Genehmigungen, Anträge, Skandal und laufende Ereignisse. Es bleiben Verdienstorden,
  Personalakte, Netzwerk-Baum und das Organigramm (unbesetzt, siehe 8.6).
- Spielbar sind Rang 1 bis 4 (Rang 4 seit M13 Teil 1). In Rang 4 zeigt die Beurteilung schon den Weg zu Rang 5,
  die Beförderung bleibt aber gesperrt („Stellenplan noch nicht genehmigt“).
- **Rang 3 (M11):** Startansatz 300 Mio. €, Schwellen 3 Mrd. € / 12 Mrd. €. Dazu kommt die
  **Zeichnungsbefugnis**: Ein Vorgang deckt in Rang 3 das Zehnfache ab (Vergabevermerk = Preis / (150 € × 10)).
  Sonst würden die Vermerke für Kanäle um 100 Mio. € jede Vorgangsproduktion sprengen. Die Ernennungsurkunde hat je
  Rang einen eigenen Ernennungstext (`appointment` in `ranks.ts`).

### 7.1 Netzwerk-Baum (Seilschaften ausgeben)

| Knoten | Effekt |
|---|---|
| **Parteibuch** | +10 % Startbudget je Rang |
| **Stammtisch** | Skandal fällt 25 % schneller |
| **Golfclub** | Berater-Kanäle −20 % Preis; auch Beratungshonorare, und das Diensthandy füllt sich 20 % langsamer |
| **Schwager im Bauamt** | Bau-Kanäle −20 % Preis |
| **Drehtür in die Wirtschaft** | Berater-Kanäle +50 % Rate, auch die Tagessätze der Beraterverträge |
| **Fraktionsdisziplin** | Rechnungshof kommt 30 % seltener |
| **Vetternwirtschaft** | Neue Organisationseinheiten starten voll besetzt |
| **Ausgabereste übertragen** | 25 % des Haushaltsrests verfallen nicht |
| **Doppelhaushalt** | Jahresabschluss nur alle 2 Jahre, das Budget dafür doppelt |

Zusätzlich gibt jede je erhaltene Seilschaft passiv **+2 % auf alle Verbrennungsraten** (Ausgeben schmälert ihn nicht).

**Umsetzung in M8 (`src/content/network.ts`):** Baum mit Vorgängern und Kosten in Seilschaften: Parteibuch (1) →
Stammtisch (1), Golfclub (2), Vetternwirtschaft (2); Stammtisch → Fraktionsdisziplin (2), Schwager im Bauamt (3,
wirkt erst mit Bau-Kanälen); Golfclub → Drehtür (3); Fraktionsdisziplin → Ausgabereste übertragen (4).
Der Doppelhaushalt folgt später. Der passive Bonus zählt alle je erhaltenen Seilschaften, auch ausgegebene.

**Neue Ebenen und Dauerknoten (Stand 08.12.2026):** Ab Rang 3 gibt es 30 bis 90 Seilschaften je Beförderung, der
Grundbaum kostet aber nur 18. Deshalb öffnen sich zwei weitere Ebenen mit eigener Wurzel (`fromRank`, vorher sichtbar
und als „ab Rang n“ gesperrt):

| Ebene | Knoten (Kosten) | Effekt |
|---|---|---|
| ab Rang 3 | Kaminabend im Ministerium (8) | Sondermittel −25 % Vorgänge |
| | → Ehrenmitglied im Förderverein (12) | Rechnungshof kommt 25 % seltener |
| | → Beiratsvorsitz (16) | Genehmigungen −25 % Vorgänge |
| | Förderverein → Hintergrundkreis Hauptstadtpresse (20) | Skandal wächst 20 % langsamer |
| | Beiratsvorsitz → Ministerialrat a. D. als Pate (24) | Gegengutachten fliegen halb so oft auf |
| ab Rang 4 | Aufsichtsratsmandat (20) | IT +40 % Rate (Kanäle und IT-Projekte) |
| | → Kuratorium der Stiftung Amtskultur (25) | OEs −25 % Preis (auch Wiederbesetzung) |
| | → Parlamentarischer Abend (30) | Homeoffice-Effizienz +15 Prozentpunkte |
| | Kuratorium → Bundesverdienst-Netzwerk (35) | Planstellen −25 % Preis |
| | Parl. Abend → Ständiger Gast im Haushaltsausschuss (40) | 50 % des Haushaltsrests verfallen nicht |

Dazu ab Rang 3 der wiederholbare Dauerknoten **Netzwerkpflege** als Senke für übrige Seilschaften: Stufe n kostet
`ceil(5 × 1,2^n)` (5, 6, 8, 9, 11 …), jede Stufe gibt +2 % auf alle Raten (additiv, in der Laufbahn-Multiplikation).
Werte in `NETWORK_NODES` und `NETWORK_CARE`, Wirkungen zentral in `src/core/network.ts`. Balancing: BALANCING.md 21.

---

## 8. Organigramm: Abteilungen, Referate & Co.

Das Organigramm ist die **zentrale Ausbauachse ab Rang 2**. An den eigenen Teil des Organigramms hängt man
ganze **Organisationseinheiten (OE)**. Jede OE verbrennt selbst Geld, erzeugt Vorgänge und macht andere OEs
teurer. Die Verwaltung wächst also aus sich selbst heraus (Parkinson'sches Gesetz als Spielmechanik).

### 8.1 Was man in welchem Rang anhängen darf

| Rang | Eigener Knoten | Darf anhängen |
|---|---|---|
| 1 Referent:in | – (nur man selbst) | – |
| 2 Referatsleitung | Referat | **Sachgebiete**, Personal-Plätze |
| 3 Abteilungsleitung | Abteilung | **Referate**, Arbeitsgruppen |
| 4 Vizepräsidium | Mehrere Abteilungen | **Abteilungen**, **Stabsstellen**, Projektgruppen |
| 5 Präsidium | Ganze Behörde | **Zentralabteilung**, **Außenstellen**, **Beauftragte** |
| 6 Staatssekretariat | Ressortebene | **Neue Bundesämter** (nachgeordnete Behörden) |

### 8.2 Arten von Organisationseinheiten

| OE-Typ | Hängt an | Plätze darunter | Typische Kosten und Wirkung |
|---|---|---|---|
| **Abteilung** | Leitung | 2–4 Referate | Hohe Grundverbrennung (Abteilungsleitung, Vorzimmer, Dienstwagen) |
| **Referat** | Abteilung | 2–4 Sachgebiete | Mittlere Verbrennung, bekommt eine **Zuständigkeit** (siehe 8.4) |
| **Sachgebiet** | Referat | Personal-Plätze | Hier sitzt die Sachbearbeitung, die Vorgänge erzeugt |
| **Stabsstelle** | Leitung oder Abteilung, seitlich | keine | Hat keine Linienfunktion, gibt globale Boni („Stabsstelle Strategische Querschnittsaufgaben“) |
| **Arbeitsgruppe / Projektgruppe** | verbindet 2+ OEs quer (Matrix) | keine | Läuft nur befristet, bringt Burst-Verbrennung und viele Abstimmungsvorgänge |
| **Beauftragte:r für …** | beliebig | keine | Einzelperson mit absurdem Titel („Beauftragte:r für das Beauftragtenwesen“), kleiner Spezialeffekt |
| **Außenstelle** | Leitung | eigene Referate | Eigener Mini-Standort mit Dienstreisen als Bonus-Kanal |
| **Neues Bundesamt** | Ressort | eigener Baum | Endgame: „Bundesamt für die Koordinierung von Bundesämtern“ |

### 8.3 Kernmechaniken

- **Anhängen:** Eine OE kaufen und an einen freien Platz im Baum hängen. Der Kauf zählt als Abfluss.
- **Leitungsaufwand (Parkinson-Effekt):** Jede OE verbrennt mehr, je mehr OEs unter ihr hängen.
  Entwurf: `Rate = Grundrate × (1 + 0,15 × Anzahl Unter-OEs)`.
- **Mitzeichnung:** Vorgänge, die in einem Sachgebiet entstehen, müssen von allen OEs auf dem Weg
  nach oben mitgezeichnet werden. **Je tiefer der Baum, desto mehr Vorgänge** erzeugt die Bürokratie aus sich selbst.
- **Leitungsspanne:** Jede OE hat eine begrenzte Zahl an Plätzen. Upgrades wie „Leitungsspanne erweitern“
  oder „Stellvertretung einrichten“ schaffen mehr.
- **Umorganisation:** OEs lassen sich per Drag & Drop umhängen. Das **kostet Geld**, denn es braucht neue Türschilder,
  neues Briefpapier, Umzüge und ein Change-Management-Gutachten. Umorganisieren ist also selbst eine Art, Geld zu verbrennen.
  Für kurze Zeit gibt es danach einen Bonus „Aufbruchstimmung“, anschließend einen Malus „Orientierungsphase“.
- **Umbenennung:** Wer ein Referat umbenennt, bekommt einen kleinen Burst (neue Briefköpfe!) und erzeugt keinen sonstigen Nutzen.

### 8.4 Zuständigkeiten

Jedes Referat bekommt ein Themengebiet. Es stärkt Ausgabenkanäle derselben Kategorie:

| Zuständigkeit | Stärkt | Beispiel-Name |
|---|---|---|
| Bau & Liegenschaften | Bauprojekte | „Referat Z 3: Hochbau, Tiefbau, Umbau, Rückbau“ |
| IT & Digitalisierung | Fachverfahren, Lizenzen | „Referat 41: Digitale Transformation (Fax)“ |
| Personal & Organisation | Personal-Kanäle, OE-Preise | „Referat Z 2: Organisation der Organisation“ |
| Öffentlichkeitsarbeit | Kampagnen, senkt Skandal | „Referat L 1: Kommunikation & Narrative“ |
| Beratung & Gutachten | Berater-Kanäle | „Referat 33: Externe Expertise“ |
| Reisen & Doppelsitz | Dienstreisen | „Referat Z 6: Bonn-Berlin-Angelegenheiten“ |

- **Doppelzuständigkeit:** Zwei Referate mit demselben Thema verbrennen jeweils +50 %, lösen aber zufällig
  das Event **„Kompetenzstreit“** aus. Man kann es per Klick schlichten (kostet Vorgänge) oder eskalieren
  lassen (es wird eine neue Arbeitsgruppe gegründet, die ebenfalls Geld verbrennt).
- **Zuordnung ist ein Bonus, keine Pflicht.** Jeder Kanal verbrennt auch ohne zuständiges Referat seine volle Grundrate.
  Ein zuständiges Referat gibt der ganzen Kanal-Kategorie **+25 %**, jedes weitere Referat derselben Zuständigkeit
  (Doppelzuständigkeit, siehe oben) noch einmal +50 %, ab Rang 4 nur noch +10 % (im Vizepräsidium wäre sonst
  „alles auf eine Kategorie“ die dominante Strategie, siehe BALANCING.md Abschnitt 19).

### 8.5 Darstellung

- **Organigramm-Ansicht** als eigener Screen im AmtOS-Programm „ORGA-PLAN 2.0“: Kästchen mit Linien. Jedes Kästchen zeigt
  Kürzel, Leitung (mit Fantasienamen), €/s und Vorgänge/s. Der Teil, für den man selbst zuständig ist, ist hervorgehoben,
  der Rest der Behörde grau. So sieht man, wie viel noch über einem liegt.
- Auf dem **Desktop** wird per Drag & Drop umgehängt, auf dem **Smartphone** tippt man auf die OE und dann auf den Zielplatz.
- In der **Iso-Szene** bekommt jede Abteilung eine eigene Etage oder einen Flügel, jedes Referat einen Flur
  mit Türschildern. So wächst das Gebäude sichtbar mit dem Organigramm.

### 8.6 Beförderung: „Strukturen bleiben, Besetzung geht“

Behörden lösen sich nie auf, sie werden nur umbenannt. Das ist auch die Regel im Spiel:

- **Die Struktur bleibt:** Alle angehängten OEs bleiben mit Namen, Zuständigkeit und Position im Organigramm erhalten.
  Der alte eigene Teilbaum wird Teil des neuen, größeren Bereichs. Aus dem eigenen Referat wird z. B. ein Referat
  unter der neuen Abteilung, und die Kamera zoomt heraus, sodass man es als Flur wiederfindet.
- **Die Besetzung geht:** Alle Planstellen sind nach der Beförderung **unbesetzt** („Wiederbesetzungssperre“).
  Eine unbesetzte OE verbrennt und erzeugt nichts.
- **Wiederbesetzen ist günstiger als neu anlegen:** Die Planstellen stehen bereits im Stellenplan. Wiederbesetzen kostet
  50 % des Neupreises und geht per Klick auf **„Stelle ausschreiben“**. Später gibt es eine Automatik: Upgrade „Hausinterne Ausschreibung“.
- **„Erbhof“-Bonus:** Jede erhaltene OE gibt dauerhaft **+1 % auf alle Raten**, auch solange sie unbesetzt ist.
  Wer viel aufgebaut hat, startet so jeden Rang stärker.
- **Zuständigkeiten bleiben**, auch die Doppelzuständigkeiten mit ihren Kompetenzstreits.

Das hat zwei Vorteile: Der Neustart nach einer Beförderung fühlt sich nicht wie ein Verlust an, und das Organigramm
wird über das ganze Spiel zu einem wachsenden, persönlichen Bauwerk.

### 8.6a Umsetzung in M8 (Rang 2)

Werte in `src/content/org.ts`:

- Eigener Knoten in Rang 2: **Referat Z 4 „Grundsatzfragen des Mittelabflusses“**. Er hat einen Leitungsaufwand von
  20 €/s (×1,15 je besetzter OE darunter, Parkinson).
- Darunter passen **4 Sachgebiete** (Leitungsspanne).
  - **Preis:** das erste 40.000 €, jedes weitere ×2,5.
  - **Wirkung:** je 40 €/s und 0,4 Vorgänge/s.
  - **Zuständigkeit:** frei wählbar, eine Kanal-Kategorie: +25 %, Doppelzuständigkeit +50 %.
- Die Raten des Organigramms gelten als Sichtbarkeit „niedrig“ und laufen durch alle globalen Multiplikatoren
  (Dezember, Skandal, Orden, Seilschaften).
- Nach der Beförderung sind alle Stellen unbesetzt; „Stelle ausschreiben“ kostet 50 % des Neupreises.
  Mit „Vetternwirtschaft“ bleiben sie besetzt.
- Jede OE aus einem früheren Rang gibt +1 % auf alle Raten („Erbhof“).
- Noch nicht umgesetzt: Mitzeichnung, Umorganisation, Umbenennung, Kompetenzstreit, weitere OE-Typen (ab Rang 3).

### 8.6b Umsetzung in M11 (Rang 3)

Werte in `src/content/org.ts`, Logik in `src/core/org.ts`:

- Eigener Knoten: **Abteilung 2 „Mittelabfluss, Mittelrückfluss und Mittelverbleib“** (bis M12: „Steuerung und
  Strategie“) mit 400 €/s Leitungsaufwand (Parkinson wie in Rang 2).
- **Referat Z 4 wird umgewandelt:** Bei der Beförderung wird das alte eigene Referat ein Referat unter der
  Abteilung. Seine Sachgebiete hängen weiter daran (`parent`), unbesetzt wie alle anderen. Alte Spielstände ohne
  `parent` werden beim Laden genauso umgehängt (`reorganizeForRank`).
- **Referate:** 4 Plätze unter der Abteilung (Z 4 eingerechnet). Ein neues Referat kostet 12 Mio. €, jedes weitere
  ×3. Es verbrennt 600 €/s und erzeugt 1 Vorgang/s, plus 15 % je besetztem Sachgebiet darunter. Jedes Referat hat
  eine Leitung mit Fantasienamen und eine Zuständigkeit.
- **Sachgebiete unter Referaten:** 4 je Referat. Je später das Referat eingerichtet wurde, desto größer seine
  Sachgebiete: Preis und Rate ×4 je Stufe (Z 4 = Stufe 0). Unter einem besetzten Referat zeichnen Sachgebiete
  mit: +50 % Vorgänge (eine erste Form der **Mitzeichnung**).
- **Arbeitsgruppen:** 3 Plätze direkt an der Abteilung, ab 400.000 € (×2), 500 €/s und 2 Vorgänge/s, ohne
  Zuständigkeit. Zum Jahreswechsel lösen sie sich auf (Tickermeldung „Abschlussbericht vorgelegt“). Damit ist die
  befristete Projektgruppe aus 8.2 umgesetzt.
- Die Referate werden im ORGA-PLAN als Spalten mit ihren Sachgebieten gezeigt, die Arbeitsgruppen gestrichelt
  darunter. Auf dem Smartphone stehen die Spalten untereinander.

### 8.7 Beispiel-Organigramm (Rang 4, Vizepräsidium)

```
                        Präsident:in (grau, nicht eigener Bereich)
                                   │
                        ► Vizepräsident:in (Spieler:in)
             ┌─────────────────────┼─────────────────────┐
     Stabsstelle             Abteilung Z               Abteilung 2
     „Zukunft“               Zentrale Dienste          Steuerung & Strategie
                             ├─ Ref. Z 2 Organisation  ├─ Ref. 21 Fachverfahren
                             │   └─ SG Z 2.1 Türschilder│   └─ SG 21.1 Fax-Anbindung
                             └─ Ref. Z 6 Bonn-Berlin    └─ Ref. 22 Fachverfahren (!) ← Doppelzuständigkeit
        PG „Digitale Bürgernähe“ (quer zu Ref. 21 + Ref. Z 2)
```

### 8.7b Umsetzung in M13 Teil 1 (Rang 4)

- Eigener Knoten: **Vizepräsidium „Haushaltsvollzug, Haushaltsvollzugsvollzug und Bonn-Berlin-Fragen“**. Die
  Abteilung aus Rang 3 bleibt als **Abteilung 2** (Leitung Herr Ministerialdirigent Bernd Nachrück) mit allen
  Referaten und Sachgebieten, unbesetzt wie jede OE nach der Beförderung.
- **Abteilungen** (neue OE-Art, drei Plätze inklusive Abteilung 2): Abteilung 1 „Zentralabteilung: Verwaltung der
  Verwaltung und Zentralisierung der Zentrale“ (Referate 11 bis 14) und Abteilung 3 „Grundsatz, Strategie und
  Strategiegrundsätze (Querschnitt)“ (Referate 31 bis 34). Jede weitere Abteilung ist größer (Stufe ×2), ihre
  Referate und Sachgebiete auch. Abteilungen haben keine Zuständigkeit, aber Parkinson je besetztem Referat.
- **Stabsstellen und Beauftragte** (vier Plätze direkt unter der Leitung, B-Stellen, feste Zuständigkeit): Stab Z
  (Stabsstelle „Zukunft“, Beratung), BfD (Digitales und digitale Beauftragung, IT), BfN (Nachhaltigkeit, nachhaltig
  befristet, Bau) und BfB (Beauftragte für Beauftragte, Personal).
- Stellenplan: Am Vizepräsidium kommen Persönliche:r Referent:in (A15) und die Leitung des Büros (B3) dazu, an jeder
  Abteilung Vorzimmer und Stabsstelle, an jeder Stabsstelle Leitung (B2) und Referent:in (A15).
- ORGA-PLAN: Stabsstellen als Zeile unter der Leitung, darunter je Abteilung ein gestrichelter Block mit ihren
  Referaten als Spalten. Auf dem Smartphone steht alles untereinander.
- Spielstände: Ältere Stände laden unverändert. Ein Stand unter Rang 4 verliert Abteilungen und Stabsstellen, die
  Referate hängen wieder direkt am eigenen Knoten.

---

## 9. Offline: „Dienstschluss“

Wenn man nicht spielt, ist Dienstschluss: **Der Kalender läuft langsam weiter.** Die Abwesenheit wird mit **25 %
Effizienz** als Spielzeit nachgerechnet. Kalender, Verbrennung und Vorgänge laufen also mit einem Viertel der normalen
Geschwindigkeit. Die Rate pro Kalendertag bleibt gleich, die Quote bleibt damit fair.

- Das Offline-Maximum liegt bei 8 h Abwesenheit und lässt sich mit dem Upgrade „Vertrauensarbeitszeit“ verlängern.
- **Am 31.12. hält die Uhr an.** Der Jahresabschluss wartet, bis man zurück ist; offline wird kein neues Jahr begonnen.
- Offline gibt es **keine Ereignisse** (Prüfungen, Unfälle, Fördermittel). Der Skandal sinkt nur. Laufende Fristen
  ruhen, damit niemand im Urlaub gerügt wird.
- Bei Rückkehr erscheint der **Dienstschluss-Bericht**: *„Willkommen zurück. Während Ihrer Abwesenheit wurden im
  Homeoffice 3.412 Vorgänge erzeugt. 2 Mitarbeitende waren nicht erreichbar.“*
- Technische Details stehen in [TECH.md](TECH.md), Abschnitt 6.1.

---

## 10. Meta: Verdienstorden und Personalakte

### 10.1 Verdienstorden (Erfolge)

Erfolge heißen **Verdienstorden** und hängen als Orden-Leiste in der Personalakte. Stufen: Ehrennadel (Bronze),
Verdienstmedaille (Silber), Verdienstkreuz am Bande (Gold). Alle Orden sind erfunden; es gibt keine Abbildungen echter
staatlicher Orden.

Beispiele:

- „Goldene Schaufel“: 1 Mio. € in einem einzigen Dezember verbrannt
- „Punktlandung“: ein Jahr mit genau 100,00 % abgeschlossen
- „Teflon-Beamt:in“: einen U-Ausschuss überstanden, ohne Erinnerungslücke
- „Kenntnisnahme ohne Lektüre“: die Einarbeitung übersprungen
- „Ewige Baustelle“: ein Großprojekt 10 Jahre lang nicht fertiggestellt
- „Pendler:in des Jahres“: 100 Dienstreisen Bonn–Berlin
- „Im Graubuch erwähnt“, „Ein Fax gesendet“, „Fünf Umorganisationen in einem Jahr“, „Weggelobt“

Jede Stufe gibt eine andere Art von Bonus: Ehrennadeln mehr Vorgänge, Verdienstmedaillen mehr Verbrennung,
Verdienstkreuze am Bande je einen eigenen Sondereffekt.

**Umgesetzt (M7):** 19 Orden in `src/content/achievements.ts`, Bedingungen in `src/core/achievements.ts`.
Die Schwellen sind auf das jetzige Balancing (Rang 1, Startansatz 40.000 €, siehe BALANCING.md) skaliert:

| Stufe | Orden | Bedingung |
|---|---|---|
| Ehrennadel | Kenntnisnahme ohne Lektüre | Einarbeitung übersprungen |
| Ehrennadel | Ehrennadel für Handarbeit | 1.000 Geldscheine von Hand verbrannt |
| Ehrennadel | Nachschlag | erste Sondermittel beantragt |
| Ehrennadel | Im Graubuch erwähnt | Jahresabschluss mit Hauptstadtpresse (Skandal-Höchststand ≥ 60 %) |
| Ehrennadel | Ergebnisoffen | 5 Arbeitskreise gegründet |
| Ehrennadel | Brandschutzbeauftragte:r | 25 Papierkorb-Feuer gleichzeitig |
| Ehrennadel | Reißwolf-Nadel | 5 Prüfungen mit dem Reißwolf beantwortet |
| Verdienstmedaille | Punktlandung | 100,00 % und die Kasse erst an Heiligabend oder später leer |
| Verdienstmedaille | Teflon-Beamt:in | U-Ausschuss ohne Erinnerungslücke überstanden |
| Verdienstmedaille | Rügen-Hattrick | 3 Rügen in einem Jahr |
| Verdienstmedaille | Pendler:in des Jahres | 20 Dienstreisen Bonn–Berlin gleichzeitig |
| Verdienstmedaille | Fördermittel-Fänger:in | 10 Fördermittelbescheide abgerufen |
| Verdienstmedaille | Silberne Schippe | 10.000 € in einem Dezember |
| Verdienstmedaille | Unter dem Radar | 100 % ohne Rüge, Skandal nie über 30 % |
| Verdienstkreuz am Bande | Goldene Schaufel | 100.000 € in einem Dezember (statt 1 Mio. €, die in Rang 1 kaum erreichbar ist) |
| Verdienstkreuz am Bande | Millionengrab | insgesamt 1 Mio. € Abfluss |
| Verdienstkreuz am Bande | Lückenloser Mittelabfluss | 5 Jahre in Folge 100 % |
| Verdienstkreuz am Bande | Dienstjubiläum | 10 Haushaltsjahre abgeschlossen |
| Verdienstkreuz am Bande | Stammgast im Ausschuss | 3 U-Ausschüsse überstanden |
| Ehrennadel | Ehrennadel am roten Band | ein Bau-Großprojekt eingeweiht (M9) |
| Verdienstmedaille | Ewiger Pilot | 12 Change Requests für ein einziges IT-Projekt (M9) |
| Verdienstmedaille | Keller voller Altlasten | 10 Altsysteme im Keller (M9) |
| Ehrennadel | Werkseinstellung | Diensthandy zum ersten Mal zurückgesetzt (M11) |
| Verdienstmedaille | Folgeauftrag in dritter Generation | ein Beratervertrag dreimal von selbst verlängert (M11) |
| Verdienstkreuz am Bande | Beraterrepublik | fünf Beratungshäuser gleichzeitig unter Vertrag (M11) |
| Ehrennadel | Eckbüro mit Vorzimmer | zur Abteilungsleitung befördert (M11) |
| Verdienstmedaille | Vollausbau der Linie | vier besetzte Referate unter der eigenen Abteilung (M11) |
| Ehrennadel | Schöner als neu | Segelschulschiff „Albatros“ in Dienst gestellt (siehe 6.5) |
| Ehrennadel | Systemrelevant | Verschlusssache: 3 der 5 Affären mitgemacht (siehe 6.5) |

- Jeder Orden hat einen Zähler (Fortschritt wird in der Personalakte angezeigt); ab der Schwelle wird verliehen,
  verliehen bleibt verliehen. `GameState.orders` hält Id → Jahr der Verleihung.
- Geprüft wird deterministisch einmal je Sekunde Spielzeit (in `advance`), zum Jahresabschluss und nach jeder Aktion.
  Die Prüfung ist billig: Zähler plus ein Durchlauf über den Lebenslauf.
- Bonus je Stufe (berechnet an einer Stelle: `orderBonuses()` in `src/core/orderEffects.ts`; auch der Balancing-Bot
  bekommt die Orden):
  - Ehrennadel: `ORDER_BONUS.filesPerNadel = 0,02` je Nadel auf die Vorgänge pro Sekunde (additiv).
  - Verdienstmedaille: `ORDER_BONUS.burnPerMedaille = 0,03` je Medaille auf die Verbrennung, also alle €-Raten
    (additiv, über `careerMultiplier()`).
  - Verdienstkreuz am Bande: Sondereffekt `effect` am Orden (`src/content/achievements.ts`):

    | Kreuz | Sondereffekt |
    |---|---|
    | Goldene Schaufel | Dezemberfieber +0,25 (×2,25 statt ×2) |
    | Millionengrab | alle Kanalpreise −5 % |
    | Lückenloser Mittelabfluss | Ansatzwachstum bei vollem Abfluss +0,2 (×2,2 statt ×2) |
    | Dienstjubiläum | Homeoffice-Effizienz +10 Prozentpunkte (35 % statt 25 %) |
    | Stammgast im Ausschuss | Untersuchungsausschuss 25 % kürzer (90 s statt 120 s) |
    | Beraterrepublik | Tagessätze der Beratung +20 % |
- Anzeige: Verleihungs-Toast und jede Ordenskarte in der Personalakte nennen den Bonus des Ordens (auch vor der
  Verleihung, außer bei Verschlusssachen); oben im Reiter stehen die Summen je Stufe und die aktiven Kreuz-Effekte.
- Verleihung: Tickermeldung („Verliehen: … – Festakt mit Häppchen in Bonn“) und ein Toast „Verliehen“ mit Medaille.
- Gestaltung (Pixel-Art, `src/ui/medals.tsx`), bewusst ohne Vorbild in echten Orden: Ehrennadel = bronzene
  Anstecknadel mit brennendem Geldschein; Verdienstmedaille = silberne Scheibe am Band mit demselben Motiv;
  Verdienstkreuz am Bande = zwei gekreuzte goldene Dienststempel mit Flammen-Plakette. Bandfarben sind Fantasiefarben
  aus der Spielpalette. Später geplant: „Ewige Baustelle“, „Ein Fax gesendet“, „Fünf Umorganisationen“, „Weggelobt“
  (brauchen Großprojekte, Organigramm und Beförderung).

### 10.2 Personalakte (Statistik)

Eine **Personalakte** als Aktenmappe mit Reitern:

- **Lebenslauf:** jedes Haushaltsjahr als Zeile (Ansatz, Abfluss, Quote, Rügen, Skandal-Höchststand, Ereignis des Jahres)
- **Beurteilungen:** alle Beförderungen mit Datum und Beurteilungstext
- **Vermerke:** Graubuch-Erwähnungen, U-Ausschüsse, Lobby- und Berateraffären (rot eingestempelt)
- **Orden:** die Verdienstorden-Leiste
- **Rekorde:** höchster Jahresabfluss, schnellste Beförderung, meiste Rügen (dieselben Werte nutzt die Bestenliste, M10)

**Umgesetzt (M7):** Knopf „Personalakte“ (schmal: „Akte“) in der Kopfleiste neben ⚙, mit Zahl der Orden.
Die Mappe hat die Reiter Lebenslauf, Vermerke, Orden, Rekorde und Beurteilungen (aktuelle Beurteilung mit Fortschritt, Seilschaften, alle Beförderungen).

- `GameState.history: YearRecord[]` wird in `closeYear` fortgeschrieben: Jahr, Ansatz, Abfluss, Quote, Rest, Rügen,
  Skandal-Höchststand, neuer Ansatz, dazu Dezember-Abfluss, Klicks, Sondermittel, U-Ausschüsse und der Zeitpunkt, ab
  dem die Kasse leer blieb. Die Jahreszähler stehen in `GameState.stats` und werden zum neuen Jahr zurückgesetzt.
- Lebenslauf: Tabelle aller Jahre plus laufendes Jahr, Vermerk-Spalte (Punktlandung, Abgeflossen, Kürzung, Graubuch,
  U-Ausschuss).
- Vermerke: `GameState.notes` (Graubuch zum Jahresabschluss, U-Ausschuss bei seinem Ende, mit oder ohne
  Erinnerungslücke), rot eingestempelt, neueste zuerst; ein laufender U-Ausschuss erscheint oben.
- Orden: Ordensspange aus Bandschnallen, darunter alle Orden nach Stufe, mit Jahr der Verleihung oder Fortschritt.
- Rekorde (`lifetimeRecords()` in `src/core/history.ts`): Dienstjahre, vollständige Jahre, längste Serie, höchster
  Jahresabfluss und Ansatz, bester Dezember, meiste Rügen, höchster Skandal, meiste Sondermittel und Scheine in einem
  Jahr, Summen. Mit Rekordjahr.
- Der Inhalt (`PersonalakteContent`) lässt sich auch eingebettet zeigen, z. B. im mobilen Reiter „Akte“ (12.2).

---

## 11. Spielwelt und Darstellung (Iso-Szene)

- Das **BAMA-Gebäude** steht im Zentrum, isometrisch, Kachel-Footprint 32×16 px (TECH.md Abschnitt 7).
  Die Pixel-Art entsteht vorerst programmatisch (Canvas, keine externen Assets, keine runden Formen),
  in einer dunklen Palette mit Glut-Akzenten.
- **Das Gebäude wächst mit dem Spiel.** Man beginnt allein im **Dienstzimmer Z 4** mit Schreibtisch,
  Aktenschrank und dem Dienstofen, der immer brennt. Jeder Kauf ergänzt den **Bebauungsplan**
  (`src/scene/layout.ts`, reine Funktion der gekauften Einheiten):
  - Räume sind 8×8 Kacheln groß und liegen in einem 4×4-Raster, getrennt durch einen Flur von einer Kachel.
    Außenwände an den hinteren Gebäudekanten sind hoch und haben Fenster, Innenwände sind niedrig und haben Türöffnungen.
  - **Personal baut an:** Mit der ersten Bürosachbearbeitung entsteht Büro Z 5, danach alle vier Köpfe ein weiteres
    (bis Z 9). Jede Sachbearbeitung sitzt sichtbar am eigenen Schreibtisch.
  - **Jeder Ofen und jeder Papierkorb steht als Objekt in der Welt:** die ersten zwei Öfen und drei Papierkörbe in Z 4,
    danach Heizräume (HR 1 bis HR 5) mit je 6 Öfen und 12 Papierkörben. Jeder Ofen hat animiertes Feuer und Rauch.
  - **Die übrigen Kanäle bekommen eigene Räume:** Reisestelle mit Kofferstapel (Dienstreise), Seminarraum mit Stühlen
    und Flipchart (Fortbildung), Registratur mit Gutachtenstapeln, Konferenzsaal mit Tisch, Leinwand und Gästen
    (Fachtagung), Serverraum mit blinkenden Racks (Lizenzen).
  - **Stabil:** Jede Einheit hat einen festen Platz, der nur von ihrer Nummer abhängt. Ein Kauf fügt Objekte hinzu,
    verschiebt aber nie bestehende. Über der Sichtgrenze eines Raumtyps zeigt ein Schild den Rest („+37 Öfen“).
  - **Ab Rang 2 (Referatsflur):** Der ganze Grundriss des Referats steht sofort (5 × 5 Räume plus Außengelände),
    noch nicht Gebautes ist Leerstand mit Umzugskartons. Vor dem Rang-1-Block verläuft der Referatsflur mit Läufer,
    daran die Büros der Sachgebiete (Türschild = Kürzel, z. B. „SG Z 4.1“; unbesetzt: leere Schreibtische,
    Absperrband und Aushang „Wiederbesetzungssperre“) und die Teeküche. Rechts liegen die Rang-2-Kanäle:
    Moderationsraum (Flipcharts mit Moderationskoffer, Stuhlkreis), Workshopraum (Pinnwände voller Post-its),
    Broschürenlager (Paletten, Altpapiercontainer), Filmstudio (Kamera, Drohnen, Greenscreen), im Freien
    die Behörden-Expo (Messestände mit Glücksrad) und die Fahrbereitschaft (Limousinen), dazu der Vorplatz.
  - **Ab Rang 3 (ganze Etage, M11):** Das Raster wächst auf 7 × 8 Räume. Unter dem Referatsflur liegen drei weitere
    Flure, je Referat einer: vorne die Referatsleitung, dahinter vier Büros für die Sachgebiete. Dazu kommen die
    Abteilungsleitung mit Eckbüro und Vorzimmer, ein Raum für die Arbeitsgruppen (Moderationswände) und die Räume der
    Rang-3-Kanäle: Kartonlager (Rahmenvertrag), Foyer mit Stehtischen und Buffet (Jahresempfang), Strategieraum mit
    Leitbild-Leinwänden, Antragsportal mit Terminals ohne Anträge, Modellraum (Modellregion) und im Freien das
    Containerdorf (Interimsquartier). Parkplatz und Expo rücken dafür nach rechts. Jedes neue Objekt hat eine
    Grundschleife (Cursor, Perlage, Positionslicht, Lüfter) und ein Geld-Ereignis (Schein in den Karton, Leitbild-Karte
    fällt zu Boden, Schein ins Terminal). Am Bau fährt der Kranhaken auf und ab, die Mischmaschine rüttelt und staubt,
    im Keller flackern die Röhrenmonitore der Altsysteme.
  - **Ab Rang 4 (Gebäudeflügel, M13):** Die Kamera zoomt auf einen Flügel mit drei aufgeschnittenen Geschossen. Das
    Erdgeschoss ist die Etage aus Rang 3, jetzt Abteilung 2 („AL 2“ mit eigener Leitung), dazu hinten rechts die
    Kantine (zweiter Dienstsitz im Raum daneben) und draußen Ladeplatz (E-Dienstwagen, Aushang „Ladesäule:
    Ausschreibung läuft“) und Pendelbus nach Klein-Pendelitz. Das 1. OG gehört Abteilung 1 mit Rechenzentrum
    (Faxregale), Digitallabor und Markenbüro, das 2. OG der Leitung (Vizepräsidium, Vorzimmer, Stabsstellen) und
    Abteilung 3. Obergeschosse liegen um 50 Kacheln diagonal versetzt (im Bild genau ein Stockwerk höher), Stützen an
    den hinteren Kanten tragen sie. Stockwerksschilder unter der linken Ecke, Türschilder erst ab Zoom ¼; neue
    Zoomstufe ⅛. Nach dem Corporate-Design-Relaunch sind alle Türschilder in der neuen Hausfarbe.
- **Zustände sind sichtbar:**
  - Effizienz-Unfall: Die Objekte des betroffenen Kanals werden grau, Öfen und Papierkörbe erlöschen.
  - Dezemberfieber und Mittelabfluss-Rausch: größere Flammen, doppelt so viel Rauch.
  - Presse: Ab Lokalpresse steht ein Fotograf auf dem Vorplatz, ab Hauptstadtpresse ein Ü-Wagen mit
    mehreren Fotografen (Blitzlicht), im U-Ausschuss zusätzlich eine TV-Kamera.
  - Noch offen: Im Dezemberfieber rennen alle, bei Haushaltssperre spielen alle Solitär.
- **Interaktion:** Klick auf jeden Ofen oder Papierkorb verbrennt einen Schein, über dem Objekt steigt „−10 €“ auf.
  Klick auf ein anderes Kanal-Objekt (und auf Ofen oder Papierkorb zusätzlich) wählt den Kanal aus: Ein Pfeil
  zeigt auf das Objekt, die Zeile in der Kanal-Liste wird markiert und ins Bild geholt (mobil wechselt der Reiter
  zu „Kanäle“, außer beim Verbrennen am Ofen). Die Auswahl erlischt nach vier Sekunden oder beim Klick woanders. Schreibtische der Sachgebiete
  öffnen das Organigramm. Später: Detailinfo des Kanals.
- **Kamera:** Ziehen verschiebt, Mausrad oder Pinch zoomt in ganzzahligen Stufen (×1 bis ×6; nur sehr große Gebäude
  zusätzlich ×½ und ×¼, die ganze Etage in Rang 3). Die Kamera passt sich automatisch an das Gebäude an, solange man sie nicht selbst bewegt hat;
  ein Doppelklick auf eine freie Stelle passt sie wieder ein. `pixelArt` und `roundPixels` sind aktiv.
- **Mit jedem Rang zoomt die Kamera eine Ebene heraus** (siehe Tabelle in Abschnitt 7). Das ist das stärkste
  visuelle Belohnungsmoment. Ab Rang 2 folgen Parkplatz mit Dienstwagen, Kantine und Kräne am Neubau.

| Klein | Mittel (Unfall bei den Papierkörben, Lokalpresse) | Groß (Dezemberfieber, Hauptstadtpresse) |
|---|---|---|
| ![klein](screenshots/scene-small.png) | ![mittel](screenshots/scene-medium.png) | ![groß](screenshots/scene-large.png) |

---

## 12. UI-Konzept (kurz, Details in [STITCH.md](STITCH.md))

Das UI mischt **zwei Bildsprachen**:

1. **Amtsstube (Papier):** Alles, was **Entscheidung** ist: Kanäle kaufen, Upgrades genehmigen,
   Rechnungshof-Schreiben, Jahresabschluss, Ernennungsurkunde. Umlaufmappen, Formulare, Stempel als Buttons.
2. **Amts-PC „AmtOS 95“ (Retro-Rechner):** Alles, was **Daten und Struktur** ist: Statistiken, Haushaltsübersicht
   im „Fachverfahren HAUSHALT-PRO“, Organigramm in „ORGA-PLAN 2.0“, Einstellungen, Spielstand.

Der erste Entwurf aus Stitch (Hauptbildschirm) liegt unter [`docs/stitch/`](stitch/).

### 12.1 Grafik und Audio

- **Grafik:** Wir zeichnen weiterhin **programmatisch** (Pixel-Formen per Code, keine externen Assets). Einzelne Objekte
  werden später schrittweise durch handgepixelte Sprites ersetzt, sobald sich der Stil gefestigt hat.
- **Soundeffekte:** kurze, selbst erzeugte Effekte (z. B. mit jsfxr): Ofen-Knistern, Stempel-Wumms, Faxgerät,
  Rechnungshof-Gong, Kasse leer.
- **Musik:** dudelige Behörden- und Warteschleifenmusik von **Kevin MacLeod (incompetech.com)**. Die
  Stücke stehen unter **CC BY 4.0**; Pflicht ist eine Namensnennung mit Titel, Autor, Quelle und Lizenz (im Spiel unter
  „Dienstvorschrift → Mitwirkende“ und in der README). Im Spiel sind „Local Forecast - Elevator“, „Airport Lounge“ und
  „Covert Affair“. Standard: alle Stücke im Wechsel in zufälliger Reihenfolge (jedes einmal, dann neu gemischt, nie
  zweimal hintereinander); alternativ läuft ein festgelegtes Stück in Dauerschleife.
- Lautstärke für Musik und Effekte getrennt einstellbar, standardmäßig leise; beim ersten Start stumm, bis man klickt
  (Autoplay-Regeln der Browser).

### 12.2 Mobil

Auf dem Smartphone bleibt die **Iso-Szene oben fest** (mit Verbrennen-Knopf), darunter eine **Reiterleiste unten**:
**Kanäle | Haushalt | Presse | Akte** (ab Rang 2 zusätzlich **Organigramm**). Tap-Flächen mindestens 44 px,
amtliche Schreiben (Rechnungshof, Jahresabschluss, Dienstschluss) erscheinen als Vollbild. Störungsmeldungen und
Fördermittelbescheide bleiben kleine Einblendungen über der Szene.

**Umsetzung (unter 1024 px Breite, darüber gilt das Desktop-Layout unverändert):**

- **Kopfzeile kompakt:** Datum, Kassenbestand, Quote als Klötzchenbalken und ⚙. Antippen klappt Haushaltsjahr,
  Resttage, Vorgänge, Verbrennung und Mittelabfluss auf.
- **Szene** fest oben mit 40 % der Bildschirmhöhe, darin der Stempel „Geldschein verbrennen“ (bzw. „Sondermittel beantragen“).
- **Reiterinhalt** scrollt zwischen Szene und Reiterleiste:
  Kanäle = Ausgabenkanäle · Haushalt = Haushaltsüberwachung, Sondermittel und Anträge & Upgrades ·
  Presse = Nachrichtenticker und Skandal-Meter · Akte = Personalakte (vorerst Platzhalter).
- **Hinweispunkte** auf den Reitern: Presse, sobald die Skandal-Stufe über die zuletzt gesehene steigt;
  Haushalt, solange Sondermittel beantragt werden können; dazu die Hinweis-Punkte aus 12.3 für alles, was im Reiter
  steckt (Kanäle, Haushalt mit Hausleitung, Projekten, Beratung und Anträgen, Presse mit Lobby, Akte). Organigramm und
  Netzwerk melden sich am Aufklapp-Pfeil der Kopfzeile.
- Störungsmeldung und Fördermittelbescheid liegen über der Szene, ohne den Verbrennen-Stempel zu verdecken.
- Amtliche Schreiben und die Dienstvorschrift füllen den ganzen Bildschirm und scrollen selbst.
- Ränder respektieren die Safe Areas (Notch, Home-Balken).

Bildschirmfotos: `docs/screenshots/mobile-*.png` (iPhone 13 und Pixel 7).

### 12.3 Hinweis-Punkte (Komfort)

Kleine rote Pixel-Punkte (bzw. eine Zahl-Plakette in VT323) an der Ecke von Knöpfen, Karten und Reitern zeigen, wo es
etwas Neues gibt: Kopfzeile (Organigramm, Personalakte mit Anzahl, Seilschaften), Seitenkarten (Hausleitung, Projekte,
Beratung, Lobby), Kanal-Zeilen, Antragsformulare, Reiter der Personalakte und des Projekt-Portals, mobile Reiterleiste
und mobile Kopfzeile. Gemeldet wird nur, was der Spielkern hergibt: neuer Kanal, Genehmigung oder Antrag erstmals
bezahlbar (je Rang), Projekt neu im Katalog, Zuschlag offen, Pilotbetrieb, live gegangen, Bau eingeweiht,
Beratungshaus neu, Kündigungsfrist läuft ab, Diensthandy kritisch, freier Platz oder unbesetzte Stelle im Organigramm,
Seilschaften ausgebbar, neuer Orden, Beförderung möglich, neuer Vermerk, Lobby-Angebot, neue Hausleitung,
Nachtragshaushalt, Jubiläumsbeschaffung.

- **Gesehen in drei Stufen:** mobiler Reiter → Einstieg (Fenster oder Akte geöffnet) → Inhalt (Reiter im Fenster;
  bei Kanälen, Anträgen, Hausleitung und Lobby Überfahren, Antippen oder Fokus). So verschwindet der Punkt am Reiter
  beim Antippen, der an der Karte erst beim Öffnen des Portals.
- **Kein Dauerblinken:** Jeder Hinweis hat einen stabilen Schlüssel; dauerhafte Zustände tragen darin, was sich
  ändern muss (z. B. Seilschaften mit der Zahl der erhaltenen, Anträge mit dem Rang). Einmal gesehen bleibt gesehen.
  Beim Erscheinen ploppt der Punkt einmal auf (nicht bei `prefers-reduced-motion`).
- **Je Gerät, nicht im Spielstand:** eigener Schlüssel `amt-fuer-mittelabfluss/hinweis-punkte` (robust gegen kaputte
  Werte, höchstens 600 Einträge). Beim ersten Start und bei einem anderen Spiel (Namens-Seed) gilt Vorhandenes als
  gesehen. Abschaltbar in der Dienstvorschrift neben den Umlaufzetteln. Modell: `src/ui/attention.ts` (rein, getestet),
  Speicher `src/ui/attentionStore.ts`, Anzeige `src/ui/AttentionDot.tsx`.

---

## 13. Umfang und Meilensteine

| Meilenstein | Inhalt |
|---|---|
| **M0 Setup** ✅ | Vite, TypeScript, Phaser, Lint, Deploy auf GitHub Pages |
| **M1 Simulation** ✅ | Headless-Spielkern (Kalender, Budget, Kanäle, Quote), Unit-Tests |
| **M2 Spielbar (hässlich)** ✅ | Simples DOM-UI: Klick, Kanäle kaufen, Jahresabschluss |
| **M3 Iso-Szene** ✅ | Dienstzimmer mit Platzhalter-Sprites, Kanäle sichtbar |
| **M4 Gegenkräfte** ✅ | Skandal, Ticker, Rechnungshof, Effizienz-Unfälle, Fördermittelbescheid |
| **M5 Persistenz** ✅ | Speichern und Laden, Export und Import, Dienstschluss-Offline |
| **M6 UI aus Stitch** | Designs von Stitch ins Spiel übernehmen |
| **M7 Rang 1 komplett** ✅ | Upgrades, Balancing, Einarbeitungs-Mappe, Verdienstorden, Personalakte, Sound und Musik |
| **M8 Beförderung + Organigramm** ✅ | Prestige, Netzwerk-Baum, Rang 2 mit Sachgebieten, Organigramm-Screen, Kamera-Zoom, Wiederbesetzung |
| **M9 Erweiterungen** ✅ | Lobby, Großprojekte, Haushaltsereignisse und Wahljahre, dynamische Eilmeldungen, lebendige Iso-Szene |
| **M10 Scoreboard** | Fun-Bestenliste mit fünf Kategorien, Meldebogen in der Personalakte und Server (Cloudflare Worker mit D1 oder Node mit SQLite) ✅ im Code; offen: Deploy durch die Spielleitung |
| **M11 Rang 3 + Beratung** ✅ | Teil 1: Abteilungsleitung mit Referaten, Arbeitsgruppen, sechs Kanälen und eigener Etage. Teil 2: Beratungsfirmen als eigene Mechanik |
| **M12 Namen, Umgebung, Komfort** | Namen für Spielfigur, Figuren und Abteilungen ✅, Hinweis-Punkte ✅, Dienstschluss bis 31.12. ✅, Hintergrund-Isometrie |
| **M13 Rang 4 Teil 1** ✅ | Vizepräsidium (Variante A): Gebäudeflügel mit drei Geschossen, Abteilungen und Stabsstellen, sechs Kanäle, Beförderung, Hilfe, Bot und Balancing |
| **M13 Rang 4 Teil 2** | offen (TODO): Haushaltsverhandlung als eigene Mechanik (siehe [ENTWURF-RANG4.md](ENTWURF-RANG4.md)) |
| danach | Ränge 5–6 mit jeweils neuen OE-Typen, Pixel-Art-Pass, mobiles Feintuning |

**MVP = M0 bis M5 mit Rang 1.**

---

## 14. Offene Punkte

- [x] Offline: Kalender läuft mit 25 % weiter, hält am 31.12. an (siehe 9).
- [x] Rangdauer: nach Leistung, nicht nach Zeit (siehe 7).
- [x] Sound: selbst erzeugte Effekte, Musik von Kevin MacLeod unter CC BY 4.0 (siehe 12.1).
- [x] Grafik: programmatisch, später schrittweise Sprites (siehe 12.1).
- [ ] Monetarisierung: keine (Hobbyprojekt), oder itch.io mit „Zahl, was du willst“?

### TODO (Wünsche, noch nicht eingeplant)

- [x] **Lobby:** als Gegenkraft mit Nutzen eingeplant (siehe 6.4, M9).
- [x] **Server mit Scoreboard** (selbst gehostet, M10), entschieden als **lockere Fun-Liste**:
  - Pseudonym plus Kennzahlen aus der Personalakte (höchster Jahresabfluss, schnellste Beförderung, meiste Rügen
    ohne Entlassung, längstes unfertiges Großprojekt).
  - Nur Plausibilitätsprüfung (Grenzwerte, Rate-Limit); Schummeln wird hingenommen.
  - Kleiner Server, z. B. Node mit SQLite, als JSON-API; der Client funktioniert ohne Server weiter.
  - Kein Konto, keine personenbezogenen Daten außer dem gewählten Pseudonym.

  **Umgesetzt (M10):** Fenster „Bestenliste – Bundesweiter Abflussvergleich“ (AmtOS-Stil, mobil als Blatt), erreichbar
  über den Abschnitt „Bestenliste“ im Reiter „Rekorde“ der Personalakte. Fünf Kategorien mit satirischen Titeln:
  „Bundesverdienst um den Mittelabfluss“ (höchster Jahresabfluss), „Goldenes Dezemberfieber“ (bester Dezember),
  „Senkrechtstarter-Plakette“ (höchster Rang, bei Gleichstand die wenigsten Dienstjahre bis dorthin),
  „Teflon-Medaille am Bande“ (Rügen über die ganze Dienstzeit; Entlassungen gibt es im Spiel nicht) und „Ewige Baustelle
  in Gold“ (Haushaltsjahre des ältesten laufenden IT- oder Bauprojekts). Bei Gleichstand zählt die frühere Meldung.
  - **Opt-in:** Gesendet wird nur nach Klick auf „Zur Bestenliste melden“ im Meldebogen. Pseudonym-Vorschlag aus dem
    Namen der Spielfigur (ohne Titel, gekürzt), änderbar; der Bogen listet alles, was übertragen wird, dazu ein kurzer
    Datenschutz-Hinweis. Eigener Eintrag lässt sich löschen.
  - **Ein Eintrag je Spielstand:** Das Spiel erzeugt je Spiel (Namens-Seed) einen zufälligen Schlüssel und merkt ihn
    im Browser (nicht im Spielstand). Erneutes Melden aktualisiert den Eintrag; der Server behält je Kategorie den
    besseren Wert (ein fertiggestelltes Projekt fällt also nicht heraus). Die eigene Zeile ist hervorgehoben, auch
    unterhalb der ersten 20 Plätze.
  - **Kennzahlen** (`scoreValues()` in `src/net/scoreValues.ts`): rein aus dem Spielstand, dieselben Werte wie in der
    Personalakte. Netzwerk-Code nur in `src/net/`; der Spielkern bleibt unberührt.
  - **Plausibilität** (`src/net/scoreRules.ts`, gemeinsam für Spiel und Server): Wertebereiche je Kategorie,
    Zusammenhänge (Dezember ≤ Jahresabfluss, jede Beförderung dauert mindestens ein Jahr, Jahre im Dienstzeitraum),
    Pseudonym 3–24 Zeichen mit erlaubten Zeichen, Sperre für Adressen und grobe Wörter, Body höchstens 2 KB,
    Rate-Limit 10 Meldungen je IP und 10 Minuten (IP nur gehasht mit Salz und Zeitfenster, nie gespeichert).
  - **Server** in `server/`: Cloudflare Worker mit D1, die Logik laufzeitunabhängig (`api.ts`, `store.ts`), dazu ein
    Node-Server mit `node:sqlite` (`npm run scores:dev`). API: `GET /scores?category=…&limit=…&id=…`,
    `POST /scores`, `DELETE /scores`. CORS nur für `https://amt.ky6.dev` und `http://localhost:*`. Anleitung in
    `server/README.md`.
  - **Ohne Server:** Ohne `VITE_SCORES_URL` beim Build ist die Bestenliste unsichtbar; ist der Server nicht
    erreichbar, zeigt das Fenster „Bestenliste derzeit nicht erreichbar“ (Zeitlimit 8 s). Der Deploy-Workflow liest
    die Adresse aus der Repository-Variable `SCORES_URL`.
  - **Offen:** Deploy durch die Spielleitung (D1 anlegen, Migration, Salz setzen, `wrangler deploy`, Custom Domain
    `scores.amt.ky6.dev`, Repository-Variable `SCORES_URL`).
- [x] **Dynamische, lustige Eilmeldungen:** umgesetzt. Vorlagen mit Auslösern und Skandal-Stufen in
  `src/content/headlines.ts` (über 180 Vorlagen, erfundene Orte, Sprecher:innen und Ensemble-Zitate), deterministischer
  Generator in `src/core/headlines.ts` mit eigenem Zufallsstrom im Spielstand und Sperrliste der letzten 32 Vorlagen.
  Auslöser: Gesamtabfluss-Meilensteine (1.000 € bis 1 Bio. €), 100 % Quote, erster Kauf und runde Stückzahlen eines
  Kanals, Effizienz-Unfall und Behebung, Prüfung und jede Antwort (Reißwolf, Leck, Gegengutachten, Vertagen, Rüge),
  Skandal-Stufenwechsel hoch und runter, U-Ausschuss Beginn, Erinnerungslücke und Ende, Gutachten, Arbeitskreis,
  Sondermittel, Fördermittel (Rausch, Mittel, Vorgänge), Dezemberbeginn, Jahresabschluss mit oder ohne Haushaltsrest.
  Der Ticker zeigt die neuesten Eilmeldungen, dahinter Füllmeldungen je Skandal-Stufe (neu gewürfelt bei Monats- und
  Stufenwechsel). Ursprünglicher Wunsch: Ticker-Schlagzeilen aus Vorlagen mit echten Spielwerten statt fester Texte,
  z. B. „BAMA verbrennt {Betrag} – in {Monat}“, „{Kanal}: {Anzahl} Exemplare angeschafft, Nutzung unklar“,
  „Rechnungshof rügt {Kanal} zum {n}. Mal“. Auslöser: Meilensteine (erste Million, 100 % Quote), Käufe, Unfälle,
  Prüfungen, Skandal-Stufenwechsel, Sondermittel. Dazu Zufallsbausteine (Ortsnamen, Zitate erfundener
  Sprecher:innen), Gewichtung nach Skandal-Stufe und Sperre gegen Wiederholungen.
  **Ton: trocken-bissig im Stil politischer Satiremagazine** (Verwaltungssprache auf die Spitze getrieben).
  Echte Muster (Flughafen, Berater, Beschaffungsdeals) dürfen anklingen, aber immer verfremdet und ohne reale Namen.
  Die Ensemble-Figuren (siehe 1.3) liefern Zitate, etwa: Pressesprecher Glattzunge: „Wir prüfen das.“
- [x] **Lustige Namen für alle Figuren, auch für die Spielfigur:** Bisher heißt die Spielfigur nur nach ihrem Rang
  („Referent:in“), und viele Figuren sind namenlos (Sachbearbeiter:innen in der Szene, Schalterbeamte, Moderatorin,
  Kamerateam, Referent am Flipchart, Teeküchen-Figur, Berater:innen, Referats- und Sachgebietsleitungen ab Rang 3).
  - **Spielfigur:** beim Spielstart einen Namen wählen oder würfeln lassen (Vorname plus sprechender Nachname im Stil
    „Dr. Hiltrud Sparbier“ oder „Kerstin Kassenwart“), änderbar in der Personalakte. Der Name erscheint in Kopfzeile,
    Personalakte, Ernennungsurkunde, Beurteilungen, Umlaufschreiben und Schlagzeilen („Referatsleiterin Mittelfluss
    verbrennt 4 Mio. €“). Titel wachsen mit: ab Rang 3 „Ministerialdirigent:in“ usw., Doktortitel per Netzwerk-Knoten?
  - **Namensgenerator:** Pools aus Vornamen und sprechenden Behörden-Nachnamen (Ablagerer, Stempelmann, Vorgangsberg,
    Fristlos, Umlauf-Hübner …), Doppelnamen und Titel als Zufallsbausteine, deterministisch aus dem Seed, damit
    dieselbe Figur immer gleich heißt. Gendergerecht gemischt, keine realen Personen, keine Namen, die an bekannte
    Politiker:innen erinnern.
  - **Figuren in der Szene:** beim Antippen ein Namensschild mit Funktion und Spruch („Frau Fristlos, Sachgebiet 2.1:
    ‚Das haben wir schon immer so gemacht.‘“).
  - Bestehende Namen vereinheitlichen: Ensemble (1.3), Referatsleitungen (`ORG_LEADS` in `src/content/org.ts`),
    Minister:innen der Parteien, Sprecher:innen in `src/content/headlines.ts`.
  - **Umgesetzt (M12, Teil 1):** Pools in `src/content/names.ts` (Vornamen je Anrede, rund 90 sprechende Nachnamen wie
    Stempelmann, Fristlos, Vorgangsberg, Mitzeichner, Zwischenbescheid, Sachlich-Richtig; Doppelnamen, Titel,
    Abschlüsse, Ensemble, Hausleitung, Sprüche je Rolle), Generator in `src/core/names.ts`: Hash aus eigenem
    Namens-Seed (`state.names.seed`) und Schlüssel, Nachnamen je Namensraum als Permutation (keine Dopplungen in kleinen
    Mengen), Anreden im Wechsel Frau/Herr/ohne Anrede, `:in` wird je Anrede aufgelöst. Verbraucht keinen Spiel-Zufall
    (Bot-Simulation unverändert). **Spielfigur:** Name in `state.names` mit Sanitizer (alte Spielstände bekommen einen
    gewürfelten Namen), Personalbogen in der Einarbeitungs-Mappe (`src/ui/TutorialCard.tsx`, übernehmen, würfeln oder
    selbst eintragen, `src/ui/PlayerNameForm.tsx`), änderbar in der Personalakte (Stammdaten, mit Titel). Der Name
    steht in Kopfzeile (gekürzt, Amtsbezeichnung ab 1440 px), Personalakte, Ernennungsurkunde, Umlaufzettel,
    Beurteilungen, Organigramm und in Schlagzeilen (Platzhalter `{spieler}`, z. B. „Referatsleiterin Fristlos“).
    Die Amtsbezeichnung wächst mit dem Rang und folgt der Anrede. Doktortitel nur selbst gewählt, nicht per Netzwerk.
    **Figuren:** Sachgebiets- und AG-Leitungen aus dem Generator (`ORG_LEADS` entfällt), Ensemble, Hausleitung und
    Ansprechpersonen der Beratungshäuser einheitlich (Dr. Ferdinand Folie, Dr. Clarissa Zielbild …). In der Szene
    zeigen Figuren und Schreibtische beim Antippen ein Namensschild mit Name, Funktion und Spruch, erneutes Antippen
    wechselt den Spruch (`src/scene/nameTexts.ts`, `src/scene/nameplates.ts`). Tests in `tests/names.test.ts`.
- [x] **Verschiedene Stellen (Besoldungsgruppen A3, A6, A9, A13 … und B):** Personal nicht nur als ein Kanal
  „Bürosachbearbeitung (A6)“, sondern als Stellenplan mit Laufbahnen:
  - **Einfacher Dienst (A3–A5):** Botendienst, Poststelle, Hausmeisterei: billig, wenig Abfluss, aber Voraussetzung
    für anderes (ohne Botendienst kein Umlauf, ohne Hausmeister keine Öfen?).
  - **Mittlerer Dienst (A6–A9m):** Sachbearbeitung, erzeugt Vorgänge (heutiger Kanal).
  - **Gehobener Dienst (A9–A13g):** Sachbearbeitung mit Zeichnungsbefugnis, schaltet Genehmigungen schneller frei.
  - **Höherer Dienst (A13–A16):** Referent:innen, eigene Konzepte, hoher Abfluss pro Kopf.
  - **Tarifbeschäftigte (E-Gruppen):** schneller eingestellt, aber befristet („Kettenbefristung“ als Gag).
  - **B-Besoldung (B1–B11):** feste Gehälter ohne Erfahrungsstufen für Leitungsfunktionen. Die Spielfigur ist ab
    Rang 3 schon in B (B3, B6, B8, B11 in `src/content/ranks.ts`); im Stellenplan fehlen die B-Stellen noch:
    Abteilungsleitungen und Unterabteilungsleitungen unter der eigenen Leitung, Stabsstellen, Beauftragte (für
    Digitales, für Nachhaltigkeit, für Beauftragte). Gags: „Stellenhebung nach B3 durch Umbenennung des Referats in
    Stabsstelle“, Zulagen-Wildwuchs, und die „politische Beamtin“, die jederzeit in den einstweiligen Ruhestand
    versetzt werden kann (Wahljahre, 6.5) und dabei weiter Geld kostet.
  - Mechanik-Ideen: Stellenplan je Rang mit Planstellen und Stellenhebungen („Hebung von A11 nach A12 zum Jahresende“),
    Beförderungsstau, Stellenbesetzungssperre (passt zur Wiederbesetzungssperre in 8.6), Altersabgänge, Zulagen.
    Personal in der Szene sichtbar je Laufbahn (Kleidung, Schreibtischgröße, Pflanze ab A13).
  - Abgleich mit Organigramm (Sachgebiete haben Personal-Plätze) und dem Wunsch nach Namen für alle Figuren.
  - **Entschieden (07.12.2026):** Der Stellenplan kommt **ins Organigramm**: Sachgebiete und Referate bekommen
    Planstellen (A6, A9, A13 …, ab Rang 3 B-Stellen), die man besetzt; ab Rang 2 ersetzt das den Kanal
    „Bürosachbearbeitung (A6)“, Rang 1 bleibt wie heute. Der **einfache Dienst** ist eine **weiche Bremse**, keine
    Sperre: ohne Hausmeisterei laufen Öfen langsamer, ohne Botendienst dauern Genehmigungen länger. Umsetzung nach
    dem Entwurf zu Rang 4 (Stellenplan und Rang 4 hängen zusammen).
  - **Umgesetzt (Stellenplan für Rang 2 und 3):** Planstellen in `src/content/staffing.ts`, Konstanten in `STAFFING`
    (`src/content/balance.ts`), Logik in `src/core/staffing.ts`, Zustand in `state.org.posts` (mit `hires`,
    `expiredContracts`, Sanitizer in `src/core/save.ts`). Am eigenen Knoten: Hausmeisterei A4, Botendienst A3,
    Poststelle A5, dazu in Rang 2 Geschäftszimmer A7 und Referent:in für Grundsatzfragen A13, ab Rang 3 Vorzimmer A9,
    Leitung Stabsstelle Strategie B3 (3 Mio. €, 3.000 €/s) und Beauftragte:r für Beauftragte B2 (1,5 Mio. €,
    1.500 €/s). Je Sachgebiet A6 und A8 (Sachbearbeitung, 0,15 bzw. 0,2 Vorgänge/s, ab 3.000 €) und A11
    (Zeichnungsbefugnis), je Referat A12, A13, A14; Preis und Besoldung wachsen mit der Stufe wie die Sachgebiete
    (×4). Der Kanal `sachbearbeitung` hat `maxRank: 1` (Rang 1 unverändert, ab Rang 2 weder kaufbar noch angezeigt).
    **Weiche Bremse** −20 %: ohne Hausmeisterei Kategorie Büro & Beschaffung (Öfen, Papierkörbe) langsamer, ohne
    Poststelle weniger Vorgänge, ohne Botendienst Genehmigungen +20 % Vorgänge. Zeichnungsbefugnis: −3 % je
    besetzter Stelle des gehobenen Dienstes (höchstens −30 %). **Besetzen:** Ausschreibung (Preis sofort, besetzt
    nach einem Monat Bewerbungsfrist, bleibt bis zur Beförderung) oder befristet nach Tarif (E-Gruppe, sofort, läuft
    nach einem Jahr aus; dieselbe Person erneut befristet = Kettenbefristung mit Meldung ab dem 3. Vertrag).
    **Stellenbesetzungssperre** während der Haushaltssperre (nur befristet). Beförderung: Stellenplan wird neu
    ausgeschrieben, mit „Vetternwirtschaft“ bleiben besetzte Beamtenstellen. **Migration:** alte Stände ab Rang 2
    leiten je 4 gekaufte Bürosachbearbeitungen in eine besetzte Stelle des mittleren Dienstes über (Rest:
    Personalüberhang). Namen der Inhaber:innen aus dem Generator (Namensraum `stelle`). UI im ORGA-PLAN
    (`src/ui/OrgPlan.tsx`, `src/ui/orgPlanModel.ts`): Zeilen mit Besoldungsgruppe, Inhaber:in, Wirkung,
    „ausschreiben“/„befristet“, kompakt als Leiste aus Besoldungsgruppen, mobil als Blatt von unten; Hinweis-Punkt
    „Planstelle frei und bezahlbar“; Dienstanweisung Abschnitt 16a und Umlaufzettel (`src/content/staffingHelp.ts`).
    Szene: Besetzte Stellen des mittleren Dienstes sitzen an den Büro-Schreibtischen (`sceneOwned`, einzige
    Änderung in `src/scene/OfficeScene.ts`). Bot besetzt alle Planstellen (`scripts/sim/bot.ts`), Balancing in
    `docs/BALANCING.md` Abschnitt 16, Tests in `tests/staffing.test.ts`. **Noch offen:** Stellenhebung zum
    Jahresende, Zulagen, Altersabgänge, politische Beamtin, Kleidung/Pflanze je Laufbahn in der Szene, Namen der
    Schreibtisch-Figuren passend zu den Inhaber:innen.
- [x] **Hintergrund-Isometrie:** Die Szene hört am Gebäude- bzw. Vorplatzrand auf. Drumherum eine Umgebung im selben
  Pixel-Stil: Bäume und Hecken, Zaun mit Pförtnerhäuschen, Straße mit Bushaltestelle und parkenden Autos, Fahrradständer,
  Laternen, Nachbargebäude (andere erfundene Bundesämter), Fahnenmasten ohne Hoheitszeichen.
  - Wächst mit dem Rang (Rang 1 Innenhof-Ecke, ab Rang 2 Straße, ab Rang 3 Nachbarblock …) und füllt den sichtbaren
    Bereich bei jeder Zoomstufe, damit kein leerer dunkler Rand bleibt.
  - Statisch vorgerendert (wie das Gebäude), nur wenige Animationen (vorbeifahrendes Auto, Blätter, Tauben).
  - Jahreszeiten über den Kalender: Laub im Herbst, Schnee und Lichterkette im Dezember.
  - **Umgesetzt (M12, Teil 2):** Reine Planung ohne Phaser in `src/scene/surroundingsLayout.ts` (Straßenraster aus
    Blöcken zu 32 Kacheln, Liegenschaft je Rang, Füllmuster, Jahreszeit aus dem Spielkalender, Zeichenreihenfolge),
    Malen und Backen in `src/scene/textures-surroundings.ts`, Phaser-Teil in `src/scene/surroundings.ts`, Tests in
    `tests/surroundings.test.ts`; in `src/scene/OfficeScene.ts` nur Aufruf in `create`, `update` und bei den Schildern.
  - **Rang 1:** Innenhof eines Altbau-Karrees (vier Flügel mit Durchfahrt, Schornsteinen und Fenstern), Baumscheiben
    im Raster der späteren Räume, Hof-Parkplatz, Fahrradständer, Bänke, Laternen. **Rang 2:** Vorplatz mit Pflaster,
    Zaun um die Liegenschaft, Pforte mit Pförtnerhäuschen und Schranke, Hecken, Baumreihen, drei Fahnenmasten mit
    erfundenen Bannern (Flamme auf Tinte, Papier oder Schiefer, keine Hoheitszeichen), Straße mit Bushaltestelle
    „Amtsweg“, Laternen und parkenden Autos. **Rang 3:** fünf Fahnenmasten und Schilder der Nachbarämter
    (Bundesamt für Vorläufigkeit, für Zuständigkeitsklärung, für Formularwesen, für Fristverlängerung und für
    Umlaufverfahren, Bundesstelle für Wiedervorlage). Dahinter füllt ein nahtlos kachelndes Stadtmuster (Bürohäuser mit
    Fahnenmasten, Park mit Teich, Parkplatz mit Klinkerbau, Altbau-Karree) jede Zoomstufe und jedes Seitenverhältnis.
  - **Jahreszeiten:** Frühlingsblüte, Sommergrün, Herbstlaub (fallende Blätter), kahle Bäume im Winter, im Dezember
    Schnee, Lichterketten am Zaun, Weihnachtsbaum und Schneemann. Animiert sind nur ein vorbeifahrendes Auto, Tauben
    und Laub bzw. Schnee; mit `prefers-reduced-motion` entfällt das.
  - **Leistung:** Füllmuster und Liegenschaft sind vorgebackene Texturen, ein Blitter legt die sichtbaren Kacheln.
    Unter Zoom 1 kommen verkleinerte Texturen zum Einsatz (ein Texel je Bildschirmpixel), Zellen unter dem Gebäude
    entfallen, die Texturen einer Zoomstufe entstehen erst bei Bedarf. Neu gemalt wird nur bei Rang-, Gebäude- oder
    Jahreszeitwechsel.
- [x] **Lustigere Abteilungsnamen:** Die Organisationseinheiten heißen bisher meist nüchtern nach Kürzel („Ref. 21“,
  „SG Z 4.1“, „Z 4“, „AL 2“, „K 31“) oder nach Zuständigkeit („Büro & Beschaffung“). Gewünscht sind sprechende
  Satire-Namen im Ton echter Geschäftsverteilungspläne:
  - **Referate und Sachgebiete** mit Kürzel *und* Langname, z. B. „Ref. 21 – Grundsatzfragen der Grundsätzlichkeit“,
    „SG 22.3 – Vorgangsbegleitende Vorgangsbegleitung“, „Ref. Z 4 – Fristen, Fristverlängerung und Fristversäumnis“.
  - **Zuständigkeiten** (`RESPONSIBILITIES` in `src/content/org.ts`, `unitName`) ausbauen: je Zuständigkeit mehrere
    Namensvarianten, damit doppelte Zuständigkeiten unterschiedlich heißen.
  - **Abteilungen ab Rang 3/4:** „Abteilung 2 – Mittelabfluss, Mittelrückfluss und Mittelverbleib“; die Kürzel der
    Szene (K 31, AL 2, VZ, TK, AG) bekommen Langnamen auf Türschildern beim Antippen oder Heranzoomen.
  - **Arbeitsgruppen** (`WORKING_GROUP_NAMES`) und Projektgruppen erweitern („AG Arbeitsgruppenkoordinierung“,
    „Interministerielle Lenkungsgruppe Lenkung“).
  - Namen deterministisch aus Seed und Reihenfolge, in Organigramm, Szene, Umlaufschreiben und Schlagzeilen
    einheitlich. Abgleich mit dem TODO zu Figurennamen (Referatsleitungen) oben. Keine Namen realer Ministerien oder
    Behörden-Referate.
  - **Umgesetzt (M12, Teil 1):** `RESPONSIBILITIES` in `src/content/org.ts` hat je Zuständigkeit fünf Referats- und
    sechs Sachgebiets-Langnamen, dazu `GENERAL_NAMES` ohne Zuständigkeit; `unitLongName` in `src/core/names.ts` wählt
    deterministisch aus Seed und Reihenfolge, sodass doppelte Zuständigkeiten verschieden heißen (Ref. Z 4 ohne
    Zuständigkeit bleibt „Grundsatzfragen des Mittelabflusses“). 16 Arbeitsgruppen mit Langnamen
    (`WORKING_GROUP_NAMES`), Raumtitel für die Szene (`ROOM_TITLES`: K 31, AL 2, VZ, TK, AG-Raum …), Abteilung 2
    „Mittelabfluss, Mittelrückfluss und Mittelverbleib“. Langnamen stehen im Organigramm (`src/ui/OrgPlan.tsx`), im
    Umlaufschreiben bei jeder neuen OE und in der Meldung zu Abschlussberichten der Arbeitsgruppen, in der Szene unter
    dem Türschild beim Antippen oder ab Zoom 3 (`src/scene/nameplates.ts`), dazu ein Abschnitt in der
    Dienstanweisung (`src/content/help.ts`). Projektgruppen sind noch offen.
- [x] **Beratungsfirmen und Berater:innen einstellen:** externe Beratung als eigene Spielmechanik, nicht nur als Kanal.
  Man beauftragt erfundene Beratungshäuser (z. B. *McKonsult & Partner*, siehe 4.2, oder weitere Fantasiefirmen wie
  „Synergon Strategy Group“, „Dr. Folie & Partner“, „Kosten-Kreativ KG“). Wunsch der Spielleitung war eine Anspielung
  wie „McSchwinsey“; umgesetzt wird das bewusst verfremdet, ohne Namen, die an reale Firmen oder Personen erinnern.
  - Berater:innen als Einheiten mit Tagessatz (verbrennt pro Sekunde), Laufzeit und Folgeauftrag-Automatik
    („Anschlussberatung zur Umsetzung der Beratungsergebnisse“).
  - Sehr hohe Rate, sehr niedrige Sichtbarkeit, aber jedes Engagement erhöht das Risiko einer „Berateraffäre“
    (Skandal-Sprung, U-Ausschuss mit gelöschten Handydaten).
  - Wechselwirkung mit Netzwerk-Baum (Golfclub, Drehtür in die Wirtschaft) und Zuständigkeit „Beratung & Gutachten“.
  - Ideal ab Rang 3 (GDD 4.2), passt zu Lobby (6.4) und zum Postgame „Ruhestand“, in dem man selbst Berater:in wird.
  - **Umgesetzt (M11, Teil 2):** Daten in `src/content/consulting.ts`, Logik in `src/core/consulting.ts`
    (Zustand und Sanitizer in `src/core/consultingState.ts`, alles in `state.consulting` mit eigenem Zufallsstrom),
    Fenster „BERATUNGSPORTAL – Rahmenvertrag Beratungsleistungen“ in `src/ui/ConsultingPortal.tsx`, Projektraum in
    der Szene in `src/scene/consultingSite.ts`, Dienstanweisung Abschnitt 18a, Bot in `scripts/sim/consultingBot.ts`.
  - Fünf erfundene Häuser: *Dr. Folie & Partner* (Starterangebot ab Rang 2, Foliensatz: alle Raten kurz +10 %),
    *McKonsult & Partner* (teuer, Foliensatz +15 %, verlängert sich am liebsten), *Synergon Strategy Group*
    (Prozesslandkarte bringt Vorgänge), *Kosten-Kreativ KG* (Schlussrechnung als zusätzlicher Abfluss, viele SMS)
    und *Prüf & Plausibel Wirtschaftsprüfung* (Testat senkt Skandal und Diensthandy, kaum Risiko). Je Haus läuft
    höchstens ein Vertrag.
  - Beauftragen kostet Honorar (Abfluss) und Vorgänge; **freihändige Vergabe** braucht nur ein Viertel der Vorgänge,
    springt aber stärker aufs Diensthandy und schickt anderthalbmal so viele SMS. Danach verbrennt der Vertrag seinen
    Tagessatz (zählt in die Grundrate und die Bedarfsanmeldung, im Skandal aber nur mit 5 % Gewicht).
  - **Folgeauftrag-Automatik:** Am Laufzeitende kommt das Ergebnis, danach verlängert sich der Vertrag von selbst
    (Tagessatz und SMS steigen je Generation). Kündigen geht bis 30 s vor Laufzeitende; manche Häuser verlängern
    trotzdem („Anschlussauftrag bereits mündlich zugesagt“).
  - **Diensthandy-Speicher:** springt bei Beauftragung und Verlängerung, wächst mit jedem laufenden Vertrag und
    klingt langsam ab. Bei 100 % die **Berateraffäre**: Skandal +100 % und damit der U-Ausschuss „Diensthandy“
    (die Erinnerungslücke heißt dort „Handydaten leider gelöscht“), alle Verträge enden, Vergabestopp, Vermerk in
    der Personalakte. Gegenmaßnahmen: „Diensthandy zurücksetzen“ (Vorgänge, kleiner Skandal-Sprung) und
    „Vergabevermerk nachträglich“ (Vorgänge je laufendem Vertrag), beide im selben Jahr jedes Mal teurer.
  - Wechselwirkungen: Golfclub (Honorare −20 %, Diensthandy füllt sich langsamer), Drehtür (Tagessätze +50 %),
    Zuständigkeit „Beratung & Gutachten“ im Organigramm (Tagessätze +25 % wie bei den Kanälen). Offen: Lobby-Angebot
    eines Beraterverbands, Postgame „Ruhestand“.
  - Zahlen und Bot-Ergebnisse: [BALANCING.md](BALANCING.md), Abschnitt „Beratung“.
- [x] **Hilfe und Erklärungstexte:** Neben der Einarbeitungs-Mappe (5.1) braucht es eine Nachschlage-Hilfe für alles,
  was später dazukommt (Beförderung, Seilschaften, Organigramm, Zuständigkeiten, Bedarfsanmeldung).
  - **„Dienstanweisung“** als Hilfe-Fenster im AmtOS-Stil, aufrufbar per „?“ in der Kopfzeile: Kapitel je Spielsystem,
    kurz und mit echten Zahlen aus dem Spielkern (nicht abgeschrieben, damit sie nach dem Balancing stimmen).
  - **Glossar** der Haushaltsbegriffe (Ansatz, Kassenbestand, Quote, Haushaltsrest, Sondermittel, Vergabevermerk),
    satirisch kommentiert, aber sachlich richtig.
  - **Kontext-Tooltips** an Kennzahlen und Knöpfen (z. B. „Warum ist mein Ansatz gesunken?“ am Jahresabschluss mit
    der Rechnung: Abfluss, Kürzung, Rügen, Bedarfsanmeldung).
  - **Erstkontakt-Hinweise:** Beim ersten Öffnen neuer Systeme (Organigramm, Netzwerk-Baum, Rang 2) erscheint einmal
    ein kurzer Umlaufzettel, abschaltbar in den Einstellungen.
  - Mobil als Bottom-Sheet; Texte zentral in `src/content/help.ts`.
  - **Umgesetzt:** 17 Kapitel samt Glossar in `src/content/help.ts`; alle Zahlen kommen aus den Konstanten
    (`src/content/balance.ts`, Ränge, Netzwerk, Organigramm), ein Test prüft das. Fenster `HelpDialog` (links
    Inhaltsverzeichnis, rechts Kapitel mit „Ihr Stand“ aus dem laufenden Spiel; mobil Liste und Detail als Sheet),
    „?“ in der Kopfzeile (mobil unter 480 px im aufklappbaren Bereich), Esc schließt. Kontext-„?“ (`HelpTip`) an
    Haushaltsübersicht, Kanälen, Genehmigungen, Skandal-Meter, Anträgen, Prüfung, Unfällen, Netzwerk, Organigramm,
    Personalakte, Dienstschluss und Urkunde. Am Jahresabschluss „Warum ist mein Ansatz so?“ mit der echten Rechnung:
    `budgetCalculation` in `src/core/economy.ts` wird von `closeYear` selbst genutzt, `src/core/budgetExplain.ts`
    ergänzt Ausgabereste; der Bericht speichert dazu die Grundrate (`capacity`, alte Stände ohne sie werden so weit
    wie möglich erklärt). Umlaufzettel für Organigramm, Netzwerk-Baum, Rang 2, ersten Rechnungshof und ersten
    U-Ausschuss; gesehen/abgeschaltet je Gerät unter eigenem Schlüssel `amt-fuer-mittelabfluss/hinweise` (nicht im
    Spielstand), in den Einstellungen abschaltbar und zurücksetzbar.
- [x] **Sprechblasen fürs Personal:** Die Figuren in der Szene sagen ab und zu von selbst etwas, in kleinen
  Pixel-Sprechblasen über dem Kopf (Pixelschrift, wenige Wörter, 2–3 s sichtbar, höchstens ein bis zwei Blasen
  gleichzeitig, nicht bei `prefers-reduced-motion` blinkend).
  - **Sprüche je Tätigkeit und Lage:** Sachbearbeitung („Zuständig? Ich?“, „Das haben wir schon immer so gemacht.“),
    Dienstreise („Bonn oder Berlin? Beides!“), Moderation („Ich nehme das mal mit.“), Ofen („Bitte nicht nachlegen …
    doch.“), Beratung („Lassen Sie uns das mal aufmachen.“), IT („Haben Sie es neu gestartet?“).
  - **Situationsbezogen:** im Dezember hektisch („Muss bis Freitag raus!“), bei leerer Kasse Däumchendrehen („Mittel
    sind gesperrt.“), bei Presse vor der Tür flüsternd („Kein Kommentar.“), bei hohem Skandal nervös, nach einer
    Beförderung Getuschel über die neue Leitung, im Wahljahr Spekulationen über die neue Hausleitung.
  - **Reaktionen auf Spieleraktionen:** Das Personal kommentiert, was man gerade kauft oder beschließt. Neuer
    Beratervertrag: „Ein weiterer Berater wird sicher helfen.“, bei der dritten Verlängerung „Die kennen sich hier
    inzwischen besser aus als wir.“ Neuer Ofen: „Endlich wird es warm.“ Neues Sachgebiet: „Und wer ist jetzt
    zuständig?“ Neues IT-Projekt: „Diesmal klappt es bestimmt.“ Change Request: „Nur noch eine Kleinigkeit.“ Lobby-
    Angebot angenommen: „War das nicht der vom Golfclub?“ Haushaltssperre: „Dann eben nächstes Jahr.“ Die Blase
    erscheint über einer Figur in der Nähe des gekauften Objekts; je Anlass mehrere Sprüche, die nicht direkt
    hintereinander wiederholt werden.
  - Pools in `src/content/` (pure, deterministisch aus Seed und Zeit), Anzeige in `src/scene/ambient.ts` über
    `PixelLabel` mit Rahmen und kleinem Zipfel. Klick auf eine Figur zeigt Namensschild mit Spruch (siehe
    „Lustige Namen“); die Sprechblasen sind die beiläufige Variante davon.
  - Option in den Einstellungen: „Flurfunk“ an/aus.
  - **Umgesetzt:** Über 350 Sprüche in `src/content/chatter.ts` (20 Themen je Tätigkeit und Raum, dazu die passenden
    Namensschild-Sprüche aus `SAYINGS`; 10 Lagen; 29 Anlässe und eigene Kauf-Sprüche je Kanal), jeder passt in zwei
    Zeilen zu 28 Zeichen (Test). Reine Regie ohne Phaser in `src/scene/chatter.ts`: Lage aus dem Spielstand
    (Dezember, Rausch, leere Kasse, Presse, Hauptstadtpresse, U-Ausschuss, Haushaltssperre, Wahljahr, Effizienz-Unfall
    am eigenen Platz, 90 s Getuschel nach einer Beförderung), Spieleraktionen per Zustandsvergleich alle 150 ms (Kauf
    und erster Kauf eines Kanals, Genehmigung, Antrag, Sachgebiet/Referat/AG, Wiederbesetzung, Zuständigkeit,
    IT-/Bauprojekt, Change Request, Bauverzug, Go-live, Abbruch, Beratervertrag, Verlängerung und dritte Verlängerung,
    Kündigung, Berateraffäre, Lobby angenommen/abgelehnt, Haushaltssperre, Sondermittel, Gutachten, Arbeitskreis,
    Seilschaft, Wahl), ohne Hook im Spielkern; eigener Zufallsstrom aus dem Namens-Seed (Simulation unverändert).
    Takt: beiläufig alle 6–12 s (im Dezember und im Rausch kürzer), höchstens eine beiläufige Blase (hektisch zwei),
    insgesamt höchstens zwei; Reaktionen sofort, mit Sperrfrist je Anlass (Käufe 15 s, sonst 8 s), wichtige zuerst,
    verfallen nach 6 s; keine direkte Wiederholung je Pool, die letzten zehn Sprüche kommen nicht gleich wieder.
    Anzeige in `src/scene/speechBubbles.ts` als `PixelLabel` mit pixeligem Rahmen und Zipfel (neue Optionen `border`
    und `tail` in `pixelLabel.ts`), zwei wiederverwendete Blasen, 2–3 s sichtbar, Zipfel über dem ausgemessenen Kopf.
    Sprecher: Schreibtische (ohne den eigenen), Figuren (`ambient.ts`), Berater:innen im Glaskasten (`consultingSite.ts`);
    Reaktionen spricht das Stammpersonal nächst dem gekauften Objekt (Ort aus Bebauungsplan, Projektfläche
    `projectSite.ts`, Glaskasten, Dienstzimmer). Mit „Bewegung reduzieren“ ohne Aufploppen. „Flurfunk“ an/aus in den
    Einstellungen, je Gerät unter `amt-fuer-mittelabfluss/flurfunk` (`src/ui/flurfunkStore.ts`). Tests:
    `tests/chatter.test.ts`.
- [x] **Easter Eggs:** versteckte Gags ohne relevanten Spielvorteil (höchstens ein kleiner Orden), von der
  Spielleitung freigegeben. Kern bleibt deterministisch: Auslöser sitzen im UI, der Spiel-Zufall wird nie
  berührt. Anhang „Unerledigte Vorgänge“ (Abschnitt 20 der Dienstanweisung) gibt vage Hinweise. Tests:
  `tests/eggs.test.ts`, Komet in `tests/consulting.test.ts`.
  - [x] **Beratungshaus „Komet“** („Komet – wir schlagen ein.“, erfunden): ab Rang 2 im Beratungsportal, aber nur
    in etwa jedem vierten Quartal (Hash aus Namens-Seed, Haushaltsjahr und Quartal, `kometInTown` in
    `src/core/consulting.ts`). Die einzige Firma, die liefert: 120.000 € Honorar, 300 €/s, 150 s Laufzeit, Ergebnis
    Vorgänge für 60 % des Honorars, danach geht Komet von selbst (kein Folgeauftrag, nicht kündbar, kein Würfeln).
    Keine SMS aufs Diensthandy (auch freihändig nicht), übersteht Berateraffären, nicht im Vergabevermerk
    nachträglich. Eigene, freundliche Meldungen (`komet-start`, `komet-deliver`), nie in negativen Schlagzeilen;
    Stammpersonal reagiert mit eigenen Sprüchen (Reaktion `komet`). Im Glaskasten fünf feste Figuren in Pullovern
    mit Kometen-Anstecker, Namensschild beim Antippen und eigene Sprechblasen (Erkennungsspruch zuerst und etwa
    jedes zweite Mal): Martin Wippe (Projektleitung), Waldo Anti-Kanow (Architektur, „Ich bin sicher nicht vom
    KGB.“), Peter Davids (Entwicklung), Mario Stüber (Betrieb), Klaus Fromm (Qualitätssicherung). Nie in Rügen,
    Affären oder Ausschüssen. Orden „Ein Komet im Behördenhimmel“ (Ehrennadel) für die erste Beauftragung. Die
    Bots beauftragen Komet nicht (Simulation unverändert). Daten in `src/content/consulting.ts` (`KOMET`,
    `KOMET_TEAM`), Szene `src/scene/consultingSite.ts`, Schilder `src/scene/nameTexts.ts`.
  - [x] **Aktenzeichen rückwärts:** Wer das Aktenzeichen der Personalakte („P-526 01/2027“) rückwärts eintippt
    („720210625P“, Trennzeichen egal, nicht in Eingabefeldern), bekommt den Stempel „Vorgang erledigt“ und den
    versteckten Orden „Vorgang erledigt“ (`src/ui/EasterEggs.tsx`, `src/core/eggs.ts`).
  - [x] **Konami-Code:** ↑↑↓↓←→←→ B A schaltet 30 s den Hausmeister:in-Modus ein: Szene im Kellerlicht mit
    flackernder Neonröhre, Zettel mit Spruch von Hausmeister Kowalski. Keine Wirkung auf die Wirtschaft.
  - [x] **Spielfigur „Kafka“:** Heißt die Spielfigur Kafka (Vor- oder Nachname), hat jeder Umlaufzettel eine
    zweite Seite („Anlage“), die man vor dem Abzeichnen umblättern muss (`KafkaPages`).
  - [x] **Akten-Konfetti:** Zehnmal kurz hintereinander auf einen Aktenschrank klicken (Dienstzimmer, Büros) lässt
    Papierschnipsel regnen (`makeCabinet` in `src/scene/OfficeScene.ts`). Einen Schredder gibt es in der Szene
    nicht, daher der Aktenschrank.
  - [x] **Datums-Gags** (echtes Datum, nur im Ticker, `src/ui/eggs.ts`): am 1. April wird die erste Meldung als
    „ausnahmsweise erfunden“ markiert, am 29. Februar eine Schalttag-Meldung, an Freitag dem 13. verweigert das
    Faxgerät aus Aberglauben, Dienstjubiläen nach 10, 25 und 40 abgeschlossenen Haushaltsjahren.
  - [x] **Fußnoten-Kaskade:** Am Ende der Dienstanweisung (Abschnitt 20, „Schlussbestimmungen“) verweist jede
    Fußnote auf die nächste; wer bis zur letzten aufklappt, bekommt den versteckten Orden „Sie lesen das
    wirklich?“.
  - [x] **„Sind Sie noch da?“:** Nach 10 Minuten ohne Eingabe bei sichtbarem Tab kommt ein Umlaufzettel „Bitte
    Anwesenheit abzeichnen.“ (aus, wenn Umlaufzettel abgeschaltet sind).
  - [x] **Abschnitt „Unerledigte Vorgänge“** in der Dienstanweisung mit vagen Hinweisen auf alle Eggs.
  - [ ] **Kasse genau 0,00 € zum Jahresende → Orden „Punktlandung“:** nicht gebaut, weil es den Orden
    „Punktlandung“ schon gibt (genau 100,00 %, Kasse erst in der letzten Dezemberwoche leer). Ein zweiter Orden
    für „Kasse leer“ wäre kein Easter Egg, das passiert in fast jedem vollständigen Jahr.
  - [x] **Weihnachts-Gimmicks** (Entscheidung der Spielleitung, Dezember 2026). Alles Kosmetische hängt am
    **echten Datum** der Geräteuhr, 1. bis 26.12. (`isXmasSeason`/`xmasActive` in `src/ui/xmas.ts`, reine Funktionen
    mit dem Datum als Parameter; im Dev-Server `?xmas=1` an, `?xmas=0` aus, im Produktions-Build nur das Datum). Die
    Spielmechanik hängt am **Spiel-Dezember**.
    - [x] **Weihnachtsfeier** (Spiel-Dezember, `src/core/xmasParty.ts`, Teilzustand `state.xmasParty` mit Sanitizer,
      alte Stände laden „noch nie gefeiert“): einmal je Haushaltsjahr, Karte „Weihnachtsfeier“ unter der
      Haushaltsüberwachung (mobil im Reiter „Haushalt“). Kostet 4 % des Ansatzes (mind. 500 €, zählt als
      Mittelabfluss), danach Glühweinrausch ×1,5 für 20 s (Banner in der Szene). Bei etwa jeder vierten Feier landen
      Fotos in der Presse: +15 % Skandal und eigene Schlagzeilen (`src/content/xmasHeadlines.ts`). Ob, folgt aus
      einem Hash von Namens-Seed und Haushaltsjahr, der Spiel-Zufall bleibt unberührt. Programm der Feier (Glühwein
      aus dem Kaffeeautomaten, Wichteln, Catering per Direktvergabe, Rede der Leitung …) je Jahr anders
      (`src/content/xmas.ts`). Dienstanweisung: Abschnitt „Weihnachtsfeier“ im Kapitel 5 (Dezemberfieber). Flurfunk
      reagiert (Reaktion `weihnachtsfeier`). Der aktive Bot feiert (BALANCING.md, Abschnitt 23).
    - [x] **Baum und Mützen** (`src/scene/xmasDecor.ts`, Kunst in `src/scene/textures-xmas.ts`, Standort in
      `src/scene/xmasLayout.ts`): Weihnachtsbaum vorn links auf dem Vorplatz neben dem Behördenschild, wächst mit
      dem Rang (Rang 1 Topfpflanze mit Lametta, Rang 2 kleine Tanne, Rang 3 große Tanne mit Geschenken, ab Rang 4
      Riesenbaum mit Stern), gemalt mit dem Iso-Maler. Weihnachtsmützen als Überlage über den Köpfen der
      Sachbearbeitung am Schreibtisch, der Figuren und der Berater:innen (Bilder aus einem Pool, Lage alle 400 ms).
      Unabhängig davon stehen im Spiel-Dezember weiter Schnee, Lichterketten und der Baum am Gehweg.
    - [x] **Flurfunk und Ticker:** Lage `weihnachten` mit 14 Sprüchen (zwei Zeilen à 28 Zeichen, Pixelschrift,
      Test in `tests/chatter.test.ts`), dazu je Tag zwei Advents-Meldungen im Ticker aus 14 Vorlagen
      („Rentierschlitten europaweit ausgeschrieben“, „Weihnachtsmann ohne Zuständigkeit“, „Wichtelbudget nicht
      abgeflossen“ …). Keine realen Personen, Parteien oder Firmen, keine religiösen Spitzen.
    - [x] **Lametta-Easter-Egg:** 24 Klicks in Folge auf den Baum (höchstens 2 s Pause) lassen Lametta über das
      Bild regnen (mit „Bewegung reduzieren“ stehende Fäden für 2 s) und verleihen den versteckten Orden „Engel des
      Mittelabflusses“ (Ehrennadel). Nur im Zeitraum, weil der Baum nur dann steht. Hinweis als Vorgang 8 im Anhang
      „Unerledigte Vorgänge“. Tests: `tests/xmas.test.ts`.
  - Versteckte Orden (`secret: true` in `src/content/achievements.ts`) stehen in der Personalakte bis zur
    Verleihung als „Verschlusssache“; sie zählen wie alle Orden zum Ordensbonus (+1 %). Ohne neuen Teilzustand im
    Spielstand: verliehen ist verliehen (`state.orders`); der Komet-Zähler steckt in
    `state.consulting.stats.komet` (Sanitizer, alte Stände laden mit 0).
