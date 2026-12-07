# Amt für Mittelabfluss – Game Design Document

> Version 0.3 · Stand: 07.12.2026 · Status: Entwurf zur Abstimmung
> Änderung gegenüber 0.1: Das Spiel spielt komplett in **einer Bundesbehörde**. Prestige ist die **eigene Karriere** darin,
> das **Organigramm** ist die zentrale Ausbauachse.
> Änderung in 0.3: Das Organigramm bleibt bei einer Beförderung als Struktur erhalten. Die Zuordnung von Kanälen zu Referaten gibt nur einen Bonus.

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
  ein brennender Geldschein auf einem Aktenordner.
- Ziel des Spotts sind Strukturen und Mechanismen (Dezemberfieber, Beraterunwesen, IT-Großprojekte, Doppelsitz),
  nicht einzelne Gruppen.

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
- **31.12., Jahresabschluss:** Das Spiel pausiert und zeigt den *Haushaltsabschlussbericht* (siehe 2.3).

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

**Budgetformel (erster Entwurf, wird noch gebalanced):**

- Quote ≥ 100 %: `Ansatz_neu = Mittelabfluss × 1,25`
- Quote < 100 %: `Ansatz_neu = Ansatz_alt × Quote × 0,9`, also eine gekürzte Zuweisung. Das Finanzministerium lobt die „Sparsamkeit“, was im Spiel eine Strafe ist.

**Kasse leer vor Jahresende** (also Haushaltssperre):

- Die Kanäle stehen still. Die Beamten spielen Solitär.
- Man kann **überplanmäßige Ausgaben beantragen** (in späteren Rängen einen **Nachtragshaushalt**). Das kostet Vorgänge,
  erhöht den Skandal und bringt +X % Budget. Weil der Mittelabfluss dadurch über 100 % steigt, wächst auch der nächste Ansatz.

Damit entsteht die zentrale Spannung: Die Verbrennungsleistung (€/s) muss mit dem jedes Jahr
wachsenden Budget mithalten, ohne dass der Skandal explodiert.

### 2.3 Jahresabschluss (Haushaltsabschlussbericht)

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
| **Haushaltsmittel (€)** | 💶 | Jahresbudget, überplanmäßige Ausgaben, Fördermittel | Kanäle und Organisationseinheiten kaufen, Gegenmaßnahmen |
| **Mittelabfluss (€)** | 🔥 | Jeder ausgegebene Euro | Quote, Budgetwachstum, Beurteilung |
| **Vorgänge** | 📁 | Personal in den Organisationseinheiten | Genehmigungen, überplanmäßige Ausgaben, Rechnungshof abwehren |
| **Skandal (0–100 %)** | 📰 | Sichtbare Verschwendung | Gegenkraft (siehe Abschnitt 6) |
| **Seilschaften** | 🤝 | Beförderung (Prestige) | Dauerhafte Boni im Netzwerk-Baum |

**Wichtig:** Jeder Kauf zählt als Ausgabe. Einen neuen Kanonenofen zu kaufen ist also bereits Verschwendung.
Investitionen werden doppelt belohnt.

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
Startbudget im Jahr 1: **25.000 €**

