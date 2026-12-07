# Stitch-Exporte

Exporte aus Google Stitch zum Briefing [../STITCH.md](../STITCH.md).

| Datei | Inhalt | Stand |
|---|---|---|
| `design-system.md` | Design-System von Stitch (Farben, Typografie, Abstände, Regeln) | passt zum Briefing |
| `hauptbildschirm_desktop/code.html` | Hauptbildschirm Desktop als HTML + Tailwind | **veraltet im Inhalt**: noch die Gemeinde-Version, Stil passt |
| `hauptbildschirm_desktop/screenshot.png` | Screenshot davon (1440 px breit) | – |

**Hinweis:** `code.html` lädt Tailwind und die Schriften per CDN. Offline oder ohne Internetzugang wird die Seite ungestylt angezeigt.
Im Spiel binden wir Tailwind und die Schriften lokal ein (siehe [../TECH.md](../TECH.md)).

## Bewertung des ersten Entwurfs

Gut:
- Die Regeln aus dem Briefing sind eingehalten: keine Rundungen, keine Verläufe, harte Schatten, 4-px-Raster.
- Die beiden Bildsprachen (Papierformulare und AmtOS-Statusleiste) funktionieren zusammen.
- Pixel-Icons liegen als Inline-SVG vor und lassen sich direkt weiterverwenden.

Nachbessern:
- Texte auf Bundesbehörde umstellen (neuer Prompt 4.1).
- Das Skandal-Meter zeigt nur farbige Zonen und keine echte Füllhöhe.
- Pixelify Sans im Fettschnitt ist schlecht lesbar: Das „G“ sieht wie ein „B“ aus. Nur Schnitt 400 verwenden (siehe [../STITCH.md](../STITCH.md)).
- Unter dem Layout bleibt bei 1440×900 viel leere Holzfläche. Die Iso-Szene sollte die volle Höhe nutzen.
