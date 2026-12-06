# Daily Hindi

Eine kostenlose, werbefreie Lern-App (PWA), mit der du Hindi im Alltag festigst – von A1 in Richtung B1.
Ohne Konto, ohne Backend, ohne Tracking: Dein Lernstand bleibt auf deinem Gerät.

**App öffnen:** https://feddetsch-on.github.io/daily-hindi/

Zielplattform ist **Android mit Chrome**. Dort kannst du die App über das Menü „Zum Startbildschirm hinzufügen“ bzw.
„App installieren“ installieren; danach funktioniert sie auch offline.

## Stand: Etappe 3 – Lektionen, Hören, Sprechen

Fertig:

- **Lektionen statt Tageslimits:** Jede Stufe ist eine Lektion mit festem Inhalt, Fortschritt je Lektion
  („14 von 20 sitzen“). Buchstaben: 7 Lektionen (Vokale 1/2, Konsonanten 1–3, Matras 1/2). Vokabeln und Lesen:
  je Stufe, große Stufen gleichmäßig geteilt.
- **Meine Wörter:** Wort im Lesen antippen → „In Meine Wörter übernehmen“. Die persönliche Lektion ist immer frei,
  das Wort kommt sofort als offene Aufgabe dran und zählt zugleich in seiner regulären Lektion (ein Lernstand je
  Wort und Richtung). Vokabel-Lektionen haben jetzt höchstens 8 Wörter (≤ 32 Aufgaben).
- **Üben mit Hilfe:** nach jeder Aufgabe nur *Richtig* / *Falsch* (die App schlägt vor, du kannst ändern).
  Falsch → nach 3–5 anderen Aufgaben wieder, und am nächsten Tag (Tagesgrenze 04:00). Richtig → „sitzt“.
- **Abschlusstest** (ohne jede Hilfe, 10–12 gemischte Aufgaben, bestanden ab 80 %) schaltet die nächste Lektion
  frei; falsche Aufgaben gehen zurück in die Lektion; beliebig wiederholbar.
- **Auffrischen:** nach 1 Woche, 1 Monat, 3 Monaten, dann 6 Monaten; falsch → wieder kurze Abstände.
- **Freies Üben** mit Filter (nur positiv: ein Falsch ändert den Lernstand nicht).
- **Startseite:** aktuelle Lektion je Modul mit Fortschritt und Weiter/Test/Auffrischen; gesperrte Lektionen
  sichtbar; Einstellung „Alle Stufen freischalten“.
- **Überführung:** der alte SM-2-Stand wird einmalig übernommen; Sicherungen der Version 1 bleiben importierbar
  (Export jetzt Version 2). Details: `konzept/spezifikation.md`, Kap. 11.
- **Buchstaben:** Zeichnen nach Lautschrift, Abgleich ohne KI, Lösung mit Strichfolge (ungeprüft) und
  Aussprache-Hinweis (`pronunciationDe`, noch nicht fachlich geprüft).
- **Lesen:** Sätze, Dialoge, Geschichten; Umschrift/Übersetzung standardmäßig „Nach Antwort“; Wort antippen →
  Bedeutung, „In Meine Wörter übernehmen“, Link zur Vokabellektion, „Kenne ich schon“. Im Test: eine Frage je Text, keine Hilfe.
- **Hören (neu):** Text erst nur hören (hi-IN-Sprachausgabe), Nochmal anhören, langsamer Modus, Verständnisfragen,
  danach Auflösung mit Text und Wort-Tipp. Ohne Hindi-Stimme: Hinweis mit Anleitung, Text lesen als Ausweg.
- **Sprechen (neu, eng geführt):** deutscher Satz bzw. Dialogsituation vorgegeben, Hindi sprechen, Erkennung über
  Chrome (hi-IN), toleranter Vergleich (Satzzeichen, Nukta, Chandrabindu/Anusvara, Wortfolge, Wortähnlichkeit) mit
  Vorschlag Richtig/Falsch; „Nicht sprechen können“ → selbst bewerten. Offline/ohne Mikrofon sauber deaktiviert.