| Kanal | Kat. | Preis | €/s | Sichtb. | Genehm. | Gag / Optik |
|---|---|---|---|---|---|---|
| **Geldschein verbrennen** (Klick) | – | – | 10 €/Klick | hoch | – | Ein Schein flattert in den Ofen. Upgrades: 20er → 50er → 100er → 500er („Sonderanfertigung“) |
| **Papierkorb-Feuer** | Büro | 50 € | 2 | hoch | – | Der Rauchmelder ist seit 2014 „in Beschaffung“ |
| **Kanonenofen im Dienstzimmer** | Büro | 400 € | 12 | mittel | – | Steht neben dem Faxgerät |
| **Bürosachbearbeitung (A6)** | Personal | 900 € | 15 | niedrig | – | Erzeugt +0,2 Vorgänge/s. Tasse mit Aufschrift „Ich bin nicht zuständig“ |
| **Dienstreise Bonn–Berlin** | Reisen | 1.500 € | 30 | niedrig | – | Für eine 20-minütige Besprechung, 1. Klasse, mit Übernachtung |
| **Fortbildung im Tagungshotel** | Personal | 6.000 € | 90 | mittel | – | „Resilienz im Homeoffice“, am See, drei Tage |
| **Gutachten (klein)** | Beratung | 25.000 € | 300 | niedrig | 50 📁 | Ergebnis: „Weiterer Untersuchungsbedarf“ |
| **Fachtagung „Verwaltung 2040“** | Öffentl. | 100.000 € | 1.000 | mittel | 200 📁 | Catering, Moderation, Graphic Recording, 14 Teilnehmende |
| **Software-Lizenzen (ungenutzt)** | IT | 400.000 € | 4.000 | niedrig | 500 📁 | 300 Lizenzen für 12 Mitarbeitende |

In Rang 1 gibt es noch **kein Organigramm**: Es gibt nur dich. Vorgänge erzeugst du selbst langsam
(+0,1/s), oder du stellst eine **Bürosachbearbeitung** ein (Personal-Kanal, +0,2 Vorgänge/s).

### 4.2 Weitere Ränge (Inhalte, Zahlen folgen)

**Rang 2: Referatsleitung (Referat Z 4 „Grundsatzfragen des Mittelabflusses“)**
Eigenes Personal (Referent:innen, Sachbearbeitung), externe Moderation, Workshops mit Post-its,
Broschüre (Auflage 50.000, direkt ins Altpapier), Imagefilm, Messestand, Dienstwagen-Pool.

**Rang 3: Abteilungsleitung (Abteilung 2 „Steuerung und Strategie“)**
Eigenentwickeltes Fachverfahren (seit 2009 „kurz vor Go-Live“), Beraterverträge mit *McKonsult & Partner*
(sehr hohe Rate, sehr niedrige Sichtbarkeit), Rahmenvertrag, Förderprogramm mit Antragsportal ohne Anträge,
Pilotprojekte, die nie in den Regelbetrieb gehen.

**Rang 4: Vizepräsidium**
Rechenzentrum, Cloud-Migration (danach zurück aufs Fax), Außenstelle in einer strukturschwachen Region,
Kantinen-Neubau an beiden Dienstsitzen, behördenweite Digitalisierungsoffensive.

**Rang 5: Präsidium**
Behördenneubau mit Kuppel (zehn Jahre Verzug), Umzug der gesamten Behörde Bonn → Berlin → Bonn,
„Bundesportal 2.0“, Masken-Großbestellung, eine neue Corporate Identity (inklusive neuer Türschilder an beiden Sitzen).

**Rang 6 (Endgame): Staatssekretariat**
Projekte über das eigene Ressort hinaus: Hauptstadtflughafen Berlin-Brandenbau, Maut-Konzept (EU-rechtswidrig,
Schadensersatz inklusive), Beschaffung eines Sturmgewehrs, das um die Ecke schießt, Segelschulschiff-Sanierung,
**neue Bundesämter gründen** (siehe Organigramm). Ganz am Ende steht der **Dyson-Ofen**:
Das Weltraumprogramm verbrennt das Geld direkt in der Sonne.

### 4.3 Upgrades

Upgrades erscheinen als **Formulare**, die man „genehmigt“ (per Stempel-Button). Sie kosten € (und zählen damit als Abfluss)
und manchmal Vorgänge. Typen:

- **Kanal-Multiplikator:** z. B. „Brennstoffverordnung (Novelle)“, die Öfen verbrennen ×2
- **Synergien:** „Reisekostenrichtlinie (großzügige Auslegung)“: jede Fortbildung macht Dienstreisen um +1 % stärker
- **Klick-Upgrades:** größere Scheine, „Zweihandverbrennung“, „Sammelverbrennung per Umlaufmappe“
- **Bürokratie-Upgrades:** mehr Vorgänge („Formular in dreifacher Ausfertigung“: Vorgänge ×3)
- **Skandal-Upgrades:** niedrigere Sichtbarkeit („Ausgabe als ‚Sonstiges‘ verbuchen“)

