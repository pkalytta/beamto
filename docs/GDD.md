# Amt für Mittelabfluss – Game Design Document

> Version 0.1 · Stand: 07.12.2026 · Status: Entwurf zur Abstimmung

## 1. Pitch

Du leitest eine Behörde. Deine einzige Aufgabe: **Das Budget muss bis zum 31.12. weg.**
Wer Haushaltsmittel übrig lässt, bekommt im nächsten Jahr weniger. Also verbrennst du Steuergeld,
erst ganz wörtlich in der Feuertonne im Hinterhof, später mit Beraterverträgen, Fachverfahren,
Großflughäfen und EU-Wanderzirkussen. Je besser du das machst, desto weiter wirst du **weggelobt**:
von der Gemeindeverwaltung bis in die EU-Agentur und darüber hinaus.

- **Genre:** Incremental- oder Idle-Game mit aktiven Anteilen
- **Darstellung:** Isometrische Pixel-Grafik (2.5D, 32×32-Tiles), UI als HTML-Overlay
- **Ton:** Bissige Politsatire, Behördendeutsch als Stilmittel
- **Plattform:** Browser, Desktop zuerst, auf dem Smartphone spielbar
- **Sprache:** Nur Deutsch

### Satire-Leitplanken

- Reale Projekte und Skandale werden **verfremdet**: „Großflughafen Berlin-Brandenbau“, „Tiefbahnhof 21“, „McKonsult & Partner“.
- **Keine realen Personen**, keine realen Parteinamen und -logos.
- **Keine echten Hoheitszeichen** (Bundesadler, Landeswappen). Wir verwenden ein eigenes Fantasie-Wappen:
  ein brennender Geldschein auf einem Aktenordner.
- Ziel des Spotts sind Strukturen und Mechanismen (Dezemberfieber, Beraterunwesen, IT-Großprojekte),
  nicht einzelne Gruppen.

---

## 2. Kernkreislauf: Dezemberfieber

```
   Haushaltsjahr beginnt ──► Budget wird zugewiesen
            │
            ▼
   Ausgabenkanäle kaufen / ausbauen  ◄──────────┐
   (jeder Kauf zählt bereits als Ausgabe!)      │
            │                                   │
            ▼                                   │
   Kanäle verbrennen € pro Sekunde ─────────────┘
   Beamte erzeugen Vorgänge ──► Genehmigungen für Großprojekte
            │
            ▼
   Sichtbare Verschwendung ──► Skandal-Meter steigt ──► Gegenmaßnahmen
            │
            ▼
   31.12.: Jahresabschluss ──► Mittelabflussquote ──► Budget fürs nächste Jahr
            │
            ▼
   Genug verbrannt insgesamt? ──► Wegloben (Prestige) ──► nächste Behördenstufe
```

### 2.1 Der Kalender

- Ein **Haushaltsjahr** hat 12 Monate. Anfangs entspricht **1 Monat 60 Sekunden Echtzeit**, ein Jahr dauert also etwa 12 Minuten.
- **Dezember = Dezemberfieber:** Alle Kanäle verbrennen doppelt so viel (×2). Die Musik wird hektischer, die Beamten rennen.
- **31.12., Jahresabschluss:** Das Spiel pausiert und zeigt den *Haushaltsabschlussbericht* (siehe 2.3).

### 2.2 Budget und Mittelabflussquote

| Begriff | Bedeutung |
|---|---|
| **Haushaltsansatz** | Budget, das zu Jahresbeginn zugewiesen wird |
| **Kassenbestand** | Was davon noch übrig ist |
| **Mittelabfluss** | Was in diesem Jahr ausgegeben wurde |
| **Mittelabflussquote** | Mittelabfluss ÷ Haushaltsansatz |
| **Haushaltsrest** | Was am 31.12. übrig ist. Er verfällt und gilt als Schande. |

**Budgetformel (erster Entwurf, wird noch gebalanced):**

- Quote ≥ 100 %: `Ansatz_neu = Mittelabfluss × 1,25`
- Quote < 100 %: `Ansatz_neu = Ansatz_alt × Quote × 0,9`, also eine gekürzte Zuweisung. Der Rechnungshof lobt die „Sparsamkeit“, was im Spiel eine Strafe ist.

**Kasse leer vor Jahresende** (also Haushaltssperre):

