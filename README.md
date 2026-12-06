# Daily Hindi

Eine kostenlose, werbefreie Lern-App (PWA), mit der du Hindi im Alltag festigst – von A1 in Richtung B1.
Ohne Konto, ohne Backend, ohne Tracking: Dein Lernstand bleibt auf deinem Gerät.

**App öffnen:** https://feddetsch-on.github.io/daily-hindi/

Zielplattform ist **Android mit Chrome**. Dort kannst du die App über das Menü „Zum Startbildschirm hinzufügen“ bzw.
„App installieren“ installieren; danach funktioniert sie auch offline.

## Stand: Etappe 2

Fertig:

- **Start/Heute:** fällige Wiederholungen je Modul (Texte, Vokabeln, Zeichen), neue Karten, Start-Knopf in der
  Reihenfolge Lesen → Vokabeln → Buchstaben, Tagesziel-Balken, Fortschrittsbalken „gefestigt“ je Modul,
  Modul-Kacheln (Hören, Sprechen: „kommt bald“), Schwierigkeitsfilter (Stufe + Schwierigkeit).
- **Buchstaben (neu):** Lautschrift wird vorgegeben, du zeichnest per Finger/Stift (Pointer Events, HiDPI-Canvas,
  Rückgängig/Löschen). Gruppen Vokale (11), Konsonanten (33), Matras (10, am Träger क – der Träger ist vorgezeichnet).
  Abgleich ohne KI: Striche werden geglättet und auf Lage und Größe normiert (Bounding-Box und Schwerpunkt,
  Seitenverhältnis bleibt, leichte Drehung bis ±8° wird ausgeglichen) – verschobene oder etwas zu große/kleine
  Zeichnungen zählen, solange die Form stimmt. Matras: die Lage zum Träger क wird grob geprüft, leichte Abweichung
  ist erlaubt. Schwelle nach Zeichengenauigkeit (Locker 55 / Mittel 70 / Streng 85 %).
  Danach immer die Lösung: Glyphe, deine Zeichnung darübergelegt und die Strichfolge animiert (Hinweis, nicht
  geprüft). Bewertungsvorschlag, Karte `write` ins SRS, „Neue Zeichen pro Tag“ (Standard 2).
- **Lesen (neu):** Sätze, Dialoge und Geschichten, filterbar nach Art und Schwierigkeit. Umschrift und Übersetzung
  standardmäßig „Nach Antwort“ (verborgen, bis die Fragen beantwortet sind); in der Übung für den aktuellen Text
  umschaltbar, der nächste Text startet wieder mit der Einstellung. Wort antippen → Bedeutung,
  Grundform, Umschrift, Anhören, „Zu Vokabeln hinzufügen“ oder „Kenne ich schon“ (Eigennamen ausgenommen).
  Verständnisfragen (Auswahl, Richtig/Falsch); falsch gelöste Texte kommen über das SRS wieder (Karte `read_item`).
  Anhören satz-, zug- bzw. absatzweise über `hi-IN`.
- **Vokabeln:** Abfrage in alle Richtungen – Hindi → Deutsch (Devanagari oder Lautschrift, Auswahl aus vier
  Antworten) und Deutsch → Hindi (Devanagari über den Zeichen-Baukasten inkl. Matras, oder Lautschrift tippen,
  tolerant bei Diakritika und Doppelvokalen). Bewertung *Nochmal / Schwer / Gut / Leicht* mit Anzeige des nächsten
  Termins, gemeinsame SRS-Warteschlange (SM-2-light, Tagesbeginn 04:00), Geschwisterkarten mit Abstand,
  Liste „kann ich schon“ (Anfangsintervall 14 Tage). Im Lesen übernommene Wörter kommen zusätzlich zum Tageslimit.
- **Einstellungen:** Darstellung System/Hell/Dunkel, Umschrift und Übersetzung je An/Aus/Nach Antwort
  (Standard seit einer Migration: Nach Antwort; in Etappe 1 war der gemeinsame Default „An“ – das betraf
  bei Vokabeln vor allem die optionale Umschrift, nicht die Aufgabe selbst),
  Umschrift-Modus Deutschfreundlich/IAST/Aus, Zeichengenauigkeit, Tagesziel, neue Inhalte pro Tag (gemeinsam für
  Lesetexte – bis zu ⅔ – und Vokabel-Wörter), neue Zeichen pro Tag, Vokabel-Richtungen, Sprachausgabe-Test,
  Export/Import (Ersetzen oder Zusammenführen), Zurücksetzen.
- **PWA:** Manifest, Icons, Service Worker (Offline-Cache für App, Schriften und Inhalte), Update-Hinweis.

Als Nächstes: Hören, Sprechen (siehe `konzept/spezifikation.md`, Kap. 10.1).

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
npm test           # Unit-Tests (SRS, Daten, Export/Import, Vokabeln, Zeichenvergleich, Lesen/Buchstaben-Logik)
npm run typecheck
npm run build      # validiert ../daten mit Zod und baut nach app/dist
npm run preview    # gebaute App unter http://localhost:4173/daily-hindi/
```

Optional (lokal, braucht ein installiertes Chrome): `node scripts/smoke.mjs` (Funktionstest inkl. Zeichnen per
Pointer und Lesen), `node scripts/screenshots.mjs` bzw. `node scripts/screenshots-etappe2.mjs` (Screenshots
hell/dunkel, Offline-Test) gegen `npm run preview`.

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