---

## 5. Aktives Spielen

Am Anfang klickt man viel, später übernehmen Automatisierung und Entscheidungen.

| Element | Beschreibung |
|---|---|
| **Geldschein-Klick** | Großer Ofen oder Stempel-Button. Der Schein fliegt animiert ins Feuer. |
| **Fördermittelbescheid** (entspricht dem „goldenen Keks“) | Ein Bescheid flattert über den Bildschirm. Wer klickt, bekommt einen zufälligen Effekt: sofortiges Budget plus Abfluss, oder **„Mittelabfluss-Rausch“** (×7 für 30 s), oder Vorgänge-Regen. |
| **Erlass aus dem Ministerium** | Eine Aufgabe mit Frist („Bericht zum Sachstand bis Freitag“): Wer sie erfüllt, bekommt einen Bonus. |
| **Spatenstich** | Event bei neuen Großprojekten: Mehrfach klicken (Schaufel ins Gold), das gibt einen Burst. |
| **Effizienz-Unfälle** | siehe 6.3, müssen schnell weggeklickt werden |
| **Rechnungshof-Prüfung** | siehe 6.2, Entscheidung unter Zeitdruck |
| **Dezemberfieber** | Hektischer Endspurt: Letzte Ausgaben platzieren, damit kein Haushaltsrest übrig bleibt |
| **Organigramm umbauen** | siehe Abschnitt 8 |

---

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

Wer will, kann auch früh befördert werden (weniger Seilschaften), um schneller voranzukommen.
Nach Rang 6 folgt das **Postgame „Ruhestand“**: Mit Aufsichtsratsposten und Beraterverträgen spielt man als
Externe:r weiter und verkauft dem BAMA Gutachten (ein neuer Spielmodus, nur als Idee).

### 7.1 Netzwerk-Baum (Seilschaften ausgeben)

| Knoten | Effekt |
|---|---|
| **Parteibuch** | +10 % Startbudget je Rang |
| **Stammtisch** | Skandal fällt 25 % schneller |
| **Golfclub** | Berater-Kanäle −20 % Preis |
| **Schwager im Bauamt** | Bau-Kanäle −20 % Preis |
| **Drehtür in die Wirtschaft** | Berater-Kanäle +50 % Rate |
| **Fraktionsdisziplin** | Rechnungshof kommt 30 % seltener |
| **Vetternwirtschaft** | Neue Organisationseinheiten starten voll besetzt |
| **Ausgabereste übertragen** | 25 % des Haushaltsrests verfallen nicht |
| **Doppelhaushalt** | Jahresabschluss nur alle 2 Jahre, das Budget dafür doppelt |

Zusätzlich gibt jede Seilschaft passiv **+2 % auf alle Verbrennungsraten**.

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
  (Doppelzuständigkeit, siehe oben) noch einmal +50 %.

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

---

## 9. Offline: „Dienstschluss“

Wenn man nicht spielt, ist Dienstschluss: **Der Kalender steht still**, es wird kein Geld verbrannt.
So kann man das Haushaltsjahr nicht offline verpassen.

- Das Personal arbeitet im **Homeoffice mit 25 % Effizienz** und erzeugt nur Vorgänge.
- Das Offline-Maximum liegt bei 8 h und lässt sich mit dem Upgrade „Vertrauensarbeitszeit“ verlängern.
- Bei Rückkehr erscheint eine Meldung: *„Willkommen zurück. Während Ihrer Abwesenheit wurden im Homeoffice 3.412 Vorgänge erzeugt. 2 Mitarbeitende waren nicht erreichbar.“*

