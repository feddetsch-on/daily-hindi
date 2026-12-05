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

export const NO_VOICE_HINT =
  'Keine Hindi-Stimme gefunden. Installiere sie in Android unter Einstellungen → System → Sprachen → Sprachausgabe (Google) → Sprachdaten installieren → Hindi.';
