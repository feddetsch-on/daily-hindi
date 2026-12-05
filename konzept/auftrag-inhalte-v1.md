# Auftrag: erste Datenbasis (Inhalte v1)

**An:** Inhalte-Bot
**Stand:** 05.12.2026, gemäß Konzept-Spezifikation **v0.3** (abgenommen)
**Normatives Schema:** Kapitel 6 in `/workspace/hindi-lern-app/konzept/spezifikation.md` (`schemaVersion` 1.0.0). Dieses Kapitel ist verbindlich (Felder, Typen, IDs, `translit`, `source`, Wort-Tokenisierung, Strichdaten). Hier steht nur der **Auftragsumfang** für das erste Paket.

## Lieferort und Form

Zielverzeichnis: **`/workspace/hindi-lern-app/daten/`**

```
/workspace/hindi-lern-app/daten/
  manifest.json
  characters.json
  vocab.json
  sentences.json
  dialogues.json
  stories.json
```

Nur statisches JSON, UTF-8, NFC-normalisiert, stabile IDs, keine Audiodateien, keine zur Laufzeit zu erzeugenden Felder. Jede Hindi-Zeichenkette hat `translit.de` und `translit.iast`. Jedes Item hat `level`, `tags` und `source` (inkl. `license`, `reviewed`). Vor Abgabe: gegen das Schema aus Kapitel 6 validieren. Ungeprüfte Items als `draft: true` markieren oder nach 6.10 mit `reviewed.date` versehen.

## Thema und Stufe

- Stufe: **A1**
- Thema ausschließlich: **Familie und Alltag zu Hause** (Verwandte, Wohnräume, typische Handlungen und Gegenstände im Haus, einfache Alltagsdialoge zu Hause). Keine Themen wie Einkaufen, Wege, Behördliches, Reisen – das kommt in einer späteren, gezielten Erweiterung.
- Register: Alltags-Hindi; in Dialogen Standard-Anrede **आप**, andere Höflichkeitsstufen nur bewusst und getaggt.
- Tags z. B. `familie`, `alltag`, `zuhause` plus feinere Labels nach Bedarf.

## 1. Zeichen (`characters.json`) – Buchstaben-MVP

Aufnehmen, jeweils mit **pflichtigen Strichdaten** im Schema-Format (`strokes` mit `order`, `dir`, `points` im Einheitsquadrat 0–1):

**Standard-Vokale (unabhängig, `type: vowel`):**
अ आ इ ई उ ऊ ऋ ए ऐ ओ औ

**Standard-Konsonanten (`type: consonant`):**
क ख ग घ ङ च छ ज झ ञ ट ठ ड ढ ण त थ द ध न प फ ब भ म य र ल व श ष स ह

**Matras (`type: matra`, Strichdaten der Matra selbst; Übung typischerweise an einem Träger-Konsonanten, Standard **क**):**
ा ि ी ु ू ृ े ै ो ौ

Das ist die traditionelle Grundtabelle (11 unabhängige Vokale, 33 Konsonanten, 10 Matras). ⚠️ Zählweise und Strichreihenfolge fachlich unsichere Stellen im Item mit `notes` und klarer Markierung versehen, nicht stillschweigend erfinden.

**Nicht in diesem Paket:** Konjunkte (`conjunct`); Nukta-Buchstaben; eigene Karten für ं ँ ः ्. Der Schema-Typ `conjunct` darf ungenutzt bleiben.

Jedes Zeichen: `id` (z. B. `char.ka`, `char.matra.ii`), `glyph`, beide Umschriften, `level: "A1"`, `tags`, `strokes`, `source`.

## 2. Texte und Wortschatz – Mengen als Richtwerte

Keine belegte Norm; Ziel ist ein erstes, übbares A1-Paket zum festgelegten Thema. Abweichungen kurz begründen.

| Datei | Richtwert | Vorgaben |
|---|---|---|
| `vocab.json` | ca. **120–180** Kernwörter | Bedeutung(en) auf Deutsch, Wortart, bei Nomen Genus wenn sicher (sonst `null` und markieren). Beispielsatz erwünscht. `acceptedVariants` wo nötig. `difficulty` 1–5, passend zu A1. |
| `sentences.json` | ca. **40–60** Sätze | Je Satz `words` (vorab tokenisiert, `vocabId` wenn das Wort in `vocab.json` steht), mindestens eine Verständnisfrage (`mc` oder `tf`). |
| `dialogues.json` | ca. **8–12** kurze Dialoge | Alltag zu Hause. Fürs Sprechen v1: der Lernende sieht vor dem Versuch **nicht** das Hindi, sondern den **deutschen Satz** (`de`) und/oder `situationDe`. `hi` + `expectedVariants` sind der Soll-Text. `learnerRole` setzen. `words` und optional Fragen für Lesen/Hören. |
| `stories.json` | ca. **3–5** sehr kurze Geschichten | Mehrere Absätze, `words`, mindestens zwei Verständnisfragen pro Geschichte. |

Sätze, Dialoge und Geschichten sollen den Wortschatz des Pakets nutzen (nicht mit vielen Wörtern außerhalb arbeiten). Wörter, die in Texten vorkommen, aber noch nicht in `vocab.json` stehen, entweder dort ergänzen oder am Wort die Felder für „In Vokabeln übernehmen“ mitliefern (`hi`, `translit`, `de`).

## Qualitätsregeln (verbindlich)

1. **Keine Fakten erfinden.** Keine unsicheren Übersetzungen, Genera, Umschriften, Beispielsätze oder Strichreihenfolgen als Gewissheit ausgeben.
2. **Unsicheres markieren:** im Feld `notes` und/oder `reviewed` offen lassen und `draft: true`, plus kurze Begründung. Lieber eine Lücke oder ein Draft als eine erfundene Form.
3. **Schema-Validierung** vor Abgabe; ungültige Dateien gelten als nicht geliefert.
4. Nur originäre oder klar lizenzierte Inhalte; Herkunft in `source` nachvollziehbar. Lizenzvorgabe für selbst erzeugte Inhalte: **CC BY 4.0**. Keine fremden Lehrbuch- oder Webtexte ohne geprüfte Lizenz.
5. Keine Konjunkte im Zeichenpaket. Keine Audio- oder Bilddateien in diesem Auftrag.
6. IDs nie wiederverwenden. `contentVersion` im Manifest setzen (z. B. `2026-12-05.1`).

## Abnahme der Lieferung

Vollständig ist das Paket, wenn alle sechs Dateien am Zielpfad liegen, das Schema erfüllen, den Zeichenumfang (Vokale, Konsonanten, Matras inkl. Strichdaten) abdecken, die Richtwerte für Texte/Wortschatz in der angegebenen Größenordnung erreichen und Unsicheres ausgewiesen ist – nicht, wenn jedes einzelne Wort „fertig geprüft“ wirkt, aber stillschweigend geraten wurde.
