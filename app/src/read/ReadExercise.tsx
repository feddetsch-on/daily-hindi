import { useEffect, useState } from 'preact/hooks';
import type { Translit } from '../content/schema';
import type { Settings } from '../lib/settings';
import { reviewWithLog } from '../srs/record';
import type { Card, Grade } from '../srs/srs';
import { useApp } from '../state';
import { Hi, ListenButton } from '../ui/common';
import { IconCheck, IconX } from '../ui/icons';
import { RateBar } from '../ui/RateBar';
import { KIND_LABEL, type ReadItem, type Segment, segmentItem, suggestReadGrade, type Word } from './read';
import { WordSheet } from './WordSheet';

const tlOf = (t: Translit, s: Settings) => (s.translitMode === 'iast' ? t.iast : t.de);

function HiLine({ segs, words, onWord, cls = '' }: { segs: Segment[]; words: Word[]; onWord: (w: Word) => void; cls?: string }) {
  return (
    <p class={`rd-hi ${cls}`} lang="hi">
      {segs.map((sg) =>
        sg.word !== undefined ? (
          <button type="button" class="tok" onClick={() => onWord(words[sg.word!])}>{sg.text}</button>
        ) : (
          <span>{sg.text}</span>
        ),
      )}
    </p>
  );
}

/** Ein Lesetext mit Hilfen, Wort-Tipp, Verständnisfragen und Bewertung (Karte read_item). */
export function ReadExercise({ item, card, onRated }: { item: ReadItem; card: Card; onRated: (updated: Card, grade: Grade) => void }) {
  const app = useApp();
  const { settings } = app;
  const [shownAt] = useState(Date.now());
  // Umschalten gilt nur für diesen Text; der nächste startet wieder mit der Einstellung (auch via key).
  const [showTl, setShowTl] = useState(settings.helpTranslit === 'on' && settings.translitMode !== 'off');
  const [showTr, setShowTr] = useState(settings.helpTranslation === 'on');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [word, setWord] = useState<Word | null>(null);
  const [busy, setBusy] = useState(false);
  const seg = segmentItem(item);
  const qs = item.data.questions;
  const allAnswered = qs.every((q) => answers[q.id] !== undefined);
  const correct = qs.filter((q) => answers[q.id] === q.answer).length;

  useEffect(() => {
    setShowTl(settings.helpTranslit === 'on' && settings.translitMode !== 'off');
    setShowTr(settings.helpTranslation === 'on');
    setAnswers({});
  }, [item.id]);

  useEffect(() => {
    if (!allAnswered) return;
    if (settings.helpTranslit === 'after' && settings.translitMode !== 'off') setShowTl(true);
    if (settings.helpTranslation === 'after') setShowTr(true);
    if (qs.length) setTimeout(() => document.querySelector('.rate')?.scrollIntoView({ block: 'end', behavior: 'smooth' }), 50);
  }, [allAnswered]);

  async function rate(g: Grade) {
    if (busy) return;
    setBusy(true);
    const { updated, entry } = reviewWithLog(card, g, shownAt);
    await app.saveReview(updated, entry);
    setBusy(false);
    onRated(updated, g);
  }

  const tlLine = (t: Translit) => showTl && <span class="ph rd-tl">{tlOf(t, settings)}</span>;
  const trLine = (de: string) => showTr && <span class="rd-de">{de}</span>;

  return (
    <>
      <div class="chips">
        <span class="chip">{KIND_LABEL[item.kind]} · Stufe {item.data.difficulty}</span>
        {settings.translitMode !== 'off' && (
          <button type="button" class={`chip${showTl ? ' sel' : ''}`} aria-pressed={showTl} onClick={() => setShowTl(!showTl)}>
            Umschrift {showTl ? 'an' : 'aus'}
          </button>
        )}
        <button type="button" class={`chip${showTr ? ' sel' : ''}`} aria-pressed={showTr} onClick={() => setShowTr(!showTr)}>
          Übersetzung {showTr ? 'an' : 'aus'}
        </button>
      </div>

      <section class="card reader">
        {item.kind === 'sentence' && (
          <>
            <HiLine segs={seg.segments[0]} words={seg.words[0]} onWord={setWord} cls="big" />
            {tlLine(item.data.translit)}
            {trLine(item.data.de)}
            <ListenButton text={item.data.hi} />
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
                    <HiLine segs={seg.segments[i]} words={seg.words[i]} onWord={setWord} />
                    {tlLine(t.translit)}
                    {trLine(t.de)}
                    {t.situationDe && <small class="muted">{t.situationDe}</small>}
                  </div>
                  <ListenButton text={t.hi} label="" showHint={false} />
                </li>
              ))}
            </ol>
            <ListenButton text={item.data.turns.map((t) => t.hi).join(' ')} label="Ganzen Dialog anhören" />
          </>
        )}
        {item.kind === 'story' &&
          item.data.paragraphs.map((p, i) => (
            <div class="para">
              <div class="para-row">
                <HiLine segs={seg.segments[i]} words={seg.words[i]} onWord={setWord} />
                <ListenButton text={p.hi} label="" showHint={false} />
              </div>
              {tlLine(p.translit)}
              {trLine(p.de)}
            </div>
          ))}
        <small class="muted center">Tippe auf ein Wort, um es nachzuschlagen.</small>
      </section>

      {qs.length > 0 && (
        <section class="questions">
          <h3>Verständnisfragen</h3>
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
              {correct} von {qs.length} richtig{correct < qs.length ? ' – der Text kommt bald wieder.' : '.'}
            </div>
          )}
          {qs.length === 0 && <small class="muted center">Zu diesem Text gibt es keine Fragen. Bewerte selbst, wie gut du ihn verstanden hast.</small>}
          <RateBar card={card} suggested={suggestReadGrade(correct, qs.length)} busy={busy} onRate={rate} reason={qs.length ? `${correct}/${qs.length} richtig` : 'Selbstbewertung'} />
        </>
      )}
      {word && <WordSheet word={word} onClose={() => setWord(null)} />}
    </>
  );
}
