import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Mode, Progress } from '../lesson/types';
import { ACCURACY } from '../lib/settings';
import { schemeName } from '../lib/text';
import { useApp } from '../state';
import { Hi, ListenButton } from '../ui/common';
import { JudgeBar } from '../ui/JudgeBar';
import { CARRIER, CARRIER_ID, displayText, promptTranslit, refStrokes } from './chars';
import { cssVar, DrawPad, FRAME_MARGIN } from './DrawPad';
import { drawInFrame, ensureDevaFont, renderCarrier } from './glyph';
import { compareStrokes, passesThreshold, type MatchResult, type Stroke } from './match';
import { padToFrame, Solution, userOnRef } from './Solution';

/** Eine Zeichenaufgabe (Lautschrift → Zeichen zeichnen). Im Test ohne Sprachausgabe. */
export function CharTask({ p, mode, last, onDone }: { p: Progress; mode: Mode; last?: boolean; onDone: (correct: boolean) => void }) {
  const app = useApp();
  const { content, settings } = app;
  const test = mode === 'test';
  const char = useMemo(() => content!.characters.find((c) => c.id === p.itemId)!, [p.itemId]);
  const carrier = useMemo(() => content!.characters.find((c) => c.id === CARRIER_ID), [content]);
  const refs = useMemo(() => refStrokes(char), [char]);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [res, setRes] = useState<{ match: MatchResult | null; skipped: boolean; shown: Stroke[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [fontOk, setFontOk] = useState(false);
  const isMatra = char.type === 'matra';
  const text = displayText(char);
  const acc = ACCURACY[settings.drawAccuracy];

  useEffect(() => {
    ensureDevaFont('कअ').then(() => setFontOk(true));
  }, []);

  useEffect(() => {
    if (res) document.querySelector('.result')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [res]);

  function check(skipped = false) {
    if (skipped || !strokes.length) {
      setRes({ match: null, skipped: true, shown: [] });
      return;
    }
    // Matras: Zeichnung liegt im Rahmen der Silbe; sonst Formvergleich
    const user = isMatra ? strokes.map((s) => s.map(padToFrame)) : strokes;
    setRes({ match: compareStrokes(user, refs, isMatra ? 'frame' : 'shape'), skipped: false, shown: isMatra ? user : userOnRef(strokes, refs) });
  }

  async function judge(c: boolean) {
    if (busy) return;
    setBusy(true);
    await onDone(c);
  }

  const underlay = isMatra && fontOk
    ? (ctx: CanvasRenderingContext2D, size: number) => {
        const g = renderCarrier(text, CARRIER, cssVar('--color-ghost'));
        if (g) drawInFrame(ctx, g, size * FRAME_MARGIN, size * FRAME_MARGIN, size * (1 - 2 * FRAME_MARGIN));
      }
    : undefined;

  const score = res?.match?.score ?? 0;
  const suggested = !res?.skipped && passesThreshold(score, acc.threshold);

  return (
    <div class="scr-body session">
      <section class="card flash prompt">
        <small class="lbl">Zeichne die Lautschrift</small>
        <div class="q latn big-latn">{carrier ? promptTranslit(char, carrier, settings) : char.translit.de}</div>
        <small class="muted">
          {isMatra ? <>Matra an <Hi>{CARRIER}</Hi> – zeichne nur das Vokalzeichen</> : char.type === 'vowel' ? 'Vokal' : 'Konsonant'}
          {` · ${schemeName(settings)}`}
          {settings.translitMode === 'off' ? ' (Umschrift ist aus; hier nötig als Vorgabe)' : ''}
        </small>
        {!test && <ListenButton text={text} label="Hören" showHint={false} />}
      </section>

      {!res && (
        <>
          <DrawPad strokes={strokes} onChange={setStrokes} underlay={underlay} label="Zeichenfläche" />
          <div class="actions">
            <button type="button" class="btn ghost" disabled={!strokes.length} onClick={() => setStrokes(strokes.slice(0, -1))}>Rückgängig</button>
            <button type="button" class="btn ghost" disabled={!strokes.length} onClick={() => setStrokes([])}>Löschen</button>
            <button type="button" class="btn primary" disabled={!strokes.length} onClick={() => check()}>Prüfen</button>
          </div>
          <button type="button" class="link" onClick={() => check(true)}>Weiß ich nicht – Lösung zeigen</button>
        </>
      )}

      {res && (
        <>
          <Solution text={text} user={res.shown} refs={refs} animate />
          <section class={`card result ${res.skipped ? '' : score >= acc.threshold ? 'ok' : 'bad'}`}>
            <div class="res-head">
              <Hi cls="res-glyph">{text}</Hi>
              <div>
                {res.skipped ? <b>Lösung angesehen</b> : <b>Genauigkeit {score} %</b>}
                <small class="muted">
                  Schwelle {acc.threshold} % ({acc.label}){res.match ? ` · Striche: ${res.match.userStrokes} (Vorlage ${res.match.refStrokes})` : ''}
                </small>
              </div>
            </div>
            {!res.skipped && (
              <div class="bar score" role="progressbar" aria-label="Genauigkeit" aria-valuenow={score} aria-valuemin={0} aria-valuemax={100}>
                <i style={{ width: `${score}%` }} />
                <span class="thr" style={{ left: `${acc.threshold}%` }} />
              </div>
            )}
            {!test && char.pronunciationDe && (
              <small class="pron">
                <b>Aussprache:</b> {char.pronunciationDe} <span class="muted">(Hinweis noch nicht fachlich geprüft)</span>
              </small>
            )}
            <small class="muted">
              {test
                ? 'Im Test zählt der automatische Vergleich.'
                : 'Automatischer Vergleich ohne KI: Form und Lage der Striche. Ähnliche Zeichen werden nicht immer sicher unterschieden – vergleiche selbst und korrigiere die Bewertung.'}
            </small>
          </section>
          <JudgeBar mode={mode} suggested={suggested} busy={busy} onJudge={judge} last={last} reason={res.skipped ? 'Lösung angesehen' : `${score} %`} />
        </>
      )}
    </div>
  );
}
