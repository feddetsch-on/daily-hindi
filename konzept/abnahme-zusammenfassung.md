# Daily Hindi – Abnahme-Zusammenfassung (v0.3)

Stand: **abgenommen am 05.12.2026.**

Die App ist eine installierbare PWA für dein **Android-Handy mit Chrome**, gehostet über GitHub Pages (`feddetsch-on/daily-hindi`). Es gibt kein Konto und kein Backend: Der Lernstand bleibt auf dem Gerät (plus Export/Import). Inhalte kommen aus einer fertigen JSON-Datenbasis im Repo, nicht aus einer KI zur Laufzeit. Hören nutzt die **Browser-Sprachausgabe (hi-IN)**; Sprechen nutzt die **Chrome-Spracherkennung (hi-IN)**. Texte, Vokabeln und Zeichnen funktionieren offline; Hören nur mit lokaler Hindi-Stimme; die Erkennung braucht auf Android typischerweise Netz.

Du stehst bei **A1**: Viele Wörter kennst du schon, Devanagari kannst du lesen und langsam schreiben. Der Schwerpunkt liegt auf **Satzbildung beim Sprechen** und auf dem **Verstehen natürlicher Sprache**. Bekannte Vokabeln hakst du in einer Liste „kann ich schon“ ab; sie kommen nicht als Neueinführung, sondern später zur Auffrischung wieder.

**Ablauf der fünf Module**

1. **Buchstaben:** Du siehst die Lautschrift, zeichnest das Zeichen, die App vergleicht mit einstellbarer Genauigkeit und zeigt die Lösung. Im MVP übst du **Standard-Vokale, -Konsonanten und Matras** (Vokalzeichen an Konsonanten). Konjunkte (Zeichenverbindungen wie क्ष) kommen später.
2. **Vokabeln:** Abfrage in alle Richtungen (Deutsch ↔ Hindi, jeweils Lautschrift oder Devanagari) mit fester Zeit-Logik (SRS-Intervalle). Statistiken und Feintuning der Abstände folgen in Schritt 2.
3. **Lesen und verstehen:** Sätze, Dialoge und Geschichten zu **Familie und Alltag zu Hause**; du stellst Schwierigkeit und Hilfen (Umschrift, Übersetzung) ein, beantwortest Fragen und kannst Wörter per Tipp übernehmen. Falsche Sätze kommen nach Abstand wieder.
4. **Hören und verstehen:** Dieselben Texte per Sprachausgabe (hi-IN); gleiche Steuerung und Wiederholungslogik.
5. **Sprechen (v1, eng geführt):** Du bekommst einen **deutschen Satz oder eine Situationsbeschreibung** und sprichst Hindi. Chrome erkennt das (hi-IN) und zeigt danach die Lösung. Wenn die Erkennung nicht klappt, vergleichst du deine Aufnahme mit der Vorlage und bewertest dich selbst. **Freie Dialoge** sind ein späteres **Modul 6**, nicht im MVP.

**MVP:** PWA-Installation, lokaler Lernstand inkl. Export/Import, alle fünf Module wie oben, gemeinsames SRS mit festen Intervallen, Schwierigkeits- und Hilfe-Einstellungen, Wortübernahme, Liste „kann ich schon“, Fortschritt nur als Balken (kein Streak, keine Abzeichen), Check-Seite für TTS/Erkennung, Datenschutzhinweis vor der ersten Spracherkennung. Nicht in v1: Echtzeit-KI, eigene Aufnahmen, iOS/Safari/Firefox als Ziel, Backend/Sync, freie Dialoge, Konjunkte im Zeichenmodul, SRS-Statistiken/Feintuning (Schritt 2), weitere Inhaltsthemen.
