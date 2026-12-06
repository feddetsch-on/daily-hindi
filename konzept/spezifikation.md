# Hindi-Lern-App – Konzept-Spezifikation

| | |
|---|---|
| **Version** | v0.3 |
| **Stand** | 05.12.2026 |
| **Status** | **Abgenommen** am 05.12.2026 (Entscheidungen des Users eingearbeitet) |
| **Sprache des Dokuments** | Deutsch |
| **Repo** | [feddetsch-on/daily-hindi](https://github.com/feddetsch-on/daily-hindi) (öffentlich) |
| **Geplante Pages-URL** | `https://feddetsch-on.github.io/daily-hindi/` (Standard-URL einer GitHub-Projektseite) |

**Kennzeichnung**

- ✅ = in diesem Entwurf per Quelle geprüft
- ⚠️ = **zu prüfen** (nicht verifiziert)
- 📌 = **Entscheidung** dieses Entwurfs (verbindlich, bis der User sie ändert)
- Alle Zahlen zu Wortschatz, Dauer und SRS-Parametern sind **Start-/Richtwerte**, keine belegten Normen.

v0.3 übernimmt den Rahmen von v0.2 und schreibt die **Abnahme-Antworten vom 05.12.2026** fest (Kap. 9). Gegenüber v0.2 geändert: einstellbare Hilfen im MVP; Sprechen v1 als eng geführte Produktion (deutscher Satz oder Situationsbeschreibung → Hindi sprechen), freie Dialoge als späteres Modul 6; SRS mit festen Intervallen ist MVP, Statistiken und Intervall-Feintuning sind Schritt 2; Fortschritt nur als Balken (kein Streak, keine Abzeichen); falsch beantwortete Sätze laufen über das SRS; erste Inhalte Familie und Alltag zu Hause; Buchstaben-MVP = Standard-Vokale, -Konsonanten und **Matras**, Konjunkte später; Liste „kann ich schon“ im MVP.

---

## Inhaltsverzeichnis

1. Ziel, Zielgruppe, Abgrenzung, technische Rahmenbedingungen
2. Funktionsumfang (MVP vs. später)
3. Lernlogik
4. Schwierigkeitsstufen A1, A2, B1
5. Die fünf Module
6. Datenformat / Schema für den Inhalte-Bot
7. User Stories
8. Inhaltsquellen, Lizenzen, Datenschutz
9. Abnahme-Entscheidungen (geschlossene Fragen)
10. Anhang

---

## 1. Ziel, Zielgruppe, Abgrenzung, technische Rahmenbedingungen

### 1.1 Ziel
Eine kostenlose, werbefreie PWA, mit der ein deutschsprachiger Lernender Hindi im Alltag festigt und von A1 in Richtung B1 weiterkommt. Der Schwerpunkt liegt auf **Satzbildung beim Sprechen** und auf dem **Verstehen natürlicher Sprache** (Hören und Lesen). Schrift und Wortschatz werden weiter geübt, sind aber nicht der Einstieg von Null. Alle Module speisen ein gemeinsames Wiederholungssystem (SRS). Inhalte kommen aus einer vorab erzeugten JSON-Datenbasis im Repo, nicht aus einer KI zur Laufzeit.

### 1.2 Zielgruppe und Lernstand
- Eine Hauptperson, deutschsprachig, privat/familiär motiviert (Kontext, nicht Produkt-Thema). Die App bleibt allgemein nutzbar.
- **Aktueller Stand (Vorgabe):** Stufe **A1**. Viele Wörter sind schon bekannt. Devanagari kann gelesen und **langsam geschrieben** werden.
- **Schwerpunkte (Vorgabe):** Satzbildung beim Sprechen; Verstehen natürlicher, gesprochener Sprache.
- Daraus folgt die **Gewichtung** 📌: Lesen, Hören und Sprechen haben Vorrang in der Tageswarteschlange und bei neuen Inhalten. Buchstaben dienen der Schreibsicherheit. Vokabeln schließen Lücken und festigen bekannte Wörter in alle Richtungen, statt ein Anfängerlexikon von vorn aufzubauen.

### 1.3 Nicht-Ziele
- **Kein Zielplattform-Support** für iOS, Safari oder Firefox (dort nicht getestet, nicht als funktionierend zugesagt). Andere Browser können zufällig funktionieren, sind aber keine Anforderung.
- Kein Backend, keine Nutzerkonten, kein Cloud-Sync, keine Server-Kosten.
- Keine eigenen Audioaufnahmen und keine Sprecherproduktion (nur Browser-TTS).
- Keine Echtzeit-KI in v1 (keine Generierung oder Korrektur zur Laufzeit).
- Keine Zahlungen, keine Werbung, kein Tracking/Analytics.
- Kein vollständiger Grammatikkurs, kein Zertifikat. Stufen A1–B1 sind an den GER **angelehnt**, nicht zertifiziert. ⚠️ Eine offizielle GER-Zuordnung für Hindi wurde nicht geprüft.
- Keine Handschrifterkennung ganzer Wörter oder Sätze.
- Keine weiteren Sprachen oder Schriften (z. B. Urdu) in v1.
- Keine native Store-App (iOS/Android) in v1.

### 1.4 Technische Rahmenbedingungen

| Thema | Festlegung 📌 |
|---|---|
| Plattform | PWA, installierbar, mobile-first, **Ziel: Android mit Chrome** |
| Hosting | GitHub Pages, rein statisch, HTTPS, öffentliches Repo `feddetsch-on/daily-hindi` |
| Deployment | GitHub Actions; `base` / `start_url` / Service-Worker-Scope für den Unterpfad `/daily-hindi/` |
| Backend | Keins. Inhalte: statische JSON-Dateien im Repo |
| Lernstand | **IndexedDB**; `localStorage` nur für triviale Flags |
| Offline | Service Worker cached App-Shell und Inhalts-JSON. **Garantie:** Zeichnen, Vokabeln, Lesen (Text) und Selbstbewertung funktionieren offline. **Hören** nur, wenn eine lokale hi-IN-Stimme vorhanden ist. **Spracherkennung** auf Chrome Android typischerweise nicht offline (siehe unten) |
| Sprachausgabe | Web Speech API `SpeechSynthesis`, `lang = "hi-IN"` |
| Spracherkennung | Web Speech API `SpeechRecognition` / `webkitSpeechRecognition`, `lang = "hi-IN"` – **Kern** des Sprechmoduls, Fallback Selbstbewertung |
| Zeichnen | Canvas + Pointer Events, `touch-action: none` auf der Zeichenfläche |
| Schrift | Selbst gehosteter Devanagari-Webfont (📌 Noto Sans Devanagari, SIL OFL 1.1, Lizenzdatei beilegen; konkrete Datei beim Einbinden prüfen ⚠️) |
| Texte | Unicode, Vergleich immer nach **NFC-Normalisierung** |

**Tech-Stack (Entscheidung 📌)**

| Baustein | Wahl | Begründung |
|---|---|---|
| Sprache | TypeScript | Typsicherheit für Schema, SRS und UI-Zustände |
| Build | Vite | Schnell, einfaches `base`-Pfad-Handling für Pages |
| UI | Preact | Kleines Bundle, ausreichend für eine PWA |
| PWA | `vite-plugin-pwa` (Workbox) | Precache und Updates |
| Speicher | IndexedDB über `idb` | Lernstand, Logs, Nutzervokabeln |
| Schema | Gemeinsames JSON-Schema + Validierung mit Zod (App und Inhalte-Bot) | Ein Vertrag, CI kann Inhalte vor dem Deploy prüfen |
| Tests | Vitest | SRS-Formeln, Schema, Import/Export, Textabgleich |
| CI | GitHub Actions: Test, Schema-Validierung, Build, Deploy nach Pages | |

**Verifizierte Plattformfakten**

| Fakt | Quelle | Konsequenz |
|---|---|---|
| GitHub Pages: Site/Repo-Empfehlung max. 1 GB, weiches Bandbreitenlimit 100 GB/Monat; Seiten sind öffentlich; GitHub Free: Pages nur aus öffentlichen Repos | GitHub Docs ✅ | Passt (keine großen Audiodateien mehr). Alles im Repo ist öffentlich |
| `SpeechSynthesis` ist in Chrome verfügbar; Stimmen kommen vom Gerät/`getVoices()` | MDN, caniuse ✅ | `utterance.lang = "hi-IN"` setzen; Stimme mit `lang` `hi-IN` oder Android-Variante `hi_IN` wählen ⚠️ Underscore-Form in Implementierung testen |
| Ob eine nutzbare Hindi-Stimme installiert ist, hängt vom Gerät ab. Unter Android nutzt Chrome typischerweise die Google-Text-to-Speech-Engine; Sprachpakete können nachinstalliert werden müssen. Chrome auf Android kann Sprachen listen, deren Paket fehlt, und dann auf Englisch ausweichen | Google Chrome Community (Antwort zu TTS-Paketen, 2023); dokumentierte Praxis in Open-Source-Web-Speech-Hinweisen ⚠️ Gerätetest nötig | Check-Seite + kurze Anleitung: Hindi-Stimme in den Android-TTS-Einstellungen installieren. Keine Garantie, dass hi-IN werkseitig da ist |
| `SpeechRecognition` ist **nicht Baseline**; in Chrome (inkl. Android, präfixiert) vorhanden | MDN, caniuse ✅ | Zielplattform ist damit die richtige Wahl |
| In manchen Browsern ist die Erkennung standardmäßig **serverbasiert** (Audio geht an einen Webdienst, nicht offline). Lokale Erkennung über `processLocally` / `available()` / `install()`: in **Desktop-Chrome ab 139**, laut MDN **nicht in Chrome Android**. Chrome listet `hi-IN` als Sprache für On-Device-Erkennung (Desktop-Beispiel) | MDN; Chrome-Blog zu Chrome 139 (05.08.2025); Web-Speech-API-Explainer (On-Device, Sprachenliste inkl. `hi-IN`) ✅ | Auf der Zielplattform Android/Chrome ist von einer **netzabhängigen** Erkennung auszugehen. Datenschutzhinweis ist Pflicht. Qualität der hi-IN-Erkennung (vor allem mit Lernenden-Akzent, Schrift des Transcripts Devanagari vs. Latein) ⚠️ am Zielgerät testen |
| Lange Chrome-TTS-Äußerungen können unter Windows nach ca. 15 s abbrechen | caniuse-Hinweis ✅ | Texte satzweise vorlesen (ohnehin sinnvoll) |
| Bei Speicherdruck kann Chrome Daten löschen; `navigator.storage.persist()` kann das verhindern (Chrome: oft automatisch nach Installation/Engagement, ohne Dialog) | web.dev ✅ | `persist()` nach PWA-Installation anfragen; Export/Import bleibt MVP |

---

## 2. Funktionsumfang (MVP vs. später)

### 2.1 Übersicht

| Bereich | MVP (v1.0) | Später |
|---|---|---|
| App | PWA-Installation (Android/Chrome), Offline für Text/SRS/Zeichnen, Update-Hinweis, Dark Mode, Schriftgröße, Check-Seite „Sprachfunktionen“ | – |
| Onboarding | Kurz: Ziel erklären, Tagesziel, Umschrift, Hilfen, Zeichengenauigkeit; Hinweis Installation + TTS-Stimme; **kein** Anfänger-Schriftkurs. **Liste „kann ich schon“** zum Abhaken bekannter Vokabeln | Feiner Einstufungstest |
| (1) Buchstaben | Lautschrift vorgegeben → Zeichnen → Abgleich mit **einstellbarer Genauigkeit** → Lösung anzeigen. Umfang: **Standard-Vokale, -Konsonanten und Matras** (Einzelzeichen bzw. Matra am Konsonanten) | Konjunkte; Statistik verwechselter Zeichen |
| (2) Vokabeln | Vier Richtungen (Kap. 5b) im gemeinsamen SRS mit **festen Intervallen** (Kap. 3). Liste „kann ich schon“ | Statistiken und Feintuning der Intervalle (**Schritt 2**); eigene Beispielsätze; weitere Themenpakete |
| (3) Lesen | Sätze, Dialoge, Geschichten zum Thema Familie & Alltag zu Hause; Schwierigkeit und **Hilfen einstellbar**; Wort per Tipp ins SRS; **falsche Sätze/Fragen über das SRS wiederholen** | Weitere Themen gezielt; authentische Alltagstexte, sofern lizenziert |
| (4) Hören | Dieselben Inhaltstypen per TTS hi-IN; Schwierigkeit und Hilfen einstellbar; Wortübernahme; falsche Aufgaben über das SRS | Tempo-Feinsteuerung, falls die Stimme es zulässt; weitere Themen |
| (5) Sprechen | **Eng geführt:** deutscher Satz oder Situationsbeschreibung → Hindi sprechen; hi-IN-Erkennung als Kern; Fallback Selbstbewertung; Wortübernahme; falsche Züge über das SRS | **Modul 6 (Backlog):** freie Dialoge |
| Steuerung 3–5 | Filter: Stufe (A1/A2/B1) und Schwierigkeit 1–5; **Hilfen (Umschrift, Übersetzung) einstellbar** | – |
| Fortschritt | Heute fällig/neu, Anteil gefestigter Items nach Modul, **nur Fortschrittsbalken** (kein Streak, keine Abzeichen) | Heatmap, Fehlerlisten, SRS-Statistiken (Schritt 2) |
| Einstellungen | Umschrift, **Hilfe-Anzeige**, Zeichengenauigkeit, Tagesziel, neue Items/Tag, aktive Vokabel-Richtungen, TTS an/aus und Stimme, Export-Erinnerung, Datenschutz zur Erkennung | – |
| Daten | JSON-Export/Import des Lernstands (`schemaVersion`), Ersetzen oder Zusammenführen | Sync über Cloud-Datei |
| Grammatik | Kurze, statische Erklärkarten an Sätzen/Dialogen (in der Datenbasis) | Interaktiver Trainer |
| Gamification | Nur Fortschrittsbalken | Kein Streak, keine Abzeichen (abgenommen) |

### 2.2 Onboarding (ablauf, passend zum A1-Stand)
1. Willkommen: lokale Speicherung, kein Konto, PWA installieren, Hindi-TTS prüfen.
2. Kein Schrift-Einstiegstest.
3. **Liste „kann ich schon“ (MVP):** Vokabeln der aktuellen Datenbasis abhaken. Abgehakte Wörter werden **nicht** als neue Items in die Tagesqueue gelegt, sondern als Review-Karten mit Anfangsintervall 📌 **14 Tage** ins SRS eingetragen (Auffrischen, kein Überspringen für immer). Die Liste bleibt in den Einstellungen erreichbar und erweiterbar (auch nach Inhalt-Updates).
4. Einstellungen: Umschrift-Standard 📌 **deutschfreundlich**; Hilfe-Anzeige (Kap. 2.3); Tagesziel 📌 15 Min, 6 neue Inhalts-Items (Sätze/Dialoge/Vokabeln, nicht Buchstaben-Mengen).
5. Start auf der Tageswarteschlange mit Schwerpunkt Lesen/Hören/Sprechen.

### 2.3 Umschrift und Hilfen 📌
**Umschrift-Modi:** **deutschfreundlich** (Standard) / **IAST** / **aus**. In den Inhaltsdaten sind **beide** Umschriften gepflegt (nicht zur Laufzeit berechnet), weil Schwa-Tilgung und ähnliche Regeln fehleranfällig sind. Der Inhalte-Bot muss beide Felder liefern; eine fachliche Prüfung bleibt nötig ⚠️.

**Hilfe-Anzeige (MVP, Module 3–5):** Der Nutzer stellt ein, wie viel Hilfe **standardmäßig sichtbar** ist, getrennt für:
- Umschrift (an / aus / erst nach der Antwort)
- Übersetzung (an / aus / erst nach der Antwort)

Die Einstellung gilt als Voreinstellung und ist während einer Übung änderbar. Wort-Tipp (Bedeutung eines einzelnen Worts) bleibt per Antippen verfügbar, unabhängig von der Übersetzungs-Voreinstellung. Bei „Übersetzung aus“ bzw. „Umschrift aus“ sind die Übungen weiter lösbar.

### 2.4 Fortschritt 📌
Startseite: „Heute: X Wiederholungen, Y Neues“, Start-Button. Pro Modul und Stufe ein **Fortschrittsbalken** (Anteil gefestigter Items, Stufenkriterien mit Ist-Werten). **Kein Streak, keine Abzeichen.**

### 2.5 Export/Import 📌
Datei `daily-hindi-backup-YYYY-MM-DD.json` mit `schemaVersion`, `exportedAt`, Einstellungen, Karten, Review-Log, Nutzervokabeln. Import mit Vorschau, Ersetzen oder Zusammenführen (neuerer `lastReviewedAt` gewinnt). Unbekannte/zu neue Schemaversionen werden abgelehnt. Erinnerung alle 14 Tage oder nach 100 Reviews.

---

## 3. Lernlogik

### 3.1 Algorithmus 📌: vereinfachtes SM-2 („SM-2-light“)
Bewährt, wenige Parameter, deterministisch, offline, einfach zu testen. Leitner ist zu starr.

**Abnahme 📌:** Die **Zeit-Logik mit den festen Intervallen dieses Kapitels ist MVP** (gilt für Vokabeln und für alle anderen SRS-Karten, einschließlich falsch beantworteter Sätze in Lesen, Hören und Sprechen). **Schritt 2** (nicht MVP): Statistiken über das Lernverhalten und Feintuning der Intervalle/Parameter. Das Review-Log wird ab Tag 1 geschrieben, damit Schritt 2 möglich ist. FSRS bleibt eine Option für Schritt 2 oder später.

### 3.2 Bewertungsstufen

| Stufe | Label | Bedeutung | Auto-Zuordnung (wenn das Ergebnis eindeutig ist) |
|---|---|---|---|
| 0 | **Nochmal** | Falsch / nicht gewusst | Falsche Antwort; Zeichnung unter der Genauigkeitsschwelle; Erkennung ohne brauchbare Übereinstimmung und Nutzer bestätigt „passt nicht“ |
| 1 | **Schwer** | Richtig, aber mit Mühe/Hilfe | Richtig nach Hinweis/zweitem Versuch; Zeichnung knapp über der Schwelle; Erkennung nur nach Korrektur |
| 2 | **Gut** | Richtig | Erster Versuch richtig; Zeichnung klar über der Schwelle; Erkennung stimmt mit Soll-Text überein |
| 3 | **Leicht** | Sofort und sicher | Schnell und ohne Hilfe (💡 Schwelle z. B. < 3 s bei Wahlaufgaben) |

Bei Selbstbewertung wählt die Person die Stufe; die App kann eine vorschlagen.

### 3.3 Parameter 📌 (Startwerte, in `config` änderbar)

Pro Karte: `state` (`new` / `learning` / `review` / `relearning`), `ease` (Start **2,5**, Min. **1,3**, Max. 3,0), `intervalDays`, `due`, `reps`, `lapses`, `step`.

| Parameter | Wert |
|---|---|
| Lernschritte (neu) | 1 Min → 10 Min |
| Erstes Intervall nach Lernschritten, „Gut“ | 1 Tag |
| Abkürzung „Leicht“ | 3 Tage |
| Faktor „Schwer“ | ×1,2 (mind. +1 Tag) |
| Bonus „Leicht“ | ×1,3 zusätzlich |
| Ease-Änderung | Nochmal −0,20 · Schwer −0,15 · Gut ±0 · Leicht +0,15 |
| Lapse | Wieder-Lernschritt 10 Min, danach Intervall = max(1, round(alt × 0,3)) |
| Max. Intervall | 365 Tage |
| Fuzz | ±5 % ab Intervall ≥ 7 Tage |
| Tagesbeginn | 04:00 Uhr lokale Zeit |
| Leech | 8 Lapses → „Problemfall“, pausierbar |

**Update im Zustand `review`**

```
base = intervalDays   // bei Verspätung um d Tage: Gut base+d/2, Leicht base+d
Nochmal: lapses++, ease = max(1.3, ease-0.20), state = relearning (10 min),
         danach intervalDays = max(1, round(intervalDays * 0.3))
Schwer : ease = max(1.3, ease-0.15), intervalDays = max(base+1, round(base * 1.2))
Gut    : intervalDays = max(base+1, round(base * ease))
Leicht : ease = min(3.0, ease+0.15), intervalDays = max(base+2, round(base * ease * 1.3))
```

Lernschritte: Nochmal → Schritt 0; Schwer → Schritt wiederholen; Gut → nächster Schritt bzw. 1 Tag; Leicht → 3 Tage.

Beispiel nur „Gut“, ease 2,5, ohne Fuzz: 1 → 3 → 8 → 20 → 50 → 125 → 313 Tage.

### 3.4 Tagesziele und Sitzung 📌

| Einstellung | Standard | Bereich |
|---|---|---|
| Sitzungslänge | 15 Min | 5–30 |
| Neue Items / Tag | 6 (überwiegend Sätze, Dialoge, Hör-/Sprechkarten, Lücken-Vokabeln) | 0–30 |
| Max. Wiederholungen / Tag | 80 | 30–300 |

**Reihenfolge in der Sitzung (Gewichtung):**
1. Fällige Karten, überfälligste zuerst, **gemischt**, aber mit Priorität Sprechen → Hören → Lesen → Vokabeln → Buchstaben (nicht streng getrennt, sondern als Ziehungswahrscheinlichkeit 📌 ca. 30 / 25 / 20 / 15 / 10, solange Karten der Art fällig oder neu sind).
2. Neue Items nur im Rahmen des Tageslimits; Buchstaben zählen nur, wenn bewusst im Fokus (sonst max. 1–2 neue Zeichen/Tag).
3. Abschluss mit Kurzüberblick (fällig erledigt / neu / noch offen) – **keine** Streak- oder Abzeichen-Feier. Ausführliche Statistiken sind Schritt 2.

Rückstand: nur die überfälligsten bis zum Limit; Vorschlag, neue Items zu pausieren, wenn mehrere Tage Rückstand besteht. Geschwisterkarten (verschiedene Richtungen desselben Worts) nicht direkt hintereinander (mind. 5 andere Karten, „Burying“).

### 3.5 „Sicher“ und „gefestigt“ 📌
- **sicher:** `intervalDays ≥ 7`
- **gefestigt:** `intervalDays ≥ 21` und in den letzten 3 Reviews keine Lapses

### 3.6 Einspeisung der Module

| Modul | Item | Facetten | Freischaltung |
|---|---|---|---|
| (1) Buchstaben | Zeichen | `write` (Lautschrift → zeichnen) | sofort (Nutzer kann schon schreiben; Wiederholung/Festigung) |
| (2) Vokabeln | Wort | `hi_deva2de`, `hi_latn2de`, `de2hi_deva`, `de2hi_latn` | alle vier standardmäßig an, in den Einstellungen einzeln abschaltbar |
| (3) Lesen | Satz / Dialog / Geschichte | Verständnisfragen als Karten `read_q`; der **Satz bzw. die Aufgabe selbst** wird bei falscher oder unsicherer Antwort ebenfalls als SRS-Karte (`read_item`) fällig | Filter Stufe + Schwierigkeit; Hilfen einstellbar |
| (4) Hören | dieselben Texte als Höraufgabe | `listen_q` / `listen_item` analog | wie (3); braucht TTS |
| (5) Sprechen | Eng geführter Zug (deutscher Prompt → Hindi) | `speak_prompt` | wie (3); Erkennung oder Selbstbewertung |

**Abnahme 📌:** Falsch (oder „Nochmal“/„Schwer“) beantwortete Sätze und Aufgaben in Lesen, Hören und Sprechen laufen **über dasselbe SRS** und kommen nach dem Intervall aus Kap. 3.3 wieder. Sie werden nicht verworfen und nicht nur in einer endlosen „falsch“-Liste gehalten.

Lesen/Hören/Sprechen-**Texte selbst** sind keine Vokabelkarten. Ein Tipp auf ein Wort legt oder aktiviert eine Vokabelkarte (wenn `vocabId` existiert; sonst Nutzervokabel aus den mitgelieferten Feldern `hi` / `translit` / `de`).

---

## 4. Schwierigkeitsstufen A1, A2, B1

Stufen sind an den GER **angelehnt**. Wortschatzzahlen sind **Richtwerte** 📌, nicht aus einer Norm abgeleitet. ⚠️ Keine offizielle Hindi-GER-Liste verifiziert. Der Nutzer **startet in A1** und arbeitet in Richtung A2/B1; der Schriftlehrgang von Null entfällt.

| | **A1** (Start, festigen) | **A2** | **B1** |
|---|---|---|---|
| **Schrift** | Lesen vorhanden; Schreiben der **Standard-Vokale, -Konsonanten und Matras** festigen. Konjunkte nicht im Buchstaben-MVP | Konjunkte im Buchstaben-Modul (später); kurze Sätze sicherer schreiben | Lesen längerer Texte; seltene Konjunkte ⚠️ Umfang festlegen |
| **Wortschatz (kumulativ, Richtwert)** | ca. 400–600 (viele bereits bekannt → Lücken und Aktivierung) | ca. 900–1.300 | ca. 1.800–2.500 |
| **Grammatik** (Vorschlag, mit Inhalten abgleichen ⚠️) | Höflichkeitsstufen तू / तुम / आप; „sein“ im Präsens; Genus/Numerus-Grundformen; Adjektivkongruenz; Postpositionen; Fragewörter; नहीं; SOV; Zahlen; einfacher Imperativ; Präsens | Vergangenheit (था/थी/थे, einfache Perfektformen), Ergativ mit ने (Einführung), Futur, Verlaufsformen, Obliquus, चाहना / सकना / चाहिए, Vergleiche | Wunsch/Konjunktiv, Konditional (अगर … तो), Relativ-/Korrelativsätze, Nebensätze mit कि, Passiv (Einführung), zusammengesetzte Verben |
| **Kommunikation** | Erste Datenbasis 📌: **Familie und Alltag zu Hause**. Bekanntes festigen, einfache Fragen | Gezielte Erweiterung (z. B. Einkaufen, Wege, Formelles); Vergangenes und Pläne | Meinungen begründen, vertraute Themen, kurze Texte/Dialoge verstehen und selbst formulieren |
| **Hören / Sprechen** | Kurze Sätze, langsames TTS; eng geführtes Sprechen (deutscher Prompt → Hindi) | Kurzdialoge, natürlicheres Tempo (TTS-Grenze beachten) | Längere Dialoge und Geschichten; später freie Dialoge (Modul 6) |

**Steuerung 📌:** Der Nutzer setzt eine **Obergrenze** aus Stufe + Schwierigkeit 1–5. Die App zieht nur Items mit `level` und `difficulty` innerhalb dieser Grenze. Ein Wechsel nach oben ist jederzeit möglich (weiches Gating).

**Aufstieg 📌:** A1→A2 bzw. A2→B1, wenn ≥ 80 % der Kern-Items der Stufe „sicher“ und ≥ 60 % „gefestigt“ sind und ein kurzer Abschlusstest (Lesen/Hören/Sprechen, nicht SRS-gewertet) ≥ 80 % erreicht. Die nächste Stufe ist nie hart gesperrt („trotzdem öffnen“ mit Hinweis). Fällt „sicher“ unter 70 %, Hinweis zum Auffrischen, keine Rückstufung.

Aussprache-Kontraste für deutsche Lernende (Minimalpaare im Hörmodul, Liste fachlich prüfen ⚠️): behaucht/unbehaucht, dental/retroflex, Vokallänge, Nasalvokale.

---

## 5. Die fünf Module

Gemeinsam: Feedback nach jeder Aufgabe, Note 0–3 ans SRS, Devanagari-Webfont, Umschrift gemäß Einstellung, datengetriebenes JSON, stabile IDs, Schriftgröße einstellbar.

### 5a (1) Buchstaben zeichnen

**Zweck:** Schreibsicherheit (Nutzer kann schon langsam schreiben): Lautschrift sehen, Zeichen zeichnen, mit der Vorlage abgleichen.

**Ablauf**
1. Vorgabe: Lautschrift (aktueller Umschrift-Modus) und optional der Laut per TTS.
2. Zeichnen auf der Fläche (Finger/Stift); Undo / Löschen / Nochmal.
3. Abgleich mit der Referenz (Strichdaten bzw. Glyphe) gegen die **eingestellte Genauigkeit**.
4. Lösung anzeigen: korrektes Zeichen, Überlagerung Vorlage/Zeichnung, optional Strichanimation.
5. Bewertung vorschlagen; der Nutzer kann korrigieren. Karte `write` geht ins SRS.

**Umfang im MVP 📌:** nur **Standard-Vokale** und **Standard-Konsonanten** als Einzelzeichen sowie **Matras** (Vokalzeichen an Konsonanten). Matras werden als eigenes Zeichen mit Strichdaten gepflegt und typischerweise **an einem Konsonanten** geübt (im laufenden Text stehen sie nicht allein). **Konjunkte** (Verbindungen mehrerer Konsonanten, z. B. क्ष, त्र, ज्ञ) sind **nicht** Teil des Buchstaben-MVP und kommen später.

Als Standardinventar (traditionelle Tabelle, ⚠️ Zählweise bei Bedarf fachlich bestätigen):

- **Vokale (unabhängig):** अ आ इ ई उ ऊ ऋ ए ऐ ओ औ
- **Konsonanten:** क ख ग घ ङ च छ ज झ ञ ट ठ ड ढ ण त थ द ध न प फ ब भ म य र ल व श ष स ह
- **Matras (zu आ … औ; अ hat keine Matra, der inhärente Vokal „a“):** ा ि ी ु ू ृ े ै ो ौ

Nicht im Buchstaben-MVP (später, ⚠️ genaue Zuordnung offen): Konjunkte; Nukta-Buchstaben (z. B. क़ ज़ फ़); Anusvara/Chandrabindu/Visarga/Virama als eigene Zeichenkarten (ं ँ ः ्).

Kein eigenes „Erkennen“-Quiz (Lesen kann die Person bereits).

**Bewertung:** Abstand/Überdeckung der normalisierten Zeichnung zur Vorlage (Pfad- oder Rastermaß, ohne ML). Genauigkeit als Einstellung (z. B. Toleranz niedrig/mittel/hoch oder ein Schieberegler). Unter der Schwelle → Vorschlag „Nochmal“, knapp darüber → „Schwer“, klar darüber → „Gut/Leicht“. Die Lösung wird **immer** gezeigt, unabhängig vom Ergebnis.

**Technik:** Pointer Events, `setPointerCapture`, HiDPI-Canvas, Polylinien (nicht nur Pixel). Koordinaten im Einheitsquadrat. Mindestgröße der Fläche ca. 280×280 CSS-Pixel.

**Risiken:** Qualität der Strichdaten inkl. Matras (fachliche Prüfung ⚠️; bei ि liegt die Matra optisch vor dem Konsonanten); zu strenge/zu laxe Schwelle (deshalb einstellbar + Selbstkorrektur). Konjunkte werden nicht zur Laufzeit zerlegt und im MVP nicht gezeichnet.

### 5b (2) Vokabeln

**Zweck:** Wörter in **alle Richtungen** festigen.

**Vier Richtungen 📌**

| Facette | Vorgabe | erwartete Leistung |
|---|---|---|
| `hi_deva2de` | Hindi in Devanagari | Bedeutung auf Deutsch (Auswahl, später optional tippen) |
| `hi_latn2de` | Hindi in Lautschrift | Bedeutung auf Deutsch |
| `de2hi_deva` | Deutsch | Hindi in Devanagari (Zeichen-Baukasten) |
| `de2hi_latn` | Deutsch | Hindi in Lautschrift (tippen, Vergleich normalisiert, tolerant bei Groß/Klein und Diakritika-Varianten laut `acceptedVariants`) |

**Ablauf:** Karte zeigen → antworten → Lösung (Schrift, Lautschrift, Deutsch, TTS) → Auto-Note → SRS.

**Weitere Typen:** Mehrfachauswahl als Standard für die Richtungen nach Deutsch; Baukasten für Devanagari; optional Kartei mit Selbstbewertung.

**Bekannte Wörter 📌:** Liste zum Abhaken „kann ich schon“ (Onboarding und Einstellungen), siehe 2.2.

**Technik:** Zeichen-Baukasten als Standard statt Abhängigkeit von einer System-Hindi-Tastatur. Der Baukasten enthält auch Matras (sonst sind Wörter wie पानी nicht eingebbar), unabhängig davon, welche Zeichen das Zeichenmodul gerade übt. NFC-Vergleich, `acceptedVariants`.

**Risiken:** Qualität von Bedeutung, Genus, Register ⚠️ fachlich prüfen; bekannte Wörter dürfen das SRS nicht mit unnötigen Einführungen überfüllen (Liste „kann ich schon“).

### 5c (3) Lesen und verstehen

**Zweck:** Sätze, Dialoge und Geschichten lesen und verstehen. Schwierigkeit und Hilfen steuerbar. Erste Inhalte: Familie und Alltag zu Hause.

**Ablauf**
1. Filter (Stufe, Schwierigkeit) bestimmt die Auswahl. Hilfen (Umschrift, Übersetzung) gemäß Einstellung (Kap. 2.3).
2. Text in Devanagari; Umschrift/Übersetzung je nach Hilfe-Einstellung sichtbar oder erst nach der Antwort.
3. Wort antippen: Bedeutung, Umschrift, TTS; Knopf **„In Vokabeln übernehmen“**.
4. Verständnisfragen (Auswahl / Richtig-Falsch).
5. Auswertung: Fragen, **falsch oder unsicher gelöste Sätze/Aufgaben** und übernommene Wörter gehen ins SRS und kommen nach Intervall wieder.

**Typen:** Einzelne Sätze, Dialoge (als Lesetext), kürzere Geschichten. Vorentlastung nur, wenn der Text es in den Daten vorsieht (`requires`).

**Technik:** `lang="hi"`, große Tippziele, Wortgrenzen **vorab** in den Daten (`words`). Kein Raten zur Laufzeit über `Intl.Segmenter` (Verhalten für Konjunkte ⚠️ nicht geprüft).

**Risiken:** Natürlichkeit und Korrektheit der Texte; zu viele unbekannte Wörter (Schwierigkeitsfilter + Übernehmen statt Zwangsvokabeln).

### 5d (4) Hören und verstehen

**Zweck:** Natürliche Sprache verstehen. **Audioquelle ist ausschließlich Browser-TTS** (`SpeechSynthesis`, `lang="hi-IN"`). Keine Audiodateien im Repo.

**Ablauf**
1. TTS spricht den Satz/Zug/Absatz (satzweise). Wiederholen möglich. Geschwindigkeit über `utterance.rate` in einem engen, verständlichen Bereich (📌 Standard 0,9, einstellbar ca. 0,7–1,0; Qualität ist stimmenabhängig ⚠️).
2. Aufgabe: Bedeutung oder richtiges Schriftbild wählen, Verständnisfrage, bei Minimalpaaren zwei Laute unterscheiden (Text liegt in der Datenbasis, TTS spricht beide).
3. Nach der Antwort: Transkript (Devanagari, Umschrift, Deutsch) und nochmal hören.
4. Wörter übernehmbar wie im Lesemodul. Karten `listen_q` / `listen_item` ins SRS; falsch gelöste Aufgaben kommen nach Intervall wieder. Hilfen gemäß Kap. 2.3 (Transkript/Übersetzung nicht vor der Antwort zeigen, wenn so eingestellt).

**Technik:** Wiedergabe erst nach Nutzeraktion (Autoplay). Stimme mit hi-IN/`hi_IN` wählen; `localService` merken, um Offline-Fähigkeit anzuzeigen. Check-Seite: Stimme vorhanden? Probehören? Hinweis auf Android-TTS-Paket, wenn die Ausgabe fehlt oder falsch klingt. Keine vorweg genommene Garantie einer installierten Hindi-Stimme.

**Risiken:** Fehlendes oder unvollständiges Sprachpaket; unnatürliche TTS (Grenze für „natürliche Sprache“ – ⚠️ ehrlich im UI erwähnen, wenn die Stimme robotisch ist); Offline nur bei lokaler Stimme.

### 5e (5) Sprechen (eng geführt)

**Zweck:** Satzbildung üben. In v1 ist das eine **eng geführte Produktionsaufgabe** (im Kern eine Übersetzung bzw. Formulierung ins Hindi). **Chrome-Spracherkennung hi-IN ist Kern**, nicht nur ein Zusatz. Fallback: Selbstbewertung.

**Ablauf (v1, abgenommen)**
1. Die App zeigt einen **deutschen Satz** und/oder eine kurze **Situationsbeschreibung** (kein Hindi-Zielsatz vor dem Versuch – sonst wäre es Vorlesen). Hilfen gemäß Kap. 2.3.
2. Der Nutzer spricht die Hindi-Wiedergabe. Die App startet `SpeechRecognition` / `webkitSpeechRecognition` mit `lang = "hi-IN"`.
3. Transcript anzeigen. Abgleich mit dem hinterlegten Soll-Text `hi` und `expectedVariants` (NFC, Interpunktion ignorieren). Kommt das Ergebnis auf Latein, Vergleich über die Lautschrift ⚠️ (Ausgabeform nicht verifiziert).
4. Feedback: „erkannt: …“, Treffer/Abweichung, danach die Lösung (Hindi, Umschrift, TTS). Note automatisch, wenn der Abgleich eindeutig ist; sonst Nachfrage.
5. **Fallback**, wenn die API fehlt, die Berechtigung fehlt, ein Netzfehler auftritt oder kein brauchbares Ergebnis kommt: eigene Aufnahme (`MediaRecorder`) neben TTS der Lösung abspielen und selbst bewerten. Das Modul bleibt dadurch nutzbar.
6. Wörter übernehmbar. Karte `speak_prompt` geht ins SRS; bei „Nochmal“/„Schwer“ kommt der Prompt nach Intervall wieder.

**Später – Modul 6 (Backlog, nicht MVP):** freie Dialoge (Antworten auf eine Gesprächssituation ohne fest vorgegebenen Zielsatz).

**Technik:** HTTPS (Pages erfüllt das), Mikrofon erst nach Tipp, klare Fehlermeldungen. Datenschutzhinweis **vor der ersten Erkennung** (Kap. 8): typischerweise wird Audio an den Erkennungsdienst von Chrome gesendet, auf Android ohne On-Device-Option (MDN). Wenn der Nutzer ablehnt, nur Fallback. Aufnahmen standardmäßig nicht speichern, nie hochladen (es gibt kein Backend).

**Risiken:** Erkennungsqualität bei Akzent und bei selbst formulierten Sätzen ⚠️ testen; Netzpflicht für den Kernweg; Mikrofon in der installierten PWA ⚠️ testen. Der v1-Weg (deutscher Prompt, fester Zielsatz) ist für die Erkennung robuster als freie Dialoge.

---

## 6. Datenformat / Schema für den Inhalte-Bot

Die Datenbasis liegt als JSON im Repo und wird von einem **separaten Inhalte-Bot** erzeugt, **nicht** zur Laufzeit. App und Bot teilen `schemaVersion`. Die CI weist Pakete zurück, die das Schema verletzen. Für das **Inhaltspaket v1** gilt die Prüfregel in 6.10 abweichend als **Warnung** (Entwürfe dürfen im ausgelieferten Paket stehen); ein späteres optionales Review ist vorgesehen, aber nicht Voraussetzung für v1.

**Schema 1.1.0** (05.12.2026, `contentVersion` z. B. `2026-12-05.2`). Kurze Änderungsnotiz gegenüber 1.0.0: optionale Felder `draft` und `notes` an allen Item-Typen; `title.translit`; an `words[]` zusätzlich `translit` und eine Formglosse `de` (Lemma bleibt in `vocabId`); `situationDe` am Dialog (und optional am Zug); Umschrift-Konventionen für `translit.de` und `translit.iast` (6.5, 6.4); Tag `eigenname` (kein SRS); Matra-Koordinaten im Silbenrahmen क+Matra; `tf`-Konvention (6.9); Manifest-Feld `notes` für Lizenz- und Herkunftshinweise; optionales Feld `source.derivedFrom`; CI-Regel 6.10 für v1 als Warnung; optionale Freigabeliste (6.10). Das maschinenlesbare Schema liegt z. B. unter `inhalte-tools/schema/v1.1.0.json`. Dieses Kapitel bleibt die normative Beschreibung.

**Änderungsnotiz 06.12.2026 (bleibt Schema 1.1.0, additiv):** neues optionales Feld `pronunciationDe` an Zeichen (6.4); Schreibkonvention der Strichdaten präzisiert (6.4); Stufen-Regel für Texte (6.11 Nr. 8). Ein Versionssprung ist nach 6.11 Nr. 1 nur bei Breaking Changes Pflicht; das Feld ist optional, das App-Schema (`app/src/content/schema.ts`) wurde im selben Stand ergänzt. `contentVersion` z. B. `2026-12-06.1`.

### 6.1 Paketstruktur 📌

```
content/
  manifest.json
  characters.json          # oder nach Typ geteilt, im Manifest gelistet
  vocab.json
  sentences.json
  dialogues.json
  stories.json
```

Weitere Dateien sind erlaubt, müssen aber im Manifest stehen. Die optionale Freigabeliste (6.10) liegt außerhalb des ausgelieferten Pakets (z. B. `inhalte-tools/freigabe.json`) und braucht keinen Manifest-Eintrag. Alle Texte NFC-normalisiert. IDs sind stabil und werden nie wiederverwendet.

### 6.2 `manifest.json`

```json
{
  "schemaVersion": "1.1.0",
  "contentVersion": "2026-12-05.2",
  "targetLocale": "hi-IN",
  "sourceLocale": "de",
  "transliterationSchemes": ["de", "iast"],
  "notes": "Lizenz der eigenen Inhalte und der selbst konstruierten Strichdaten: CC BY 4.0. Formvorlage der Striche: Noto Sans Devanagari (SIL OFL 1.1); die Schrift ist nicht Teil des Pakets.",
  "files": [
    { "type": "characters", "path": "characters.json" },
    { "type": "vocab", "path": "vocab.json" },
    { "type": "sentences", "path": "sentences.json" },
    { "type": "dialogues", "path": "dialogues.json" },
    { "type": "stories", "path": "stories.json" }
  ]
}
```

`notes` ist optional und nimmt paketweite Herkunfts- und Lizenzhinweise auf (für v1 insbesondere die Strichdaten, siehe 6.4 und 6.10).

### 6.3 Gemeinsame Felder

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `id` | string | ja | Stabil, Namensraum je Typ (`char.…`, `vocab.…`, `sent.…`, `dlg.…`, `story.…`) |
| `level` | `"A1"` \| `"A2"` \| `"B1"` | ja | Stufe |
| `difficulty` | integer 1–5 | ja (nicht bei reinen Zeichen) | Feinheit innerhalb der Stufe; 1 = sehr leicht |
| `tags` | string[] | ja (kann leer sein) | Thema/Funktion, Kleinbuchstaben, Bindestrich (`familie`, `einkaufen`, `ergaev`, `minimalpaar`, `eigenname`) |
| `translit` | `{ "de": string, "iast": string }` | ja, überall wo Hindi steht | Beide Schemata (auch an Titeln: `title.translit`) |
| `source` | Objekt | ja | Herkunft und Prüfung, siehe 6.10 |
| `draft` | boolean | nein | `true`: Item ist ungeprüft (siehe 6.10) |
| `notes` | string | nein | Herkunft, Unsicherheiten, Hinweise für Review |

`difficulty` steuert zusammen mit `level` die Filter in den Modulen 3–5. Das Tag `eigenname` kennzeichnet Eigennamen im Vokabelbestand (zur Auflösung in Texten); die App nimmt sie **nicht** in den SRS-Lernwortschatz.

### 6.4 Zeichen (`characters`) – inkl. Strichdaten

```json
{
  "id": "char.ka",
  "type": "vowel | consonant | matra | conjunct | mark",
  "glyph": "क",
  "translit": { "de": "ka", "iast": "ka" },
  "level": "A1",
  "stage": 2,
  "tags": ["core"],
  "strokes": [
    {
      "order": 1,
      "dir": "ltr",
      "points": [[0.20, 0.30], [0.55, 0.32], [0.60, 0.70]]
    }
  ],
  "confusableWith": ["char.pha"],
  "pronunciationDe": "k ohne Hauch, wie in „Skat“ (weicher als k in „Kamm“).",
  "notes": "",
  "source": { "origin": "content-bot", "license": "CC-BY-4.0", "reviewed": { "by": null, "date": null } }
}
```

- `type`: `vowel` | `consonant` | `matra` | `conjunct` | `mark` (z. B. Anusvara, Virama). Im **MVP-Inhaltspaket** nur `vowel`, `consonant` und `matra`. `conjunct` und `mark` bleiben im Schema für später.
- `strokes`: Liste in Zeichenreihenfolge, **auch für Matras Pflicht**. `points` sind `[x, y]` im Einheitsquadrat (0–1), mind. 2 Punkte pro Strich. `dir` ist ein Hinweis (`ltr`, `rtl`, `ttb`, `btt`) für Animation, nicht die alleinige Wahrheitsquelle (die liegt in `points`). Die App darf die Strichreihenfolge in v1 **nur als Hinweis** nutzen.
- Bei Matras beschreibt `strokes` die Striche der Matra selbst. Die Koordinaten liegen im Einheitsquadrat der Silbe aus Träger-Konsonant **क** + Matra (📌 Standardträger क, außer die Matra wird explizit an einem anderen geübt); der Träger selbst ist in `strokes` nicht enthalten. Die Übung kann die Striche über den Träger legen.
- `translit.de` auf **Zeichenkarten** schreibt Langvokale **doppelt** (`aa`, `ii`, `uu`), damit अ/आ, इ/ई, उ/ऊ unterscheidbar bleiben. (Bei Wörtern gilt die einfache Schreibung, siehe 6.5.) `translit.iast` verwendet für ऋ/ृ das vokalische r mit Kombinierzeichen U+0325 (`r̥`).
- `stage`: optionale Etappe innerhalb A1 (z. B. erst Vokale, dann Konsonanten, dann Matras).
- `pronunciationDe` (optional, string, 1–200 Zeichen, seit 06.12.2026): kurzer deutscher Aussprachehinweis für das Zeichen, korrekt für Standard-Hindi (Behauchung, Retroflexe, Dentale, Nasale; bei Matras mit Beispiel am Träger क). Nur Hinweistext, keine Lautschrift-Pflicht. Im Inhaltspaket für alle Zeichen gesetzt.
- 📌 **Schreibkonvention der Strichdaten** (einheitlich für alle Zeichen): übliche Schulschreibweise; Körper des Zeichens zuerst (oben/links beginnend), dann senkrechter Stamm von oben nach unten, **Kopflinie (Shirorekha) zuletzt**, von links nach rechts. Ein Punkt (z. B. bei ङ) folgt nach der Kopflinie. Kleine Ansätze und Knicke, die beim Schreiben ohne Absetzen entstehen (z. B. die Spitze in der Mitte von अ, उ, घ, ध, छ), gehören zum Hauptstrich und sind kein eigener Strich. ि: zuerst der senkrechte Strich links vom Träger (von oben nach unten), dann der Bogen vom oberen Ende mit Haken nach links über die Kopflinie nach rechts bis zum Träger. ी: Bogen vom Träger über die Kopflinie nach rechts, dann der senkrechte Strich.
- Zeichen ohne `strokes` darf die App nur mit Glyphen-Überlagerung und Selbstbewertung anbieten; für den automatischen Abgleich im MVP sind Strichdaten **pflicht**, sobald das Zeichen ausgeliefert wird 📌.
- Herkunft der Strichdaten in v1: selbst konstruiert (Skelett einer Formvorlage, von Hand gruppierte übliche Schreibreihenfolge). Lizenz der eigenen Striche: **CC BY 4.0**. Formvorlage: Noto Sans Devanagari, **SIL OFL 1.1** (die Schrift ist nicht Teil des Pakets). Das steht in `notes` des Zeichens, optional in `source.derivedFrom` und in `manifest.notes`.

### 6.5 Vokabeln (`vocab`)

```json
{
  "id": "vocab.0001",
  "hi": "पानी",
  "translit": { "de": "pani", "iast": "pānī" },
  "de": ["Wasser"],
  "pos": "noun",
  "gender": "m",
  "level": "A1",
  "difficulty": 1,
  "tags": ["essen-trinken", "core"],
  "example": {
    "hi": "",
    "translit": { "de": "", "iast": "" },
    "de": ""
  },
  "acceptedVariants": {
    "hi": [],
    "translitDe": ["paani"],
    "translitIast": [],
    "de": ["das Wasser"]
  },
  "source": { "origin": "content-bot", "reviewed": { "by": null, "date": null } }
}
```

- `de` ist ein Array (Synonyme). `pos`: `noun` | `verb` | `adj` | `adv` | `pron` | `postp` | `num` | `other`.
- `gender` nur bei Nomen: `m` | `f` | `null`.
- `example` optional, aber für Kernwörter erwünscht. Kein Audiofeld (TTS spricht `hi`).
- `acceptedVariants` für Tipp-Vergleiche. Doppelvokal-Schreibweisen (`paani`, ggf. `paanii`) gehören hierhin, nicht ins kanonische `translit.de`.
- **`translit.de` (Wörter):** deutschfreundliche Umschrift, nur ASCII-Kleinbuchstaben. Langvokale werden **einfach** geschrieben (पानी → `pani`, wie im Beispiel). Weitere Abbildungen: ś/ṣ → `sch`, c → `tsch`, ch → `tschh`, j → `dsch`, jh → `dschh`, y → `j`, v → `w`, Retroflexe ṭ/ḍ/ṇ als t/d/n, ṅ → `ng` (vor k/g: `n`), ñ → `n`, Anusvara/Chandrabindu → `n` bzw. homorganisch `m`, ṛ (Nukta) → `r`, vokalisches r̥ → `ri`.
- **`translit.iast`:** IAST in der gesprochenen Form **mit Schwa-Tilgung** (`kamrā`, nicht `kamarā`). Vokalisches r als `r̥` (r + U+0325). Chandrabindu wie Anusvara (`ṃ` bzw. homorganischer Nasal). Diese Zeichen sind in Prüfskript und CI zulässig.
- Eigennamen dürfen zur Token-Auflösung in `vocab.json` stehen, tragen dann das Tag `eigenname` und gehören nicht in den SRS-Lernwortschatz.

### 6.6 Sätze (`sentences`)

```json
{
  "id": "sent.a1.001",
  "hi": "",
  "translit": { "de": "", "iast": "" },
  "de": "",
  "level": "A1",
  "difficulty": 2,
  "tags": ["familie"],
  "words": [
    { "hi": "", "vocabId": "vocab.0001", "translit": { "de": "", "iast": "" }, "de": "" }
  ],
  "questions": [
    {
      "id": "sent.a1.001.q1",
      "type": "mc",
      "prompt": { "de": "" },
      "options": [{ "de": "" }, { "de": "" }],
      "answer": 0
    }
  ],
  "requires": ["vocab.0001"],
  "source": { "origin": "content-bot", "reviewed": { "by": null, "date": null } }
}
```

- `words`: vorab tokenisiert, Reihenfolge = Lesereihenfolge. `hi` ist die Oberflächenform im Text. `vocabId` wenn das Wort in `vocab.json` existiert (Verweis auf das **Lemma**, z. B. flektiertes `खाता` → Infinitiv `खाना`); sonst weglassen und `hi` plus optionales `de` / `translit` am Wort angeben (für „Übernehmen“ als Nutzervokabel). Steht `vocabId`, dürfen zusätzlich `translit` und eine kurze Formglosse `de` am Token stehen – Lemma plus Formglosse reicht, es braucht kein eigenes Form-Lemma-Feld.
- Mindestens eine Verständnisfrage im MVP, wenn der Satz im Lesen/Hören vorkommt 📌.
- `requires`: optionale Vokabel-IDs zur Vorentlastung, keine harte Sperre.

### 6.7 Dialoge (`dialogues`)

```json
{
  "id": "dlg.a1.001",
  "title": { "hi": "", "de": "", "translit": { "de": "", "iast": "" } },
  "situationDe": "",
  "level": "A1",
  "difficulty": 2,
  "tags": ["familie", "begruessung"],
  "speakers": ["A", "B"],
  "learnerRole": "B",
  "turns": [
    {
      "id": "t1",
      "speaker": "A",
      "hi": "",
      "translit": { "de": "", "iast": "" },
      "de": "",
      "expectedVariants": []
    }
  ],
  "words": [{ "hi": "", "vocabId": "vocab.0001", "translit": { "de": "", "iast": "" } }],
  "questions": [],
  "source": { "origin": "content-bot", "reviewed": { "by": null, "date": null } }
}
```

- `learnerRole`: Sprecher-ID der Züge, die der Nutzer im Sprechmodul produziert. Im **Sprechen-v1** sieht der Nutzer vor dem Versuch **nicht** `hi`, sondern den deutschen Satz (`de`) und/oder eine optionale Situationsbeschreibung `situationDe` (am Dialog oder am Zug). Nach dem Versuch wird `hi` als Lösung gezeigt. Züge anderer Sprecher können in Lesen/Hören per TTS vorgelesen werden.
- `expectedVariants`: weitere akzeptierte Formulierungen desselben Zugs (Hindi, NFC). Die kanonische Form ist `hi`.
- Derselbe Dialog kann in Lesen, Hören und Sprechen verwendet werden. Sprechen v1 bleibt eng geführt; freie Dialoge sind Modul 6 und brauchen später eigene Felder.
- Optionales Feld `situationDe` (string) am Dialog oder Zug: kurze deutsche Situationsangabe, falls der Prompt nicht nur der deutsche Satz sein soll. In v1 steht es am Dialog.
- `title.translit` ist zulässig und in v1 gesetzt, weil jede Hindi-Zeichenkette beide Umschriften trägt (6.11.2).

### 6.8 Geschichten (`stories`)

```json
{
  "id": "story.a2.001",
  "title": { "hi": "", "de": "", "translit": { "de": "", "iast": "" } },
  "level": "A2",
  "difficulty": 3,
  "tags": ["alltag"],
  "paragraphs": [
    {
      "id": "p1",
      "hi": "",
      "translit": { "de": "", "iast": "" },
      "de": "",
      "words": [{ "hi": "", "vocabId": "vocab.0001", "translit": { "de": "", "iast": "" } }]
    }
  ],
  "questions": [
    {
      "id": "story.a2.001.q1",
      "type": "mc",
      "prompt": { "de": "" },
      "options": [],
      "answer": 0
    }
  ],
  "source": { "origin": "content-bot", "reviewed": { "by": null, "date": null } }
}
```

TTS spricht absatz- bzw. satzweise (`hi`). Fragen sind Pflicht für die Verwendung in Lesen/Hören 📌 (mindestens zwei). `title.translit` wie in 6.7.

### 6.9 Fragetypen
`type`: `mc` (Mehrfachauswahl, `answer` = Index) | `tf` (Richtig/Falsch). Prompts und Optionen mindestens auf Deutsch; optionales Hindi bleibt dem Bot überlassen.

📌 `tf`-Konvention: `options` in fester Reihenfolge `[{"de": "richtig"}, {"de": "falsch"}]`, `answer` = Index der korrekten Option. **0** bedeutet: die Aussage im Prompt ist richtig; **1** bedeutet: die Aussage ist falsch.

### 6.10 Herkunft und Prüfung

```json
"source": {
  "origin": "content-bot",
  "license": "CC-BY-4.0",
  "derivedFrom": "optionaler Herkunftshinweis, z. B. Formvorlage der Striche",
  "reviewed": { "by": "Name oder leer", "date": "YYYY-MM-DD oder null" }
}
```

`derivedFrom` ist optional.

📌 **Inhaltspaket v1:** Es gibt keinen externen Reviewer als Voraussetzung. Items mit `draft: true` **dürfen im ausgelieferten Paket stehen**. Die CI-Regel „Item nur mit `reviewed.date` oder `draft: true`“ bleibt als Vollständigkeitscheck bestehen, gilt für v1 aber als **Warnung**, nicht als Ablehnungsgrund (weder Schema-Verletzung noch Blocker für den v1-Build). Ein späteres optionales Review kann `source.reviewed.by` und `source.reviewed.date` setzen und `draft` entfernen.

Dazu liegt eine **Freigabeliste** unter `inhalte-tools/freigabe.json` (außerhalb von `daten/`): je Item-ID die Felder `reviewed.by` und `reviewed.date` (anfangs leer/`null`). Sie ist nicht Teil des App-Pakets.

Für spätere Produktions-Deploys (nach v1) kann wieder gelten: CI erlaubt ein Item nur, wenn `reviewed.date` gesetzt ist **oder** `draft: true` das Item aus dem Produktivpaket ausschließt.

Lizenzvorgabe für selbst erzeugte Inhalte und die selbst konstruierten Strichdaten: **CC BY 4.0**. Formvorlage der Striche (nicht im Paket): Noto Sans Devanagari, SIL OFL 1.1.

### 6.11 Vertrag gegenüber dem Inhalte-Bot
1. Ausgabe entspricht `schemaVersion` (semver). Bei Breaking Changes steigt die Hauptversion; die App kennt Migrationsregeln oder lehnt das Paket ab. 1.1.0 ist gegenüber 1.0.0 additiv (neue optionale Felder). Weitere optionale Felder können innerhalb 1.1.0 mit Änderungsnotiz ergänzt werden, wenn das App-Schema im selben Stand angepasst wird (die App prüft streng und lehnt unbekannte Felder ab).
2. Jede Hindi-Zeichenkette hat `translit.de` und `translit.iast` (Konventionen in 6.4 und 6.5).
3. Wortlisten an Sätzen/Dialogen/Geschichten sind vollständig und in der richtigen Reihenfolge.
4. Keine Audiodateien, keine zur Laufzeit zu erzeugenden Felder.
5. Register: Alltags-Hindi, Höflichkeitsform आप als Standard in Dialogen, andere Stufen nur bewusst und getaggt 📌 (fachlich prüfen ⚠️).
6. Erstes Inhaltspaket 📌: nur Thema **Familie und Alltag zu Hause**, Stufe **A1**; Buchstaben nur Standard-Vokale, -Konsonanten und Matras (mit Strichdaten), keine Konjunkte. Weitere Themen später gezielt.
7. Der Bot erfindet keine Lizenz fremder Texte und keine unsicheren sprachlichen Fakten; Unsicheres markieren. Nur originäre oder klar lizenzierte Inhalte, Quelle in `source` nachvollziehbar.
8. Stufe = `difficulty` innerhalb `level` (die App bildet daraus die Lektionen je Stufe). Die `difficulty` eines Satzes, Dialogs oder einer Geschichte ist **mindestens** die höchste `difficulty` der verwendeten Vokabeln, damit jedes Wort spätestens in derselben Stufe eingeführt ist. Jeder Dialog hat 2–3 Fragen (Prüfskript).

Ein maschinenlesbares JSON-Schema (Draft 2020-12) wird im Repo neben dem Paket gepflegt (Datei z. B. `inhalte-tools/schema/v1.1.0.json`); dieses Kapitel ist die normative Beschreibung.

## 7. User Stories

Format: **Als** … **möchte ich** …, **damit** … · **MVP** / **Später**.

### 7.1 App, Onboarding, Einstellungen

**US-APP-01 (MVP)** Als Lernender möchte ich die App unter Android/Chrome installieren und Texte, Vokabeln und Zeichnen offline nutzen, damit ich ohne Netz üben kann.
- AK: Installierbar als PWA; Flugmodus-Test für Zeichnen, Vokabeln, Lesen bestanden.
- AK: Check-Seite zeigt, ob hi-IN-TTS und Spracherkennung verfügbar sind; bei fehlender Stimme gibt es einen Hinweis zu den Android-TTS-Einstellungen.
- AK: Ein App-Update erhält den Lernstand.

**US-ONB-01 (MVP)** Als A1-Lernender möchte ich ohne Alphabet-Kurs einsteigen, damit ich sofort bei Sätzen, Hören und Sprechen lande.
- AK: Kein Pflicht-Schrift-Onboarding; Tageswarteschlange startet mit der Gewichtung aus 3.4.

**US-SET-01 (MVP)** Als Lernender möchte ich Umschrift, Hilfe-Anzeige, Zeichengenauigkeit, Tagesziel und Vokabel-Richtungen einstellen, damit die App zu mir passt.
- AK: Änderungen bleiben gespeichert und wirken in den betreffenden Modulen.

**US-HLP-01 (MVP)** Als Lernender möchte ich Umschrift und Übersetzung in Lesen, Hören und Sprechen ein- oder ausblenden (oder erst nach der Antwort sehen), damit ich die Hilfestufe selbst steuern kann.
- AK: Getrennte Einstellung für Umschrift und Übersetzung: an / aus / erst nach der Antwort; während der Übung änderbar; Übungen bleiben ohne sichtbare Hilfe lösbar.

### 7.2 Fortschritt und Daten

**US-PRG-01 (MVP)** Als Lernender möchte ich meinen Fortschritt als Balken sehen, damit ich den Stand pro Modul und Stufe erkenne.
- AK: Startseite und Modul-/Stufenbalken stimmen mit den Review-Daten überein. Keine Streaks, keine Abzeichen.

**US-DAT-01 (MVP)** Als Lernender möchte ich den Lernstand exportieren und wieder importieren, damit ein Gerätewechsel oder Datenverlust nicht alles löscht.
- AK: Round-Trip Export → Reset → Import; Vorschau; Ablehnung ungültiger Dateien ohne Datenänderung.

### 7.3 SRS

**US-SRS-01 (MVP)** Als Lernender möchte ich eine gemischte Tageswarteschlange mit fester Zeit-Logik (Intervalle aus Kap. 3) und Vorrang für Sprechen, Hören und Lesen, damit ich vor allem Satzbildung und Verstehen übe.
- AK: Ziehung entspricht 3.4; Unit-Tests für die festen Intervalle und für das Burying von Geschwisterkarten.
- AK: Falsch oder unsicher beantwortete Sätze/Aufgaben in Lesen, Hören und Sprechen werden als SRS-Karten eingeplant und erscheinen nach dem Intervall erneut.

**US-SRS-02 (Schritt 2)** Als Lernender möchte ich Statistiken sehen und später feinere Intervalle, damit ich das System an mein Lernen anpassen kann.
- AK: nicht Teil des MVP; Review-Log liegt dafür bereits vor.

### 7.4 Buchstaben

**US-BUC-01 (MVP)** Als Lernender möchte ich zu einer vorgegebenen Lautschrift Standard-Vokale, -Konsonanten und Matras zeichnen, einen Abgleich mit einstellbarer Genauigkeit erhalten und die Lösung sehen, damit ich sicherer schreibe.
- AK: Genauigkeit ist einstellbar und ändert die Bewertungsschwelle. Die Lösung (Zeichen + Überlagerung) erscheint nach jedem Versuch.
- AK: Matras sind als eigene Zeichen mit Strichdaten übbar (typisch an einem Konsonanten). Konjunkte kommen in der Buchstaben-Queue nicht vor.

**US-BUC-02 (Später)** Als Lernender möchte ich häufige Konjunkte zeichnen und erkennen, damit ich Zeichenverbindungen sicher schreibe.

### 7.5 Vokabeln

**US-VOK-01 (MVP)** Als Lernender möchte ich Wörter in alle Richtungen üben (Deutsch ↔ Hindi, jeweils Lautschrift oder Devanagari), damit ich sie aktiv und passiv beherrsche.
- AK: Alle vier Facetten funktionieren; deaktivierte Richtungen erscheinen nicht in der Queue.

**US-VOK-02 (MVP)** Als Lernender möchte ich Hindi ohne Systemtastatur eingeben, damit ich Devanagari trotzdem tippen kann.
- AK: Zeichen-Baukasten inkl. Matras; NFC- und Variantenvergleich.

**US-VOK-03 (MVP)** Als Lernender möchte ich bekannte Wörter in einer Liste als „kann ich schon“ abhaken, damit sie nicht als Neu-Einführung die Queue füllen.
- AK: Liste im Onboarding und in den Einstellungen; abgehakte Wörter werden als Review mit 14-Tage-Intervall angelegt, nicht als neue Items.
- AK: Export/Import enthält diese Markierungen; neu hinzugekommene Wörter der Datenbasis erscheinen zum Nachabhaken.

### 7.6 Lesen, Hören, Sprechen

**US-LES-01 (MVP)** Als Lernender möchte ich Sätze, Dialoge und Geschichten auf einem gewählten Schwierigkeitsgrad lesen und verstehen, damit ich an natürlicher Sprache wachse.
- AK: Filter Stufe + Schwierigkeit 1–5 wird eingehalten; Verständnisfragen werden ausgewertet.

**US-HOE-01 (MVP)** Als Lernender möchte ich dieselben Inhalte per Sprachausgabe hi-IN hören und verstehen, damit ich gesprochene Sprache trainiere.
- AK: TTS spricht satzweise auf hi-IN, sofern eine Stimme verfügbar ist; Transkript erst nach der Antwort; ohne Stimme klare Meldung, kein stilles Versagen.

**US-SPR-01 (MVP)** Als Lernender möchte ich zu einem deutschen Satz oder einer Situationsbeschreibung Hindi sprechen und von der Chrome-Erkennung (hi-IN) eine Rückmeldung bekommen, damit ich Satzbildung übe.
- AK: Vor dem Versuch ist der Hindi-Zielsatz nicht sichtbar. Erkennung ist der Standardweg nach erteilter Erlaubnis. Transcript, Abgleich und danach die Lösung werden angezeigt.
- AK: Die Aufgabe geht ins SRS und kommt bei Bedarf nach Intervall wieder.

**US-SPR-03 (Später, Modul 6)** Als Lernender möchte ich in freien Dialogen antworten, ohne fest vorgegebenen Zielsatz, damit ich flexibler sprechen übe.

**US-SPR-02 (MVP)** Als Lernender möchte ich mich selbst bewerten können, wenn die Erkennung nicht arbeitet, damit das Modul nicht blockiert.
- AK: Bei fehlender API, verweigerter Erlaubnis, Netzfehler oder leerem Ergebnis: Aufnahme-Vergleich + Selbstbewertung.

**US-WRD-01 (MVP)** Als Lernender möchte ich in Lesen, Hören und Sprechen ein Wort antippen und in die Vokabeln übernehmen, damit Lücken ins SRS wandern.
- AK: Existierende `vocabId` aktiviert die Karte; sonst entsteht eine Nutzervokabel aus den Textfeldern und erscheint im Export.

**US-DIF-01 (MVP)** Als Lernender möchte ich den Schwierigkeitsgrad für Lesen, Hören und Sprechen einstellen, damit die Texte zu meinem Stand passen.
- AK: Nur Items mit `level`/`difficulty` innerhalb der Obergrenze werden neu angeboten; bereits fällige SRS-Karten bleiben fällig.

### 7.7 Qualität

**US-QA-01 (MVP)** Als Produktverantwortlicher möchte ich, dass nur schema-konforme, geprüfte Inhalte ausgeliefert werden, damit keine ungeprüften Texte in der Produktiv-App landen.
- AK: CI validiert gegen das Schema und blockiert ungeprüfte Nicht-Draft-Items auf dem Produktiv-Branch.

---

## 8. Inhaltsquellen, Lizenzen, Datenschutz

### 8.1 Lizenzen 📌

| Gegenstand | Entscheidung | Hinweis |
|---|---|---|
| App-Code im Repo | **MIT** | Lizenzdatei im Repo |
| Selbst erzeugte Inhalte (JSON des Inhalte-Bots, nach Prüfung) | **CC BY 4.0** | Attribution in der App-Seite „Quellen & Lizenzen“ |
| Noto Sans Devanagari | **SIL OFL 1.1** ✅ (`googlefonts/noto-fonts` LICENSE) | Lizenztext der konkret eingebundenen Datei beilegen und prüfen ⚠️ |
| Browser-TTS / Spracherkennung | Keine eigenen Audiodateien | Es gelten die Bedingungen des Browsers bzw. der System-TTS; die App speichert und überträgt selbst keine Aufnahmen |
| Fremde Wortlisten, Tatoeba, Wiktionary | Im MVP **nicht** einbinden | In v0.1 geprüft: Tatoeba-Sätze CC BY 2.0, Wiktionary CC BY-SA 4.0/GFDL – ShareAlike und Qualität wären extra zu klären. Erst nutzen, wenn Herkunft und Lizenz pro Item in `source` stehen |

Keine Fakten zu unprüften Listen. Der Inhalte-Bot darf nur originäre oder klar lizenzierte Texte liefern.

### 8.2 Datenschutz (Minimum) 📌
- Kein Konto, kein eigenes Backend, kein Analytics, kein Tracking.
- Lernstand nur lokal (IndexedDB). Export ist bewusst und vom Nutzer ausgelöst.
- **Spracherkennung (Kern):** Vor der ersten Nutzung ein kurzer Hinweis: Auf Chrome für Android wird die Erkennung typischerweise über einen Webdienst abgewickelt; Audio kann den Gerät verlassen (MDN). Bestätigen oder ablehnen; Ablehnen → nur Selbstbewertung. Der Hinweis ist in den Einstellungen wiederholbar.
- Kurze **Datenschutzseite** in der App (lokal, was gespeichert wird, was Chrome tun kann). Kein Anspruch, eine vollständige juristische Beratung zu ersetzen ⚠️.
- `navigator.storage.persist()` nach der Installation.
- Aufnahmen standardmäßig nicht gespeichert.

---

## 9. Abnahme-Entscheidungen (geschlossene Fragen)

Die Feature- und Design-Fragen aus v0.2 sind mit der Abnahme vom **05.12.2026** entschieden. Es bleiben in diesem Kapitel **keine offenen Produktfragen**. Neue Fragen nur bei künftigen Scope-Änderungen.

| # | Frage (v0.2) | Entscheidung (abgenommen) |
|---|---|---|
| 1 | Hilfen (Umschrift, Übersetzung) zusätzlich einstellbar? | **Ja, MVP.** Getrennte Einstellung an / aus / erst nach der Antwort, auch während der Übung änderbar (Kap. 2.3). |
| 2 | Sprech-Dialoge eng geführt oder frei? | **v1 eng geführt:** der Nutzer bekommt einen **deutschen Satz** oder eine **Situationsbeschreibung** und spricht Hindi (Produktions-/Übersetzungsübung; der Hindi-Zielsatz erscheint erst nach dem Versuch). **Freie Dialoge = Modul 6, Backlog**, nicht MVP. |
| 3 | Bekannte Vokabeln: Liste „kann ich schon“ oder nur „Leicht“ im SRS? | **Liste zum Abhaken, MVP** (Onboarding und Einstellungen; Anfangsintervall 14 Tage). |
| – | Zeit-Logik für Vokabeln sofort oder erst in Schritt 2? (in der Abnahme zusätzlich gestellt) | **SRS mit den festen Intervallen aus Kap. 3 ist MVP.** Statistiken und Feintuning der Intervalle = **Schritt 2**. |
| 4 | Fortschritt: nur Balken, oder Streak/Abzeichen? Falsche Sätze erneut üben? | **Nur Fortschrittsbalken.** Kein Streak, keine Abzeichen. Falsch beantwortete Sätze in Lesen, Hören und Sprechen laufen über dasselbe SRS und kommen nach Abstand wieder. |
| 5 | Erste Inhalte: Familie/Alltag zu Hause oder breiter? | **Zuerst Familie und Alltag zu Hause.** Später gezielte Erweiterung. |
| 6 | Buchstaben-Umfang im MVP? | **Standard-Vokale und -Konsonanten sowie Matras** (Vokalzeichen an Konsonanten), jeweils mit Strichdaten. **Konjunkte später.** |

---

## 10. Anhang

### 10.1 Fahrplan 📌

| Meilenstein | Inhalt |
|---|---|
| M0 | Repo-Gerüst, Vite/Preact/PWA, IndexedDB, Export/Import, Schema-Datei, CI, Deploy auf Pages, Webfont, Check-Seite TTS/Erkennung |
| M1 | SRS-Engine, Tests, Tageswarteschlange mit Gewichtung |
| M2 | Vokabeln (vier Richtungen, feste SRS-Intervalle, Liste „kann ich schon“) + Buchstaben zeichnen (Vokale, Konsonanten, Matras; Genauigkeit, Lösung) |
| M3 | Lesen (Sätze, Dialoge, Geschichten), Schwierigkeits- und Hilfe-Einstellungen, Wortübernahme, SRS für falsche Sätze |
| M4 | Hören über TTS hi-IN (dieselbe Logik) |
| M5 | Sprechen eng geführt (deutscher Prompt → Hindi, Erkennung als Kern, Fallback, SRS) |
| MVP-Abschluss | Onboarding, Abschlusstests, Politur, erstes geprüftes A1-Paket „Familie und Alltag zu Hause“ |
| Später | Modul 6 freie Dialoge; Konjunkte im Buchstaben-Modul; weitere Themen; Schritt 2 (Statistiken, Intervall-Feintuning) |

### 10.2 Getroffene Entscheidungen (Kurzliste)

| Thema | Entscheidung |
|---|---|
| Plattform | PWA, nur Android/Chrome als Ziel |
| Hosting | GitHub Pages, Repo `feddetsch-on/daily-hindi` |
| Stack | TypeScript, Vite, Preact, vite-plugin-pwa, idb, Zod, Vitest |
| Audio | Nur `SpeechSynthesis` hi-IN, keine Eigenaufnahmen |
| Sprechen v1 | Eng geführt: deutscher Satz oder Situation → Hindi; Erkennung hi-IN als Kern, Fallback Selbstbewertung |
| Modul 6 | Freie Dialoge, Backlog (nicht MVP) |
| SRS | SM-2-light mit festen Intervallen = MVP; Statistiken/Feintuning = Schritt 2 |
| Falsche Sätze | Lesen/Hören/Sprechen über dasselbe SRS, Wiederholung nach Intervall |
| Umschrift / Hilfen | Daten: deutschfreundlich + IAST; Standard UI: deutschfreundlich; Hilfe-Anzeige einstellbar (MVP) |
| Fortschritt | Nur Balken; kein Streak, keine Abzeichen |
| Bekannte Vokabeln | Liste „kann ich schon“, MVP, Startintervall 14 Tage |
| Buchstaben-MVP | Standard-Vokale, -Konsonanten und Matras inkl. Strichdaten; keine Konjunkte |
| Erste Inhalte | Familie und Alltag zu Hause, A1 |
| Lizenzen | Code MIT, Inhalte CC BY 4.0, Font SIL OFL 1.1 |
| Datenschutz | Lokal, kein Tracking; Hinweis + Bestätigung vor der Erkennung |
| Inhalte | Nur vorab validiertes JSON, kein Live-KI |

### 10.3 Quellen (Abruf 05.12.2026)
- GitHub Docs: „GitHub Pages limits“; „Creating a GitHub Pages site“.
- MDN: `SpeechRecognition`, `SpeechRecognition.available()`, `SpeechRecognition.install()`, `SpeechSynthesis.getVoices()`.
- caniuse: Speech Recognition API, Speech Synthesis API.
- Chrome-Blog: „New in Chrome 139“ (05.08.2025), On-Device Web Speech API.
- Web Speech API Explainer „On-device speech recognition“ (Sprachenliste mit `hi-IN`, Desktop-Kontext).
- web.dev: „Persistent storage“.
- Google Chrome Community: Thread zur Installation von TTS-Sprachdaten unter Android (Text-to-speech / Google TTS).
- `googlefonts/noto-fonts` LICENSE (SIL OFL 1.1).

### 10.4 Glossar
- **Matra:** Vokalzeichen, das an einen Konsonanten tritt und den inhärenten Vokal „a“ ersetzt (z. B. का, कि, की, कु). Im Buchstaben-MVP enthalten.
- **Konjunkt:** Verbindung mehrerer Konsonanten ohne Zwischenvokal (z. B. क्ष, त्र, ज्ञ, स्त). Im Buchstaben-MVP **nicht** enthalten, später.
- **Lautschrift:** hier die Umschrift (deutschfreundlich oder IAST), nicht IPA.
- **SRS:** Spaced-Repetition-System (Wiederholung in festen, wachsenden Abständen).
- **PWA:** Progressive Web App.
- **TTS:** Sprachausgabe (`SpeechSynthesis`).
- **Inhalte-Bot:** separates System, das die JSON-Datenbasis erzeugt; nicht Teil der Laufzeit-App.

---

## 11. Lektionen (Lernkonzept ab Etappe 3) 📌

Dieses Kapitel **ersetzt** für Buchstaben, Vokabeln und Lesen die zeitbasierte SRS-Logik aus Kap. 3 (SM-2-light, Minutenraster, Tageslimits für neue Inhalte). Das Konzept wurde vom Nutzer abgenommen. Der Quellcode liegt in `app/src/lesson/` (reine Logik, ohne UI).

### 11.1 Grundprinzip

- Jede **Stufe** ist eine **Lektion** mit festem Inhalt. Fortschritt wird je Lektion gezeigt („14 von 20 sitzen“), nicht als Tagesziel für neue Karten.
- Eine Aufgabe (Karte) ist ein Paar *Inhalt × Facette* (Vokabeln: bis zu vier Richtungen, Buchstaben: `write`, Lesen: `read_item`). Sie hat einen Status: **neu → offen → sitzt → gefestigt**.
- **Üben mit Hilfe:** Nach jeder Aufgabe nur *Richtig* / *Falsch*, ohne Zeitangabe. Die App schlägt die Bewertung vor (z. B. „Lösung angesehen“ → Falsch, Zeichnung über der Schwelle → Richtig); der Nutzer kann sie ändern.
- **Falsch:** Aufgabe wird *offen* und kommt in derselben Sitzung nach 3–5 anderen Aufgaben wieder (höchstens 3 Wiederholungen je Sitzung) und am nächsten Lerntag erneut (**Tagesgrenze 04:00**).
- **Richtig:** Aufgabe *sitzt* und kommt in der Lektion nicht wieder.

### 11.2 Abschlusstest und Freischaltung

- Der Test ist frei, sobald in der Lektion **alles sitzt**. Er hat **keine Hilfe** (keine Umschrift-Umschaltung, keine Übersetzung, keine Sprachausgabe, kein Wort-Tipp, keine Beispiele, keine Selbstbewertung – die App bewertet selbst).
- **10–12 gemischte Aufgaben** (`TEST_MAX = 12`; weniger Aufgaben → alle, mindestens 10 werden aufgefüllt, wenn genug unterschiedliche Inhalte da sind). Auswahl: verschiedene Inhalte, nach Art geschichtet, zufällige Facette je Inhalt; Lesen: genau eine Verständnisfrage je Text.
- **Bestanden ab ≥ 80 %** (`PASS_RATIO`). Das schaltet die nächste Lektion frei. Falsche Testaufgaben werden *offen* und gehen zurück in die Lektion. Der Test ist beliebig oft wiederholbar. Ein abgebrochener Test zählt nicht (Ergebnis wird erst am Ende gespeichert).
- Bestandener Test: alle sitzenden Aufgaben werden **gefestigt** und in den Auffrischplan aufgenommen.
- **Freischaltkette** je Modul linear: Die erste Lektion ist frei, jede weitere braucht die bestandene vorherige. Gesperrte Lektionen sind sichtbar. Einstellung **„Alle Stufen freischalten“** öffnet alles.

### 11.3 Auffrischen

- Gefestigte Aufgaben kommen nach **7 Tagen, 30 Tagen, 90 Tagen, dann 180 Tagen** zur Auffrischung (`REFRESH_DAYS`).
- **Falsch** beim Auffrischen: zurück auf kurze Abstände (nächster Lerntag, danach wieder 7 Tage usw.). **Richtig:** nächste Stufe (höchstens die letzte).

### 11.4 Freies Üben

Gefiltert nach Art/Schwierigkeit (Vokabeln, Lesen) bzw. Gruppe (Buchstaben). **Nur positiv** (dokumentierte Entscheidung): Ein richtiges Ergebnis kann eine Aufgabe auf *sitzt* setzen, ein *Falsch* ändert den Lernstand nicht (kein Zurückfallen im freien Üben).

### 11.5 Lektionszuschnitt

| Modul | Zuschnitt |
|---|---|
| Buchstaben | Feste Positionsblöcke in Datenreihenfolge: Vokale 1 (6), Vokale 2 (5), Konsonanten 1/2/3 (10/10/13), Matras 1/2 (5/5) = 7 Lektionen. Kommen mit neuen Daten weitere Zeichen dazu, entstehen Zusatzlektionen („Rest“). |
| Vokabeln | Stufe = Schwierigkeit (je Niveau). Große Stufen werden gleichmäßig geteilt (**höchstens 8 Wörter** je Lektion, bei 4 Richtungen ≤ 32 Aufgaben), Wörter nach ID; Eigennamen sind ausgenommen. Reihenfolge der Aufgaben: Blöcke von 4 Wörtern × alle aktiven Richtungen. Lektions-IDs `vocab:<Niveau>:s<Stufe>:t<Teil>`. |
| Lesen | Stufe = Schwierigkeit. Große Stufen gleichmäßig geteilt (höchstens 20 Texte); Sätze, Dialoge und Geschichten gemischt. |

Mit Stand `contentVersion 2026-12-06.1`: Buchstaben 7 Lektionen; Vokabeln Stufe 1 = 14 Lektionen (108 Wörter: 10 × 8, 4 × 7), Stufe 2 = 9 (65 Wörter: 2 × 8, 7 × 7); Lesen Stufe 1 = 3, Stufe 2 = 3, Stufe 3 = 1; Hören wie Lesen; Sprechen Stufe 1 = 4 (49 Aufgaben), Stufe 2 = 5 (67), Stufe 3 = 2 (18). Teile sind gleichmäßig (Größen unterscheiden sich höchstens um 1).

**Neuzuschnitt Vokabeln (vorher 15 Wörter, IDs `…:p<Teil>`):** Der Lernstand hängt an Wort × Richtung und bleibt unverändert. Bestandene alte Lektionen werden übertragen: Eine neue Lektion gilt als bestanden, wenn alle ihre Wörter in bestandenen alten Lektionen lagen (idempotent, läuft auch nach Import einer älteren Sicherung; alte Einträge bleiben liegen). Neue Lektionen, die nur teilweise in bestandenen alten liegen, brauchen den Test neu – ihre schon gefestigten Aufgaben bleiben gefestigt.

### 11.5a Meine Wörter (persönliche Lektion)

- Kernanforderung: Ein im Lesen (später auch Hören/Sprechen) angetipptes Wort lässt sich per Klick übernehmen („In Meine Wörter übernehmen“). Eigennamen und Wörter ohne Vokabeleintrag nicht.
- „Meine Wörter“ ist eine persönliche Vokabel-Lektion: **immer frei**, nicht Teil der Freischaltkette, oben in Vokabeln (und auf der Startseite, solange etwas offen ist).
- Übernommene Wörter kommen **sofort als offene Aufgaben** (alle aktiven Richtungen) hinein; schon begonnene Aufgaben behalten ihren Stand. Es gibt **einen Lernstand je Wort und Richtung**: Das Wort zählt gleichzeitig in seiner regulären Lektion, ohne doppelt abgefragt zu werden.
- Richtig/Falsch, Kontrolle am nächsten Tag und Auffrischen wie überall. Abschlusstest **optional, ab 10 Wörtern**, wenn alles sitzt (bestanden: Aufgaben gefestigt; schaltet nichts frei).
- „Entfernen“ nimmt ein Wort aus der Liste; der Lernstand bleibt. „Kenne ich schon“ und der Link „Zur Lektion“ bleiben im Wort-Tipp.
- Speicher: Store `userVocab` (ID = Vokabel-ID); ist schon Teil des Exports (keine neue Sicherungsversion).

### 11.6 Startseite und Navigation

Startseite: je Modul die **aktuelle Lektion** mit Fortschritt und Knopf *Lektion fortsetzen* / *Abschlusstest* / *Auffrischen fällig*. Je Modul eine Lektionsübersicht mit Status (neu, läuft, Test frei, bestanden, gesperrt) und Auffrisch-Zähler.

### 11.7 Datenmodell, Migration, Export

- IndexedDB **Version 2**: Stores `progress` (eine Zeile je Aufgabe: `status`, `recheckAt`, `stage`, `dueAt`, Zähler), `lessons` (bestanden am, Versuche, letzte/beste Quote), `reviewLog`, `userVocab`, `kv`. Die alten `cards` bleiben als Rückfallkopie erhalten.
- **Überführung des alten SM-2-Stands** (einmalig, idempotent über `meta:dataRev = 2`): nie geübt → entfällt; „kann ich schon“ oder Intervall ≥ 3 Tage → *sitzt*; alles andere → *offen*. Bestandene Lektionen werden nicht übernommen (Test muss neu gemacht werden). Altes Log: „Nochmal“ → falsch, sonst richtig.
- **Export `schemaVersion` 2** (`progress`, `lessons`, Log). Sicherungen der Version 1 bleiben importierbar und werden überführt. Zusammenführen: neuerer `updatedAt` gewinnt je Aufgabe; bei Lektionen früheste Bestehens-Zeit, größte Versuchszahl/beste Quote.
- Einstellungen: `settingsRev` 3; neu `unlockAll`; entfallen `newPerDay`, `newCharsPerDay`. Die Schwierigkeitsgrenze gilt nur noch im freien Üben (Vokabeln, Lesen).

### 11.8 Entscheidungen und Grenzen

- Offene Tageskontrollen (*recheckAt*) blockieren den Test nicht; sie bleiben als kurzer Abstand beim Auffrischen erhalten (gefestigt mit Stufe −1).
- Ein richtig beantworteter Testeintrag löscht eine offene Kontrolle.
- Wörter aus dem Lesen kommen über „Meine Wörter“ in die Vokabeln (11.5a), ohne Tageslimit.
- Aussprache-Hinweise (`pronunciationDe`) der Buchstaben werden in der Lösung angezeigt und als „noch nicht fachlich geprüft“ gekennzeichnet (wie die Strichfolge).
- Grenzen: Die Schwellen und Intervalle sind Konzeptannahmen, nicht an echten Lernern erprobt. Der Test wählt zufällig; bei Vokabel-Lektionen mit 8 Wörtern hat er 10 Aufgaben (alle Wörter, zwei davon in einer zweiten Richtung); bei sehr kleinen Lektionen (< 10 Aufgaben) alle.

### 11.9 Hören und Sprechen (Etappe 3) 📌

Beide Module folgen dem Lektionsmodell (11.1–11.4): Lektionen nach Stufe, Üben mit Hilfe (Richtig/Falsch mit Vorschlag), Abschlusstest ohne Hilfe, Auffrischen, freies Üben, Freischaltkette je Modul. Startseite: je Modul eine Karte mit aktueller Lektion.

**Hören** (Karte `listen:<Text-ID>:listen_item`; Zuschnitt wie Lesen, eigene Lektionen und eigener Lernstand)
- Audio nur über `speechSynthesis`, `hi-IN`, Stimme wie in Kap. 5d. Abschnitte werden nacheinander gesprochen (Satz; Dialogzüge; Absätze). *Anhören* / *Nochmal anhören*, **langsamer Modus** (Rate = Einstellung − 0,25, mindestens 0,5).
- Vor der Antwort ist der Text verborgen (Devanagari, Umschrift, Übersetzung). „Text zeigen“ ist eine Hilfe; danach schlägt die App „Falsch“ vor (überschreibbar). Nach der Antwort Auflösung mit Text; Umschrift/Übersetzung je Hilfe-Einstellung (An/Nach Antwort/Aus, umschaltbar). Wörter antippbar mit „In Meine Wörter übernehmen“.
- Verständnisfragen: die vorhandenen mc/tf-Fragen des Textes; Vorschlag „Richtig“, wenn alle stimmen. Test: eine Frage je Text, kein langsamer Modus, kein Text (auch nicht nach der Antwort), automatisch bewertet.
- **Ohne Hindi-Stimme:** klarer Hinweis mit Anleitung (Quelle: Google-Hilfe „Text-to-speech output“, support.google.com/accessibility/android/answer/6006983: Einstellungen → Bedienungshilfen → Sprachausgabe → Zahnrad neben dem bevorzugten Modul → Sprachdaten installieren; Menünamen je nach Gerät abweichend). Das Modul bleibt nutzbar („Ohne Ton weiter: Text lesen“, Vorschlag dann „Falsch“). Technik-Check oben im Modul.

**Sprechen** (Karte `speak:<ID>:speak_prompt`; Lektionen ≤ 15 Aufgaben)
- Aufgaben aus vorhandenen Daten: jeder Satz (deutscher Satz als Vorgabe) und jeder Zug der Lernrolle in Dialogen (ID `<Dialog-ID>~<Zug-ID>`): deutsche Vorgabe des Zugs, Situation (`situationDe` des Zugs, sonst der des Dialogs), vorheriger Zug des Partners als Kontext (Hindi, Anhören; Umschrift/Übersetzung je Hilfe-Einstellung, im Test ohne Hilfe). Der Hindi-Zielsatz ist vor dem Versuch verborgen.
- Erkennung über `SpeechRecognition`/`webkitSpeechRecognition`, `lang = hi-IN`, bis zu 3 Alternativen, Zwischenstand sichtbar. Datenschutzhinweis vor der ersten Erkennung (Chrome sendet das Audio in der Regel an Google; die App speichert nichts).
- **Toleranter Vergleich** (`speak/compare.ts`, ohne KI): NFC; Satzzeichen inkl. Danda weg; Nukta weg (vorkomponiert U+0958–095F und kombinierend U+093C); Chandrabindu = Anusvara; ZWJ/ZWNJ weg; Latein klein und ohne Diakritika (lateinische Ergebnisse werden mit der Umschrift verglichen). Wörter werden reihenfolgeunabhängig 1:1 zugeordnet (Editierdistanz, ab 0,75 „getroffen“); zusätzliche Wörter mindern, vertauschte Reihenfolge mindert höchstens 10 %. Bestes Ergebnis über alle Alternativen und `expectedVariants`. **Vorschlag „Richtig“ ab 80 %**, überschreibbar. Anzeige: „Erkannt: …“, Prozent, Ziel-Satz mit Umschrift und Anhören, Wort-Tipp, „Nochmal sprechen“.
- **„Nicht sprechen können“** → Lösung zeigen und selbst bewerten (ohne Vorschlag). Im Test zählt das als falsch – außer die Erkennung ist gar nicht nutzbar (kein Browser-Support, offline, Mikrofon gesperrt): dann Selbstbewertung auch im Test.
- **Offline:** Erkennung deaktiviert (Knopf aus, Hinweis), Selbstbewertung bleibt. **Mikrofon:** Berechtigung wird über die Permissions-API gelesen; bei Ablehnung klarer Hinweis, wie man sie in Chrome erlaubt.
- Nicht umgesetzt: eigene Aufnahme (`MediaRecorder`) als Fallback (Kap. 5e, Punkt 5) – der Fallback ist die Selbstbewertung mit Anhören der Lösung.

**Grenzen:** TTS und Erkennung sind im automatischen Test gemockt; echte Geräte (Android/Chrome, installierte PWA, Mikrofon) sind noch nicht getestet. Die Erkennungsgüte für Hindi und die Schwelle 80 % sind nicht an echten Aufnahmen kalibriert. Die Verständnisfragen stammen aus dem Lesemodul und sind teils auf das Lesen formuliert („Was wird gezeigt?“).
