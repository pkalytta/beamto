# Amt für Mittelabfluss – Balancing (Rang 1)

> Version 0.1 · Stand: 07.12.2026 · Grundlage: Spielkern nach M4, Konstanten aus `src/content/balance.ts`
> und `src/content/channels.ts`. Die Vorschläge unten sind **noch nicht** im Spiel umgesetzt.

## 1. Kurzfassung

- **Das Spiel ist im jetzigen Stand trivial.** Jede Strategie erreicht 100 % Mittelabfluss in den ersten
  Sekunden des Jahres, weil jeder Kauf als Abfluss zählt und Käufe unbegrenzt möglich sind. Danach steht die
  Kasse 11,8 von 12 Minuten leer (Haushaltssperre). Dezemberfieber, Skandal und Rechnungshof spielen kaum eine Rolle.
- **Rundungsfehler im Jahresabschluss (Bug):** Die Quote landet durch Fließkommafehler oft bei 99,999999… %.
  Der Kern wertet das als Haushaltsrest und kürzt den Ansatz um rund 28 %, obwohl „100,0 %“ angezeigt wird.
- **Sondermittel sind eine Gelddruckmaschine:** Der aktive Bot vervielfacht seinen Ansatz jedes Jahr (×4 bis ×9).
- **Mit Konstanten allein ist das nicht zu reparieren.** Es braucht eine neue Regel, die Käufe begrenzt.
  Vorschlag: Ein **Vergabevermerk** kostet Vorgänge je Kauf. Dazu kommen niedrigere Kanalraten, ein schnelleres
  Budgetwachstum und sechs weitere Konstanten (Abschnitt 5). In der Simulation erreicht dann nur aktives Spiel im
  ersten Jahr die 100 % (Median am 21.10.), Idle-Spiel bleibt bei 57 %.

## 2. Methodik

### 2.1 Werkzeug

`npm run sim` spielt mit Bots ganze Haushaltsjahre durch den echten Spielkern (`advance` in 0,1-s-Schritten,
`startNextYear` nach dem Jahresabschluss). Bots verändern den Spielstand nur über die Aktionen des Kerns
(`buyChannel`, `clickBurn`, `answerAudit`, `claimGrant`, `requestSpecialFunds` …), genau wie das UI.
Alles ist deterministisch: gleicher Seed, gleiche Strategie, gleiches Ergebnis (`tests/sim.test.ts` prüft das).

```bash
npm run sim                                   # 3 Strategien × Seeds 1–3 × 6 Jahre
npm run sim -- --seeds 5 --years 8 --summary  # nur die Median-Tabelle
npm run sim -- --set SCANDAL.gainPerSecond=0.006 --set CHANNEL.papierkorb.basePrice=80
npm run sim -- --preset vorschlag             # Vorschlag aus Abschnitt 5
npm run sim -- --what-if eurosPerFile=250     # Regel, die es im Kern noch nicht gibt
npm run sim -- --markdown                     # Tabellen für dieses Dokument
```

`--set` und `--what-if` ändern nur den laufenden Prozess, nie `src/`. Was-wäre-wenn-Regeln gibt es im Kern noch
nicht. Der Bot hält sich freiwillig daran, z. B. zieht er beim Vergabevermerk die Vorgänge selbst ab.

### 2.2 Strategien (`scripts/sim/bot.ts`)

| Strategie | Kaufen | Klicks | Ereignisse | Typische Spieler:in |
|---|---|---|---|---|
| **idle** | alle 30 s den billigsten Kanal, 10 % des Ansatzes bleiben als Reserve; Genehmigungen sofort | – | ignoriert: Prüfungen laufen in die Rüge, Unfälle beheben sich nach 60 s, Bescheide verfallen | Tab läuft nebenher |
| **greedy** | alle 10 s den Kanal mit der besten Rate pro € (Vorgänge zählen mit), Genehmigungen sofort | – | ignoriert | rechnet, aber schaut selten hin |
| **active** | jede Sekunde nach bester Rate pro €; meidet sichtbare Kanäle, wenn der Skandal steigt | 3/s, Pause ab 45 % Skandal oder bei leerer Kasse | Gegengutachten (zählt als Abfluss), sonst schreddern oder verschieben; Unfälle und Bescheide sofort; ab 45 % Skandal Gutachten oder Arbeitskreis; Erinnerungslücke im U-Ausschuss; Sondermittel bei leerer Kasse, wenn sie bis Silvester abfließen | sitzt aktiv davor |

Der aktive Bot ist eher zu stark: 3 Klicks pro Sekunde über 12 Minuten und eine Reaktionszeit von 0,1 s schafft
kein Mensch dauerhaft. Eine echte Spielerin liegt zwischen „greedy“ und „active“.

### 2.3 Kennzahlen

| Spalte | Bedeutung |
|---|---|
| Ansatz | Haushaltsansatz zu Jahresbeginn |
| +Zuweis. | Sondermittel und Nachbewilligungen im Laufe des Jahres |
| 100 % am | Datum und Spielminute, an dem die Quote erstmals 99,9 % erreicht |
| Sperre | Sekunden mit (fast) leerer Kasse: Die Kanäle stehen, es gibt nichts zu tun |
| Dez. | Anteil des Jahresabflusses, der im Dezember abfloss (Wirkung des Dezemberfiebers) |
| Skandal | höchster Skandal des Jahres |
| Prüf., Unfälle, U-A. | Rechnungshof-Prüfungen, Effizienz-Unfälle, Untersuchungsausschüsse |
| Bescheide | Fördermittelbescheide geklickt / erschienen |
| Rate | Grundrate aller Kanäle am Jahresende ohne Dezember, Skandal und Rausch |
| Kanäle | Einheiten je Kanal: P Papierkorb, K Kanonenofen, S Sachbearbeitung, D Dienstreise, F Fortbildung, G Gutachten, T Fachtagung, L Lizenzen |

Ausgewertet wurden 3 Strategien × 5 Seeds × 6 Jahre. Die Zusammenfassungen zeigen den Median über die Seeds.

## 3. Ergebnisse im jetzigen Stand

### 3.1 Zusammenfassung (Median über 5 Seeds)

| Strategie | Jahr | Ansatz | Quote | 100 % erreicht | 100 % am (Median) | Sperre | Dez. | Skandal | Rügen | U-A. | Rate |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| idle | 2027 | 25.000 € | 100,0 % | 5/5 | 08.01. (0:13) | 707 s | 0,0 % | 20,0 % | 1,0 | 0,0 | 228 €/s |
| idle | 2028 | 21.375 € | 100,0 % | 5/5 | 03.01. (0:05) | 715 s | 0,0 % | 20,4 % | 2,0 | 0,0 | 393 €/s |
| idle | 2029 | 17.313 € | 100,0 % | 5/5 | 04.01. (0:07) | 713 s | 0,0 % | 30,1 % | 1,0 | 0,0 | 466 €/s |
| idle | 2030 | 14.803 € | 100,0 % | 5/5 | 04.01. (0:07) | 713 s | 0,0 % | 53,1 % | 2,0 | 0,0 | 525 €/s |
| idle | 2031 | 16.542 € | 100,0 % | 5/5 | 04.01. (0:06) | 714 s | 0,0 % | 31,3 % | 1,0 | 0,0 | 584 €/s |
| idle | 2032 | 14.240 € | 100,0 % | 5/5 | 03.01. (0:04) | 715 s | 0,0 % | 60,9 % | 2,0 | 0,0 | 641 €/s |
| greedy | 2027 | 25.000 € | 100,0 % | 5/5 | 01.01. (0:00) | 720 s | 0,0 % | 20,0 % | 1,0 | 0,0 | 387 €/s |
| greedy | 2028 | 29.688 € | 100,0 % | 5/5 | 01.01. (0:00) | 720 s | 0,0 % | 26,1 % | 2,0 | 0,0 | 702 €/s |
| greedy | 2029 | 33.399 € | 100,0 % | 5/5 | 01.01. (0:00) | 720 s | 0,0 % | 21,7 % | 1,0 | 0,0 | 1.063 €/s |
| greedy | 2030 | 37.574 € | 100,0 % | 5/5 | 01.01. (0:00) | 720 s | 0,0 % | 29,1 % | 2,0 | 0,0 | 1.420 €/s |
| greedy | 2031 | 42.141 € | 100,0 % | 5/5 | 01.01. (0:00) | 720 s | 0,0 % | 20,0 % | 1,0 | 0,0 | 1.810 €/s |
| greedy | 2032 | 47.555 € | 100,0 % | 5/5 | 01.01. (0:00) | 720 s | 0,0 % | 75,6 % | 1,0 | 0,0 | 2.141 €/s |
| active | 2027 | 25.000 € | 100,0 % | 5/5 | 01.01. (0:00) | 717 s | 0,0 % | 16,9 % | 0,0 | 0,0 | 1.066 €/s |
| active | 2028 | 106.421 € | 100,0 % | 5/5 | 01.01. (0:00) | 713 s | 0,0 % | 45,0 % | 0,0 | 0,0 | 4.427 €/s |
| active | 2029 | 692.106 € | 100,0 % | 5/5 | 01.01. (0:00) | 713 s | 0,0 % | 48,4 % | 0,0 | 0,0 | 22.929 €/s |
| active | 2030 | 3,53 Mio. € | 100,0 % | 5/5 | 01.01. (0:00) | 713 s | 0,0 % | 51,2 % | 0,0 | 0,0 | 77.626 €/s |
| active | 2031 | 28,55 Mio. € | 100,0 % | 5/5 | 01.01. (0:00) | 712 s | 0,0 % | 50,0 % | 0,0 | 0,0 | 163.692 €/s |
| active | 2032 | 210,02 Mio. € | 100,0 % | 5/5 | 01.01. (0:00) | 712 s | 0,0 % | 49,5 % | 0,0 | 0,0 | 221.531 €/s |

### 3.2 Verlauf im Detail (Seed 1)

Idle:

| Jahr | Ansatz | +Zuweis. | Quote | 100 % am | Sperre | Rest 31.12. | Dez. | Skandal | Rügen | Prüf. | Unfälle | U-A. | Bescheide | Sonderm. | Klicks | Rate | Kanäle |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2027 | 25.000 € | 0 € | 100,0 % | 08.01. (0:13) | 707 s | 0 € | 0,0 % | 20,0 % | 1 | 1 | 1 | 0 | 0/1 | 0 | 0 | 228 €/s | P24 K10 S4 |
| 2028 | 21.375 € | 0 € | 100,0 % | 03.01. (0:05) | 715 s | 0 € | 0,0 % | 25,6 % | 2 | 2 | 2 | 0 | 0/6 | 0 | 0 | 393 €/s | P27 K12 S7 D3 |
| 2029 | 17.313 € | 0 € | 100,0 % | 04.01. (0:07) | 713 s | 0 € | 0,0 % | 23,3 % | 1 | 1 | 1 | 0 | 0/2 | 0 | 0 | 466 €/s | P29 K14 S8 D4 |
| 2030 | 14.803 € | 0 € | 100,0 % | 04.01. (0:07) | 713 s | 0 € | 0,0 % | 53,1 % | 1 | 1 | 1 | 0 | 0/4 | 0 | 0 | 525 €/s | P30 K15 S9 D5 |
| 2031 | 17.579 € | 0 € | 100,0 % | 05.01. (0:08) | 712 s | 0 € | 0,0 % | 31,3 % | 0 | 0 | 1 | 0 | 0/3 | 0 | 0 | 584 €/s | P31 K16 S10 D6 |
| 2032 | 21.974 € | 0 € | 100,0 % | 03.01. (0:04) | 715 s | 0 € | 0,0 % | 60,1 % | 2 | 2 | 2 | 0 | 0/5 | 0 | 0 | 673 €/s | P32 K17 S11 D8 |
| Strategie | Jahr | Ansatz | Quote | 100 % erreicht | 100 % am (Median) | Sperre | Dez. | Skandal | Rügen | U-A. | Rate |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| idle | 2027 | 25.000 € | 100,0 % | 1/1 | 08.01. (0:13) | 707 s | 0,0 % | 20,0 % | 1,0 | 0,0 | 228 €/s |
| idle | 2028 | 21.375 € | 100,0 % | 1/1 | 03.01. (0:05) | 715 s | 0,0 % | 25,6 % | 2,0 | 0,0 | 393 €/s |
| idle | 2029 | 17.313 € | 100,0 % | 1/1 | 04.01. (0:07) | 713 s | 0,0 % | 23,3 % | 1,0 | 0,0 | 466 €/s |
| idle | 2030 | 14.803 € | 100,0 % | 1/1 | 04.01. (0:07) | 713 s | 0,0 % | 53,1 % | 1,0 | 0,0 | 525 €/s |
| idle | 2031 | 17.579 € | 100,0 % | 1/1 | 05.01. (0:08) | 712 s | 0,0 % | 31,3 % | 0,0 | 0,0 | 584 €/s |
| idle | 2032 | 21.974 € | 100,0 % | 1/1 | 03.01. (0:04) | 715 s | 0,0 % | 60,1 % | 2,0 | 0,0 | 673 €/s |

Aktiv:

| Jahr | Ansatz | +Zuweis. | Quote | 100 % am | Sperre | Rest 31.12. | Dez. | Skandal | Rügen | Prüf. | Unfälle | U-A. | Bescheide | Sonderm. | Klicks | Rate | Kanäle |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2027 | 25.000 € | 64.580 € | 100,0 % | 01.01. (0:00) | 719 s | 0 € | 0,0 % | 16,9 % | 0 | 0 | 2 | 0 | 0/0 | 7 | 7 | 981 €/s | P18 K10 S9 D8 F5 |
| 2028 | 111.975 € | 523.568 € | 100,0 % | 02.01. (0:02) | 713 s | 0 € | 9,1 % | 45,0 % | 0 | 2 | 4 | 0 | 6/6 | 9 | 27 | 4.452 €/s | P27 K19 S16 D15 F12 G8 |
| 2029 | 794.429 € | 3,30 Mio. € | 100,0 % | 01.01. (0:00) | 712 s | 0 € | 0,0 % | 52,9 % | 0 | 2 | 0 | 0 | 1/1 | 9 | 27 | 21.463 €/s | P34 K25 S23 D21 F18 G15 T10 L1 |
| 2030 | 3,68 Mio. € | 19,15 Mio. € | 100,0 % | 01.01. (0:00) | 713 s | 0 € | 0,0 % | 52,1 % | 0 | 2 | 1 | 0 | 0/0 | 10 | 23 | 75.847 €/s | P43 K33 S31 D29 F27 G22 T17 L12 |
| 2031 | 28,55 Mio. € | 204,81 Mio. € | 100,0 % | 01.01. (0:00) | 711 s | 0 € | 0,0 % | 50,0 % | 0 | 2 | 3 | 0 | 3/3 | 11 | 34 | 163.692 €/s | P52 K44 S42 D40 F37 G33 T32 L29 |
| 2032 | 210,02 Mio. € | 1,22 Mrd. € | 100,0 % | 01.01. (0:00) | 712 s | 0 € | 0,0 % | 54,3 % | 0 | 3 | 1 | 0 | 4/4 | 10 | 32 | 235.035 €/s | P63 K57 S55 D53 F49 G48 T45 L42 |
| Strategie | Jahr | Ansatz | Quote | 100 % erreicht | 100 % am (Median) | Sperre | Dez. | Skandal | Rügen | U-A. | Rate |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| active | 2027 | 25.000 € | 100,0 % | 1/1 | 01.01. (0:00) | 719 s | 0,0 % | 16,9 % | 0,0 | 0,0 | 981 €/s |
| active | 2028 | 111.975 € | 100,0 % | 1/1 | 02.01. (0:02) | 713 s | 9,1 % | 45,0 % | 0,0 | 0,0 | 4.452 €/s |
| active | 2029 | 794.429 € | 100,0 % | 1/1 | 01.01. (0:00) | 712 s | 0,0 % | 52,9 % | 0,0 | 0,0 | 21.463 €/s |
| active | 2030 | 3,68 Mio. € | 100,0 % | 1/1 | 01.01. (0:00) | 713 s | 0,0 % | 52,1 % | 0,0 | 0,0 | 75.847 €/s |
| active | 2031 | 28,55 Mio. € | 100,0 % | 1/1 | 01.01. (0:00) | 711 s | 0,0 % | 50,0 % | 0,0 | 0,0 | 163.692 €/s |
| active | 2032 | 210,02 Mio. € | 100,0 % | 1/1 | 01.01. (0:00) | 712 s | 0,0 % | 54,3 % | 0,0 | 0,0 | 235.035 €/s |

### 3.3 Nur der Rundungsfehler behoben (`--preset bugfix`)