*(Offene Designfrage: Ob das Idle-Gefühl ausreicht, prüfen wir nach dem ersten Prototyp.)*

---

## 10. Meta: Ehrennadeln (Achievements)

Beispiele: „Erste Million verbrannt“, „Im Graubuch erwähnt“, „Ein Fax gesendet“, „100 Mal Bonn–Berlin gependelt“,
„Jahr mit genau 100,00 % abgeschlossen“, „U-Ausschuss überstanden“, „Fachverfahren 10 Jahre in Entwicklung“,
„Fünf Umorganisationen in einem Jahr“, „Weggelobt“. Jede Ehrennadel gibt +1 % auf alle Raten.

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
- **Zustände sind sichtbar:**
  - Effizienz-Unfall: Die Objekte des betroffenen Kanals werden grau, Öfen und Papierkörbe erlöschen.
  - Dezemberfieber und Mittelabfluss-Rausch: größere Flammen, doppelt so viel Rauch.
  - Presse: Ab Lokalpresse steht ein Fotograf auf dem Vorplatz, ab Hauptstadtpresse ein Ü-Wagen mit
    mehreren Fotografen (Blitzlicht), im U-Ausschuss zusätzlich eine TV-Kamera.
  - Noch offen: Im Dezemberfieber rennen alle, bei Haushaltssperre spielen alle Solitär.
- **Interaktion:** Klick auf jeden Ofen oder Papierkorb verbrennt einen Schein, über dem Objekt steigt „−10 €“ auf.
  Später: Klick auf andere Objekte öffnet die Detailinfo des Kanals.
- **Kamera:** Ziehen verschiebt, Mausrad oder Pinch zoomt in ganzzahligen Stufen (×1 bis ×6; nur sehr große Gebäude
  zusätzlich ×½). Die Kamera passt sich automatisch an das Gebäude an, solange man sie nicht selbst bewegt hat;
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

---

## 13. Umfang und Meilensteine

| Meilenstein | Inhalt |
|---|---|
| **M0 Setup** ✅ | Vite, TypeScript, Phaser, Lint, Deploy auf GitHub Pages |
| **M1 Simulation** | Headless-Spielkern (Kalender, Budget, Kanäle, Quote), Unit-Tests |
| **M2 Spielbar (hässlich)** | Simples DOM-UI: Klick, Kanäle kaufen, Jahresabschluss |
| **M3 Iso-Szene** | Dienstzimmer mit Platzhalter-Sprites, Kanäle sichtbar |
| **M4 Gegenkräfte** | Skandal, Ticker, Rechnungshof, Effizienz-Unfälle, Fördermittelbescheid |
| **M5 Persistenz** | Speichern und Laden, Export und Import, Dienstschluss-Offline |
| **M6 UI aus Stitch** | Designs von Stitch ins Spiel übernehmen |
| **M7 Rang 1 komplett** | Upgrades, Balancing, Ehrennadeln, Sound |
| **M8 Beförderung + Organigramm** | Prestige, Netzwerk-Baum, Rang 2 mit Sachgebieten, Organigramm-Screen, Kamera-Zoom, Wiederbesetzung |
| danach | Ränge 3–6 mit jeweils neuen OE-Typen, Pixel-Art-Pass, mobiles Feintuning |

**MVP = M0 bis M5 mit Rang 1.**

---

## 14. Offene Punkte

- [ ] Ist die Dienstschluss-Offline-Logik (Kalender steht) gut, oder soll der Kalender langsam weiterlaufen?
- [ ] Wie lange soll ein Rang dauern? Vorschlag: Rang 1 ca. 1–2 h, später länger.
- [ ] Sound und Musik: selbst machen, lizenzfrei, oder erst einmal weglassen?
- [ ] Wer pixelt die Grafiken? (selbst, KI-unterstützt, Asset-Packs als Platzhalter)
- [ ] Monetarisierung: keine (Hobbyprojekt), oder itch.io mit „Zahl, was du willst“?