- **Einstellungen:** Darstellung, Umschrift/Übersetzung, Umschrift-Modus, Zeichengenauigkeit, Tagesziel,
  Vokabel-Richtungen, „Alle Stufen freischalten“, Sprachausgabe-Test, Export/Import, Zurücksetzen.
- **PWA:** Manifest, Icons, Service Worker (Offline-Cache), Update-Hinweis.

Als Nächstes: Test auf echten Geräten (Android/Chrome, Mikrofon, Hindi-Stimme), danach siehe `konzept/spezifikation.md`, Kap. 10.1.

Bekannte Grenzen: Der Zeichenvergleich unterscheidet sehr ähnliche Zeichen (z. B. क/फ, त/न, ो/ौ, ु/ू) nicht
immer sicher – deshalb wird die Lösung immer gezeigt und die Bewertung bleibt korrigierbar. Die Schwellen sind an
synthetisch verzerrten Zeichnungen kalibriert, nicht an echter Handschrift. Verständnisfragen werden zusammen mit
ihrem Text bewertet (eine Karte je Text, keine eigenen `read_q`-Karten).

## Aufbau des Repos

| Ordner | Inhalt |
|---|---|
| `app/` | Die App: TypeScript, Vite, Preact, `idb` (IndexedDB), Zod, Vitest, `vite-plugin-pwa` |
| `daten/` | Inhaltspaket (JSON, `schemaVersion` 1.1.0) – wird beim Build validiert und nach `dist/content/` kopiert |
| `inhalte-tools/` | Werkzeuge des Inhalte-Bots, JSON-Schema (`schema/v1.1.0.json`), Prüfliste, Freigabeliste |
| `konzept/` | Spezifikation v0.3 und Abnahme |
| `design/` | Design-Entwurf Variante A (+ Dark Mode), `tokens.css` als Quelle der Farben |
| `.github/workflows/` | CI: Typprüfung, Tests, Build, Deploy auf GitHub Pages |

## Entwickeln

```bash
cd app
npm ci
npm run dev        # Dev-Server: http://localhost:5173/daily-hindi/
npm test           # Unit-Tests (Lektionslogik, Sprach-Vergleich, Daten, Export/Import, Vokabeln, Zeichenvergleich, Lesen/Buchstaben-Logik)
npm run typecheck
npm run build      # validiert ../daten mit Zod und baut nach app/dist
npm run preview    # gebaute App unter http://localhost:4173/daily-hindi/
```

Optional (lokal, braucht ein installiertes Chrome): `node scripts/smoke.mjs` (Funktionstest inkl. Zeichnen per
Pointer und Lesen), `node scripts/screenshots.mjs`, `screenshots-etappe2.mjs`, `screenshots-lektionen.mjs` bzw. `screenshots-etappe3.mjs` (Screenshots
hell/dunkel, Offline-Test; Hören/Sprechen mit gemockter Sprachausgabe und -erkennung) gegen `npm run preview`.

Bei jedem Push auf `main` baut GitHub Actions die App, führt die Tests aus und veröffentlicht sie auf GitHub Pages.

## Inhalte

Alle Inhalte sind ein **Entwurf** (`draft: true`) und noch nicht von einem Menschen fachlich geprüft; die App zeigt
sie trotzdem an. Das Schema steht in `konzept/spezifikation.md`, Kapitel 6, maschinenlesbar in
`inhalte-tools/schema/v1.1.0.json`; die App prüft mit einem gleichwertigen Zod-Schema (`app/src/content/schema.ts`).

## Datenschutz

Kein Konto, keine Server, keine Analyse. Der Lernstand liegt in IndexedDB in deinem Browser. Sichere ihn ab und zu
über *Einstellungen → Daten → Exportieren* als Datei.

## Lizenzen

- App-Code: MIT (`LICENSE`)
- Lerninhalte in `daten/`: CC BY 4.0 (`LICENSE-INHALTE.md`)
- Schriften Noto Sans Devanagari und Inter: SIL Open Font License 1.1 (`app/public/licenses/`)