| Strategie | Jahr | Ansatz | Quote | 100 % erreicht | 100 % am (Median) | Sperre | Dez. | Skandal | Rügen | U-A. | Rate |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| idle | 2027 | 25.000 € | 100,0 % | 5/5 | 08.01. (0:13) | 707 s | 0,0 % | 20,0 % | 1,0 | 0,0 | 228 €/s |
| idle | 2028 | 29.688 € | 100,0 % | 5/5 | 05.01. (0:08) | 711 s | 0,0 % | 23,0 % | 2,0 | 0,0 | 437 €/s |
| idle | 2029 | 33.399 € | 100,0 % | 5/5 | 05.01. (0:09) | 711 s | 0,0 % | 25,1 % | 1,0 | 0,0 | 582 €/s |
| idle | 2030 | 37.574 € | 100,0 % | 5/5 | 04.01. (0:06) | 713 s | 0,0 % | 26,3 % | 2,0 | 0,0 | 700 €/s |
| idle | 2031 | 42.141 € | 100,0 % | 5/5 | 04.01. (0:07) | 713 s | 0,0 % | 32,1 % | 1,0 | 0,0 | 806 €/s |
| idle | 2032 | 47.555 € | 100,0 % | 5/5 | 05.01. (0:08) | 712 s | 0,0 % | 24,5 % | 2,0 | 0,0 | 967 €/s |
| greedy | 2027 | 25.000 € | 100,0 % | 5/5 | 01.01. (0:00) | 720 s | 0,0 % | 20,0 % | 1,0 | 0,0 | 387 €/s |
| greedy | 2028 | 29.688 € | 100,0 % | 5/5 | 01.01. (0:00) | 720 s | 0,0 % | 26,1 % | 2,0 | 0,0 | 702 €/s |
| greedy | 2029 | 33.399 € | 100,0 % | 5/5 | 01.01. (0:00) | 720 s | 0,0 % | 21,7 % | 1,0 | 0,0 | 1.063 €/s |
| greedy | 2030 | 37.574 € | 100,0 % | 5/5 | 01.01. (0:00) | 720 s | 0,0 % | 29,1 % | 2,0 | 0,0 | 1.420 €/s |
| greedy | 2031 | 42.141 € | 100,0 % | 5/5 | 01.01. (0:00) | 720 s | 0,0 % | 20,0 % | 1,0 | 0,0 | 1.810 €/s |
| greedy | 2032 | 47.555 € | 100,0 % | 5/5 | 01.01. (0:00) | 720 s | 0,0 % | 75,6 % | 1,0 | 0,0 | 2.141 €/s |
| active | 2027 | 25.000 € | 100,0 % | 5/5 | 01.01. (0:00) | 717 s | 0,0 % | 16,9 % | 0,0 | 0,0 | 1.066 €/s |
| active | 2028 | 134.370 € | 100,0 % | 5/5 | 01.01. (0:01) | 713 s | 0,0 % | 46,5 % | 0,0 | 0,0 | 5.514 €/s |
| active | 2029 | 961.271 € | 100,0 % | 5/5 | 01.01. (0:00) | 714 s | 0,0 % | 52,9 % | 0,0 | 0,0 | 32.720 €/s |
| active | 2030 | 8,11 Mio. € | 100,0 % | 5/5 | 01.01. (0:00) | 712 s | 0,0 % | 50,9 % | 0,0 | 0,0 | 112.701 €/s |
| active | 2031 | 76,00 Mio. € | 100,0 % | 5/5 | 01.01. (0:00) | 711 s | 0,0 % | 49,6 % | 0,0 | 0,0 | 197.774 €/s |
| active | 2032 | 711,82 Mio. € | 100,0 % | 5/5 | 01.01. (0:00) | 717 s | 0,0 % | 15,0 % | 0,0 | 0,0 | 238.510 €/s |

## 4. Befunde

### B1 Rundungsfehler kürzt den Ansatz trotz vollem Abfluss (Bug)

`spentThisYear` wird aus Tausenden Teilbeträgen aufsummiert und landet z. B. bei 24.999,999999999894 € von 25.000 €.
`nextBudget()` prüft `quota >= 1` und nimmt bei 0,99999999999999 den Zweig „Haushaltsrest“:
`25.000 × 0,99… × 0,9 = 22.500 €` statt `25.000 × 1,25 = 31.250 €`. Mit einer Rüge ergibt das die 21.375 € in
der Idle-Tabelle. Der Idle-Bot schrumpft so von 25.000 € auf 14.240 € in sechs Jahren, obwohl er jedes Jahr alles
ausgibt. Mit Fix wächst er auf 47.555 € (3.3). Beim aktiven Bot trifft es einzelne Jahre (Seed 1, 2029: 3,69 Mio. €
statt 5,12 Mio. €). Das UI zeigt „100,0 %“, stempelt aber womöglich „HAUSHALTSREST“.

### B2 Käufe verbrauchen jedes Budget sofort

Jeder Kauf zählt als Mittelabfluss (GDD 3), und Käufe sind nur durch Geld begrenzt. Weil die Preise geometrisch
steigen (×1,15), lässt sich jeder Betrag mit wenigen Käufen ausgeben. Die Zahl der nötigen Käufe wächst nur
logarithmisch mit dem Budget. Folge: „greedy“ und „active“ erreichen 100 % am 01.01. in Sekunde 0, „idle“ trotz 10 %
Reserve nach 13 s. Danach ist die Kasse 707 bis 720 von 720 Sekunden leer.
**Das lässt sich mit keiner Konstante beheben.** Höheres Startbudget, steilere Preise oder weniger Rate ändern
nichts daran, dass ein Kauf-Klick die Quote erfüllt.

### B3 Kanäle amortisieren sich viel zu schnell und bleiben über Jahre

Ein Kanal verbrennt seinen Kaufpreis in 25 s (Papierkorb) bis 100 s (Fachtagung, Lizenzen), ein Jahr hat 720 s.
1 € in Kanälen verbrennt also 7 bis 29 € pro Jahr. Der Idle-Bot hat Ende 2027 eine Rate von 228 €/s, das sind
164.000 € Kapazität im Jahr für einen Ansatz von 25.000 €. Da die Kanäle über den Jahreswechsel erhalten bleiben,
der Ansatz aber nur um 25 % wächst, läuft die Kapazität dem Budget jedes Jahr weiter davon.

### B4 Sondermittel sind eine Gelddruckmaschine

Sondermittel kosten nur Vorgänge (30 × 1,5ⁿ) und bringen 20 % des *aktuellen* Ansatzes, also mit Zinseszins.
Eine Sachbearbeitung (900 €) erzeugt 144 Vorgänge im Jahr. Der aktive Bot beantragt 7 bis 13 Mal pro Jahr und
vervielfacht den Ansatz (25.000 € → 210 Mio. € in sechs Jahren). Der Skandal (+10 % je Antrag) ist kein Hindernis,
weil er mit 0,2 %/s abklingt (in 500 s von 100 % auf 0).

### B5 Das Dezemberfieber wirkt nicht

0 % des Abflusses fallen in den Dezember, weil die Kasse dann längst leer ist. Der wichtigste Satire-Moment des GDD
(Endspurt bis Silvester) findet nicht statt.

### B6 Skandal zu schwach, U-Ausschuss kommt nie vor

In 90 Bot-Jahren gab es keinen einzigen Untersuchungsausschuss. Der Skandal-Spitzenwert liegt bei 17 bis 60 % und
kommt fast nur von Rügen (+20 %), Sondermitteln (+10 %) und Klicks. Sichtbare Kanäle treiben ihn kaum, weil sie bei
leerer Kasse nichts verbrennen. Auch in der Variante mit gebremsten Käufen (Abschnitt 5) bleibt er bei
`gainPerSecond = 0,004` unter 25 %: Wer über das Jahr verteilt verbrennt, bleibt nahe der Soll-Rate, und dann gleichen
sich Anstieg (0,004 × Sichtbarkeitsanteil) und Abklingen (0,002) fast aus.

### B7 Klicks sind im ersten Jahr zu stark und danach bedeutungslos

3 Klicks/s × 10 € = 30 €/s. Das sind 86 % der Soll-Rate von Jahr 1 (25.000 € / 720 s = 34,7 €/s). Ab Jahr 3 sind
Klicks Rauschen. Jeder Klick erhöht den Skandal um 0,115 Prozentpunkte. Bei 3/s steigt er schneller, als er abklingt,
der aktive Bot muss also Klickpausen machen. Das ist gut so.

### B8 Rechnungshof, Unfälle, Fördermittel

- Prüfungen: 1 bis 3 pro Jahr. Idle kassiert dafür 1 bis 2 Rügen pro Jahr (−5 bis −10 % Ansatz). Das ist bisher die
  einzige echte Strafe für Idle-Spiel und passt.
- Effizienz-Unfälle: 1 bis 4 pro Jahr. Die Rückbuchung ist klein, wird aber bei leerer Kasse gefährlich: Fällt ein
  Unfall auf den 31.12., bleibt ein Rest von wenigen Euro und die Quote landet unter 100 % (dasselbe Problem wie B1).
- Fördermittelbescheide: 0 bis 8 pro Jahr. Die Wirkung „Fördermittel nachbewilligt“ (+10 % Ansatz) kann spät im
  Jahr die Quote unter 100 % drücken. Wer den Bescheid klickt, wird dann bestraft. Das sollte in der UI zumindest
  angekündigt werden („muss bis Silvester weg“).

### B9 Spieldauer

Ein Jahr dauert fest 12 Minuten (`monthSeconds = 60`), das Ziel „10 bis 15 Minuten“ ist formal erfüllt. Die
*spannende* Zeit ist aber nahe 0: Alle Entscheidungen fallen in den ersten Sekunden, danach gibt es nichts zu tun.
Für das Spielgefühl zählt die Spalte „100 % am“. Sie sollte bei aktivem Spiel im November oder Dezember liegen.

## 5. Vorschläge

### 5.1 Neue Regeln (brauchen Code im Kern)

| # | Regel | Vorschlag | Begründung |
|---|---|---|---|
| R0 | **Rundung im Jahresabschluss** | Quote gilt als 100 %, wenn der Rest unter 1 € liegt (oder Beträge in Cent buchen) | B1. Ohne Fix ist jedes Balancing verfälscht. |
| R1 | **Vergabevermerk** | Jeder Kauf kostet zusätzlich `ceil(Preis / 250 €)` Vorgänge (neue Konstante `BALANCE.eurosPerFile = 250`) | B2. Begrenzt, wie viel Geld man pro Jahr „wegkaufen“ kann. Vorgänge werden zur zentralen Ressource, die Sachbearbeitung bekommt Sinn. Satirisch passend (Vergabeverfahren, Wertgrenzen). Pauschal 1 bis 3 Vorgänge je Kauf (`filesPerPurchase`) reicht nicht: Dann kauft man nur noch die teuersten Kanäle. |
| R2 | **Aktenaussonderung zum Jahreswechsel** | Höchstens 20 Vorgänge gehen ins neue Jahr (`BALANCE.filesCarryCap = 20`) | Sonst sammeln sich in der Haushaltssperre Hunderte Vorgänge an und R1 greift am 01.01. nicht. |

Geprüft und verworfen: Kanal-Obergrenzen (`maxUnits = 10`) begrenzen das Wegkaufen nicht genug. Der Verfall der
Hälfte aller Einheiten zum Jahreswechsel (`unitRetention = 0,5`) bremst kaum, weil Nachkaufen billig ist.

### 5.2 Konstanten

| Konstante | alt | neu | Begründung |
|---|---|---|---|
| `ratePerUnit` aller Kanäle | 2 / 12 / 15 / 30 / 90 / 300 / 1.000 / 4.000 | 0,2 / 1,2 / 1,5 / 3 / 9 / 30 / 100 / 400 (×0,1) | B3. Amortisation 250 bis 1.000 s, also etwa ein Jahr statt 25 bis 100 s. Ein Kauf ist dann eine Investition und kein sofortiger Sieg. Gleichwertig wäre: alle Preise, `startBudget`, `clickValue` und R1 ×10 (größere Zahlen, passt zur Satire). |
| `sachbearbeitung.filesPerUnit` | 0,2 | 0,05 | Sonst erzeugen 10 Sachbearbeitungen 1.440 Vorgänge im Jahr und hebeln R1 und die Sondermittel-Kosten aus. Die Basis von 0,1/s bleibt die Hauptquelle in Jahr 1. |
| `startBudget` | 25.000 € | 35.000 € | Mit R1 und ×0,1 schafft Idle im ersten Jahr 57 %, „greedy“ 77 % und aktives Spiel 100 % kurz vor Silvester. Bei 30.000 € schafft „greedy“ schon 90 %. |
| `budgetGrowth` | 1,25 | 2,0 | Kanäle bleiben erhalten, also muss das Budget schneller wachsen als die angesammelte Rate. Bei 1,25 sind idle und greedy ab Jahr 2 schon im Februar bis Mai fertig, und zwar jedes Jahr früher. Bei 1,6 liegt „100 % am“ im April bis August, bei 2,0 rückt es jedes Jahr später, bis aktives Spiel in Jahr 4 bis 5 an eine Wand stößt. Dort sollen später Upgrades und die Beförderung ansetzen (GDD: Rang 1 dauert 1 bis 2 Stunden). |
| `clickValue` | 10 € | 5 € | B7. Klicks bleiben im ersten Jahr spürbar (rund 40 % der Soll-Rate), tragen das Jahr aber nicht allein. Spätere Klick-Upgrades (GDD 4.3) übernehmen das Wachstum. |
| `SPECIAL_FUNDS.budgetShare` | 0,2 | 0,1 | B4. Zusätzlich sinnvoll: den Betrag aus dem Ansatz zu *Jahresbeginn* berechnen (kein Zinseszins) und im UI zeigen, ob er bis Silvester abfließen kann. Der Bot beantragt nur dann. Sonst senken Sondermittel die Quote. |
| `SCANDAL.gainPerSecond` | 0,004 | 0,006 | B6. Sichtbare Verbrennung soll spürbar sein: Mit 0,006 erreicht aktives Spiel in den ersten Jahren 45 bis 60 % (die Hauptstadtpresse ist ein echtes Risiko), Idle bleibt ohne Rügen unter 30 %. Mit 0,01 landet Idle im zweiten Jahr regelmäßig im U-Ausschuss. |

Unverändert lassen: `priceGrowth`, `decemberMultiplier` (×3 getestet: nur +2 bis 3 Prozentpunkte Dezember-Anteil),
Rechnungshof, Effizienz-Unfälle, Fördermittel, Gegenmaßnahmen.

### 5.3 Ergebnis mit allen Vorschlägen (`--preset vorschlag`, Median über 5 Seeds)

| Strategie | Jahr | Ansatz | Quote | 100 % erreicht | 100 % am (Median) | Sperre | Dez. | Skandal | Rügen | U-A. | Rate |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| idle | 2027 | 35.000 € | 56,7 % | 0/5 | – | 0 s | 14,1 % | 20,0 % | 1,0 | 0,0 | 17 €/s |
| idle | 2028 | 16.965 € | 100,0 % | 5/5 | 12.05. (4:21) | 461 s | 0,0 % | 39,9 % | 2,0 | 0,0 | 27 €/s |
| idle | 2029 | 30.537 € | 100,0 % | 5/5 | 25.05. (4:48) | 435 s | 0,0 % | 28,7 % | 1,0 | 0,0 | 40 €/s |
| idle | 2030 | 54.967 € | 100,0 % | 5/5 | 15.07. (6:28) | 335 s | 0,0 % | 26,9 % | 2,0 | 0,0 | 58 €/s |
| idle | 2031 | 98.941 € | 100,0 % | 5/5 | 14.09. (8:26) | 218 s | 0,0 % | 20,0 % | 1,0 | 0,0 | 80 €/s |
| idle | 2032 | 178.094 € | 100,0 % | 4/5 | 23.10. (9:43) | 42 s | 3,0 % | 20,0 % | 1,0 | 0,0 | 125 €/s |
| greedy | 2027 | 35.000 € | 77,4 % | 0/5 | – | 0 s | 24,4 % | 20,0 % | 1,0 | 0,0 | 24 €/s |
| greedy | 2028 | 23.148 € | 100,0 % | 5/5 | 23.04. (3:45) | 497 s | 0,0 % | 20,0 % | 2,0 | 0,0 | 37 €/s |
| greedy | 2029 | 41.666 € | 100,0 % | 5/5 | 27.04. (3:52) | 491 s | 0,0 % | 20,0 % | 1,0 | 0,0 | 53 €/s |
| greedy | 2030 | 75.857 € | 100,0 % | 5/5 | 10.06. (5:19) | 404 s | 0,0 % | 20,0 % | 2,0 | 0,0 | 76 €/s |
| greedy | 2031 | 131.577 € | 100,0 % | 5/5 | 16.08. (7:30) | 274 s | 0,0 % | 20,0 % | 1,0 | 0,0 | 119 €/s |
| greedy | 2032 | 245.777 € | 100,0 % | 4/5 | 20.09. (8:38) | 67 s | 0,0 % | 20,0 % | 1,0 | 0,0 | 165 €/s |
| active | 2027 | 35.000 € | 100,0 % | 4/5 | 21.10. (9:39) | 107 s | 9,1 % | 45,1 % | 0,0 | 0,0 | 19 €/s |
| active | 2028 | 73.150 € | 100,0 % | 5/5 | 19.08. (7:35) | 252 s | 0,0 % | 45,0 % | 0,0 | 0,0 | 52 €/s |
| active | 2029 | 194.725 € | 100,0 % | 4/5 | 14.10. (9:25) | 147 s | 0,0 % | 29,5 % | 0,0 | 0,0 | 109 €/s |
| active | 2030 | 389.450 € | 89,6 % | 1/5 | 11.10. (9:21) | 0 s | 9,4 % | 16,3 % | 0,0 | 0,0 | 141 €/s |
| active | 2031 | 392.701 € | 98,8 % | 2/5 | 02.11. (10:03) | 0 s | 9,3 % | 11,7 % | 0,0 | 0,0 | 210 €/s |
| active | 2032 | 409.121 € | 100,0 % | 4/5 | 08.11. (10:15) | 31 s | 5,3 % | 18,8 % | 0,0 | 0,0 | 273 €/s |

Detail aktiv, Seed 1 (das erste Jahr endet um 11:58, zwei Sekunden vor Silvester):

