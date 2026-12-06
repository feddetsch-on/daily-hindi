# Inhaltspaket v1 – Werkzeuge, Konventionen, Herkunft

Paket: `/workspace/hindi-lern-app/daten/` (manifest, characters, vocab, sentences, dialogues, stories).
Werkzeuge liegen hier (`inhalte-tools/`), **nicht** in `daten/`. Es wurde nichts committet oder gepusht.

Paketstand: **schemaVersion 1.1.0**, **contentVersion 2026-12-06.1** (Nachlieferung Stufe 1/2, `pronunciationDe`, Strichkorrekturen). Die zwölf Rückfragen an den Manager sind entschieden (`RUECKFRAGEN.md`). Für v1 gilt CI-Regel 6.10 als Warnung; `draft: true` darf im Paket stehen.

## Neu bauen und prüfen
```
cd /workspace/hindi-lern-app/inhalte-tools
python3 make_schema.py        # schema/v1.1.0.json (JSON Schema Draft 2020-12, aus Kap. 6)
python3 make_strokes.py       # nur nötig bei Änderung der Strichdefinitionen (strokes_def.py) -> work/strokes.json
python3 build_daten.py        # erzeugt ../daten/*.json aus quelle_vokabeln.py, quelle_texte.py, work/strokes.json
python3 pruefe_inhalte.py     # Schema + Inhaltsprüfungen, Exit-Code 1 bei Fehlern
```
Abhängigkeiten: Python 3, `jsonschema`; für die Strichkonstruktion zusätzlich scikit-image, scipy, skan, numpy, Pillow, fontTools.

## Dateien
| Datei | Zweck |
|---|---|
| `quelle_vokabeln.py` | 175 Vokabeln (Quelltext, Reihenfolge = ID) + kuratierte Beispielsätze `EX` |
| `quelle_texte.py` | 92 Sätze, 21 Dialoge, 8 Geschichten, Formentabelle `FORMS` |
| `aussprache.py` | deutsche Aussprachehinweise je Zeichen (`pronunciationDe`) |
| `render_strokes_svg.py` | Kontrollbilder der Strichdaten aus `daten/characters.json` (SVG→PNG via cairosvg, `work/svg/`) |
| `STRICHKORREKTUREN.md` | Schreibkonvention und Korrekturliste der Strichdaten |
| `texte.py`, `umschrift.py` | Tokenisierung/Auflösung, Devanagari→IAST, IAST→de |
| `glyphs.py`, `render.py`, `edges.py`, `strokes_def.py`, `make_strokes.py`, `check_sheets.py`, `sheets.py`, `stroke_tools.py` | Strichkonstruktion (siehe unten) |
| `build_daten.py` | baut die JSON-Dateien |
| `schema/v1.1.0.json`, `make_schema.py` | maschinenlesbares Schema (1.1.0; `v1.0.0.json` bleibt als historischer Stand) |
| `freigabe.json` | optionale Freigabeliste (`reviewed.by`/`reviewed.date`, anfangs leer); IDs werden von `build_daten.py` synchronisiert, vorhandene Freigaben bleiben |
| `pruefe_inhalte.py` | Validierung |
| `PRUEFLISTE.md`, `RUECKFRAGEN.md` | Review-Punkte; Rückfragen (erledigt, Entscheidungen festgehalten) |

## Konventionen
**IDs**: `char.ka`, `char.matra.ii`, `vocab.0001…`, `sent.a1.001` (+ `.q1`), `dlg.a1.001` (Züge `t1…`), `story.a1.001` (Absätze `p1…`). IDs der Vokabeln folgen der Reihenfolge in `quelle_vokabeln.py` und dürfen nie umsortiert oder neu vergeben werden (neue Wörter nur hinten anhängen).

**translit.iast**: IAST in der *gesprochenen* Form: Schwa-Tilgung wird abgebildet (`kamrā`, nicht `kamarā`), Nasalierung `ṃ`/`ṅ`/`ñ`/`ṇ` (homorganisch vor Verschlusslaut, sonst `ṃ`; Chandrabindu wird wie Anusvara behandelt), vokalisches r als `r̥` (U+0325), Nukta-ड़/ढ़ als `ṛ`/`ṛh`, ज़ `z`, फ़ `f`. `छह` = `chah`.