- Die Kanäle stehen still. Die Beamten spielen Solitär.
- Man kann einen **Nachtragshaushalt beantragen**. Das kostet Vorgänge, erhöht den Skandal und bringt +X % Budget.
  Weil der Mittelabfluss dadurch über 100 % steigt, wächst auch der nächste Ansatz.

Damit entsteht die zentrale Spannung: Die Verbrennungsleistung (€/s) muss mit dem jedes Jahr
wachsenden Budget mithalten, ohne dass der Skandal explodiert.

### 2.3 Jahresabschluss (Haushaltsabschlussbericht)

Wird als amtliches Formular angezeigt:

- Mittelabflussquote mit Stempel: **„VOLLSTÄNDIG ABGEFLOSSEN“** (grün) oder **„HAUSHALTSREST“** (rot)
- Neuer Haushaltsansatz
- Bemerkungen des Rechnungshofs (zufällige Satire-Zeilen)
- Erwähnung im **„Graubuch der Steuerverschwendung“**, wenn der Skandal hoch war. Das bringt eine Ehrennadel.
- Jahresstatistik: größter Kanal, verbrannte Geldscheine, erzeugte Vorgänge

---

## 3. Ressourcen

| Ressource | Symbol | Woher | Wofür |
|---|---|---|---|
| **Haushaltsmittel (€)** | 💶 | Jahresbudget, Nachtragshaushalt, Fördermittel | Kanäle kaufen, Gegenmaßnahmen |
| **Mittelabfluss (€)** | 🔥 | Jeder ausgegebene Euro | Quote, Budgetwachstum, Wegloben |
| **Vorgänge** | 📁 | Beamte und Personal | Genehmigungen, Nachtragshaushalt, Rechnungshof abwehren |
| **Skandal (0–100 %)** | 📰 | Sichtbare Verschwendung | Gegenkraft (siehe Abschnitt 6) |
| **Seilschaften** | 🤝 | Wegloben (Prestige) | Dauerhafte Boni im Netzwerk-Baum |

**Wichtig:** Jeder Kauf zählt als Ausgabe. Eine neue Feuertonne zu kaufen ist also bereits Verschwendung.
Investitionen werden doppelt belohnt.

---

## 4. Ausgabenkanäle (die „Generatoren“)

Jeder Kanal hat:

- **Grundpreis**, der pro gekaufter Einheit um ×1,15 steigt (Standard bei Idle-Games)
- **Verbrennungsrate** (€/s pro Einheit)
- **Sichtbarkeit** (niedrig, mittel, hoch): Wie stark der Kanal den Skandal antreibt
- optional **Genehmigung** (einmalig Vorgänge zum Freischalten)
- optional **Nebeneffekt** (erzeugt Vorgänge, senkt den Skandal, …)
- eine **sichtbare Darstellung** im Iso-Gebäude (Raum oder Objekt, das mit der Stufe wächst)

### 4.1 Stufe 1: Gemeindeverwaltung Bürokratingen (MVP, mit Startwerten)

Startbudget im Jahr 1: **25.000 €**

| Kanal | Preis | €/s | Sichtbarkeit | Genehmigung | Gag / Optik |
|---|---|---|---|---|---|
| **Geldschein verbrennen** (Klick) | – | 10 €/Klick | hoch | – | Ein Schein flattert in den Ofen. Upgrades: 20er → 50er → 100er → 500er („Sonderanfertigung der Bundesbank“) |
| **Feuertonne im Hinterhof** | 50 € | 2 | hoch | – | Der Hausmeister wärmt sich die Hände |
| **Kanonenofen im Amtszimmer** | 400 € | 12 | mittel | – | Steht neben dem Faxgerät |
| **Sachbearbeiter:in (A6)** | 1.500 € | 30 | niedrig | – | Erzeugt +0,2 Vorgänge/s. Kaffeetasse mit Aufschrift „Ich bin nicht zuständig“ |
| **Dienstwagen (Oberklasse)** | 6.000 € | 90 | mittel | – | Für den 3 km langen Arbeitsweg |
| **Kreisel-Kunstwerk** „Dynamik der Verwaltung“ | 25.000 € | 300 | hoch | 50 📁 | Rostiger Stahlknoten im Kreisverkehr |
| **Turnhallen-Sanierung** | 100.000 € | 1.000 | mittel | 200 📁 | Das Gerüst steht für immer |
| **Gemeinde-App** „Bürokratingen digital“ | 400.000 € | 4.000 | niedrig | 500 📁 | 12 Downloads, davon 11 intern |