| Jahr | Ansatz | +Zuweis. | Quote | 100 % am | Sperre | Rest 31.12. | Dez. | Skandal | Rügen | Prüf. | Unfälle | U-A. | Bescheide | Sonderm. | Klicks | Rate | Kanäle |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2027 | 35.000 € | 0 € | 100,0 % | 31.12. (11:58) | 5 s | 0 € | 16,0 % | 45,1 % | 0 | 0 | 2 | 0 | 0/0 | 0 | 2156 | 17 €/s | P22 K7 S3 |
| 2028 | 70.000 € | 32.487 € | 100,0 % | 02.06. (5:02) | 308 s | 0 € | 9,1 % | 59,2 % | 1 | 5 | 2 | 0 | 6/6 | 3 | 1160 | 52 €/s | P29 K14 S10 D5 |
| 2029 | 194.725 € | 0 € | 100,0 % | 07.10. (9:11) | 176 s | 0 € | 0,0 % | 29,5 % | 0 | 3 | 2 | 0 | 0/0 | 0 | 1661 | 90 €/s | P34 K20 S14 D10 F1 |
| 2030 | 389.450 € | 0 € | 92,5 % | – | 0 s | 29.075 € | 10,5 % | 6,7 % | 0 | 1 | 1 | 0 | 3/3 | 0 | 2160 | 141 €/s | P39 K24 S18 D14 F4 |
| 2031 | 324.337 € | 32.434 € | 100,0 % | 29.09. (8:56) | 174 s | 0 € | 1,7 % | 15,6 % | 0 | 2 | 1 | 0 | 2/2 | 0 | 1675 | 210 €/s | P41 K26 S20 D16 F7 G1 |
| 2032 | 713.542 € | 71.354 € | 83,9 % | – | 0 s | 126.391 € | 9,2 % | 6,3 % | 0 | 1 | 3 | 0 | 5/5 | 0 | 2160 | 334 €/s | P43 K28 S23 D19 F9 G4 |
| Strategie | Jahr | Ansatz | Quote | 100 % erreicht | 100 % am (Median) | Sperre | Dez. | Skandal | Rügen | U-A. | Rate |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| active | 2027 | 35.000 € | 100,0 % | 1/1 | 31.12. (11:58) | 5 s | 16,0 % | 45,1 % | 0,0 | 0,0 | 17 €/s |
| active | 2028 | 70.000 € | 100,0 % | 1/1 | 02.06. (5:02) | 308 s | 9,1 % | 59,2 % | 1,0 | 0,0 | 52 €/s |
| active | 2029 | 194.725 € | 100,0 % | 1/1 | 07.10. (9:11) | 176 s | 0,0 % | 29,5 % | 0,0 | 0,0 | 90 €/s |
| active | 2030 | 389.450 € | 92,5 % | 0/1 | – | 0 s | 10,5 % | 6,7 % | 0,0 | 0,0 | 141 €/s |
| active | 2031 | 324.337 € | 100,0 % | 1/1 | 29.09. (8:56) | 174 s | 1,7 % | 15,6 % | 0,0 | 0,0 | 210 €/s |
| active | 2032 | 713.542 € | 83,9 % | 0/1 | – | 0 s | 9,2 % | 6,3 % | 0,0 | 0,0 | 334 €/s |

Detail idle, Seed 1:

| Jahr | Ansatz | +Zuweis. | Quote | 100 % am | Sperre | Rest 31.12. | Dez. | Skandal | Rügen | Prüf. | Unfälle | U-A. | Bescheide | Sonderm. | Klicks | Rate | Kanäle |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2027 | 35.000 € | 0 € | 58,7 % | – | 0 s | 14.468 € | 14,8 % | 20,0 % | 1 | 1 | 1 | 0 | 0/1 | 0 | 0 | 17 €/s | P22 K8 S2 |
| 2028 | 17.555 € | 0 € | 100,0 % | 12.05. (4:21) | 461 s | 0 € | 0,0 % | 50,1 % | 2 | 2 | 2 | 0 | 0/6 | 0 | 0 | 27 €/s | P25 K10 S5 D1 |
| 2029 | 31.599 € | 0 € | 100,0 % | 25.05. (4:48) | 435 s | 0 € | 0,0 % | 26,3 % | 1 | 1 | 1 | 0 | 0/2 | 0 | 0 | 43 €/s | P28 K13 S7 D4 |
| 2030 | 60.038 € | 0 € | 100,0 % | 23.07. (6:43) | 320 s | 0 € | 0,0 % | 20,0 % | 1 | 1 | 1 | 0 | 0/4 | 0 | 0 | 62 €/s | P31 K16 S11 D7 |
| 2031 | 114.072 € | 0 € | 100,0 % | 01.10. (9:00) | 184 s | 0 € | 0,0 % | 0,0 % | 0 | 0 | 1 | 0 | 0/3 | 0 | 0 | 91 €/s | P35 K20 S14 D10 F1 |
| 2032 | 228.144 € | 0 € | 97,3 % | – | 0 s | 6.167 € | 7,6 % | 21,6 % | 2 | 2 | 2 | 0 | 0/5 | 0 | 0 | 140 €/s | P38 K23 S18 D14 F4 |
| Strategie | Jahr | Ansatz | Quote | 100 % erreicht | 100 % am (Median) | Sperre | Dez. | Skandal | Rügen | U-A. | Rate |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| idle | 2027 | 35.000 € | 58,7 % | 0/1 | – | 0 s | 14,8 % | 20,0 % | 1,0 | 0,0 | 17 €/s |
| idle | 2028 | 17.555 € | 100,0 % | 1/1 | 12.05. (4:21) | 461 s | 0,0 % | 50,1 % | 2,0 | 0,0 | 27 €/s |
| idle | 2029 | 31.599 € | 100,0 % | 1/1 | 25.05. (4:48) | 435 s | 0,0 % | 26,3 % | 1,0 | 0,0 | 43 €/s |
| idle | 2030 | 60.038 € | 100,0 % | 1/1 | 23.07. (6:43) | 320 s | 0,0 % | 20,0 % | 1,0 | 0,0 | 62 €/s |
| idle | 2031 | 114.072 € | 100,0 % | 1/1 | 01.10. (9:00) | 184 s | 0,0 % | 0,0 % | 0,0 | 0,0 | 91 €/s |
| idle | 2032 | 228.144 € | 97,3 % | 0/1 | – | 0 s | 7,6 % | 21,6 % | 2,0 | 0,0 | 140 €/s |

### 5.4 Abgleich mit den Zielen

| Ziel | jetzt | mit Vorschlag |
|---|---|---|
| ~100 % in Jahr 1–2 nur mit aktivem Spiel | ✗ alle 100 % am 01.01. | Jahr 1 ✓ (aktiv 100 % in 4 von 5 Seeds, Median 21.10.; idle 57 %, greedy 77 %). Jahr 2 nur teilweise ✓: Idle und „greedy“ schaffen 100 % wieder, weil ihr Ansatz nach Jahr 1 halbiert wurde (Gummiband-Effekt, siehe 6). |
| Idle bleibt in frühen Jahren zurück | ✗ | ✓ in Jahr 1, danach durch die Kürzung deutlich kleinerer Ansatz (Jahr 6: 178.000 € statt 409.000 € aktiv) |
| 10–15 Minuten echtes Spiel pro Jahr | ✗ (Spannung nach Sekunden vorbei) | ✓ für aktiv in Jahr 1 und 3 (100 % im Oktober bis Dezember), Jahr 2 schon im Juni bis August |
| Dezemberfieber zählt | ✗ 0 % | 9 bis 16 % des Abflusses im Dezember bei aktiv, 14 bis 24 % bei idle und greedy in Jahr 1 |

## 6. Offene Probleme und nächste Schritte

1. **Gummiband nach einem schwachen Jahr.** Wer < 100 % schafft, bekommt `Ansatz × Quote × 0,9`. Die Kanäle bleiben
   aber, also ist das Folgejahr bis Mai erledigt (Sperre 400 bis 500 s). Eine mildere Kürzung (`budgetCutFactor` 1,0
   bis 1,2) verkürzt die Sperre nur auf 375 bis 405 s. Besser: Erlasse aus dem Ministerium (GDD 5) und Upgrades als
   Ausgaben, die man in der Sperre gezielt freischaltet, oder Sondermittel schon früher verfügbar machen
   (`availableBelowShare`).
2. **Haushaltssperre bleibt in Jahr 2–3 lang** (aktiv 150 bis 300 s). Auch hier helfen Upgrades als Geldsenke.
3. **Wand ab Jahr 4.** Mit `budgetGrowth = 2` fällt auch aktives Spiel ab Jahr 4 auf 90 bis 99 % (Median), einzelne Seeds auf 81 %. Das ist gewollt, wenn
   Upgrades (M7) und die Beförderung (M8) danach kommen. Bis dahin ist `budgetGrowth = 1,6` die sanftere Wahl (Wand erst in Jahr 5, dafür längere Sperren bei idle).
4. **Skandal und U-Ausschuss** greifen erst mit gebremsten Käufen. Nach Umsetzung von R1 neu messen. Der aktive
   Bot meidet den U-Ausschuss bewusst. Ein „rücksichtsloser“ Bot wäre die nächste sinnvolle Strategie.
5. **Bot-Grenzen:** kein Offline-Spiel (M5), keine Lesepausen; Upgrades erst seit Abschnitt 8 (nur greedy und active). Die aktive Strategie klickt ein ganzes
   Jahr mit 3/s und ist damit eher zu stark.

Reihenfolge der Umsetzung: R0 sofort (Bug), dann R1 + R2 + Raten ×0,1 gemeinsam (einzeln getestet ergeben sie
kein stimmiges Spiel), danach die übrigen Konstanten. Nach jedem Schritt `npm run sim -- --seeds 5 --summary`.

## 7. Übernommen (07.12.2026)

Entscheidung: **Vergabevermerk**, Bot-Werte übernehmen, Kürzung **abgefedert**. Umgesetzt im Spielkern:

- R0: Quote mit Toleranz (Rest unter 1 € gilt als 100 %), `quota()` in `src/core/economy.ts`.
- R1: Vergabevermerk `BALANCE.eurosPerFile = 250`, `purchaseFiles()`, Kauf liefert sonst `'not-enough-files'`.
- R2: Aktenaussonderung `BALANCE.filesCarryCap = 20` in `startNextYear()`.
- Alle Konstanten aus 5.2 (Raten ×0,1, Sachbearbeitung 0,05 Vorgänge/s, Startbudget 35.000 €, Wachstum ×2,
  Klick 5 €, Sondermittel 10 %, Skandal 0,006/s).
- **Abweichend vom Vorschlag:** Kürzung bei Haushaltsrest ist jetzt `max(Abfluss, Ansatz × 0,5)` statt
  `Ansatz × Quote × 0,9`. Damit ruiniert ein schwaches erstes Jahr die Folgejahre weniger
  (Idle 2028: 18.850 € statt 16.965 €).

Die Presets `bugfix` und `vorschlag` gibt es nicht mehr, weil ihr Inhalt jetzt der Normalzustand ist. Für Vergleiche
gibt es `--preset alt` (alte Konstanten, aber mit Vergabevermerk, also nur näherungsweise).

Ergebnis `npm run sim -- --seeds 5` (Median):

| Strategie | Jahr 1 | Jahr 2 | Jahr 3 | Jahr 4 | Jahr 5 | Jahr 6 |
|---|---|---|---|---|---|---|
| idle | 56,7 % | 100 % am 09.06. | 100 % am 10.06. | 100 % am 21.07. | 100 % am 21.09. | 100 % am 02.11. |
| greedy | 77,4 % | 100 % am 02.05. | 100 % am 18.05. | 100 % am 18.06. | 100 % am 04.09. | 100 % am 14.10. |
| active | 100 % am 21.10. | 100 % am 19.08. | 100 % am 14.10. | 89,6 % | 98,9 % | 98,6 % |

Weiterhin offen (siehe 6): Nach einem schwachen Jahr ist idle und greedy das gekürzte Budget im Frühsommer los und
sitzt monatelang in der Haushaltssperre. Kandidaten: Kanäle verlieren zum Jahreswechsel einen Teil ihrer Wirkung
(„Abschreibung“), oder die Kürzung greift auch auf die Kanäle („Stellenabbau“), oder Upgrades und Beförderung
setzen genau hier an.

## 8. Anträge & Upgrades (07.12.2026)

18 Upgrades für Rang 1 als „Anträge“ (Liste in GDD 4.4, Daten in `src/content/upgrades.ts`). Ein Antrag kostet € (zählt
als Mittelabfluss) und Vorgänge und wirkt danach dauerhaft. Wirkungen: Kanalrate ×, Klickwert ×, Vorgänge/s ×,
Skandal-Anstieg ×, Kanalpreise −10 %, Vergabevermerk −40 %, Dezemberfieber ×3, Dienstschluss +8 h.

**Bot:** `greedy` und `active` haben jetzt `upgrades: true` und bewilligen bei jeder Kaufentscheidung, vor den Kanälen,
alle bezahlbaren Anträge, die billigsten zuerst. Sie lassen nur aus, was ihnen nichts nützt: Klick-Anträge ohne Klicks
(greedy), Vertrauensarbeitszeit (die Simulation kennt keinen Dienstschluss). Der aktive Bot behält seine Vorgänge-Reserve
für den Rechnungshof. `idle` stellt keine Anträge (schaut nur alle 30 s vorbei und kauft das Billigste). Neue Spalte
„Anträge“ = bis Jahresende bewilligte Upgrades; „Rate“ enthält jetzt die Upgrade-Faktoren.

**Kosten in Vorgängen:** Ein erster Entwurf mit fast reinen €-Kosten war viel zu stark: greedy kaufte im ersten Jahr
Anträge statt Kanäle und war am 19.02. bei 100 %, active hatte in Jahr 5 schon 3,1 Mio. € Ansatz. Jetzt kosten kleine
Anträge etwa so viele Vorgänge wie der Vergabevermerk (250 € je Vorgang), große deutlich weniger (Stabsstelle 750 €,
Catering 1.000 € je Vorgang). So sind die Anträge im ersten Jahr kein billiger Ersatz für Kanäle, ab Jahr 4 aber eine
Geldsenke, die nicht am Vergabevermerk scheitert.

Ergebnis `npm run sim -- --seeds 5` (Median, in Klammern: Seeds mit 100 %):

| Strategie | Jahr 1 | Jahr 2 | Jahr 3 | Jahr 4 | Jahr 5 | Jahr 6 |
|---|---|---|---|---|---|---|
| greedy vorher | 77,4 % | 100 % am 02.05. | 100 % am 18.05. | 100 % am 18.06. | 100 % am 04.09. | 100 % am 14.10. |
| greedy mit Anträgen | 74,4 % | 100 % am 28.04. | 100 % am 27.03. | 100 % am 19.04. | 100 % am 12.06. | 100 % am 22.05. |
| active vorher | 100 % (4/5) | 100 % (5/5) | 100 % (4/5) | 89,6 % (1/5) | 98,9 % (2/5) | 98,6 % (2/5) |
| active mit Anträgen | 100 % (4/5) | 100 % (5/5) | 100 % (5/5) | 100 % (4/5) | 100 % (3/5) | 100 % (5/5) |

`idle` ist unverändert (keine Anträge).

Aktiv, Jahre 4–6 je Seed (Quote, vorher → mit Anträgen):

| Seed | Jahr 4 | Jahr 5 | Jahr 6 |
|---|---|---|---|
| 1 | 92,5 % → 100 % | 100 % → 75,5 % | 77,5 % → 100 % |
| 2 | 89,6 % → 100 % | 98,9 % → 100 % | 100 % → 100 % |
| 3 | 100 % → 91,4 % | 94,5 % → 100 % | 98,6 % → 100 % |
| 4 | 77,4 % → 97,5 % | 100 % → 100 % | 80,5 % → 100 % |
| 5 | 80,0 % → 100 % | 80,4 % → 60,7 % | 100 % → 100 % |

Ansatz des aktiven Bots (Median): Jahr 4 389.450 € → 496.036 €, Jahr 5 436.334 € → 992.072 €,
Jahr 6 535.006 € → 1,35 Mio. €. Grundrate am Ende von Jahr 6: 275 €/s → 846 €/s, 14 Anträge bewilligt.

**Befund:**

- **Ziel erreicht:** Der aktive Bot hält in Jahr 4–6 im Median 100 %. Jahre unter 100 % in Jahr 4–6: vorher 10 von 15,
  jetzt 4 von 15. Die Anträge helfen über drei Wege: Vorgänge ×3 (Durchschlag + dreifache Form) und Vergabevermerk −40 %
  lösen den Engpass bei den Vorgängen, die Rate-Anträge (×1,25, ×1,5, Kanal ×2) heben die Verbrennung, und die teuren
  Anträge (100.000 bis 250.000 €) sind selbst Abfluss.
- **Die Wand verschiebt sich, statt zu verschwinden.** Wer 100 % schafft, bekommt den doppelten Ansatz. Ab etwa
  1 Mio. € reicht es auch mit allen Anträgen nicht mehr (Seed 5, Jahr 5: 60,7 % bei 992.072 €). Das ist der Punkt, an dem
  in M8 die Beförderung ansetzen soll. Danach erholt sich der Bot (die Kürzung ist auf −50 % begrenzt).
