import type { Mode } from '../lesson/types';

/**
 * Nach der Aufgabe nur „Richtig“ / „Falsch“ – keine Zeitangaben.
 * Der Vorschlag (aus der automatischen Prüfung) ist hervorgehoben und überschreibbar.
 * Im Abschlusstest gibt es keine Selbstbewertung: nur „Weiter“.
 */
export function JudgeBar({
  mode,
  suggested,
  busy,
  onJudge,
  reason,
  last,
  selfRate = false,
}: {
  mode: Mode;
  suggested: boolean;
  busy: boolean;
  onJudge: (correct: boolean) => void;
  reason?: string;
  last?: boolean;
  /** Selbstbewertung ohne Vorschlag (z. B. Sprechen ohne Erkennung) */
  selfRate?: boolean;
}) {
  if (mode === 'test')
    return (
      <button type="button" class="btn primary next" disabled={busy} onClick={() => onJudge(suggested)}>
        {last ? 'Ergebnis ansehen' : 'Weiter'}
      </button>
    );
  return (
    <>
      <p class="q-help">Wie war es?</p>
      <div class="judge" role="group" aria-label="Bewertung">
        <button type="button" class={`j bad${!suggested && !selfRate ? ' sug' : ''}`} disabled={busy} onClick={() => onJudge(false)}>
          <b>Falsch</b>
          <small>{mode === 'free' ? 'zählt hier nicht negativ' : 'kommt gleich wieder'}</small>
        </button>
        <button type="button" class={`j ok${suggested && !selfRate ? ' sug' : ''}`} disabled={busy} onClick={() => onJudge(true)}>
          <b>Richtig</b>
          <small>{mode === 'refresh' ? 'bleibt gefestigt' : 'sitzt'}</small>
        </button>
      </div>
      <small class="muted center">
        {selfRate ? 'Bewerte selbst: Hast du es ungefähr so gesagt?' : <>Vorschlag: „{suggested ? 'Richtig' : 'Falsch'}“{reason ? ` (${reason})` : ''}. Du kannst ihn ändern.</>}
      </small>
    </>
  );
}