### 4.2 Weitere Stufen (Inhalte, Zahlen folgen)

**Stufe 2: Landratsamt Kreis Formularshausen**
Brücke ohne Straße, Radweg ins Nichts, Bürgerbeteiligungsportal (0 Beteiligungen), Imagekampagne
„Formularshausen – einfach lebenswert“ (senkt den Skandal!), Kreisklinik-Gutachten Nr. 7,
Behördenfunk-Umrüstung.

**Stufe 3: Landesministerium (Freistaat Mittelland)**
Eigenentwickeltes Fachverfahren (seit 2009 „kurz vor Go-Live“), Landesgartenschau, Schulcloud
(nach 3 Wochen abgeschaltet), Philharmonie am Hafen, Behördenumzug in die Provinz, Polizei-Software „PROMETHEUS“.

**Stufe 4: Bundesministerium für Mittelabfluss (BMMA)**
Beraterverträge bei *McKonsult & Partner* (sehr hohe Rate, sehr niedrige Sichtbarkeit),
Großflughafen Berlin-Brandenbau, Maut-Konzept (EU-rechtswidrig, Schadensersatz inklusive),
Masken-Großbestellung, Beschaffung eines Sturmgewehrs, das um die Ecke schießt,
Segelschulschiff-Sanierung, Erweiterungsbau der Regierungszentrale, Digitalisierungsoffensive (Fax 2.0).

**Stufe 5: Europäische Agentur für Mittelabfluss (EAMA)**
Monatlicher Parlamentsumzug zwischen zwei Städten (Wanderzirkus), Übersetzungsdienst in 24 Sprachen
für Dokumente, die niemand liest, Gurkenkrümmungsverordnung (Neuauflage), Agrarsubventionen für
Golfplätze, Satellitennavigation (Start: „demnächst“).

**Stufe 6 (Endgame): Interplanetare Mittelabflussbehörde**
Weltraumbahnhof Bürokratingen, Mars-Außenstelle (Antragsformulare in dreifacher Ausfertigung,
per Rakete), am Ende der **Dyson-Ofen**: Geld direkt in die Sonne.

### 4.3 Upgrades

Upgrades erscheinen als **Formulare**, die man „genehmigt“ (per Stempel-Button). Sie kosten € (und zählen damit als Abfluss)
und manchmal Vorgänge. Typen:

- **Kanal-Multiplikator:** z. B. „Brennholzverordnung (Novelle)“, die Feuertonnen verbrennen ×2
- **Synergien:** „Dienstwagen-Fahrdienst“: jede Sachbearbeiter:in macht Dienstwagen um +1 % stärker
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
| **Spatenstich** | Event bei neuen Großprojekten: Mehrfach klicken (Schaufel ins Gold), das gibt einen Burst. |
| **Effizienz-Unfälle** | siehe 6.3, müssen schnell weggeklickt werden |
| **Rechnungshof-Prüfung** | siehe 6.2, Entscheidung unter Zeitdruck |
| **Dezemberfieber** | Hektischer Endspurt: Letzte Ausgaben platzieren, damit kein Haushaltsrest übrig bleibt |

---

## 6. Gegenkräfte

### 6.1 Skandal-Meter (Presse)

- Steigt mit der **Sichtbarkeit** der aktiven Kanäle und mit Klick-Verbrennung (das Feuer sieht man).
- Fällt langsam von selbst. Gegenmaßnahmen beschleunigen das.
- Ein **Nachrichtenticker** unten im Bild zeigt passende Schlagzeilen.

| Stufe | Bereich | Effekt | Beispiel-Schlagzeile |
|---|---|---|---|
| Ruhig | 0–30 % | – | „Bürokratingen: Neue Parkbank eingeweiht“ |
| Lokalpresse | 30–60 % | Kanäle −10 % | „Anwohner wundern sich über Rauch aus dem Rathaus“ |
| Bundespresse | 60–90 % | Kanäle −25 %, Rechnungshof kommt öfter | „Talkshow-Thema: Wo ist das Geld hin?“ |
| **Untersuchungsausschuss** | 100 % | Alle Kanäle −50 % für 2 Monate, danach Skandal auf 50 % | „U-Ausschuss: Behördenleitung kann sich an nichts erinnern“ |

**Gegenmaßnahmen** (die oft selbst Geld verbrennen, also doppelt nützlich sind):