- **greedy wird schneller, aber nicht reicher.** Er bewilligt im ersten Jahr den „Durchschlag“ (10 Vorgänge) und schafft
  dadurch 74,4 % statt 77,4 %. Danach erreicht er 100 % früher (Jahr 4 am 19.04. statt 18.06.), sitzt aber länger in
  der Haushaltssperre (Jahr 3: 550 s statt 449 s). Das verschärft Problem 6.1/6.2 für passive Spielweisen. Kandidaten:
  ein teurer Antrag, der in der Sperre den Ansatz erhöht („Nachtragshaushalt“), oder Anträge, deren Preis mit dem
  Ansatz wächst.
- **Skandal:** Der aktive Bot hat in Jahr 4–6 weniger Skandal (Spitze 13 % statt 16 % in Jahr 4), weil „Sonstiges“
  (−30 %) früh kommt und die Klicks gegenüber dem großen Ansatz kaum noch zählen.
- **Laufzeit der Simulation:** `npm run sim -- --seeds 5` dauert jetzt etwa 5 s statt 1 s (die Modifikatoren werden in
  jedem Tick über alle Anträge berechnet). Für ein Werkzeug ist das noch in Ordnung.

## 9. Zweite Runde: Bedarfsanmeldung (07.12.2026)

**Ausgangslage** (`npm run sim -- --seeds 7`, Median): Das Spiel war zu leicht, und wer passiv spielt, saß monatelang in
der Haushaltssperre. idle und greedy waren ab Jahr 2 schon zwischen März und August bei 100 % und saßen danach 250 bis
560 s mit leerer Kasse herum. active schaffte Jahr 1 schon am 19.09.

**Befund:** Etwa 55 bis 65 % des Abflusses sind Käufe (Kanäle und Anträge), nicht die laufende Verbrennung der Kanäle.
Zu Jahresbeginn ist die Kasse voll, und die Bots kaufen sofort alles, was der Vergabevermerk zulässt. Der neue Ansatz
(`Abfluss × 2`) hinkt der Grundrate hinterher, vor allem nach einem verfehlten ersten Jahr (Kürzung, dann ein viel zu
leichtes zweites Jahr).

**Neue Regel „Bedarfsanmeldung“:** Der neue Ansatz beträgt mindestens `Grundrate × 720 s × capacityBudgetFactor`. Das
gilt nach jedem Jahresabschluss, auch nach einem Haushaltsrest. Die Grundrate (`capacityRate()` in
`src/core/economy.ts`) enthält Upgrades und Orden, aber kein Dezemberfieber, keinen Skandal, keinen Rausch und keine
Unfälle. Rügen kürzen danach wie bisher um je 5 %.

**Konstanten:**

| Konstante | vorher | jetzt | Wirkung |
|---|---|---|---|
| `capacityBudgetFactor` | – | 2,5 | Ansatz wächst mit der Behörde. Bei 1,3 bis 1,8 griff die Regel kaum, weil Käufe den Großteil des Abflusses ausmachen. |
| `eurosPerFile` | 250 | 150 | Der Vergabevermerk bremst das Kaufen zu Jahresbeginn und verteilt die Käufe übers Jahr. |
| `startBudget` | 35.000 | 40.000 | Damit active Jahr 1 im November statt im September schafft. |

**Ergebnis** (`npm run sim -- --seeds 7`, Median; in Klammern: „100 % am“ und Sekunden Haushaltssperre):

| Strategie | Jahr 1 | Jahr 2 | Jahr 3 | Jahr 4 | Jahr 5 | Jahr 6 |
|---|---|---|---|---|---|---|
| idle vorher | 57 % | 09.06. (406 s) | 04.06. (416 s) | 13.05. (458 s) | 24.06. (376 s) | 08.09. (230 s) |
| idle jetzt | 28 % | 04.11. (117 s) | 29.09. (187 s) | 09.11. (108 s) | 18.12. (28 s) | 84 % (1/7) |
| greedy vorher | 75 % | 23.04. (500 s) | 21.03. (564 s) | 21.04. (503 s) | 11.06. (403 s) | 23.07. (320 s) |
| greedy jetzt | 29 % | 03.08. (299 s) | 18.05. (450 s) | 11.08. (283 s) | 18.09. (209 s) | 22.10. (142 s) |
| active vorher | 19.09. (174 s) | 13.06. (253 s) | 03.09. (152 s) | 17.10. (138 s) | 20.10. (62 s) | 10.10. (101 s) |
| active jetzt | 23.11. (55 s), 5/7 | 22.07. (180 s) | 20.08. (176 s), 6/7 | 22.09. (121 s), 6/7 | 08.12. (7 s), 4/7 | 16.09. (112 s), 6/7 |

**Bewertung:**

- **Ziel erreicht für idle und active:** Die Sperre bei idle sinkt von etwa 400 s auf 30 bis 190 s. Ab Jahr 6 kommt
  idle an die Wand, genau dort, wo die Beförderung (M8) ansetzen soll. active schafft Jahr 1 im November und hält danach
  100 %, ohne dass es leicht wird (4 bis 6 von 7 Seeds).
- **Jahr 1 ohne Klicks ist hart:** idle und greedy klicken nie und schaffen nur 28 bis 29 %. Echte Spieler:innen klicken,
  und die Kürzung ist abgefedert. Die Einarbeitungs-Mappe weist früh auf den Verbrennen-Stempel hin.
- **Offen: greedy in Jahr 2 bis 4.** Der Bot kauft zu Jahresbeginn mit voller Kasse und frischen Anträgen alles auf,
  wodurch die Grundrate im Jahr um das Zwei- bis Dreifache wächst. Die Bedarfsanmeldung schaut nur auf das Vorjahr.
  Ansätze für später: Mittelfreigabe in Quartalstranchen (Kasse wird quartalsweise gefüllt) oder Sondermittel, die
  sich an der Grundrate statt am Ansatz bemessen.

## 10. Beförderung und Rang 2 (07.12.2026)

Die Bots nehmen die Beförderung bei „herausragend“ an. Danach stecken sie alle Seilschaften in die billigsten
verfügbaren Netzwerk-Knoten. Sachgebiete kaufen sie vor den Kanälen, sobald sie in die Kasse passen: greedy und active
mit der Zuständigkeit der Kategorie mit der höchsten Kanal-Grundrate, idle ohne. Unbesetzte Stellen besetzen sie
sofort wieder. Neue Spalten in der Jahrestabelle: Rang (↑ = Beförderung zum Jahresende), Beurteilung,
besetzte OEs.

`npm run sim -- --seeds 5 --years 14` (Median):

| Strategie | Beförderung nach | Rang 2, Jahr 1–3 | Rang 2 danach |
|---|---|---|---|
| active | 5 Jahren (≈ 1 h) | 100 % am 08.07., 25.09., 10.11. | Wand ab Jahr 4 (96 %, 99 %, 100 %, 68 %) |
| greedy | 8 Jahren | 100 % am 16.08., 26.06., 06.08. | ab Jahr 5 unter 100 % |
| idle | 10 Jahren | 97 %, 77 %, 100 % | schwankt um 95 % |

- Startansatz Rang 2: Mit 250.000 € waren die ersten Jahre zu leicht (Sperre 250 bis 500 s). Mit 750.000 € liegt er
  etwas über dem letzten Rang-1-Ansatz des aktiven Bots.
- Schwellen Rang 2 (15 Mio. € / 60 Mio. €): active erreicht „übertrifft“ im 4. Jahr, „herausragend“ im 6. bis 7. Jahr.
  Bis Rang 3 spielbar ist, ist das nur Anzeige.

## 11. Lobby (07.12.2026)

Konstanten in `src/content/lobby.ts` (`LOBBY`), Bot-Regel in `scripts/sim/bot.ts` (`BOT_LOBBY`). Angebote gibt es ab
dem zweiten Haushaltsjahr, im Schnitt alle 90 s, mit 60 s Pause danach. Ein Angebot liegt 40 s am Empfang. Das Meter
sinkt um 0,02 %/s, also um etwa 14 % je Jahr. Bei 100 % kommt die Lobbyaffäre: Skandal +50 %, alle Boni weg, Meter auf
25 %, und der größte begünstigte Kanal (Bestand × Grundrate) ist ein Jahr gesperrt.

Bot-Regel: idle ignoriert Angebote. greedy und active nehmen an, solange das Meter danach unter 60 % bleibt
(`BOT_LOBBY.limit`). Sonst schickt active ein Absage-Schreiben und zahlt ab 45 % (`BOT_LOBBY.alarm`) erst den
Registereintrag, dann die Schulung. Neue Spalte „Lobby“ = angenommene Angebote (Median) / Lobbyaffären (Summe).

`npm run sim -- --seeds 5 --years 14 --summary` (Median, vorher → nachher):

| Strategie | Angebote je Jahr | Affären | Beförderung | Ansatz im Jahr vor der Beförderung | Rang 2 |
|---|---|---|---|---|---|
| idle | 0 | 0 | unverändert nach 2036 | unverändert | unverändert |
| greedy | 1 bis 4 | 0 | nach 2033 statt 2034 | 540.360 € → 720.530 € (2033) | 2040: 18,2 → 20,7 Mio. €, Quote 84 → 82 % |
| active | 3 bis 5 | 0 | gleich, nach 2031 | 560.276 € → 594.166 € (2031) | 2034: 4,4 → 9,4 Mio. €; Wand ab 2036 wie vorher |

- **Erste Fassung war zu stark:** Angebote schon in Jahr 1 und Papier ×1,5 hoben greedy in Jahr 1 von 29 auf 48 %.
  Deshalb starten Angebote erst ab Jahr 2, Papier bringt nur ×1,25, und das Meter sinkt langsamer (0,02 %/s,
  rund 14 % je Jahr). Damit kann man nicht dauerhaft alles mitnehmen.
- **Rücksichtslos lohnt sich nicht:** Mit `--set BOT_LOBBY.limit=2` nimmt greedy jedes Angebot an. Das ergibt etwa
  30 Affären über 5 Seeds, Skandal-Spitzen von 50 bis 68 % und mehr Rügen. Am Ende steht kaum mehr als vorsichtiges
  Spiel (2040: 24 Mio. € bei 69 % Quote gegen 20,7 Mio. € bei 82 %). active ohne Gegenmaßnahmen
  (`--set BOT_LOBBY.limit=2 --set BOT_LOBBY.alarm=2`) kommt auf etwa 31 Affären bei ähnlichem Ergebnis.
- **Fazit:** Die Lobby ist ein spürbarer, aber kein dominanter Vorteil. Wer sie ignoriert (idle), verliert nichts. Wer
  maßvoll annimmt, wird etwas früher befördert. Wer alles annimmt, tauscht den Vorteil gegen Skandal und Sperren.
- **Offen:** Die Sperre trifft Spieler:innen mit großem Überschuss kaum, weil andere Kanäle den Abfluss tragen. Lobby-
  Boni zählen in die Kanal-Grundrate und damit in die Bedarfsanmeldung (Ansatz des Folgejahres).

## 12. Haushaltsereignisse und Wahljahre (07.12.2026)

Neu (GDD 2.3): Alle vier Jahre wird eine erfundene Partei gewählt, die für eine Wahlperiode Vor- und Nachteile bringt.
Dazu kommen Haushaltsrundschreiben (vorläufige Haushaltsführung, Nachtragshaushalt, Schuldenbremse, Jubiläum) und die
Haushaltssperre bei hohem Skandal. Alle Werte stehen in `src/content/politics.ts`. Der Zufall kommt aus einem eigenen
Strom (`state.politics.rng`). Deshalb lässt das Preset `ohne-politik` die Simulation exakt wie vorher laufen und taugt
als Vergleich.

Verhalten der Bots: Alle überspringen gesperrte Kanäle (Haushaltssperre, vorläufige Haushaltsführung). Nur active ruft
den Nachtragshaushalt ab, und zwar nur, wenn er den zusätzlichen Betrag bis Silvester verbrennen kann. Ab Oktober kauft
active außerdem Festschrift und Festakt, wenn Geld übrig bleibt und der Skandal unter der Alarmschwelle bleibt. Die
Jahrestabelle hat eine neue Spalte „Politik“ (z. B. `PSM+UdT NH SB`).

Vergleich mit `npm run sim -- --seeds 5 --years 14` (ohne: `--preset ohne-politik`). Quote, Sperre und Skandal sind
Mittelwerte über alle 70 Jahre je Strategie, der Ansatz in Jahr 14 ist der Median:

| Strategie | | Quote Ø | 100 %-Jahre | Beförderung nach (Seeds 1–5) | Quote Rang 2 | Sperre Ø | Skandal Ø | Rügen | U-A. | Ansatz Jahr 14 |
|---|---|---|---|---|---|---|---|---|---|---|
| idle | ohne | 87,4 % | 27/70 | 10, 10, 10, 10, 10 | 89,3 % | 70 s | 32,8 % | 131 | 1 | 0,82 Mio. € |
| idle | mit | 86,6 % | 27/70 | 11, 10, 10, 10, 11 | 84,4 % | 63 s | 39,3 % | 122 | 2 | 1,05 Mio. € |
| greedy | ohne | 92,4 % | 53/70 | 8, 8, 8, 7, 7 | 94,3 % | 206 s | 29,4 % | 124 | 1 | 18,2 Mio. € |
| greedy | mit | 93,0 % | 57/70 | 8, 8, 8, 7, 8 | 95,6 % | 232 s | 29,8 % | 111 | 1 | 14,3 Mio. € |
| active | ohne | 90,7 % | 42/70 | 6, 5, 5, 6, 5 | 88,7 % | 78 s | 30,2 % | 2 | 0 | 59,1 Mio. € |
| active | mit | 91,7 % | 44/70 | 6, 5, 5, 6, 5 | 90,2 % | 82 s | 32,6 % | 2 | 0 | 41,7 Mio. € |

In den 210 Bot-Jahren kamen vor: 22 × vorläufige Haushaltsführung, 21 × Nachtragshaushalt, 15 × Schuldenbremse,
15 × Jubiläum (2033), 11 × Haushaltssperre. In 22 von 150 Jahren mit gewählter Hausleitung regierte eine Große
Koalition.

- **Interessant, nicht strafend:** Quote und 100 %-Jahre bleiben gleich oder steigen leicht. Die Beförderung kommt
  gleich schnell, nur idle braucht in zwei Seeds ein Jahr länger. Mehr U-Ausschüsse gibt es nicht. Der Skandal steigt
  im Mittel um 0,4 bis 6,5 Punkte, vor allem durch den Wahlkampf (×2 ab Juli) und die Berateraffäre der PSM.
- **Ansatz in Jahr 14:** Bei greedy und active liegt er niedriger, weil Schuldenbremse und Liga für Haushaltsdisziplin
  den Ansatz um 20 % kürzen und die Bedarfsanmeldung diese Kürzung ins Folgejahr trägt. Die späten Rang-2-Jahre liegen
  ohnehin an der Wand (Abschnitt 10), dort streuen die Werte stark.
- **Wahl abgestimmt:** Mit Gewichten 15 bis 17, Streuung ±80 % und Koalitionsschwelle 22 % gewinnt die PSM in etwa 21 %
  der Wahlen, die anderen in 9 bis 15 %, Große Koalition in etwa 17 % (Monte Carlo, Skandal 0). Bei 80 % Skandal gewinnt
  die Bewegung Neue Ehrlichkeit etwa 35 % der Wahlen. Der erste Entwurf mit höherer Schwelle ergab 80 bis 90 % Große
  Koalition.
- **Nachtragshaushalt abrufbar statt automatisch:** Zuerst kam er im Juli automatisch. An der Wand senkte er die Quote,
  weil das zusätzliche Geld nicht mehr abfloss. Jetzt entscheiden Spielende selbst, ob sie ihn ab Juli abrufen.
- **Schuldenbremse selten:** 8 % je Jahr (unter LHD 16 %), frühestens im 3. Haushaltsjahr, nie zweimal in Folge, nicht
  zusammen mit Nachtrag oder Jubiläum. Die Belohnung ist gedeckelt: je 10 % Rest eine Seilschaft, höchstens zwei.

## 13. Projekte: IT und Bau (07.12.2026)

Projekte (GDD 4.3, 4.3a) sind ein zweiter Abfluss neben den Kanälen. Eine Beauftragung kostet einmalig € und
Vorgänge. Danach läuft eine Projektrate, bis das IT-Projekt live geht oder der Bau eingeweiht wird. Ein IT-Projekt
hinterlässt ein Altsystem mit einer dauerhaften Wartungsrate. Alle Zahlen stehen in `src/content/projects.ts`
(`PROJECTS`, `VENDORS`, `DELAYS`, `PROJECT_BALANCE`, `IT_INCIDENTS`).

Bots (`scripts/sim/projectBot.ts`, eine Zeile in `botTick`):

- **idle** beauftragt das billigste Projekt, wenn es höchstens ein Viertel der freien Kasse kostet. Danach kümmert er
  sich um nichts. Den Zuschlag erteilt die Vergabestelle nach Aktenlage (Behördly). Vorfälle beheben sich nach 180 s
  von selbst.
- **greedy** beauftragt bis zur halben Kasse und wählt das Lizenzhaus (höchste Rate). Kurz vor dem Go-Live reicht er
  einen Change Request ein. Vorfälle behebt er bei jeder Entscheidung.
- **active** wie greedy, wählt aber Agile (Change Requests halb so teuer). Er reicht weder Change Requests noch
  Planänderungen ein, sobald der Skandal 45 % erreicht. Bauprojekte verzögert er ab 80 % Fortschritt mit einer
  Planänderung. Vorfälle behebt er sofort, mit € vor Vorgängen.

`npm run sim -- --seeds 5 --years 14 --summary` (Median), vorher (ohne Projekte) → nachher:

| Strategie | Jahr 1 | Beförderung nach | Rang 2, Jahr 1–3 (Ansatz) | Rang 2, Jahr 5 |
|---|---|---|---|---|
| active | 100 % am 04.12. → 04.12. | 5 → 5 Jahren | 0,75 / 1,81 / 4,39 Mio. € → 0,75 / 1,81 / 5,31 Mio. € | 19,97 → 18,83 Mio. € |
| greedy | 29,3 % → 29,3 % | 8 → 7 Jahren | 0,75 / 1,50 / 2,56 Mio. € → 0,75 / 1,27 / 2,29 Mio. € | 13,25 → 9,32 Mio. € |
| idle | 28,4 % → 28,4 % | 10 → 10 Jahren | 0,75 / 0,65 / 0,70 Mio. € → 0,75 / 0,71 / 0,78 Mio. € | – |

Anteil der Projekte am Jahresabfluss: Beauftragung, Projektrate und Altsysteme zusammen. Dazu der Anteil der
Altsysteme an der Rate am Jahresende. Median über 5 Seeds:

| Strategie | Rang 1 (Jahr 3–6) | Rang 2 (Jahr 1–3) | Rang 2 (ab Jahr 4) | Altsysteme an der Rate |
|---|---|---|---|---|
| active | 1 bis 4 % | 2 bis 10 % | 9 bis 23 % | unter 1 % (fast alles bleibt im Pilotbetrieb) |
| greedy | 11 bis 17 % | 16 bis 17 % | 24 bis 44 % | 1 bis 5 % |
| idle | 8 bis 14 % | 14 bis 17 % | 24 bis 29 % | 2 bis 6 % |

- **Jahr 1 unverändert:** Projekte gibt es ab Rang 1, aber das billigste kostet 2.500 € und 20 Vorgänge. Das lohnt
  sich für die Bots erst ab Jahr 3. Echte Spieler:innen können früher beauftragen. Die Kosten zählen aber als
  Abfluss, also verschiebt das nichts.
- **Beförderung:** active bleibt bei 5 Jahren und greedy wird ein Jahr schneller. Projekte erhöhen die Bedarfsanmeldung
  (`capacityRate` zählt die Projektraten mit), aber sie laufen aus. Der Effekt bleibt kleiner als ein weiterer Kanal.
- **Ewiger Pilot:** active hält im 14. Jahr 7 bis 8 Projekte gleichzeitig im Pilotbetrieb, mit rund 150 Change
  Requests insgesamt. Es bremst nur die wachsenden Vorgangskosten (15 × 1,3ⁿ). Das ist gewollt: Ein Change Request
  kostet Vorgänge, die sonst in Genehmigungen und Abwehr gingen, und je 3 % Skandal.
- **Behördly:** Beim Zuschlag nach Aktenlage geht etwa die Hälfte der idle-Projekte in die Insolvenz (1/360 je
  Sekunde in Entwicklung und Pilot). Verwaiste Altsysteme kosten das 1,5-Fache an Wartung und machen doppelt so oft
  Ärger. Für idle ist das ein spürbarer, aber gutmütiger Sockel.
- **IT-Vorfälle** würfeln nur, wenn es IT-Projekte oder Altsysteme gibt. Ohne Projekte bleiben Zufallsfolge und
  Sim-Ergebnisse identisch zum Stand vor M9.
- **Altsysteme:** Als Sockel bleiben sie bescheiden (2 bis 6 % der Rate bei idle und greedy). Das Projekt läuft mit
  der vollen Rate, das Altsystem mit 15 % davon (Lizenzhaus 45 %, Großrechner 7,5 %).

## 14. Beratung (07.12.2026)

Beraterverträge (GDD 14, „Beratungsfirmen und Berater:innen“) sind ein dritter Abfluss neben Kanälen und Projekten.
Zahlen in `src/content/consulting.ts` (`CONSULTING`, `CONSULTING_FIRMS`), Bot in `scripts/sim/consultingBot.ts`
(`BOT_CONSULTING`, eine Zeile in `botTick`). Neue Spalte „Berater“ = Anteil von Honoraren, Tagessätzen und
Schlussrechnungen am Jahresabfluss (Median) / Berateraffären (Summe über Seeds). Neue Option `--start-rank N`
startet direkt im Rang N mit dessen Startansatz (ohne Kanäle, nur zum Testen der Rang-3-Inhalte).

| Haus | ab Rang | Honorar | Tagessatz | Laufzeit | je Verlängerung | Diensthandy (Auftrag / je s / Verlängerung) | klebt |
|---|---|---|---|---|---|---|---|
| Dr. Folie & Partner | 2 | 150.000 € | 250 €/s | 120 s | +30 % | 4 % / 0,02 % / 3 % | 10 % |
| McKonsult & Partner | 3 | 25 Mio. € | 40.000 €/s | 180 s | +40 % | 10 % / 0,06 % / 5 % | 30 % |
| Synergon Strategy Group | 3 | 15 Mio. € | 22.000 €/s | 150 s | +25 % | 6 % / 0,04 % / 4 % | 15 % |
| Kosten-Kreativ KG | 3 | 6 Mio. € | 15.000 €/s | 120 s | +50 % | 8 % / 0,07 % / 6 % | 25 % |
| Prüf & Plausibel | 3 | 20 Mio. € | 20.000 €/s | 150 s | +20 % | 2 % / 0,01 % / 2 % | 5 % |

**Komet (Easter Egg, 08.12.2026):** das seltene Haus aus GDD 14 („Easter Eggs“), ab Rang 2, nur in etwa jedem
vierten Quartal im Portal: 120.000 €, 300 €/s, 150 s, kein Folgeauftrag, keine SMS. Die Bots beauftragen Komet
bewusst nicht; `npm run sim -- --seeds 3 --years 14 --summary` ist vor und nach dem Einbau zeichengleich.

Der Speicher klingt um 0,08 %/s ab (rund 58 % je Jahr). Ein einzelner frischer Vertrag schickt also weniger SMS, als
abklingen; gefährlich werden Verlängerungen (+35 % SMS je Generation), mehrere Häuser gleichzeitig und freihändige
Vergabe (+8 % sofort, ×1,5 SMS). Die Affäre setzt den Skandal auf 100 % (U-Ausschuss), beendet alle Verträge, sperrt
die Vergabe 240 s und lässt das neue Handy bei 20 % beginnen.

Bot-Regeln: **idle** beauftragt das billigste Haus per Ausschreibung (Honorar höchstens ein Fünftel der freien Kasse),
kündigt nie und kennt keine Gegenmaßnahmen. **greedy** beauftragt das Haus mit dem besten Tagessatz je Honorar, solange
der Speicher danach unter 65 % bleibt, und kündigt ab 80 % den Vertrag mit den meisten SMS. **active** dasselbe mit
45 % / 55 % und setzt ab 70 % den nachträglichen Vergabevermerk, sonst den Handy-Reset ein.

`npm run sim -- --seeds 5 --years 14 --summary` (Median), ohne Beratung (`--set CONSULTING.minRank=9`) → mit:

| Strategie | Rang 1 | Rang 2, Jahr 2–4 (Ansatz) | Rang 2, letztes Jahr | Berater-Anteil | Affären |
|---|---|---|---|---|---|
| idle | identisch | identisch | identisch | 0 % (Folie erst nach 2040) | 0 |
| greedy | identisch | 1,35 / 4,16 / 8,56 → 1,35 / 5,67 / 10,23 Mio. € | 19,45 → 20,77 Mio. € | 11 bis 12 %, später 3 % | 2 |
| active | identisch | 1,99 / 4,83 / 10,62 → 1,99 / 5,84 / 12,86 Mio. € | 85,48 → 97,45 Mio. € | 5 bis 9 %, später 1 bis 3 % | 0 |

`npm run sim -- --seeds 5 --years 6 --summary --start-rank 3`, ohne → mit Beratung:

| Strategie | Ansatz Jahr 2–6 | Berater-Anteil | Affären |
|---|---|---|---|
| idle | unverändert (bis 1,23 → 1,38 Mio. €) | 0 % | 0 |
| greedy | 2,25 / 5,26 / 8,94 / 15,24 / 17,70 → 2,37 / 4,27 / 7,69 / 13,85 / 23,54 Mio. € | 26 bis 57 % | 18 |
| active | 3,02 / 9,33 / 14,64 / 28,83 / 66,46 → 3,02 / 9,74 / 26,79 / 26,90 / 59,18 Mio. € | 7 bis 20 % | 0 |

- **Rang 1 und Zufallsfolge unverändert:** Die Beratung würfelt nur im eigenen Strom `state.consulting.rng`, und vor
  Rang 2 passiert nichts. Alle Rang-1-Zeilen sind Ziffer für Ziffer gleich.
- **Starterangebot in Rang 2:** Dr. Folie macht 5 bis 12 % des Abflusses aus und hebt den Ansatz in den ersten
  Rang-2-Jahren um 20 bis 35 %, weil der Tagessatz in die Bedarfsanmeldung zählt und mit jeder Verlängerung steigt.
  Später fällt das feste Honorar gegen die wachsenden Kanäle kaum noch ins Gewicht. Der Foliensatz-Bonus selbst ist
  fast wirkungslos (Testlauf mit Faktor 1,0: dieselben Ansätze ±2 %).
- **Rang 3 ist riskant:** Der vorsichtige active bleibt ohne Affäre und liegt mal vorn, mal hinten (Skandal durch
  Handy-Reset, weniger Kasse für Kanäle). greedy gibt in einem Rang-3-Start ohne Kanäle die Hälfte des Abflusses für
  Berater aus und kassiert 18 Affären in 30 Jahren; sein Ansatz liegt in drei von fünf Jahren unter dem ohne
  Beratung. Stark, aber nicht dominant.
- **Erste Fassung war zu vorsichtig:** Mit 0,03 %/s Abklingen und höheren SMS-Raten nutzten die Bots die Beratung
  kaum (ein bis zwei Verträge je Jahr, Anteil 1 bis 2 %). Mit 0,08 %/s lohnt sich sauberes Kündigen, und die Risiken
  liegen in Verlängerungen und Gleichzeitigkeit statt im ersten Vertrag.
- **Testlauf mit spielbarem Rang 3** (Skript außerhalb des Repos, Rang 3 per `playable = true`): Im ersten
  Rang-3-Jahr machen Berater 20 bis 43 % des Abflusses aus, nach drei bis vier Jahren 3 bis 16 %. Die Beförderung in
  Rang 3 kommt mit Beratung bei active in vier von fünf Seeds ein Jahr früher, bei greedy in zwei Seeds früher, in
  einem später.
- **Nachgezogen mit spielbarem Rang 3 (Startansatz 300 Mio. €):** Honorare und Tagessätze der Rang-3-Häuser ×10
  (Tabelle oben zeigt die neuen Werte; die Läufe darüber stammen noch von der alten Fassung mit 5 Mio. € Startansatz).
  `npm run sim -- --seeds 3 --years 18 --summary`, Berater-Anteil in Rang 3 (Median): vorher active 0,5 bis 1,8 %,
  greedy 1,6 bis 3,1 %; jetzt active 3 bis 6 %, greedy 12 bis 19 % mit einer Affäre. Faktor 25 ergab active 4 bis 20 %
  und keinen besseren Ansatz, daher ×10. Dr. Folie (Rang 2) bleibt unverändert.
- **Offen:** idle beauftragt wegen der Kassenregel erst spät; ein echter Idle-Spieler, der nie kündigt, landet nach
  etwa fünf bis zehn Verlängerungen von Dr. Folie in der Affäre.

## 15. Rang 3: Abteilungsleitung (07.12.2026)

Rang 3 ist spielbar (M11 Teil 1). Die Bots kaufen in Rang 3 erst Referate (mit der Zuständigkeit der stärksten
Kanal-Kategorie), dann Sachgebiete unter dem jeweils ältesten Referat mit freien Plätzen. Arbeitsgruppen kaufen
greedy und active bis einschließlich September (danach lohnen sie sich vor der Auflösung zum Jahreswechsel kaum),
idle gar nicht. Die Beförderung zu Rang 4 bleibt gesperrt.

`npm run sim -- --seeds 5 --years 22 --summary` (Median), vorher (Rang 3 gesperrt) → nachher:

| Strategie | Rang 3 ab | Rang 3, Jahr 1 | Jahr 2–3 (Ansatz, Quote) | ab Jahr 4 |
|---|---|---|---|---|
| active | – → 2038 (nach 6 Jahren Rang 2) | 330 Mio. €, 100 % am 12.11. (Sperre 100 s) | 1,41 Mrd. € 98,9 % · 1,92 Mrd. € 81,2 % | Ansatz 2,2 bis 7,3 Mrd. €, Quote 57 bis 98 % |
| greedy | – → 2042 (nach 8 Jahren Rang 2) | 330 Mio. €, 100 % am 23.05. (Sperre 430 s) | 528 Mio. € 82,3 % · 790 Mio. € 76,3 % | Ansatz 1,0 bis 2,1 Mrd. €, Quote 82 bis 83 % |
| idle | bleibt in Rang 2 | – | – | – |

Vorher blieb active ab 2038 in Rang 2 stecken (Ansatz 49 bis 234 Mio. €, Quote 58 bis 100 %), greedy ab 2042
(27 bis 104 Mio. €, meist 100 %). Rang 1 und 2 sind unverändert: Alle Zeilen vorher sind identisch, bis auf kleine
Abweichungen im Jahr der Beförderung selbst (active 2037: Median-Quote 84 % → 100 %, greedy 2041: Skandal 55 % → 53 %).

- **Startansatz 300 Mio. €:** Projekte laufen über die Beförderung weiter. Ein aktiver Bot bringt aus Rang 2 rund
  48 Mio. € Projektrate je Jahr mit. Mit einem Startansatz von 50 Mio. € war Jahr 1 nach wenigen Wochen bei 100 %.
  Mit 150 Mio. € blieb es zu leicht (Sperre über 300 s). Mit 300 Mio. € liegt der erste Ansatz etwa beim Sechsfachen
  des letzten Rang-2-Ansatzes von active. Die ersten Referate (12 Mio. €, ×3) und die mittleren Kanäle sind sofort
  erreichbar, das Interimsquartier (250 Mio. €) erst im zweiten Jahr.
- **Zeichnungsbefugnis ×10:** Ohne sie bräuchte ein Vergabevermerk für das Interimsquartier über 1,6 Mio. Vorgänge.
  Mit Faktor 10 kostet er etwa so viele Vorgänge wie ein großer Rang-2-Kanal. Die Vorgangsproduktion der Referate und
  Arbeitsgruppen (1 bzw. 2 Vorgänge/s, Mitzeichnung +50 %) reicht dann für 2 bis 4 Käufe je Minute.
- **Preisleiter ×4 bis ×5:** 200.000 € → 900.000 € → 4 Mio. € → 16 Mio. € → 60 Mio. € → 250 Mio. €. Die Raten folgen
  etwa dem Preis (Amortisation 670 bis 1.110 s). Damit lohnt sich zuerst die Breite (Rahmenvertrag, Jahresempfang)
  und ab Jahr 2 die Spitze.
- **Referate und Sachgebiete:** Sachgebiete unter späteren Referaten sind ×4 je Stufe teurer und stärker. Ohne diese
  Stufen wären die Rang-2-Sachgebiete (ab 40.000 €) in Rang 3 Kleingeld und das Organigramm keine Ausbauachse.
- **Schwellen 3 Mrd. € / 12 Mrd. €:** active erreicht „übertrifft“ im 4. Jahr (Seed 1: 2042) und „herausragend“ im
  7. Jahr (2045). greedy erreicht „übertrifft“ nach etwa 6 Jahren. Das entspricht dem Tempo von Rang 2
  (4. und 6. bis 7. Jahr).
- **Wand ab Jahr 3:** Wie in Rang 2 läuft der Ansatz der Kanal-Kapazität davon, sobald die Bedarfsanmeldung greift.
  active schwankt danach zwischen 57 und 98 %, greedy liegt stabil um 82 %. Das ist gewollt: Hier soll später der
  Beförderungsdruck zu Rang 4 ansetzen (und Teil 2, die Beratungsfirmen, ein Ventil bieten).

**Szene (Rang 3, ganze Etage, alle Kanäle und Projekte, Headless-Chromium mit Software-Rendering, 8 s gemessen):**

| Auflösung | Bilder/s | Mittel | p95 |
|---|---|---|---|
| 1366 × 768 | 54,7 | 18,3 ms | 33,3 ms |
| 1920 × 1080 | 24,9 | 40,1 ms | 50,1 ms |
| zum Vergleich: Rang 2, 1920 × 1080 | 27,7 | 36,1 ms | 66,6 ms |

Software-Rendering ohne GPU ist der schlechteste Fall. Die neuen Animationen (Kranhaken, Mischmaschine, Keller,
Grundschleifen der Rang-3-Objekte) ruhen außerhalb des Bildausschnitts. Das p95 ist dadurch sogar besser als in Rang 2.

## 16. Stellenplan mit Laufbahnen (07.12.2026)

Ab Rang 2 ersetzt der Stellenplan im Organigramm den Kanal „Bürosachbearbeitung (A6)“ (`maxRank: 1`). Die Bots
besetzen jede freie Planstelle, sobald sie in die Kasse passt: erst den Inneren Dienst am eigenen Knoten (löst die
weiche Bremse), dann die Stellen der OEs der Reihe nach, als Beamtenstelle per Ausschreibung, während der
Stellenbesetzungssperre (Haushaltssperre) befristet nach Tarif. Ausgelaufene Befristungen besetzen sie neu.

