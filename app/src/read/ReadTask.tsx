import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Translit } from '../content/schema';
import type { Settings } from '../lib/settings';
import type { Mode } from '../lesson/types';
import { useApp } from '../state';
import { Hi, ListenButton } from '../ui/common';
import { IconCheck, IconX } from '../ui/icons';
import { JudgeBar } from '../ui/JudgeBar';
import { KIND_LABEL, type ReadItem, type Segment, segmentItem, suggestReadCorrect, type Word } from './read';
import { WordSheet } from './WordSheet';

const tlOf = (t: Translit, s: Settings) => (s.translitMode === 'iast' ? t.iast : t.de);

function HiLine({ segs, words, onWord, cls = '' }: { segs: Segment[]; words: Word[]; onWord?: (w: Word) => void; cls?: string }) {
  return (
    <p class={`rd-hi ${cls}`} lang="hi">
      {segs.map((sg) =>
        sg.word !== undefined && onWord ? (
          <button type="button" class="tok" onClick={() => onWord(words[sg.word!])}>{sg.text}</button>
        ) : (
          <span>{sg.text}</span>
        ),
      )}
    </p>
  );
}

/**
 * Ein Lesetext mit Hilfen, Wort-Tipp und Verständnisfragen (Karte read_item).
 * Im Test: nur die eine ausgewählte Frage, ohne Umschrift/Übersetzung/Wort-Tipp/Sprachausgabe.
 */