**translit.de** (aus IAST abgeleitet, nur Kleinbuchstaben a–z): Langvokale werden **einfach** geschrieben (पानी → `pani`, wie das Beispiel in Kap. 6.5); ś/ṣ → `sch`, c → `tsch`, ch → `tschh`, j → `dsch`, jh → `dschh`, y → `j`, v → `w`, ṭ/ḍ/ṇ → t/d/n (Retroflexe nicht unterscheidbar), ṅ → `ng` (vor k/g: `n`), ñ → `n`, ṃ → `n`, ṛ (Nukta) → `r`, ज़ → `s`, फ़ → `f`, vokalisches r̥ → `ri`. `s` bleibt `s` (nicht `ss`: deutsche Leser sprechen anlautend/intervokalisch stimmhaft – bekannte Einschränkung).
`acceptedVariants.translitDe` enthält Doppelvokal-Schreibweisen (`paani`, `paanii`), soweit sie sich unterscheiden.
**Ausnahme Zeichenkarten (`characters.json`)**: dort schreibt `translit.de` Langvokale **doppelt** (`aa`, `ii`, `uu`), damit अ/आ, इ/ई, उ/ऊ unterscheidbar bleiben; ङ = `nga`, ञ = `nja`.

**Wort-Tokenisierung** (`words`): ein Eintrag je Leerzeichen-getrenntem Wort, Satzzeichen (`।`, `?`, `!`, `,`) werden nicht tokenisiert. `hi` ist die **Oberflächenform** im Text, `vocabId` verweist auf das **Lemma** (Infinitiv, Maskulin Singular Nominativ …). Jedes Wort des Pakets hat eine `vocabId`. Bei flektierten Formen steht in `de` eine kurze Formglosse. `requires` listet die Lemma-IDs.
Dialoge: `words` ist die Konkatenation aller Züge in Reihenfolge. `expectedVariants` sind Hindi-Strings (nur Wörter aus dem Paket).

**Stufe** = `difficulty` (App: Lektionen je Stufe, Filter `difficulty ≤ maxDifficulty`). Ein Text hat mindestens die höchste Stufe seiner Vokabeln (`pruefe_inhalte.py` prüft das). Jeder Dialog hat 2–3 Fragen.

**Sprechen v1**: Jeder Dialog hat `situationDe`, jeder Zug `de` (der deutsche Satz, den der Lernende sieht) und `hi` als Soll-Text; `learnerRole` ist A oder B (gemischt).

## Abweichungen/Erweiterungen gegenüber Kapitel 6 (alle optional bzw. additiv)
- `draft: true` an **jedem** Item; für v1 ist die CI-Regel 6.10 eine Warnung (Entwürfe dürfen im Paket stehen). `notes` an allen Item-Typen, `situationDe` am Dialog.
- `title.translit` an Dialog-/Geschichtentiteln (jede Hindi-Zeichenkette hat translit, 6.11.2).
- `words[]` tragen zusätzlich zu `vocabId` auch `translit` und bei flektierten Formen `de` (Formglosse).
- `source.license` überall, `source.derivedFrom` ist im Schema erlaubt (zurzeit nicht genutzt; die Herkunft der Strichdaten steht in `notes`).
- Matra-`strokes`: Koordinaten im Einheitsquadrat der **Silbe क+Matra** (Träger क), nur die Matra-Striche sind enthalten (siehe Rückfrage).
- Schema bewusst streng (`additionalProperties: false`), damit Tippfehler auffallen.

## Strichdaten: Herkunft, Methode, Lizenz
Es gab keinen geprüften Open-Source-Strichdatensatz mit passender Lizenz. Die Striche sind daher **selbst konstruiert**:
1. Glyphe mit Noto Sans Devanagari rendern (**Formvorlage**, Lizenz SIL OFL 1.1, laut Fontmetadaten „Copyright 2022 The Noto Project Authors“; die Schrift ist nicht Teil des Pakets, es werden keine Outlines übernommen).
2. Skelettieren, Skelettgraph aufbauen, Kanten kurz bereinigen.
3. Je Zeichen die Kanten von Hand zu Strichen gruppiert und in üblicher Reihenfolge angeordnet (`strokes_def.py`; Kopfstrich zuletzt, Hauptkörper zuerst), vereinfacht (RDP), im Einheitsquadrat normiert (gleichmäßige Skalierung, zentriert, y nach unten).
4. Sichtprüfung per Overlay (`check_sheets.py`, seit 2026-12-06 auch `render_strokes_svg.py` aus den fertigen Paketdaten) gegen die Glyphe.
Die Strichreihenfolge ist Konvention und **nicht fachlich verifiziert** → `draft: true`, Hinweis in `notes`.
Lizenz des Pakets: CC BY 4.0 (eigene Konstruktion); Formvorlage Noto Sans Devanagari unter OFL 1.1 (die OFL erlaubt abgeleitete Arbeiten; hier ist keine Schriftdatei enthalten).
Keine fremden Lehrbuch-/Webtexte verwendet; alle Sätze/Dialoge/Geschichten/Vokabeln selbst verfasst. Die früheren Dateien in `/workspace/hindi-app-inhalte/` dienten nur als Hintergrund (Transliterationslogik), nicht als Textquelle.
