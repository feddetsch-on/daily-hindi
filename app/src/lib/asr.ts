/**
 * Spracherkennung über die Web Speech API (SpeechRecognition / webkitSpeechRecognition), lang hi-IN (Kap. 5e).
 * In Chrome wird das Audio in der Regel an den Erkennungsdienst von Google gesendet – dafür braucht es Internet.
 */
import { useEffect, useState } from 'preact/hooks';

export type AsrErrorCode = 'unsupported' | 'offline' | 'not-allowed' | 'network' | 'no-speech' | 'aborted' | 'other';

export const ASR_ERROR_TEXT: Record<AsrErrorCode, string> = {
  unsupported: 'Dieser Browser unterstützt keine Spracherkennung. Nutze „Nicht sprechen können“ und bewerte selbst.',
  offline: 'Du bist offline. Die Spracherkennung von Chrome braucht in der Regel Internet – bewerte selbst oder versuche es später.',
  'not-allowed': 'Kein Zugriff aufs Mikrofon. Erlaube das Mikrofon für diese Seite (in Chrome: Symbol links neben der Adresse → Berechtigungen → Mikrofon) und versuche es erneut.',
  network: 'Die Spracherkennung ist gerade nicht erreichbar (Netzwerkfehler). Versuche es erneut oder bewerte selbst.',
  'no-speech': 'Es wurde nichts erkannt. Sprich etwas lauter oder näher am Mikrofon und versuche es erneut.',
  aborted: 'Erkennung abgebrochen.',
  other: 'Die Spracherkennung hat nicht funktioniert. Versuche es erneut oder bewerte selbst.',
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ctor = new () => any;

export function asrCtor(): Ctor | null {
  if (typeof window === 'undefined') return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = window as any;
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null) as Ctor | null;
}

export interface AsrSession {
  /** erkannte Alternativen (beste zuerst) */
  result: Promise<string[]>;
  stop: () => void;
}

export class AsrError extends Error {
  constructor(public code: AsrErrorCode) {
    super(code);
  }
}

function mapError(e: string | undefined): AsrErrorCode {
  if (e === 'not-allowed' || e === 'service-not-allowed' || e === 'audio-capture') return 'not-allowed';
  if (e === 'network') return 'network';
  if (e === 'no-speech') return 'no-speech';
  if (e === 'aborted') return 'aborted';
  return 'other';
}

/** Eine Äußerung erkennen. onInterim liefert Zwischenstände für die Anzeige. */
export function recognizeOnce(onInterim?: (text: string) => void, lang = 'hi-IN'): AsrSession {
  const C = asrCtor();
  if (!C) return { result: Promise.reject(new AsrError('unsupported')), stop: () => undefined };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { result: Promise.reject(new AsrError('offline')), stop: () => undefined };
  const rec = new C();
  rec.lang = lang;
  rec.interimResults = true;
  rec.continuous = false;
  rec.maxAlternatives = 3;
  let finalAlts: string[] = [];
  let lastInterim = '';
  const result = new Promise<string[]>((resolve, reject) => {
    let failed: AsrErrorCode | null = null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (ev: any) => {
      for (let i = ev.resultIndex ?? 0; i < ev.results.length; i++) {
        const r = ev.results[i];
        const alts: string[] = [];
        for (let k = 0; k < r.length; k++) alts.push(String(r[k].transcript ?? ''));
        if (r.isFinal) finalAlts = alts;
        else {
          lastInterim = alts[0] ?? '';
          onInterim?.(lastInterim);
        }
      }
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onerror = (ev: any) => {
      failed = mapError(ev?.error);
    };
    rec.onend = () => {
      if (finalAlts.length) resolve(finalAlts);
      else if (lastInterim) resolve([lastInterim]);
      else reject(new AsrError(failed ?? 'no-speech'));
    };
    try {
      rec.start();
    } catch {
      reject(new AsrError('other'));
    }
  });
  return { result, stop: () => { try { rec.stop(); } catch { /* schon beendet */ } } };
}

/** Online-Status (für die Spracherkennung) */
export function useOnline(): boolean {
  const [on, setOn] = useState(typeof navigator === 'undefined' ? true : navigator.onLine !== false);
  useEffect(() => {
    const up = () => setOn(true);
    const down = () => setOn(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return on;
}

/** Mikrofon-Berechtigung, falls der Browser sie abfragen lässt ('granted' | 'denied' | 'prompt' | 'unknown') */
export function useMicPermission(): string {
  const [st, setSt] = useState('unknown');
  useEffect(() => {
    let status: PermissionStatus | null = null;
    const onChange = () => status && setSt(status.state);
    navigator.permissions
      ?.query({ name: 'microphone' as PermissionName })
      .then((s) => {
        status = s;
        setSt(s.state);
        s.addEventListener('change', onChange);
      })
      .catch(() => setSt('unknown'));
    return () => status?.removeEventListener('change', onChange);
  }, []);
  return st;
}