- **Pressestelle** (Personal): senkt den Skandal dauerhaft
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
| **Ignorieren** / Zeit abgelaufen | – | **Rüge**: +20 % Skandal, nächster Ansatz −5 % |

### 6.3 Effizienz-Unfälle

Etwas funktioniert aus Versehen. Ein Kanal **spart plötzlich Geld**: Er erzeugt negativen
Abfluss, das Geld fließt zurück in die Kasse und senkt die Quote. Man muss es schnell beheben.

| Unfall | Fix-Button |
|---|---|
| „Ein Praktikant hat das Fachverfahren versehentlich fertiggestellt.“ | „Change Request einreichen“ |
| „Die Baustelle ist termingerecht fertig geworden!“ | „Mängel feststellen“ |
| „Ein Bürger hat einen Verbesserungsvorschlag eingereicht, der 40 % spart.“ | „An Arbeitskreis überweisen“ |
| „Die Software ist kompatibel zur Nachbarbehörde.“ | „Update einspielen“ |
| „Der Berater hat eine kurze, verständliche Empfehlung abgegeben.“ | „Anschlussauftrag vergeben“ |

---

## 7. Prestige: Wegloben

Hat man in einer Stufe genug **Lebenszeit-Mittelabfluss** erreicht, wird man **weggelobt**,
also in die nächste Behördenstufe befördert. Gebäude, Kanäle und Budget werden zurückgesetzt. Man bekommt:

- eine **neue Behördenstufe** mit neuem Gebäude, neuen Kanälen und neuer Optik
- eine **neue Besoldungsgruppe** als Rang-Anzeige
- **Seilschaften** (Prestige-Währung), Formel-Entwurf `floor( sqrt(Lebenszeit-Abfluss / 1 Mio. €) )`

| Stufe | Behörde | Besoldung | Gebäude (Iso) |
|---|---|---|---|
| 1 | Gemeindeverwaltung Bürokratingen | A9 | Kleines Rathaus mit Hinterhof |
| 2 | Landratsamt Kreis Formularshausen | A13 | 70er-Jahre-Betonbau |
| 3 | Landesministerium, Freistaat Mittelland | B3 | Altbau-Palais mit Anbau |
| 4 | Bundesministerium für Mittelabfluss | B6 | Glas-Beton-Komplex mit Kuppel |
| 5 | Europäische Agentur für Mittelabfluss | B11 | Zwei identische Glaspaläste (Doppelsitz!) |
| 6 | Interplanetare Mittelabflussbehörde | AG (außergalaktisch) | Raumstation mit Ofen |

Die Stufe kann man nicht frei wählen, man muss sie freispielen. Wer will, kann auch innerhalb einer Stufe
früh wegloben (weniger Seilschaften), um schneller voranzukommen.

### 7.1 Netzwerk-Baum (Seilschaften ausgeben)

| Knoten | Effekt |
|---|---|
| **Parteibuch** | +10 % Startbudget je Stufe |
| **Stammtisch** | Skandal fällt 25 % schneller |
| **Golfclub** | Berater-Kanäle −20 % Preis |
| **Schwager im Bauamt** | Bau-Kanäle −20 % Preis |
| **Drehtür in die Wirtschaft** | Berater-Kanäle +50 % Rate |
| **Fraktionsdisziplin** | Rechnungshof kommt 30 % seltener |
| **Vetternwirtschaft** | Personal-Kanäle starten mit 5 Einheiten |
| **Ausgabereste übertragen** | 25 % des Haushaltsrests verfallen nicht |
| **Doppelhaushalt** | Jahresabschluss nur alle 2 Jahre, das Budget dafür doppelt |

Zusätzlich gibt jede Seilschaft passiv **+2 % auf alle Verbrennungsraten**.

---

## 8. Offline: „Dienstschluss“

Wenn man nicht spielt, ist Dienstschluss: **Der Kalender steht still**, es wird kein Geld verbrannt.
So kann man das Haushaltsjahr nicht offline verpassen.

- Die Beamten arbeiten im **Homeoffice mit 25 % Effizienz** und erzeugen nur Vorgänge.
- Das Offline-Maximum liegt bei 8 h und lässt sich mit dem Upgrade „Vertrauensarbeitszeit“ verlängern.
- Bei Rückkehr erscheint eine Meldung: *„Willkommen zurück. Während Ihrer Abwesenheit wurden im Homeoffice 3.412 Vorgänge erzeugt. 2 Mitarbeitende waren nicht erreichbar.“*

