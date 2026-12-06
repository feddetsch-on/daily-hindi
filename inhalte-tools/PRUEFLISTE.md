# Prüfliste Inhaltspaket v1 (contentVersion 2026-12-06.1)

Stand 06.12.2026 (`contentVersion` 2026-12-06.1, Nachlieferung Stufe 1/2). **Alle Items sind `draft: true`**. Für v1 gibt es keinen externen Reviewer; Drafts dürfen im Paket stehen, CI-Regel 6.10 gilt als Warnung. Eine leere Freigabeliste liegt in `freigabe.json`.
Ein späteres optionales Review trägt `reviewed.by`/`date` in `freigabe.json` ein; `build_daten.py` kann das später auf die Items anwenden.

## A. Allgemeine Prüfpunkte (gelten für das ganze Paket)

1. **Strichdaten (54 Zeichen)**: konstruiert aus dem Skelett der Noto Sans Devanagari, Strichgruppierung/Reihenfolge nach üblicher Schreibweise (Kopfstrich zuletzt). Reihenfolge und Richtung **nicht** von Lehrkraft/Muttersprachler geprüft. Skelettierung hat kleine Schleifen/Haken stellenweise vereinfacht (z. B. Schleife bei द/ग, Haken am Strichende bei ण/न/म/भ).
2. **Umschriften** (`translit.de`/`translit.iast`) sind regelbasiert erzeugt (`umschrift.py`: Schwa-Tilgung als Heuristik, Nasalierung, Gleitlaut). Stichprobe durch Muttersprachler/Kenner empfohlen, besonders Schwa-Tilgung und Aussprache von Lehnwörtern.
3. **Sätze/Dialoge/Geschichten** sind selbst formuliert (A1, Alltagsregister, आप). Natürlichkeit bitte prüfen lassen; Fragen/Antworten sind mc-Fragen auf Deutsch.
4. **Deutsche Wortglossen** an Formen (`words[].de`) sind knapp und grammatisch vereinfacht.

## B. Einzelne markierte Punkte

Lehnwort-Genus (बाथरूम, टीवी, फ़ोन) ist für v1 als maskulin festgelegt (mit `notes`), daher nicht mehr auf dieser Prüfliste.

Erledigt am 06.12.2026:
- `sent.a1.045` „मेरा एक छोटा भाई है।“ bestätigt: übliche Form für „Ich habe einen jüngeren Bruder“ (Besitz mit मेरा + एक). Hinweis entfernt.
- `sent.a1.057` umgeschrieben zu „बच्चे ऊपर छत पर हैं।“ (Die Kinder sind oben auf der Dachterrasse.), Stufe 2. Hinweis entfernt.

Neu zu prüfen (Nachlieferung, alle `draft: true`):
- Neue Texte Stufe 1/2 (Sätze `sent.a1.060`–`092`, Dialoge `dlg.a1.012`–`021`, Geschichten `story.a1.005`–`008`): Natürlichkeit durch Muttersprachler.
- `dlg.a1.021`: Großmutter sagt तुम, Enkel sagt आप (bewusst, in `situationDe` erklärt).
- `pronunciationDe` an allen 54 Zeichen: konstruiert, Stichprobe durch Kenner empfohlen.

## C. Zeichen mit besonderer Unsicherheit

- `char.ri`: ऋ wird im Hindi meist „ri“ gesprochen; Schreibreihenfolge der Glyphe unsicher (PRÜFEN).
- `char.nga`: Der Punkt rechts im Zeichen ist als eigener kurzer dritter Strich (nach dem Kopfstrich) enthalten; seine Position in der Reihenfolge ist Konvention.
- `char.nya`: ञ ist selten; Schreibreihenfolge unsicher (PRÜFEN).
- `char.ba`: ब: Diagonale im Inneren der Schleife, Reihenfolge unsicher (PRÜFEN).
- `char.ssa`: ष: Schreibreihenfolge der Diagonale unsicher (PRÜFEN).
- `char.la`: ल: neu geordnet (Haken → Schleife → Verbindung zum Stamm), PRÜFEN.
- `char.matra.uu`: ू: Startpunkt unsicher (PRÜFEN).
- Korrekturliste der Nachlieferung: `STRICHKORREKTUREN.md`.

## D. Alle Zeichen

Alle 54 Zeichen: Strichreihenfolge/-richtung zu prüfen (siehe A.1). IDs: `char.a`, `char.aa`, `char.i`, `char.ii`, `char.u`, `char.uu`, `char.ri`, `char.e`, `char.ai`, `char.o`, `char.au`, `char.ka`, `char.kha`, `char.ga`, `char.gha`, `char.nga`, `char.ca`, `char.cha`, `char.ja`, `char.jha`, `char.nya`, `char.tta`, `char.ttha`, `char.dda`, `char.ddha`, `char.nna`, `char.ta`, `char.tha`, `char.da`, `char.dha`, `char.na`, `char.pa`, `char.pha`, `char.ba`, `char.bha`, `char.ma`, `char.ya`, `char.ra`, `char.la`, `char.va`, `char.sha`, `char.ssa`, `char.sa`, `char.ha`, `char.matra.aa`, `char.matra.i`, `char.matra.ii`, `char.matra.u`, `char.matra.uu`, `char.matra.ri`, `char.matra.e`, `char.matra.ai`, `char.matra.o`, `char.matra.au`
