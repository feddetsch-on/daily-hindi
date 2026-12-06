/** Sprachausgabe über SpeechSynthesis, hi-IN (Kap. 1.4, 5d). */
import { useEffect, useState } from 'preact/hooks';

export interface TtsState {
  supported: boolean;
  voice: SpeechSynthesisVoice | null;
  /** Stimmenliste wurde geladen (oder Timeout) */
  ready: boolean;
}

export function findHindiVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const norm = (l: string) => l.replace('_', '-').toLowerCase();
  const hi = voices.filter((v) => norm(v.lang) === 'hi-in' || norm(v.lang).startsWith('hi'));
  if (!hi.length) return null;
  return hi.find((v) => v.localService) ?? hi[0];
}

// Gemeinsamer Zustand für alle Komponenten (Stimmenliste nur einmal laden)
const supportedGlobal = typeof window !== 'undefined' && 'speechSynthesis' in window;
let shared: TtsState = { supported: supportedGlobal, voice: null, ready: !supportedGlobal };
const subs = new Set<(s: TtsState) => void>();
function publish(next: TtsState) {
  shared = next;
  subs.forEach((f) => f(shared));
}
if (supportedGlobal) {
  const update = () => {
    const voices = speechSynthesis.getVoices();
    publish({ supported: true, voice: findHindiVoice(voices), ready: shared.ready || voices.length > 0 });
  };
  update();
  speechSynthesis.addEventListener('voiceschanged', update);
  // Manche Browser melden nie „voiceschanged“, wenn es keine Stimmen gibt
  setTimeout(() => publish({ ...shared, ready: true }), 800);
}

export function useTts(): TtsState {
  const [state, setState] = useState<TtsState>(shared);
  useEffect(() => {
    subs.add(setState);
    setState(shared);
    return () => {
      subs.delete(setState);
    };
  }, []);
  return state;
}

export function speak(text: string, voice: SpeechSynthesisVoice | null, rate = 0.9): void {
  if (!('speechSynthesis' in window) || !voice) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'hi-IN';
  u.voice = voice;
  u.rate = rate;
  speechSynthesis.speak(u);
}

/** Mehrere Abschnitte nacheinander sprechen (Dialogzüge, Absätze). onEnd nach dem letzten. */
export function speakSeq(texts: string[], voice: SpeechSynthesisVoice | null, rate = 0.9, onEnd?: () => void): void {
  if (!('speechSynthesis' in window) || !voice) return;
  speechSynthesis.cancel();
  texts.forEach((t, i) => {
    const u = new SpeechSynthesisUtterance(t);
    u.lang = 'hi-IN';
    u.voice = voice;
    u.rate = rate;
    if (i === texts.length - 1 && onEnd) {
      u.onend = () => onEnd();
      u.onerror = () => onEnd();
    }
    speechSynthesis.speak(u);
  });
}

export function stopSpeaking(): void {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

/** Langsamer Modus (Hören): deutlich unter der eingestellten Geschwindigkeit */
export const slowRate = (rate: number) => Math.max(0.5, Math.min(rate, 0.9) - 0.25);

/**
 * Anleitung ohne Hindi-Stimme. Quelle: Google-Hilfe „Text-to-speech output“
 * (support.google.com/accessibility/android/answer/6006983); Menünamen weichen je nach Gerät/Android-Version ab.
 */
export const NO_VOICE_STEPS = [
  'Android-Einstellungen öffnen → Bedienungshilfen → Sprachausgabe („Text-in-Sprache“ bzw. „Text-to-speech output“).',
  'Als bevorzugtes Modul die Sprachausgabe von Google wählen („Speech Recognition & Synthesis from Google“).',
  'Zahnrad neben dem bevorzugten Modul → „Sprachdaten installieren“ → Hindi (हिन्दी) herunterladen.',
  'Danach Chrome bzw. die App neu starten.',
];
export const NO_VOICE_NOTE = 'Die Menünamen können je nach Gerät abweichen (bei Samsung z. B. unter „Allgemeine Verwaltung“ → Text-to-Speech).';

export const NO_VOICE_HINT =
  'Keine Hindi-Stimme gefunden. Android: Einstellungen → Bedienungshilfen → Sprachausgabe → Zahnrad neben dem bevorzugten Modul (Google) → Sprachdaten installieren → Hindi. Menünamen können je nach Gerät abweichen.';
