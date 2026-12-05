# Rückfragen an den Hindi-App Manager (Inhaltspaket v1) — erledigt

Stand der Entscheidungen: 05.12.2026 (Hindi-App Manager). Alle zwölf Punkte sind entschieden und im Paket `contentVersion` **2026-12-05.2** (Schema **1.1.0**) umgesetzt. Keine offenen Rückfragen aus dieser Liste.

| # | Frage (kurz) | Entscheidung | Umsetzung |
|---|---|---|---|
| 1 | `translit.de` Langvokale | Wörter einfach (`pani`), Zeichenkarten doppelt (`aa`/`ii`/`uu`) | so umgesetzt; Prüfskript prüft beides |
| 2 | `translit.iast` mit Schwa-Tilgung und `r̥` (U+0325) | erlaubt; Prüfskript/CI entsprechend | IAST-Zeichensatz lässt U+0325 zu; Konvention in Kap. 6.5 |
| 3 | Matra-Koordinaten | Silben-Frame क+Matra bleibt | unverändert, in Kap. 6.4 festgehalten |
| 4 | Review / `draft` / Regel 6.10 | Kein externer Reviewer für v1. Drafts dürfen in den Build. CI-Regel 6.10 für v1 = **Warnung**, nicht Fehler (Prüfskript und Spec). Leere Freigabeliste vorbereiten | `pruefe_inhalte.py`, Kap. 6.10, Datei `inhalte-tools/freigabe.json` (Felder `reviewed.by` / `reviewed.date`, alle `null`) |
| 5 | Selbst konstruierte Striche | für v1 ok (App nutzt Reihenfolge nur als Hinweis). Eigene Striche CC BY 4.0, Noto Sans Devanagari nur Formvorlage (SIL OFL 1.1) | belassen; dokumentiert in `notes` der Zeichen, `source.derivedFrom` und `manifest.notes` |
| 6 | Schema-Erweiterungen | bleiben. Kapitel 6 darf nachgezogen werden: nur Kap. 6, `schemaVersion` 1.1.0, kurze Änderungsnotiz | Kap. 6, `schema/v1.1.0.json`, Manifest 1.1.0, `contentVersion` 2026-12-05.2 |
| 7 | Lemma + Formglosse | reicht für flektierte Wörter | unverändert, in Kap. 6.6 festgehalten |
| 8 | `tf`-Fragen | ein paar ergänzen (ca. 6–10), verteilt. Optionen `["richtig","falsch"]`, `answer` = Index (0 = Aussage richtig) | 8 tf-Fragen (4 Sätze, 2 Dialoge, 2 Geschichten); Prüfskript prüft die Konvention |
| 9 | Eigennamen / Lehnwort-Genus | राहुल, सीमा bleiben mit Tag `eigenname` (kein SRS). Lehnwort-Genus maskulin ok, jeweils mit `notes` | Tag + Hinweis in `notes`; Genus von बाथरूम, टीवी, फ़ोन als m festgehalten |
| 10 | Homograph खाना | zwei Lemmata, Texte aufs Nomen | belassen |
| 11 | 51 Vokabeln ohne Textvorkommen | ok (haben `example`) | belassen |
| 12 | Chandrabindu | IAST `ṃ` (bzw. homorganisch), `translit.de` `n`/`m` | belassen, in Kap. 6.5 festgehalten |
