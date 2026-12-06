import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { getMeta, setMeta } from '../db/db';
import { ASR_ERROR_TEXT, asrCtor, AsrError, type AsrErrorCode, recognizeOnce, useMicPermission, useOnline } from '../lib/asr';
import { translitFor } from '../lib/text';
import type { Mode } from '../lesson/types';
import type { Word } from '../read/read';
import { WordSheet } from '../read/WordSheet';
import { useApp } from '../state';
import { Hi, ListenButton } from '../ui/common';
import { IconCheck, IconMic, IconX } from '../ui/icons';
import { JudgeBar } from '../ui/JudgeBar';
import { judgeSpeech, type SpeechVerdict } from './compare';
import { SPEAK_KIND_LABEL, type SpeakItem } from './speak';

type Phase = 'prompt' | 'listening' | 'result' | 'self';

/** Wörter des Zielsatzes den Einträgen der Wortliste zuordnen (gleiches Schriftbild; sonst ohne Tipp) */
function tokensWithWords(text: string, words: Word[]): { text: string; word?: Word }[] {
  return text.split(/(\s+|[।॥?!,.;:"“”‘’()])/u).filter((p) => p !== '').map((p) => ({ text: p, word: words.find((w) => w.hi.normalize('NFC') === p.normalize('NFC')) }));
}

/**
 * Sprechen (eng geführt): deutscher Satz bzw. Situation → Hindi sprechen → Erkennung hi-IN → toleranter Vergleich.
 * Ohne Erkennung (kein Browser-Support, offline, Mikrofon verweigert) oder per „Nicht sprechen können“: selbst bewerten.
 */
export function SpeakTask({ item, mode, last, onDone }: { item: SpeakItem; mode: Mode; last?: boolean; onDone: (correct: boolean) => void }) {
  const { settings } = useApp();
  const test = mode === 'test';
  const online = useOnline();
  const mic = useMicPermission();
  const supported = !!asrCtor();
  const [phase, setPhase] = useState<Phase>('prompt');
  const [interim, setInterim] = useState('');
  const [verdict, setVerdict] = useState<SpeechVerdict | null>(null);
  const [error, setError] = useState<AsrErrorCode | null>(null);
  const [noticeSeen, setNoticeSeen] = useState<boolean | null>(null);
  const [word, setWord] = useState<Word | null>(null);
  const [busy, setBusy] = useState(false);
  const stopRef = useRef<() => void>(() => undefined);
  const showTr = !test && settings.helpTranslation !== 'off';
  const ctxTl = item.context ? translitFor(item.context.translit, settings) : null;
  const tgtTl = translitFor(item.target.translit, settings);
  /** Erkennung grundsätzlich nicht nutzbar → Selbstbewertung (auch im Test) */
  const asrBlocked: AsrErrorCode | null = !supported ? 'unsupported' : !online ? 'offline' : mic === 'denied' ? 'not-allowed' : null;
  const hardError = error === 'unsupported' || error === 'offline' || error === 'not-allowed';
  const parts = useMemo(() => tokensWithWords(item.target.hi, item.words), [item.id]);

  useEffect(() => {
    getMeta('asrNoticeSeen', false).then((v) => setNoticeSeen(!!v));
    return () => stopRef.current();
  }, []);

  async function start() {
    if (!noticeSeen) {
      await setMeta('asrNoticeSeen', true);
      setNoticeSeen(true);
    }
    setError(null);
    setInterim('');
    setPhase('listening');
    const s = recognizeOnce(setInterim);
    stopRef.current = s.stop;
    try {
      const alts = await s.result;
      setVerdict(judgeSpeech(alts, { hi: item.target.hi, variants: item.variants, translit: item.target.translit }));
      setPhase('result');
    } catch (e) {
      setError(e instanceof AsrError ? e.code : 'other');
      setPhase('prompt');
    }
  }

  async function judge(c: boolean) {
    if (busy) return;
    setBusy(true);
    stopRef.current();
    await onDone(c);
  }

  const solved = phase === 'result' || phase === 'self';
  const selfJudge = phase === 'self';
  const pct = verdict ? Math.round(verdict.score * 100) : 0;

  return (
    <div class="scr-body session">
      <div class="chips">
        <span class="chip">{SPEAK_KIND_LABEL[item.kind]} · Stufe {item.difficulty}</span>
      </div>
      <section class="card flash prompt speak">
        {item.kind === 'turn' && (
          <>
            {item.dialogueTitleDe && <small class="lbl">Dialog: {item.dialogueTitleDe}</small>}
            {item.situationDe && <small class="muted situation">Situation: {item.situationDe}</small>}
            {item.context && (
              <div class="ctx">
                <b class="spk">{item.context.speaker}</b>
                <div>
                  <Hi cls="ctx-hi">{item.context.hi}</Hi>
                  {!test && ctxTl && <span class="ph">{ctxTl}</span>}
                  {showTr && <small class="muted">{item.context.de}</small>}
                </div>
                {!test && <ListenButton text={item.context.hi} label="" showHint={false} />}
              </div>
            )}
          </>
        )}
        <small class="lbl">Sag auf Hindi</small>
        <div class="q">{item.promptDe}</div>
      </section>

      {!solved && (
        <>
          {noticeSeen === false && !asrBlocked && (
            <div class="feedback notice-asr" role="note">
              <span>
                Datenschutz: Für die Erkennung sendet Chrome deine Aufnahme in der Regel an den Spracherkennungsdienst von Google.
                Daily Hindi speichert und versendet keine Aufnahmen. Wenn du das nicht möchtest, nutze „Nicht sprechen können“.
              </span>
            </div>
          )}
          {(asrBlocked || error) && (
            <div class={`feedback ${hardError || asrBlocked ? 'bad' : 'warn'}`} role="status">
              <span>{ASR_ERROR_TEXT[asrBlocked ?? error!]}</span>
            </div>
          )}
          {phase === 'listening' ? (
            <section class="card listening" aria-live="polite">
              <span class="ic mic-on"><IconMic /></span>
              <b>Ich höre zu …</b>
              <Hi cls="interim">{interim || ' '}</Hi>
              <button type="button" class="btn ghost" onClick={() => stopRef.current()}>Fertig</button>
            </section>
          ) : (
            <button type="button" class="btn primary mic" disabled={!!asrBlocked} onClick={start}>
              <span class="ic"><IconMic /></span> {asrBlocked ? 'Sprechen' : error && !hardError ? 'Nochmal sprechen' : noticeSeen === false ? 'Verstanden – jetzt sprechen' : 'Sprechen'}
            </button>
          )}
          {phase !== 'listening' && (
            <button type="button" class="btn ghost" onClick={() => setPhase('self')}>
              {asrBlocked || hardError ? 'Lösung zeigen und selbst bewerten' : 'Nicht sprechen können'}
            </button>
          )}
          {test && !asrBlocked && !hardError && phase !== 'listening' && <small class="muted center">Im Test zählt „Nicht sprechen können“ als falsch.</small>}
          {!supported && <small class="muted center">Spracherkennung gibt es in Chrome (Android, Desktop).</small>}
        </>
      )}

      {phase === 'result' && verdict && (
        <div class={`feedback ${verdict.ok ? 'ok' : 'bad'}`} role="status">
          <span class="ic sm">{verdict.ok ? <IconCheck /> : <IconX />}</span>
          <span>
            Erkannt: <Hi>{verdict.said}</Hi> · {pct} % Übereinstimmung
          </span>
        </div>
      )}

      {solved && (
        <section class="card result speak-sol">
          <small class="lbl">{selfJudge ? 'Lösung – vergleiche selbst' : 'Ziel-Satz'}</small>
          <p class="rd-hi big" lang="hi">
            {parts.map((p) =>
              p.word && !test ? (
                <button type="button" class="tok" onClick={() => setWord(p.word!)}>{p.text}</button>
              ) : (
                <span>{p.text}</span>
              ),
            )}
          </p>
          {!test && tgtTl && <span class="ph">{tgtTl}</span>}
          {!test && item.variants.length > 0 && <small class="muted">Auch richtig: {item.variants.join(' · ')}</small>}
          {!test && <ListenButton text={item.target.hi} />}
          {!test && phase === 'result' && (
            <button type="button" class="btn ghost" onClick={() => { setVerdict(null); setPhase('prompt'); }}>Nochmal sprechen</button>
          )}
          {!test && item.words.length > 0 && <small class="muted center">Tippe auf ein Wort, um es nachzuschlagen oder zu übernehmen.</small>}
        </section>
      )}

      {solved && (
        selfJudge && test && !(asrBlocked || hardError) ? (
          <JudgeBar mode={mode} suggested={false} busy={busy} onJudge={judge} last={last} />
        ) : (
          <JudgeBar
            mode={selfJudge && test ? 'lesson' : mode}
            suggested={phase === 'result' ? !!verdict?.ok : false}
            selfRate={selfJudge}
            busy={busy}
            onJudge={judge}
            last={last}
            reason={phase === 'result' ? `${pct} % Übereinstimmung` : undefined}
          />
        )
      )}
      {word && <WordSheet word={word} onClose={() => setWord(null)} />}
    </div>
  );
}