*(Offene Designfrage: Ob das Idle-Gefühl ausreicht, prüfen wir nach dem ersten Prototyp.)*

---

## 9. Meta: Ehrennadeln (Achievements)

Beispiele: „Erste Million verbrannt“, „Im Graubuch erwähnt“, „Ein Fax gesendet“,
„Jahr mit genau 100,00 % abgeschlossen“, „U-Ausschuss überstanden“, „Fachverfahren 10 Jahre in Entwicklung“,
„Weggelobt“. Jede Ehrennadel gibt +1 % auf alle Raten.

---

## 10. Spielwelt und Darstellung (Iso-Szene)

- Das **Behördengebäude** steht im Zentrum, isometrisch, 32×32-Tiles, Integer-Zoom (×2 bis ×4).
- **Jeder Kanal hat einen sichtbaren Ort:** Die Feuertonne steht im Hinterhof, der Ofen im Amtszimmer,
  die Beamten sitzen an Schreibtischen, der Dienstwagen parkt auf dem Parkplatz, der Kreisel liegt vor dem Haus.
- **Mehr Einheiten ergeben mehr Details:** mehr Schreibtische, größeres Feuer, mehr Rauch, Gerüste werden höher.
- **Zustände sind sichtbar:** Im Dezemberfieber rennen alle. Bei Haushaltssperre spielen alle Solitär.
  Im U-Ausschuss stehen Presse-Kameras vor der Tür.
- **Interaktion:** Klick auf ein Objekt öffnet die Detailinfo des Kanals. Klick auf den Ofen verbrennt einen Schein.

---

## 11. UI-Konzept (kurz, Details in [STITCH.md](STITCH.md))

Das UI mischt **zwei Bildsprachen**:

1. **Amtsstube (Papier):** Alles, was **Entscheidung** ist: Kanäle kaufen, Upgrades genehmigen,
   Rechnungshof-Schreiben, Jahresabschluss, Wegloben-Urkunde. Umlaufmappen, Formulare, Stempel als Buttons.
2. **Amts-PC „AmtOS 95“ (Retro-Rechner):** Alles, was **Daten** ist: Statistiken, Haushaltsübersicht
   im „Fachverfahren HAUSHALT-PRO“, Einstellungen, Spielstand. Fenster mit Titelleiste, Bevel-Buttons, Klötzchen-Fortschrittsbalken.

---

## 12. Umfang und Meilensteine

| Meilenstein | Inhalt |
|---|---|
| **M0 Setup** | Vite, TypeScript, Phaser, Lint, Deploy auf GitHub Pages |
| **M1 Simulation** | Headless-Spielkern (Kalender, Budget, Kanäle, Quote), Unit-Tests |
| **M2 Spielbar (hässlich)** | Simples DOM-UI: Klick, Kanäle kaufen, Jahresabschluss |
| **M3 Iso-Szene** | Gebäude mit Platzhalter-Sprites, Kanäle sichtbar |
| **M4 Gegenkräfte** | Skandal, Ticker, Rechnungshof, Effizienz-Unfälle, Fördermittelbescheid |
| **M5 Persistenz** | Speichern und Laden, Export und Import, Dienstschluss-Offline |
| **M6 UI aus Stitch** | Designs von Stitch ins Spiel übernehmen |
| **M7 Stufe 1 komplett** | Upgrades, Balancing, Ehrennadeln, Sound |
| **M8 Wegloben** | Prestige, Netzwerk-Baum, Stufe 2 |
| danach | Stufen 3–6, Pixel-Art-Pass, mobiles Feintuning |

**MVP = M0 bis M5 mit Stufe 1.**

---

## 13. Offene Punkte

- [ ] Ist die Dienstschluss-Offline-Logik (Kalender steht) gut, oder soll der Kalender langsam weiterlaufen?
- [ ] Wie lange soll eine Stufe dauern? Vorschlag: Stufe 1 ca. 1–2 h, später länger.
- [ ] Sound und Musik: selbst machen, lizenzfrei, oder erst einmal weglassen?
- [ ] Wer pixelt die Grafiken? (selbst, KI-unterstützt, Asset-Packs als Platzhalter)
- [ ] Monetarisierung: keine (Hobbyprojekt), oder itch.io mit „Zahl, was du willst“?