`npm run sim -- --seeds 5 --years 14 --summary` (Median), vorher → nachher:

| Strategie | Rang 2 ab | Rang 3 ab | Rang 2, Jahr 1 (100 % am, Sperre) | Ansatz Rang 2, Jahr 2 bis 5 | Rang 3, Jahr 1 bis 4 |
|---|---|---|---|---|---|
| active | 2032 → 2032 | 2037 → 2037 | 20.07. → 20.07., 235 → 238 s | 1,99 / 5,84 / 12,86 / 23,45 Mio. € → 2,41 / 7,07 / 19,27 / 32,84 Mio. € | 264 Mio. € / 632 Mio. € / 2,46 / 4,83 Mrd. € → 264 Mio. € / 1,32 / 1,84 / 5,39 Mrd. € |
| greedy | 2034 → 2034 | – → – (Seed 5: 2040) | 31.07. → 15.04., 307 → 516 s | 1,35 / 2,05 / 5,67 / 10,23 Mio. € → 1,35 / 2,05 / 6,35 / 13,31 Mio. € | – |
| idle | 2037 → 2037 | – | 10.12. → 12.07., 47 → 347 s | 1,27 / 1,32 / 0,95 Mio. € → 1,27 / 2,42 / 1,53 Mio. € | – |

Je Seed sind alle Beförderungsjahre gleich geblieben; einzig greedy Seed 5 erreicht Rang 3 jetzt 2040 (vorher nicht
innerhalb von 14 Jahren). **Rang 1 ist Ziffer für Ziffer gleich:** alle 115 Rang-1-Zeilen der Einzelläufe
(`npm run sim -- --seeds 5 --years 14`) sind identisch.

**Vorgänge/s zum Jahresende** (Median, eigene Auswertung mit `runCampaign`), vorher → nachher:

| Strategie | Rang 2, Jahr 1 bis 4 | Rang 3, Jahr 1 bis 4 |
|---|---|---|
| active | 10,7 / 17,8 / 21,9 / 25,1 → 14,8 / 20,0 / 23,6 / 27,2 | 105 / 139 / 141 / 168 → 127 / 136 / 152 / 162 |
| greedy | 3,2 / 10,0 / 15,7 / 23,3 → 4,3 / 13,2 / 17,8 / 25,4 | – |
| idle | 2,0 / 2,7 / 3,0 / 3,5 → 2,9 / 3,8 / 4,2 / 4,8 | – |

In Rang 2 entstehen durchgehend mehr Vorgänge als mit der Bürosachbearbeitung. Die zwei Rang-3-Jahre mit 2 bis
4 % weniger liegen an anderen Kaufverläufen (Lobby-Angebote, Anträge), nicht am Stellenplan: Allein die Planstellen
eines voll ausgebauten Rang 3 bringen rund 8 Vorgänge/s, die alte Bürosachbearbeitung (rund 60 Einheiten) 3.

- **Vorgänge je Stelle:** Mit 0,2 bzw. 0,25 Vorgängen/s je Sachbearbeitung lag Rang 2 schon im ersten Jahr beim
  Dreifachen der alten Bürosachbearbeitung, die Ansätze liefen davon (active Rang 2, Jahr 2: 5,6 statt 2,2 Tsd. €/s).
  Mit 0,15 / 0,2 (Geschäftszimmer 0,15, Zeichnungsbefugnis 0,05) bringt ein voll besetztes Rang-2-Organigramm
  rund 1,85 Vorgänge/s aus Planstellen, so viel wie 37 alte Einheiten.
- **Zeichnungsbefugnis −3 % je Stelle, höchstens −30 %:** Mit −5 % (höchstens −40 %) sparten die Bots in Rang 2
  fast die Hälfte aller Genehmigungen; das beschleunigte den Ausbau spürbar. −3 % ist ein Bonus, kein Hebel.
- **Weiche Bremse −20 %:** Die drei Stellen kosten zusammen 6.000 €; die Bots lösen sie in den ersten Sekunden. Für
  Spieler:innen ist sie nach der Beförderung die erste Aufgabe im Organigramm, keine Sperre.
- **Früher 100 % im ersten Rang-2-Jahr:** Stellen kosten einmalig und verbrennen danach Besoldung, der Startansatz
  von 750.000 € ist deshalb früher weg (mehr Sekunden Haushaltssperre). Die Beförderung hängt am Abfluss im Rang und
  bleibt gleich; der Startansatz bleibt unverändert.
- **Rang 3:** Größere Ansätze im 2. Jahr (1,32 statt 0,63 Mrd. €), danach wieder ähnlich, Quote ab Jahr 3 wie
  vorher an der Wand (91 bis 100 %, active Jahr 4 64 %). Die B-Stellen (3 und 1,5 Mio. €) sind am Anfang von
  Rang 3 sofort bezahlbar und bringen zusammen 4.500 €/s, im Vergleich zu den Kanälen (bis 225.000 €/s) wenig.

## 17. Rang 4: Vizepräsidium (08.12.2026)

M13 Teil 1 macht Rang 4 spielbar (Variante A aus [ENTWURF-RANG4.md](ENTWURF-RANG4.md)): sechs Kanäle, Abteilungen und
Stabsstellen, neue Planstellen. Ziel: Der aktive Bot braucht rund 3 bis 5 Jahre in Rang 4 bis „übertrifft“
(Schwelle 60 Mrd. € Abfluss im Rang), Rang 1 bleibt Ziffer für Ziffer gleich, Rang 2 und 3 möglichst unverändert.

**Werte (Stand dieses Abschnitts):**

| Kanal | Preis | Rate je Einheit |
|---|---|---|
| E-Dienstwagen ohne Ladesäulen | 2 Mio. € | 900 €/s |
| Kantinen-Neubau an beiden Dienstsitzen | 8 Mio. € | 3.400 €/s |
| Corporate-Design-Relaunch | 32 Mio. € | 13.500 €/s |
| Rechenzentrum mit Cloud-Migration (−5 % Vorgänge je Kauf) | 128 Mio. € | 52.000 €/s |
| Außenstelle Klein-Pendelitz | 512 Mio. € | 200.000 €/s |
| Digitalisierungsoffensive (+10 % Beratung je Stufe) | 2 Mrd. € | 750.000 €/s |

- Abteilung: 400 Mio. € (Wachstum ×3), 6.000 €/s, 2 Vorgänge/s, jede weitere Abteilung Stufe ×2
  (`abteilungTierStep` 0,5 bei `tierScale` 4). Stabsstelle 5.000 €/s. Planstellen: Büroleitung VP 6.000 €/s,
  Leitung Stabsstelle 4.000 €/s.
- Sondermittel kosten in Rang 4 das Hundertfache an Vorgängen (`specialFundsFiles: 100` in `ranks.ts`).
- Seilschaften ab Rang 3 mit wachsendem Teiler (`seilschaftDivisor`, Abschnitt GDD 8.2).

**Was zu schnell war (erste Fassung, aktiver Bot, Median 5 Seeds):** Ansatz im 2. Rang-4-Jahr 124 Mrd. €, im 4.
685 Mrd. €, „übertrifft“ schon nach dem 1. Jahr. Vier Ursachen, in dieser Reihenfolge behoben:

1. **Seilschaften:** Mit dem festen Teiler (100.000 €) brachte der Abfluss aus Rang 3 rund 400 Seilschaften, also
   ×9,8 auf alle Raten ab dem ersten Rang-4-Tag. Der Teiler wächst jetzt ab Rang 3 mit dem Startansatz
   (Startansatz ÷ 15 Mio. €). Rang 1 und 2 rechnen wie bisher. In Rang 3 ändern sich nur die Seilschaften bei der
   Beförderung nach Rang 4.
2. **Abteilungen:** zuerst 20.000 €/s und Stufe ×4, damit überholte die Organisation die Kanäle. Jetzt 6.000 €/s und
   Stufe ×2.
3. **Sondermittel:** Ein Antrag bringt 10 % des Ansatzes, kostete aber nur ein paar tausend Vorgänge. Bei 70 OEs ist
   das nichts; die Bots stellten jeden Antrag, die Zuweisungen verdreifachten den Startansatz im ersten Jahr
   (17,5 Mrd. € Zuweisungen auf 5,5 Mrd. € Ansatz). Mit dem Faktor 100 bleiben es 5 bis 9 Mrd. €.
4. **Kanalraten:** Die erste Fassung (E-Dienstwagen 1.900 bis Digitalisierungsoffensive 1,6 Mio. €/s) lag je Euro
   etwa auf Rang-3-Niveau (9 bis 10 €/s je 10.000 €). Jetzt sind es rund 0,47× davon (4,5 bis 3,75 €/s je
   10.000 €). Seilschaften und Orden aus drei Rängen multiplizieren alles schon zu Beginn, die Kanäle müssen deshalb
   je Euro schwächer sein als die des Vorrangs.

**Zwischenschritte (aktiver Bot, 3 Seeds, Jahr des ersten „übertrifft“ in Rang 4):**

| Variante | Seed 1 | Seed 2 | Seed 3 |
|---|---|---|---|
| nur Abteilungen gesenkt (D2) | 2. Jahr | 1. Jahr | 2. Jahr |
| + Kanalraten 0,66× (E/H) | 2. Jahr | 2. Jahr | 2. Jahr |
| + Kanalraten 0,47× und Sondermittel ×100 (I, übernommen) | 3. Jahr | 3. Jahr | 2. Jahr |

Variante I, aktiver Bot: Ansatz im 1. Jahr 5,5 Mrd. € plus 5 bis 9 Mrd. € Zuweisungen, im 2. Jahr 21 bis 41 Mrd. €,
„herausragend“ (240 Mrd. €) nach dem 4. bis 5. Jahr. Rang 5 bleibt gesperrt, danach verbrennt der Bot weiter mit
50 bis 90 % Quote, weil die Ansätze schneller wachsen als die Raten.

**Volllauf `npm run sim -- --seeds 5 --years 25 --summary`, vorher (Stand Abschnitt 16) → nachher:**

- **idle:** alle 25 Zeilen identisch (bleibt in Rang 2). **Rang 1 und Rang 2 aller Strategien:** identisch.
- **Rang 3:** Ansätze, Raten, Lobby und Anträge identisch. Anders sind nur Spalten, in denen einzelne Seeds schon in
  Rang 4 sitzen (Median „100 % am“ und Quote, active 2040/2041, greedy 2047).
- **active** (Median): Rang 4 ab 2042 (vorher Rang 3 bis zum Ende).

| Jahr | Rang | Ansatz | Quote | Rate |
|---|---|---|---|---|
| 2042 | 4 | 5,50 Mrd. € | 100 % (5/5) | 12,5 Mio. €/s |
| 2043 | 4 | 21,5 Mrd. € | 100 % (4/5) | 21,3 Mio. €/s |
| 2044 | 4 | 52,1 Mrd. € | 93,6 % | 55,0 Mio. €/s |
| 2045 | 4 | 138,7 Mrd. € | 94,1 % | 71,3 Mio. €/s |
| 2046 | 4 | 170,2 Mrd. € | 61,3 % | 89,9 Mio. €/s |
| 2048 | 4 | 243,5 Mrd. € | 88,0 % | 125,7 Mio. €/s |
| 2051 | 4 | 321,7 Mrd. € | 44,6 % | 150,1 Mio. €/s |

  Die erste Fassung (vor den vier Korrekturen) lag 2043 bei 124 Mrd. € Ansatz und 118 Mio. €/s, 2046 bei
  1,02 Bio. €.
- **greedy** (Median): Rang 4 ab 2048 (vorher Rang 3 bis zum Ende), 2050 44,8 Mrd. €, 2051 47,9 Mrd. €, also
  im Median rund 90 Mrd. € Abfluss nach vier Jahren, „übertrifft“ also nach dem 3. oder 4. Jahr.

**Szene (Gebäudeflügel, Software-Rendering in der Testumgebung, 8 s Messung):**

| Szene | 1366×768 | 1920×1080 |
|---|---|---|
| Rang 3 (voll ausgebaut) | 47,2 fps, p95 33,4 ms | 22,8 fps, p95 66,7 ms |
| Rang 4 (drei Geschosse, alle OEs) | 55,1 fps, p95 33,3 ms | 24,0 fps, p95 50,1 ms |

Der Flügel kostet nichts extra: Die Geschosse sind in die gebackene Gebäudetextur eingebaut, Hinweisschilder
blenden unter Zoom ½ aus, Türschilder unter Zoom ¼. In der Startansicht (Zoom ¼) sind deshalb nur Tür- und
Stockwerksschilder zu zeichnen.

## 18. Gegengutachten mit Risiko und mehr Vorgänge am Anfang (08.12.2026)

Anlass: Playtest und Balancing-Bericht Rang 1–2. Das Gegengutachten war die strikt beste Antwort auf
Rechnungshof-Prüfungen (zählt als Abfluss, kein Risiko: aktive Bots 0 Rügen in 14 Jahren). Und im ersten Jahr
reichten die Vorgänge (0,1/s ≈ 72 Vorgänge im Jahr) nur für rund 11.000 € Käufe, ohne viel Klicken war die
Quote 28–30 % und der Ansatz wurde gekürzt.

- `AUDIT.counterReportRisk` 0,15, `counterReportRiskStep` 0,15 je weiteres Gegengutachten im Jahr, höchstens
  `counterReportRiskMax` 0,9. Aufgeflogen: `counterReportFailReprimands` 2 Rügen und +`counterReportFailScandal`
  0,35 Skandal. Bots beauftragen bis `BOT_COUNTER_RISK` 0,3 (also höchstens zwei je Jahr).
- `BALANCE.baseFilesPerSecond` 0,1 → 0,2.

`npm run sim -- --seeds 5 --years 20 --summary`, Median:

| | vorher | nur Risiko | Risiko + 0,2 Vorgänge/s |
|---|---|---|---|
| Quote 1. Jahr idle / greedy / active | 28 / 29 / 81 % | 28 / 29 / 81 % | 71 / 100 / 100 % |
| Rang 2 ab idle / greedy / active | 2037 / 2034 / 2032 | 2037 / 2034 / 2033 | 2035 / 2033 / 2031 |
| Rang 3 ab greedy / active | 2041 / 2037 | 2041 / 2037 | 2040 / 2036 |
| Rang 4 ab active | 2042 | 2042 | 2041 |

## 18a. Altsysteme werden jedes Jahr teurer (08.12.2026)

Rückmeldung der Spielleitung: Die Wartung der Altsysteme war fest (15 % der Projektrate mal Anbieter) und wurde
gegenüber wachsenden Ansätzen schnell bedeutungslos. Neu: `PROJECT_BALANCE.legacyGrowth` 0,3, die Wartung steigt
je Haushaltsjahr im Keller um 30 % mit Zinseszins (nach 5 Jahren ×3,7, nach 10 Jahren ×13,8).

`npm run sim -- --seeds 5 --years 20 --summary` (mit Abschnitt 18): Beförderungsjahre unverändert bis auf den aktiven
Bot, der Rang 4 ein Jahr früher erreicht (2040 statt 2041).

## 19. Rang 4 nachgeschärft: Doppelzuständigkeit, Schwellen, Zeichnungsbefugnis, Beratung (08.12.2026)

Beschluss der Spielleitung nach Abschnitt 17: Alle OEs auf dieselbe Zuständigkeit zu stapeln war in Rang 4 die
dominante Strategie, „übertrifft“ kam teils schon im 2. Jahr, Digitalisierungsoffensive und Außenstelle wurden mangels
Vorgängen kaum gekauft, und Berater machten in Rang 4 unter 2 % des Abflusses aus.

| Wert | vorher | nachher |
|---|---|---|
| Doppelzuständigkeit (`ORG.duplicateBonus`) | +50 % | +10 % ab Rang 4 (`duplicateBonusFromRank`), Rang 2 und 3 weiter +50 % (`duplicateBonusEarly`) |
| Rang 4 `appraisal` | 60 / 240 Mrd. € | 90 / 300 Mrd. € |
| Rang 4 `signing` | ×100 | ×200 |
| Beratung ab Rang 4 (`CONSULTING.priceTiers`) | Rang-3-Preise | Honorar und Tagessatz ×10 („Preisliste Hausleitung“) |

- **Doppelzuständigkeit nur ab Rang 4 gesenkt:** Die Bots stapeln schon in Rang 2 alle Sachgebiete auf die stärkste
  Kategorie. Ein globales 0,1 änderte deshalb Rang 2 (active 2034: 20,2 → 18,3 Mio. € Ansatz) und Rang 3. Mit der
  Rangstufe bleiben Rang 1 bis 3 Ziffer für Ziffer gleich. Organigramm-Vorschau, Dienstanweisung und GDD 8.4 nennen
  beide Sätze.
- **Preisliste statt neuer Firmenwerte:** Die Rang-3-Häuser sind in `CONSULTING_FIRMS` schon in Rang-3-Preisen
  angegeben (Abschnitt 14, ×10 von Hand). Ab Rang 4 multipliziert `consultingPriceScale(rank, firm)` Honorar
  (`engagementFee`) und Tagessatz (`firmRate`, auch laufender Verträge nach der Beförderung) mit 10, Dr. Folie
  eingeschlossen. Vorgänge für den Vergabevermerk, Laufzeiten und Diensthandy-Risiko bleiben. Das Beratungsportal
  zeigt die Preisliste über dem Katalog und die Tagessätze im Rang; die Dienstanweisung nennt sie im Abschnitt
  „Rahmenvertrag“.
