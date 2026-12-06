# Strichdaten: Prüfung und Korrekturen (Nachlieferung 2026-12-06)

Geprüft: alle 54 Zeichen aus `daten/characters.json`. Kontrollbilder: `python3 render_strokes_svg.py` erzeugt SVG und PNG in `work/svg/`
(Glyphe grau hinterlegt, Striche farbig, Punkt und Nummer am Startpunkt, Pfeil am Ende, `dir` neben der Nummer).
`work/` ist Arbeitsverzeichnis und kann neu erzeugt werden.

## Einheitliche Konvention (auch in Spec 6.4)
- Körper zuerst (oben/links beginnend), dann senkrechter Stamm von oben nach unten, **Kopflinie zuletzt** (links nach rechts).
- Punkt (ङ) nach der Kopflinie.
- Kleine Spitzen/Knicke, die ohne Absetzen entstehen, gehören zum Hauptstrich (kein eigener Strich).
- ि: 1. senkrechter Strich links vom Träger (oben nach unten), 2. Bogen vom oberen Ende mit Haken nach links, über die Kopflinie nach rechts bis zum Träger. Geprüft: entspricht der Vorgabe, keine Änderung nötig.
- ी: 1. Bogen vom Träger über die Kopflinie nach rechts, 2. senkrechter Strich (oben nach unten).

## Korrekturen (in `strokes_def.py`)
| Zeichen | vorher | nachher |
|---|---|---|
| अ `char.a` | Mittelspitze der „3“ als eigener Strich 2 (5 Striche) | Spitze im Hauptstrich, „3“ in einem Zug (4 Striche) |
| आ `char.aa` | dito (6 Striche) | dito (5 Striche) |
| ओ `char.o` | dito (7 Striche) | dito (6 Striche) |
| औ `char.au` | dito (8 Striche) | dito (7 Striche) |
| उ `char.u` | Mittelspitze als eigener Strich (3 Striche) | im Hauptstrich (2 Striche) |
| ऊ `char.uu` | dito (4 Striche) | dito (3 Striche) |
| घ `char.gha` | Mittelstrichlein als eigener Strich (4) | im Hauptstrich (3) |
| ध `char.dha` | dito (4) | dito (3) |
| छ `char.cha` | Mittelstrichlein als eigener Strich (4) | im Hauptstrich (3) |
| ठ `char.ttha` | Kreis (1), dann Ansatz von der Kopflinie (2) | Ansatz von der Kopflinie und Kreis in einem Zug, wie bei ट/ड/ढ (2 Striche inkl. Kopflinie) |
| ऋ `char.ri` | Bogen zum Stamm und Diagonale nach links unten getrennt (5) | ein Zug wie bei र (4) |
| ल `char.la` | Verbindung Stamm→Schleife (1), innerer Haken (2) | innerer Haken → große Schleife (1), Verbindung zum Stamm (2) |

Kein Einfluss auf den Abgleich in der App: `match.ts` wertet die Strichzahl nicht (Punktwolken-Vergleich), die App nutzt die Reihenfolge nur als Hinweis.

## Ohne Änderung, aber unsicher (PRÜFEN, auch in `notes` bzw. PRUEFLISTE)
- ू `char.matra.uu`: ein Strich, beginnt am rechten Schwanzende. Ob in der Schule am Träger/an der Schleife begonnen wird, ist nicht sicher belegt.
- े/ै/ो/ौ (Haken über der Kopflinie): beginnen am freien oberen Ende und laufen zur Kopflinie. Das ist die gewählte Konvention; die Gegenrichtung ist auch verbreitet.
- ऋ, ञ, ब, ष, ल: Reihenfolge weiterhin nicht fachlich geprüft.
- Blob-artige Knoten (म, न, भ, स, र, ग): Skelett vereinfacht die kleine Schleife zu einem Punkt bzw. Knick.
