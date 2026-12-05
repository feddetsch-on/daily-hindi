# Daily Hindi

Eine kostenlose, werbefreie Lern-App (PWA), mit der du Hindi im Alltag festigst – von A1 in Richtung B1.
Ohne Konto, ohne Backend, ohne Tracking: Dein Lernstand bleibt auf deinem Gerät.

**App öffnen:** https://feddetsch-on.github.io/daily-hindi/

Zielplattform ist **Android mit Chrome**. Dort kannst du die App über das Menü „Zum Startbildschirm hinzufügen“ bzw.
„App installieren“ installieren; danach funktioniert sie auch offline.

## Stand: Etappe 1

Fertig:

- **Start/Heute:** fällige Wiederholungen, neue Karten, Tagesziel-Balken, Fortschrittsbalken „gefestigt“,
  Modul-Kacheln (Buchstaben, Lesen, Hören, Sprechen: „kommt bald“), Schwierigkeitsfilter (Stufe + Schwierigkeit).
- **Vokabeln:** Abfrage in alle Richtungen – Hindi → Deutsch (Devanagari oder Lautschrift, Auswahl aus vier
  Antworten) und Deutsch → Hindi (Devanagari über den Zeichen-Baukasten inkl. Matras, oder Lautschrift tippen,
  tolerant bei Diakritika und Doppelvokalen). Bewertung *Nochmal / Schwer / Gut / Leicht* mit Anzeige des nächsten
  Termins, gemeinsame SRS-Warteschlange (SM-2-light, Tagesbeginn 04:00), Geschwisterkarten mit Abstand,
  Liste „kann ich schon“ (Anfangsintervall 14 Tage), Anhören per Sprachausgabe `hi-IN` (ohne Hindi-Stimme
  ausgegraut mit Hinweis). Eigennamen (Tag `eigenname`) kommen nicht ins SRS.
- **Einstellungen:** Darstellung System/Hell/Dunkel, Umschrift und Übersetzung je An/Aus/Nach Antwort,
  Umschrift-Modus Deutschfreundlich/IAST/Aus, Zeichengenauigkeit, Tagesziel, neue Wörter pro Tag,
  Vokabel-Richtungen, Sprachausgabe-Test, Export/Import (Ersetzen oder Zusammenführen), Zurücksetzen.
- **PWA:** Manifest, Icons, Service Worker (Offline-Cache für App und Inhalte), Update-Hinweis.

Als Nächstes: Buchstaben zeichnen, Lesen, Hören, Sprechen (siehe `konzept/spezifikation.md`, Kap. 10.1).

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
npm test           # Unit-Tests (SRS-Logik, Datenvalidierung, Export/Import, Vokabel-Logik)
npm run typecheck
npm run build      # validiert ../daten mit Zod und baut nach app/dist
npm run preview    # gebaute App unter http://localhost:4173/daily-hindi/
```

Optional (lokal, braucht ein installiertes Chrome): `node scripts/smoke.mjs` (Funktionstest) und
`node scripts/screenshots.mjs` (Screenshots hell/dunkel) gegen `npm run preview`.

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