export function ReadTask({ item, mode, qIndex, last, onDone }: { item: ReadItem; mode: Mode; qIndex?: number; last?: boolean; onDone: (correct: boolean) => void }) {
  const app = useApp();
  const { settings } = app;
  const test = mode === 'test';
  // Umschalten gilt nur für diesen Text; der nächste startet wieder mit der Einstellung (key je Aufgabe).
  const [showTl, setShowTl] = useState(!test && settings.helpTranslit === 'on' && settings.translitMode !== 'off');
  const [showTr, setShowTr] = useState(!test && settings.helpTranslation === 'on');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [word, setWord] = useState<Word | null>(null);
  const [busy, setBusy] = useState(false);
  const seg = useMemo(() => segmentItem(item), [item.id]);
  const all = item.data.questions;
  const qs = test && qIndex !== undefined && all[qIndex] ? [all[qIndex]] : all;
  const allAnswered = qs.every((q) => answers[q.id] !== undefined);
  const correct = qs.filter((q) => answers[q.id] === q.answer).length;

  useEffect(() => {
    if (!allAnswered || test) return;
    if (settings.helpTranslit === 'after' && settings.translitMode !== 'off') setShowTl(true);
    if (settings.helpTranslation === 'after') setShowTr(true);
    if (qs.length) setTimeout(() => document.querySelector('.judge')?.scrollIntoView({ block: 'end', behavior: 'smooth' }), 50);
  }, [allAnswered]);

  async function judge(c: boolean) {
    if (busy) return;
    setBusy(true);
    await onDone(c);
  }

  const tlLine = (t: Translit) => showTl && <span class="ph rd-tl">{tlOf(t, settings)}</span>;
  const trLine = (de: string) => showTr && <span class="rd-de">{de}</span>;

  return (
    <>
      <div class="chips">
        <span class="chip">{KIND_LABEL[item.kind]} · Stufe {item.data.difficulty}</span>
        {!test && settings.translitMode !== 'off' && (
          <button type="button" class={`chip${showTl ? ' sel' : ''}`} aria-pressed={showTl} onClick={() => setShowTl(!showTl)}>
            Umschrift {showTl ? 'an' : 'aus'}
          </button>
        )}
        {!test && (
          <button type="button" class={`chip${showTr ? ' sel' : ''}`} aria-pressed={showTr} onClick={() => setShowTr(!showTr)}>
            Übersetzung {showTr ? 'an' : 'aus'}
          </button>
        )}
      </div>

      <section class="card reader">
        {item.kind === 'sentence' && (
          <>
            <HiLine segs={seg.segments[0]} words={seg.words[0]} onWord={test ? undefined : setWord} cls="big" />
            {tlLine(item.data.translit)}
            {trLine(item.data.de)}
            {!test && <ListenButton text={item.data.hi} />}
          </>
        )}
        {item.kind !== 'sentence' && (
          <header class="rd-title">
            <Hi cls="rd-title-hi">{item.data.title.hi}</Hi>
            {item.data.title.translit && tlLine(item.data.title.translit)}
            {trLine(item.data.title.de)}
          </header>
        )}
        {item.kind === 'dialogue' && (
          <>
            {item.data.situationDe && <small class="muted situation">Situation: {item.data.situationDe}</small>}
            <ol class="turns">
              {item.data.turns.map((t, i) => (
                <li class={`turn${t.speaker === item.data.learnerRole ? ' me' : ''}`}>
                  <b class="spk" aria-label={`Sprecher ${t.speaker}`}>{t.speaker}</b>
                  <div class="turn-body">
                    <HiLine segs={seg.segments[i]} words={seg.words[i]} onWord={test ? undefined : setWord} />
                    {tlLine(t.translit)}
                    {trLine(t.de)}
                    {t.situationDe && <small class="muted">{t.situationDe}</small>}
                  </div>
                  {!test && <ListenButton text={t.hi} label="" showHint={false} />}
                </li>
              ))}
            </ol>
            {!test && <ListenButton text={item.data.turns.map((t) => t.hi).join(' ')} label="Ganzen Dialog anhören" />}
          </>
        )}
        {item.kind === 'story' &&
          item.data.paragraphs.map((para, i) => (
            <div class="para">
              <div class="para-row">
                <HiLine segs={seg.segments[i]} words={seg.words[i]} onWord={test ? undefined : setWord} />
                {!test && <ListenButton text={para.hi} label="" showHint={false} />}
              </div>
              {tlLine(para.translit)}
              {trLine(para.de)}
            </div>
          ))}
        {!test && <small class="muted center">Tippe auf ein Wort, um es nachzuschlagen.</small>}
      </section>

      {qs.length > 0 && (
        <section class="questions">
          <h3>{qs.length > 1 ? 'Verständnisfragen' : 'Verständnisfrage'}</h3>
          {qs.map((q, qi) => {
            const a = answers[q.id];
            const done = a !== undefined;
            return (
              <div class="card qcard">
                <small class="lbl">Frage {qi + 1} von {qs.length}{q.type === 'tf' ? ' · richtig oder falsch?' : ''}</small>
                <b class="qtext">{q.prompt.de}</b>
                {q.prompt.hi && <Hi cls="q-hi">{q.prompt.hi}</Hi>}
                <div class={`options${q.type === 'tf' ? ' tf' : ''}`} role="group" aria-label={`Antworten zu Frage ${qi + 1}`}>
                  {q.options.map((o, oi) => (
                    <button
                      type="button"
                      class={`btn ghost opt-btn${done ? (oi === q.answer ? ' ok' : oi === a ? ' bad' : ' dim') : ''}`}
                      disabled={done}
                      aria-pressed={a === oi}
                      onClick={() => setAnswers({ ...answers, [q.id]: oi })}
                    >
                      {done && oi === q.answer && <span class="ic sm"><IconCheck /></span>}
                      {done && oi === a && oi !== q.answer && <span class="ic sm"><IconX /></span>}
                      <span>{o.de}{o.hi ? <> · <Hi>{o.hi}</Hi></> : null}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {allAnswered && (
        <>
          {qs.length > 0 && (
            <div class={`feedback ${correct === qs.length ? 'ok' : 'bad'}`} role="status">
              <span class="ic sm">{correct === qs.length ? <IconCheck /> : <IconX />}</span>
              {correct} von {qs.length} richtig{correct < qs.length && !test ? ' – der Text kommt gleich wieder.' : '.'}
            </div>
          )}
          {qs.length === 0 && !test && <small class="muted center">Zu diesem Text gibt es keine Fragen. Bewerte selbst, wie gut du ihn verstanden hast.</small>}
          <JudgeBar mode={mode} suggested={suggestReadCorrect(correct, qs.length)} busy={busy} onJudge={judge} last={last} reason={qs.length ? `${correct}/${qs.length} richtig` : 'Selbstbewertung'} />
        </>
      )}
      {word && <WordSheet word={word} onClose={() => setWord(null)} />}
    </>
  );
}