- **Komet bleibt bei seinen Preisen** (120.000 €, 300 €/s): seltene Häuser sind von der Preisliste ausgenommen, keine
  SMS, keine Affäre wie bisher. Die Bots beauftragen Komet weiterhin nicht.
- **Prozesslandkarte nicht mitskaliert:** Synergon liefert Vorgänge im Wert von Honorar × 30 %. Mit dem
  zehnfachen Honorar wären das je Laufzeit 300.000 Vorgänge, bei ×200 Zeichnungsbefugnis Deckung für rund
  9 Mrd. € Käufe aus 150 Mio. € Honorar. In Variante C (unten) kaufte active damit bis zu 11 Digitalisierungsoffensiven
  bis zum 4. Jahr. Die Prozesslandkarte rechnet deshalb mit dem Honorar ohne Preisliste (wird teurer, nicht größer).
- **Obere Schwelle 240 → 300 Mrd. €:** Mit den vier Beschlüssen kam „herausragend“ in zwei von fünf Seeds im 3. Jahr
  (kumuliert 257 und 269 Mrd. €). Mit 300 Mrd. € liegt es in allen fünf Seeds im 4. Jahr; das Verhältnis
  übertrifft : herausragend ist 1 : 3,3 statt 1 : 4. Die Schwelle wirkt nur auf die Beurteilung (Rang 5 ist gesperrt),
  der Spielverlauf ist mit 240 und 300 Mrd. € gleich.

**Varianten (aktiver Bot, Seeds 1–5, `runCampaign` über 22 bzw. 25 Jahre, Jahr in Rang 4):**

| Variante | „übertrifft“ (90 Mrd. €) | „herausragend“ 240 / 300 Mrd. € | Berater Jahr 1–4 (Median) | Do / As im 4. Jahr |
|---|---|---|---|---|
| vorher (60 Mrd. €: 2/3/3/3/3) | 3/3/3/3/3 | 4/4/5/4/4 · 4/4/5/5/5 | 1,1 / 0,8 / 0,5 / 0,6 % | 1/1/0/1/0 · 4/2/1/2/2 |
| A: nur Doppelzuständigkeit 0,1 | 3/3/3/3/3 | 4/5/5/4/4 · 5/5/5/5/4 | 0,9 / 0,8 / 0,5 / 0,5 % | 1/1/1/0/1 · 3/3/3/1/2 |
| B: A + Zeichnungsbefugnis ×200 | 3/3/3/3/3 | 4/3/4/3/4 · 4/4/4/4/4 | 0,9 / 0,5 / 0,2 / 0,3 % | 3/4/3/3/2 · 3/3/3/4/3 |
| C: A + Beratung ×10 (Prozesslandkarte mitskaliert) | 2/3/2/3/3 | 3/3/3/3/4 · 3/4/3/4/4 | 4,5 / 5,7 / 1,9 / 1,8 % | 11/4/5/5/4 · 10/5/5/3/4 |
| alle vier, Prozesslandkarte mitskaliert | 2/2/2/3/3 | 3/3/3/3/4 · – | 3,3 bis 10,7 % im 1. Jahr | 13/4/12/12/12 · 13/5/12/12/11 |
| **übernommen:** alle vier, Prozesslandkarte fest | 3/3/3/3/3 | 4/3/3/4/4 · **4/4/4/4/4** | 6,2 / 7,0 / 2,4 / 2,4 % | 3/4/4/2/3 · 3/4/2/2/2 |

(Do = Digitalisierungsoffensive, As = Außenstelle Klein-Pendelitz, je Seed.) Die Doppelzuständigkeit allein bremst
Rang 4 etwas (Abfluss im 4. Jahr 117 statt 160 Mrd. €), die Zeichnungsbefugnis holt das über die großen Kanäle wieder
herein: Statt 0 bis 1 Digitalisierungsoffensiven kauft active jetzt 2 bis 4.

**Volllauf `npm run sim -- --seeds 5 --years 25 --summary`, vorher → nachher:**

- **idle:** alle 25 Zeilen identisch. **Rang 1 und 2 aller Strategien:** identisch, **Rang 3:** in Ansatz, Rate,
  Anträgen und Lobby identisch (in den Einzelläufen alle 93 Rang-1-, 137 Rang-2- und 65 Rang-3-Zeilen gleich). Im
  Median abweichend sind nur Spalten der Jahre, in denen einzelne Seeds schon in Rang 4 sitzen (active 2039/2040:
  Berater 3,5/2,8 → 4,1/3,9 %, „100 % am“ 2040 17.08. → 02.07.).
- **Beförderungsjahre** unverändert (active Rang 4 ab 2041, greedy ab 2047, Median).

| active (Median) | Ansatz | Quote | Rate | Berater |
|---|---|---|---|---|
| 2041 (1. Jahr) | 6,52 → 6,52 Mrd. € | 100 → 100 % | 12,8 → 17,6 Mio. €/s | 1,0 → 4,5 % |
| 2042 | 23,6 → 31,7 Mrd. € | 100 → 100 % | 53,9 → 73,0 Mio. €/s | 0,8 → 5,0 % |
| 2043 | 97,7 → 139,0 Mrd. € | 100 → 97,5 % | 64,8 → 87,8 Mio. €/s | 0,5 → 2,2 % |
| 2044 | 160,1 → 236,4 Mrd. € | 79,1 → 73,7 % | 75,1 → 109,8 Mio. €/s | 0,3 → 3,1 % |
| 2046 | 194,5 → 408,0 Mrd. € | 87,0 → 55,6 % | 102,0 → 149,7 Mio. €/s | 0,5 → 1,9 % |
| 2051 | 312,4 → 467,7 Mrd. € | 61,8 → 98,9 % | 149,8 → 258,7 Mio. €/s | 0,3 → 1,2 % |

| greedy (Median) | Ansatz | Rate | Berater / Affären |
|---|---|---|---|
| 2047 (1. Jahr) | 5,27 → 5,27 Mrd. € | 6,4 → 8,5 Mio. €/s | 4,7 % / 0 → 5,1 % / 0 |
| 2048 | 9,18 → 13,18 Mrd. € | 19,6 → 28,3 Mio. €/s | 2,7 % / 1 → 7,0 % / 1 |
| 2049 | 25,4 → 29,4 Mrd. € | 35,9 → 46,8 Mio. €/s | 1,2 % / 1 → 6,8 % / 1 |
| 2050 | 49,1 → 64,0 Mrd. € | 48,9 → 79,9 Mio. €/s | 1,4 % / 2 → 8,4 % / 3 |
| 2051 | 65,7 → 114,1 Mrd. € | 57,3 → 94,7 Mio. €/s | 1,1 % / 2 → 6,9 % / 4 |

- **active:** „übertrifft“ jetzt in allen fünf Seeds im 3. Jahr (vorher mit 60 Mrd. € einmal im 2.), „herausragend“
  in allen fünf im 4. Jahr. Ab dem 5. Jahr verbrennt der Bot wie vorher an der Wand (56 bis 99 % Quote), auf
  höherem Niveau.
- **greedy:** „übertrifft“ im 3. bis 4. Jahr (vorher 4. bis 5., ein Seed gar nicht), „herausragend“ einmal im 6. Jahr.
  Er nutzt die teure Beratung stärker (bis 25 % im 2. Jahr) und kassiert etwas mehr Affären (Summe 2050/2051: 7
  statt 4).
- **Berater-Anteil** in Rang 4 (active, Median je Jahr) jetzt 1,1 bis 5,0 %, vorher 0,2 bis 1,0 %.

## 20. Orden mit Bonus je Stufe (08.12.2026)

Entscheidung der Spielleitung: Orden galten als zu schwach (jeder pauschal +1 % auf alle Raten). Neu gibt jede Stufe
eine andere Art von Bonus, berechnet an einer Stelle (`orderBonuses()` in `src/core/orderEffects.ts`):

- Ehrennadel: `ORDER_BONUS.filesPerNadel` +2 % Vorgänge je Nadel (additiv).
- Verdienstmedaille: `ORDER_BONUS.burnPerMedaille` +3 % Verbrennung je Medaille (additiv).
- Verdienstkreuz am Bande: Sondereffekt `effect` am Orden. Goldene Schaufel Dezemberfieber +0,25; Millionengrab
  Kanalpreise −5 %; Lückenloser Mittelabfluss Ansatzwachstum ×2,2 statt ×2; Dienstjubiläum Homeoffice-Effizienz
  35 % statt 25 %; Stammgast im Ausschuss U-Ausschuss 25 % kürzer; Beraterrepublik Tagessätze der Beratung +20 %.

`npm run sim -- --seeds 5 --years 20 --summary`, Median:

| | vorher | nachher |
|---|---|---|
| Rang 2 ab idle / greedy / active | 2035 / 2033 / 2031 | 2035 / 2033 / 2031 |
| Rang 3 ab greedy / active | 2040 / 2036 | 2040 / 2036 |
| Rang 4 ab active | 2040 | 2040 |
| Ansatz 2046 idle / greedy / active | 7,04 Mio. / 4,34 Mrd. / 218 Mrd. € | 8,97 Mio. / 5,69 Mrd. / 268 Mrd. € |

Beförderungsjahre unverändert, die Ansätze liegen am Ende 23–31 % höher (Medaillen, Schaufel und Lückenloser
Mittelabfluss). Offline-Effizienz und U-Ausschuss-Dauer spielen in der Simulation kaum eine Rolle.

## 21. Netzwerk: neue Ebenen ab Rang 3 und 4, Dauerknoten Netzwerkpflege (08.12.2026)

Rückmeldung der Spielleitung: Ab Rang 3 gibt es 30 bis 90 Seilschaften je Beförderung (Bots: 27–34 nach Rang 2,
78–107 nach Rang 3), der Netzwerk-Baum hatte aber nur 8 Knoten für zusammen 18 Seilschaften. Entscheidung: neue
Knoten je Rang plus ein wiederholbarer Dauerknoten.

- **Passiver Bonus geprüft:** `seilschaftMultiplier` zählt `seilschaftenEarned` (je erhalten), nicht den Bestand.
  Ausgeben wird also nicht bestraft; der Dialog sagt das schon. Unverändert +2 % je Seilschaft.
- **Ebene ab Rang 3** (80 Seilschaften), **ab Rang 4** (150): je fünf Knoten mit eigener Wurzel, `fromRank` sperrt sie
  hart bis zum Rang (Karte „Gesperrt: ab Rang n“). Werte und Effekte in GDD 7.1, Berechnung zentral in
  `src/core/network.ts` (neue Wirkungsarten `specialFundsFiles`, `approvalFiles`, `counterReportRisk`,
  `scandalGain`, `orgPrice`, `postPrice`, `offlineEfficiency`; Förderverein und Haushaltsausschuss nutzen
  `auditChance` und `carryOver`).
- **Netzwerkpflege** (`NETWORK_CARE`, ab Rang 3): Stufe n kostet `ceil(5 × 1,2^n)`, jede Stufe +2 % auf alle Raten
  (`1 + 0,02 × Stufe`, Faktor in `careerMultiplier`). 10 Stufen kosten 133 Seilschaften für +20 %, also deutlich
  weniger als der passive Bonus derselben Seilschaften (+266 %): eine Senke, keine Pflicht.
- **Bot:** knüpft nach jeder Beförderung wie bisher die billigsten verfügbaren Knoten, danach Netzwerkpflege mit dem
  Rest. Am Ende der 20 Jahre (active) 13–14 Knoten und Stufe 1–3.

**Zwischenstände (active, Seeds 1–5, Jahr in Rang 4, in dem „übertrifft“ erreicht wird):**

| Variante | „übertrifft“ R4 | im 2. Jahr |
|---|---|---|
| vorher | 3/3/2/2/3 | 2/5 |
| erster Entwurf (Förderverein Vorgänge +25 %, Kaminabend und Beirat −40 %) | 2/2/2/2/2 | 5/5 |
| ohne Ebene 3 | – | 2/5 |
| ohne Förderverein (Vorgänge) | – | 1/5 |
| Förderverein → Rechnungshof −25 %, Kaminabend/Beirat −40 % | 2/3/2/3/2 | 3/5 |
| **übernommen:** dazu Kaminabend und Beirat −25 % | 3/2/2/3/3 | **2/5** |

Mehr Vorgänge sind in Rang 3/4 der Engpass (Zeichnungsbefugnis, Sondermittel ×100): +25 % Vorgänge aus Rang 3
trugen sich in Rang 4 weiter und brachten „übertrifft“ überall ins 2. Jahr. Der Förderverein wirkt deshalb auf den
Rechnungshof. Schon vorher erreichten zwei von fünf Seeds „übertrifft“ im 2. Jahr in Rang 4 (seit Abschnitt 20); das
bleibt so (2/5), wird aber nicht häufiger.

**Volllauf `npm run sim -- --seeds 5 --years 20 --summary`, vorher → nachher (Median):**

- **Rang 1 und 2:** alle Zeilen identisch (idle komplett; greedy bis 2039; active bis 2034). In active 2035 weichen
  nur Dezember-Anteil und Berater ab (13,5 → 13,3 %, 5,7 → 5,9 %), weil zwei Seeds dort schon in Rang 3 sind.
- **Beförderungsjahre** unverändert: active Rang 3 ab 2036, Rang 4 ab 2040; greedy Rang 3 ab 2040 (Median).

| active (Median) | Ansatz | Quote | Rate |
|---|---|---|---|
| 2037 (Rang 3) | 1,88 → 1,94 Mrd. € | 100 → 100 % | 1,41 → 1,36 Mio. €/s |
| 2039 (Rang 3) | 5,50 → 5,50 Mrd. € | 87,6 → 92,1 % | 3,63 → 3,92 Mio. €/s |
| 2040 (1. Jahr Rang 4) | 5,59 → 7,21 Mrd. € | 100 → 100 % | 23,3 → 24,7 Mio. €/s |
| 2042 | 142,1 → 138,5 Mrd. € | 100 → 100 % | 67,5 → 133,1 Mio. €/s |
| 2044 | 276,4 → 328,2 Mrd. € | 80,0 → 99,5 % | 115,3 → 190,8 Mio. €/s |
| 2046 | 353,1 → 498,5 Mrd. € | 70,8 → 57,1 % | 169,4 → 214,3 Mio. €/s |

| greedy (Median, Rang 3) | Ansatz | Rate |
|---|---|---|
| 2041 | 653 → 653 Mio. € | 816 → 847 Tsd. €/s |
| 2043 | 2,55 → 2,66 Mrd. € | 2,22 → 2,29 Mio. €/s |
| 2046 | 5,69 → 5,80 Mrd. € | 3,74 → 3,83 Mio. €/s |

Rang 3 wird leicht schneller (active: „übertrifft“ in Rang 3 in 3 statt 1 Seed schon im 2. Jahr, Rate −4 bis +8 %),
Rang 4 deutlich reicher ab dem 3. Jahr (Aufsichtsrat, Netzwerkpflege, Ausgabereste 50 %). „Herausragend“ in Rang 4:
Jahr 4/4/3/4/4 statt 4/4/4/4/4 (Rang 5 bleibt gesperrt).

## 22. Rang 4 Schwellen nach Netzwerk, Orden und Grundrate nachgezogen (15.12.2026)

Netzwerk-Ebenen (§21), Orden-Boni (§20) und die höhere Grundrate (§18) haben Rang 4 beschleunigt:
Mit 90 / 300 Mrd. € erreichte active „übertrifft“ in zwei von fünf Seeds schon im 2. Jahr und „herausragend“
einmal im 3. Jahr. Ziel bleibt: „übertrifft“ nicht vor dem 3. Jahr, „herausragend“ nicht vor dem 4. Jahr.

Messung `runCampaign`, Seeds 1–5, 22 Jahre, Angabe `Eintritt:übertrifft/herausragend` (Jahr im Rang):

| Rang 4 `appraisal` | active |
|---|---|
| 90 / 300 Mrd. € (alt) | 2040:3/4 2041:2/4 2039:2/3 2041:3/4 2039:3/4 |
| 120 / 360 Mrd. € | 2040:3/4 2041:3/4 2039:2/3 2041:3/4 2039:3/4 |
| **160 / 500 Mrd. € (neu)** | 2040:3/5 2041:3/5 2039:3/4 2041:3/5 2039:3/5 |
| 200 / 600 Mrd. € | 2040:3/5 2041:3/5 2039:3/4 2041:4/5 2039:3/5 |

greedy erreicht Rang 4 erst 2045 bis 2047 und in 22 Jahren keine höhere Beurteilung. Die Schwellen wirken nur
auf die Beurteilung (Rang 5 ist gesperrt); der Spielverlauf bleibt gleich.

## 23. Weihnachtsfeier im Spiel-Dezember (15.12.2026)

Entscheidung der Spielleitung (Weihnachts-Gimmicks, GDD 14): Einmal je Haushaltsjahr kann im Dezember des
Spielkalenders die Weihnachtsfeier beantragt werden. Alles andere (Baum, Mützen, Flurfunk, Ticker, Lametta) ist rein
kosmetisch und hängt am echten Datum; es berührt den Spielkern nicht.

- **Werte** (`XMAS_PARTY` in `src/content/balance.ts`): Kosten 4 % des Ansatzes (mindestens 500 €), sofort als
  Mittelabfluss verbucht; danach Glühweinrausch ×1,5 auf alle Raten für 20 Spielsekunden (der Dezember dauert 60);
  bei etwa jeder vierten Feier (25 %) Pressefotos mit +15 % Skandal und eigenen Schlagzeilen. Der Rausch zählt nicht
  zur Grundrate der Bedarfsanmeldung (`capacityRate`) und endet am Jahresabschluss.
- **Zufall:** Ob Fotos auftauchen, folgt aus einem Hash von Namens-Seed und Haushaltsjahr (wie bei Komet), nicht aus
  `state.rng`. Ein erster Entwurf zog `random(state)`; das verschob den Zufallsstrom und würfelte den ganzen weiteren
  Verlauf um (active: Rang 4 in Seed 1–3 im Median von 2040 auf 2041). Mit dem Hash bleiben Prüfungen, Unfälle und
  Bescheide gleich, es wirken nur Kosten, Rausch und Skandal.
- **Bot:** Der aktive Bot (`react` in `scripts/sim/bot.ts`) feiert, sobald es geht, wenn die Kasse reicht und ein
  Pressefoto den Skandal nicht in die Hauptstadtpresse trägt. Idle und greedy feiern nicht.

**`npm run sim -- --seeds 3 --years 14 --summary`, vorher → nachher (Median):**

- **idle und greedy:** alle Zeilen identisch.
- **active, Rang 1:** 2027 100 % am 06.12. → 05.12., sonst gleich; 2028 identisch; 2029 gleicher Ansatz
  (234.256 €), Rate 205 → 190 €/s, Anträge 8 → 7; 2030 Ansatz 651.653 → 754.546 €, Quote 100 → 100 %, Skandalspitze
  36 → 76 % (ein anderer Antragspfad, zwei Rügen statt keiner). Die Unterschiede in Rang 1 kommen nur von der
  Feier selbst (Abfluss, Rausch, Skandal) und den Entscheidungen des Bots danach.
- **active, Beförderungen (Median Seeds 1–3):** Rang 2 ab 2031 → 2031, Rang 3 ab 2036 → 2035, Rang 4 ab 2040 →
  2040.

**Beförderungsjahre active, Seeds 1–8, vorher → nachher:**

| Seed | Rang 2 | Rang 3 | Rang 4 |
|---|---|---|---|
| 1 | 2031 → 2031 | 2036 → 2035 | 2040 → 2040 |
| 2 | 2032 → 2031 | 2036 → 2035 | 2041 → 2039 |
| 3 | 2031 → 2031 | 2035 → 2036 | 2039 → 2040 |
| 4 | 2031 → 2032 | 2037 → 2037 | 2041 → 2041 |
| 5 | 2031 → 2031 | 2035 → 2035 | 2039 → 2040 |
| 6–8 | gleich | gleich | gleich |
| **Median** | **2031 → 2031** | **2036 → 2036** | **2040,5 → 2040** |

Einzelne Seeds verschieben sich um ein Jahr in beide Richtungen (die Feier ist ein kleiner Anstoß in einem
chaotischen Verlauf), der Median bleibt. Die Feier ist damit ein netter Dezember-Knopf, aber kein Pflichtzug: Wer
den Ansatz ohnehin ausschöpft, gewinnt nur den kurzen Rausch und riskiert Pressefotos.

## 24. Handarbeit am Ofen: Schaufeln, Kombo, Sonderscheine, Brenngut (17.12.2026)

Entscheidung der Spielleitung (GDD 5.2): Der Knopf „Geldschein verbrennen“ wurde ab Rang 2 bedeutungslos (höchstens
rund 100 € je Klick bei Ansätzen von Millionen bis 10¹¹ €). Gebaut wurden Ausrüstung der Belegschaft, Klick-Kombo,
Sonderscheine und Brenngut je Rang, bewusst kein „Klick = % der €/s“.

- **Werte** (`HANDWORK` in `src/content/balance.ts`, Stufen in `src/content/handwork.ts`):

  | Rang | Stufe 1 (je Kopf und Klick · Preis) | Stufe 2 |
  |---|---|---|
  | 1 | Schaufel: 0,6 ‰ Sollrate · 4 % Ansatz, mind. 1.500 € | Schubkarre: 1,5 ‰ · 8 %, mind. 6.000 € |
  | 2 | Gabelstapler: 0,6 ‰ · 4 %, mind. 40.000 € | Förderband: 1,5 ‰ · 8 %, mind. 150.000 € |
  | 3 | Muldenkipper: 0,15 ‰ · 4 %, mind. 10 Mio. € | Schaufelradbagger: 0,4 ‰ · 8 %, mind. 40 Mio. € |
  | 4 | Rohrpost-Großanlage: 0,05 ‰ · 4 %, mind. 200 Mio. € | Pipeline: 0,12 ‰ · 8 %, mind. 800 Mio. € |

  Die Anteile je Kopf sinken mit dem Rang, weil die Belegschaft wächst (active am Rangende etwa 21 / 17 / 66 / 200
  Köpfe). Mit voller Ausrüstung bringt ein Klick ohne Kombo etwa 2–4 % der Sollrate einer Sekunde, mit 4 Klicks/s und
  Kombo ×3 also rund ein Drittel der Sollrate obendrauf. Kombo: 10 Stapel, Abbau 3,5/s, Verfall nach
  2 s, ×3 (Dezember ×4), höchstens ein zählender Klick je 0,1 s. Sonderschein: alle 120–300 s, 10 s sichtbar, 50 %
  Klickrausch ×7 für 15 s, 50 % Sofortabfluss 60 s Rate. Goldene Schaufel: Ausrüstung ×1,25.
- **Skandal:** nur der Grundanteil (wie bisher `scandalForClick`), im Dezember mal Kombo. Ohne diese Trennung hätte
  schon der erste Klick mit Pipeline den Skandal an die Decke gesetzt.
- **Zufall:** Sonderscheine laufen über einen Hash (Namens-Seed, laufende Nummer), nicht über `state.rng`; die Uhr
  läuft auch für idle und greedy, die sie nie anklicken. Ergebnis: deren Läufe bleiben bitgleich.
- **Bot:** neue Strategie `clicker` in `scripts/sim/bot.ts`: wie active, aber 4 Klicks/s, beschafft Ausrüstung,
  sobald die Kasse reicht, sammelt Sonderscheine ein und rechnet beim Sondermittel-Antrag die Klicks mit. active
  beschafft keine Ausrüstung und klickt keine Sonderscheine; mit 3 Klicks/s baut active keine Kombo auf (Abbau 3,5/s).

**`npm run sim -- --seeds 3 --years 14 --summary`, vorher → nachher (Median):**

- **idle, greedy, active:** alle Zeilen identisch.
- **clicker (neu):** Rang 2 ab 2031, Rang 3 ab 2035, Rang 4 ab 2039 (active: 2031 / 2035 / 2040). Ansatz 2028
  106.480 € (active 88.000 €), 2032 3,53 Mio. € (2,41 Mio. €), 2036 2,27 Mrd. € (821 Mio. €), 2040 80,2 Mrd. € im
  zweiten Jahr in Rang 4 (active 5,5 Mrd. € im ersten). Skandalspitzen im selben Bereich wie active (14–67 %), keine
  U-Ausschüsse.

**active gegen clicker, Seeds 1–8, 14 Jahre:**

| Kennzahl | active | clicker |
|---|---|---|
| Abfluss 2027 (gleicher Startansatz 40.000 €), Median | 44.000 € | 53.240 € (+21 %) |
| Abfluss ÷ Startansatz, Mittel über alle Jahre | 1,58 | 1,72 (+9 %) |
| Abfluss ÷ Startansatz, Median | 1,33 | 1,40 (+5 %) |
| Sondermittel (Summe) | 307 | 393 |
| U-Ausschüsse / Rügen (Summe) | 7 / 44 | 3 / 39 |
| Skandalspitze je Jahr, Median | 46 % | 44 % |

| Seed | Rang 2 | Rang 3 | Rang 4 |
|---|---|---|---|
| 1 | 2031 → 2031 | 2035 → 2035 | 2040 → 2038 |
| 2 | 2031 → 2031 | 2035 → 2035 | 2039 → 2039 |
| 3 | 2031 → 2031 | 2036 → 2035 | 2040 → 2039 |
| 4 | 2032 → 2031 | 2037 → 2037 | 2041 → 2041 |
| 5 | 2031 → 2031 | 2035 → 2035 | 2040 → 2038 |
| 6 | 2031 → 2031 | 2036 → 2036 | 2041 → 2040 |
| 7 | 2032 → 2031 | 2036 → 2035 | 2041 → 2039 |
| 8 | 2031 → 2031 | 2036 → 2035 | 2040 → 2038 |
| **Median** | **2031 → 2031** | **2036 → 2035** | **2040 → 2039** |

(active → clicker.) Wer fleißig klickt, leert die Kasse früher und holt sich mehr Sondermittel; das ergibt im
Mittel knapp 10 % mehr Abfluss je Jahr (im ersten Jahr gut 20 %) und über die Laufbahn etwa ein Jahr Vorsprung bis
Rang 4. Die Schaufel ersetzt keine Kanäle: Geld für Klicks fehlt beim Kaufen, der clicker hat im ersten Jahr die
kleinere Grundrate (7,2 statt 23 €/s). Eine erste Fassung mit doppelten Anteilen je Kopf brachte Rang 4 zwei Jahre
früher (2037/2038) und Jahresabflüsse bis ×5 gegenüber active; das war zu viel.

## 25. Schaufeln verstärkt: Anteil je Kopf ×1,5 (17.12.2026)

Die Spielleitung wollte, dass sich fleißiges Klicken stärker lohnt. Alle `perHead`-Werte der Ausrüstung
(`src/content/handwork.ts`) sind ×1,5. Messung `runCampaign`, Seeds 1–8, 16 Jahre, active gegen clicker:

| Faktor | Rang 4 active (Median) | Rang 4 clicker (Median, je Seed) | clicker / active im selben Rang und Jahr (Median) |
|---|---|---|---|
| ×1 (vorher) | 2040 | 2039 (2038 … 2041) | 1,45 |
| **×1,5 (neu)** | 2040 | 2039 (2038 … 2039) | 1,66 |
| ×2 | 2040 | 2038 (2038 … 2039) | 1,82 |

Mit ×2 käme Rang 4 im Median ein weiteres Jahr früher; ×1,5 hält den Median bei 2039 und streut weniger nach hinten.
idle, greedy und active bleiben unverändert (sie kaufen keine Ausrüstung).

## 26. Affären und Sondervorhaben: Abgabe, Schutzausrüstung, Dividenden, Panzer, Segelschulschiff (17.12.2026)

Entscheidung der Spielleitung (GDD 6.5): fünf Skandalmechaniken nach bekannten Mustern, verfremdet. Leitlinie fürs
Balancing: Alles ist Mittelabfluss in Einmalbeträgen (Anteile am Ansatz, `spend`, gedeckelt durch die Kasse), keine
neuen Dauerraten. So bleiben Grundrate, Bedarfsanmeldung und Beurteilung unberührt, und die Affären sind ein Werkzeug
für Jahre mit Haushaltsrest, kein Pflichtzug.

- **Werte** (`src/content/affairs.ts`):

  | Vorhaben | ab Rang | Abfluss | Risiko |
  |---|---|---|---|
  | Infrastrukturabgabe | 3 | Planung 4 % (mind. 20 Mio. €), früh unterschrieben 12 % + Einführung 15 %, abgewartet 8 % | gekippt (50 %) nach früher Unterschrift: 25 % Entschädigung, Skandal +100 % (U-Ausschuss) |
  | Schutzausrüstung | 2, Krisenjahr | 10 % sofort, 3 × 20 % Lager, 40 % Entsorgung (jeweils vom Kaufpreis) | 50 %: Maskenaffäre nach 0,5–1,5 Jahren, Skandal +35 %, Lobby +15 % |
  | Dividendenkarussell | 2, ~60 % der Jahre | 6 % je Auszahlung | ab der 3. in Folge nach 2–2,5 Jahren: Skandal +40 %, 2 Rügen |
  | Schützenpanzer | 4 | 4 % (mind. 200 Mio. €), dann 1,5 % je 120 s | Skandal +4 % / +6 % beim Ausmustern |
  | Segelschulschiff | 2 | 2 % Ansatz, insgesamt ×20 über 8 Phasen à 90 s | Nachträge je +3 %, Werftinsolvenz +8 % |

- **Zufall:** nur Hash aus Namens-Seed und Schlüssel (Krisenjahr, Antragsmonat, Urteil, Provision, Ermittlungsverzug,
  Mängel), nie `state.rng`. Prüfungen, Unfälle und Bescheide bleiben dieselben; es wirken nur die Beträge, der
  Skandal und die Entscheidungen des Bots danach.
- **Bot** (`scripts/sim/affairBot.ts`, nur active und clicker): beauftragt Schiff, Abgabe und Panzer, sobald der
  Skandal unter 45 % liegt, kein U-Ausschuss läuft und der Preis höchstens 30 % der Kasse ist; bewilligt Nachträge
  unter denselben Bedingungen; unterschreibt die Abgabe **nie** vor dem Urteil (risikoscheu); zahlt Erstattungen aus,
  außer die nächste Auszahlung würde die Staatsanwaltschaft auslösen (dann prüfen, wenn die Vorgänge reichen); lehnt
  Schutzausrüstung ab 30 % Skandal ab. idle und greedy entscheiden keine Anträge: Die Genehmigungsfiktion zahlt aus,
  ab der dritten Auszahlung ermittelt die Staatsanwaltschaft.

**`npm run sim -- --seeds 3 --years 16 --summary`, vorher → nachher (Median):**

- **Rang 1 (alle Strategien):** identisch (die Affären beginnen ab Rang 2 bzw. im 4. Haushaltsjahr).
- **idle:** Rang 2 ab 2035 → 2035. Ab 2036 kleine Verschiebungen durch ausgezahlte Erstattungen (Rate 539 → 517 €/s
  2036, Ansatz 2041 3,36 → 5,27 Mio. €, Skandalspitze 2042 24,9 → 36,0 %).
- **greedy:** Rang 2 ab 2033 → 2033, Rang 3 ab 2040 → 2040. In 2040 ein U-Ausschuss mehr (Genehmigungsfiktion, dritte
  Auszahlung), Ansatz 2042 1,33 → 1,34 Mrd. €.
- **active:** Rang 2 ab 2031 → 2031, Rang 3 ab 2035 → 2036, Rang 4 ab 2040 → 2039.
- **clicker:** Rang 2 ab 2031 → 2031, Rang 3 ab 2035 → 2035, Rang 4 ab 2039 → 2039.

**Beförderungsjahre, Seeds 1–8, 18 Jahre, vorher → nachher** (Beurteilung in Rang 4: Jahr im Rang mit „übertrifft“
/ „herausragend“):

| Seed | active Rang 2 / 3 / 4 | active R4 übertrifft / herausragend | clicker Rang 2 / 3 / 4 |
|---|---|---|---|
| 1 | 2031 / 2035 / 2040 → 2031 / 2036 / 2040 | J3 / J5 → J4 / J5 | 2031 / 2035 / 2038 → 2031 / 2035 / 2039 |
| 2 | 2031 / 2035 / 2039 → gleich | J3 / J5 → J3 / J4 | 2031 / 2035 / 2039 → gleich |
| 3 | 2031 / 2036 / 2040 → 2031 / 2036 / 2039 | J3 / J4 → J3 / J5 | 2031 / 2035 / 2039 → gleich |
| 4 | 2032 / 2037 / 2041 → 2032 / 2037 / 2040 | J3 / J4 → J3 / J4 | 2031 / 2037 / 2041 → 2031 / 2037 / 2040 |
| 5 | 2031 / 2035 / 2040 → 2031 / 2035 / 2039 | J3 / J4 → J3 / J4 | 2031 / 2035 / 2038 → 2031 / 2035 / 2039 |
| 6 | 2031 / 2036 / 2041 → gleich | J3 / J4 → J3 / – | 2031 / 2036 / 2040 → 2031 / 2036 / 2039 |
| 7 | 2032 / 2036 / 2041 → 2032 / 2036 / 2040 | J3 / – → J3 / J4 | 2031 / 2035 / 2039 → gleich |
| 8 | 2031 / 2036 / 2040 → gleich | J3 / J4 → J3 / J4 | 2031 / 2035 / 2038 → gleich |
| **Median** | **2031 / 2036 / 2040 → 2031 / 2036 / 2040** | **J3 / J4 → J3 / J4** | **2031 / 2035 / 2039 → 2031 / 2035 / 2039** |

U-Ausschüsse / Rügen active (Summe Seeds 1–8): 10 / 56 → 8 / 63; clicker: 3 / 53 → 3 / 55.

Was der Bot mitmacht (active, Seeds 1–8, nach 18 Jahren): Segelschulschiff in allen Seeds in Dienst gestellt
(Orden „Schöner als neu“), Abgabe in 6 Seeds eingeführt und in 2 gekippt (ohne Unterschrift, also nur
+5 % Skandal), Panzer 8–31 Nachrüstungsrunden, Schutzausrüstung 2–8 Lieferungen (1–3 Maskenaffären), Erstattungen
2 ausgezahlt und 4–7 geprüft, keine Ermittlung. „Systemrelevant“ (3 von 5) bekommt der Bot zwischen 2032 und 2041,
weil er Schiff, Schutzausrüstung und Auszahlung mitnimmt.

Einzelne Seeds verschieben sich um ein Jahr (meist Rang 4 ein Jahr früher: Panzer und Abgabe bringen in Jahren mit
Haushaltsrest Milliarden auf die Quote), die Mediane bleiben. Die Abgabe mit früher Unterschrift ist die einzige
Wette mit echtem Einsatz: im Mittel +27 % gegen +8 % des Ansatzes, aber bei jedem zweiten Urteil ein U-Ausschuss.
