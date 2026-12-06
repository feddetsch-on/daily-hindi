import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Translit } from '../content/schema';
import type { Settings } from '../lib/settings';
import type { Mode } from '../lesson/types';
import { useApp } from '../state';
import { Hi, ListenButton } from '../ui/common';
import { NO_VOICE_NOTE, NO_VOICE_STEPS, slowRate, speakSeq, stopSpeaking, useTts } from '../lib/tts';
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

/** Hindi-Abschnitte zum Vorlesen (Satz, Dialogzüge, Absätze) */
export function spokenParts(item: ReadItem): string[] {
  if (item.kind === 'sentence') return [item.data.hi];
  if (item.kind === 'dialogue') return item.data.turns.map((t) => t.hi);
  return item.data.paragraphs.map((p) => p.hi);
}

/** Hören: Abspielen, Wiederholen, langsam; Hinweis ohne Hindi-Stimme */
function Player({ item, test, onPlayed, onNoVoiceReveal }: { item: ReadItem; test: boolean; onPlayed: () => void; onNoVoiceReveal: () => void }) {
  const { settings } = useApp();
  const tts = useTts();
  const [slow, setSlow] = useState(false);
  const [plays, setPlays] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => () => stopSpeaking(), []);
  function play() {
    setPlaying(true);
    setPlays((n) => n + 1);
    onPlayed();
    speakSeq(spokenParts(item), tts.voice, slow && !test ? slowRate(settings.ttsRate) : settings.ttsRate, () => setPlaying(false));
    // Sicherheitsnetz, falls „end“ nie kommt
    setTimeout(() => setPlaying(false), 30_000);
  }
  if (tts.ready && !tts.voice)
    return (
      <section class="card player novoice" role="alert">
        <b>Keine Hindi-Stimme auf diesem Gerät</b>
        <small>{tts.supported ? 'Zum Hören braucht es eine Hindi-Sprachausgabe (hi-IN). So installierst du sie unter Android:' : 'Dieser Browser hat keine Sprachausgabe. Nutze Chrome unter Android.'}</small>
        {tts.supported && (
          <ol class="steps">
            {NO_VOICE_STEPS.map((s) => <li>{s}</li>)}
          </ol>
        )}
        {tts.supported && <small class="muted">{NO_VOICE_NOTE}</small>}
        {!test && <button type="button" class="btn ghost" onClick={onNoVoiceReveal}>Ohne Ton weiter: Text lesen</button>}
        {test && <small class="muted">Ohne Stimme kannst du den Hör-Test nicht sinnvoll machen – die Fragen lassen sich trotzdem beantworten.</small>}
      </section>
    );
  return (
    <section class="card player">
      <small class="lbl">{KIND_LABEL[item.kind]} anhören{test ? ' · ohne Text' : ''}</small>
      <button type="button" class="btn primary play" disabled={!tts.voice || playing} onClick={play}>
        {playing ? 'Spielt …' : plays === 0 ? 'Anhören' : 'Nochmal anhören'}
      </button>
      {!test && (
        <button type="button" class={`chip${slow ? ' sel' : ''}`} aria-pressed={slow} onClick={() => setSlow(!slow)}>
          Langsam {slow ? 'an' : 'aus'}
        </button>
      )}
      <small class="muted">{plays === 0 ? 'Erst hören, dann die Frage beantworten. Der Text erscheint nach der Antwort.' : `${plays}× gehört`}{tts.voice && !tts.voice.localService ? ' · Stimme braucht Internet' : ''}</small>
    </section>
  );
}

/**
 * Ein Lesetext mit Hilfen, Wort-Tipp und Verständnisfragen (Karte read_item).
 * Im Test: nur die eine ausgewählte Frage, ohne Umschrift/Übersetzung/Wort-Tipp/Sprachausgabe.
 * Hören (listen): Text erst nur hören; Devanagari/Umschrift/Übersetzung erst nach der Antwort (Hilfe-Einstellung),
 * im Test gar nicht. „Text zeigen“ vor der Antwort ist eine Hilfe (Vorschlag dann „Falsch“).
 */
export function ReadTask({ item, mode, qIndex, last, onDone, listen = false }: { item: ReadItem; mode: Mode; qIndex?: number; last?: boolean; onDone: (correct: boolean) => void; listen?: boolean }) {
  const app = useApp();
  const { settings } = app;
  const test = mode === 'test';
  const [peeked, setPeeked] = useState(false);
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
  const showText = !listen || (!test && (allAnswered || peeked));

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
      {listen && <Player item={item} test={test} onPlayed={() => undefined} onNoVoiceReveal={() => setPeeked(true)} />}
      <div class="chips">
        <span class="chip">{KIND_LABEL[item.kind]} · Stufe {item.data.difficulty}</span>
        {listen && !test && !showText && (
          <button type="button" class="chip" onClick={() => setPeeked(true)}>Text zeigen (Hilfe)</button>
        )}
        {showText && !test && settings.translitMode !== 'off' && (
          <button type="button" class={`chip${showTl ? ' sel' : ''}`} aria-pressed={showTl} onClick={() => setShowTl(!showTl)}>
            Umschrift {showTl ? 'an' : 'aus'}
          </button>
        )}
        {showText && !test && (
          <button type="button" class={`chip${showTr ? ' sel' : ''}`} aria-pressed={showTr} onClick={() => setShowTr(!showTr)}>
            Übersetzung {showTr ? 'an' : 'aus'}
          </button>
        )}
      </div>

      {showText && <section class="card reader">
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
        {!test && <small class="muted center">Tippe auf ein Wort, um es nachzuschlagen oder in „Meine Wörter“ zu übernehmen.</small>}
      </section>}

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
          <JudgeBar
            mode={mode}
            suggested={suggestReadCorrect(correct, qs.length) && !(listen && peeked)}
            busy={busy}
            onJudge={judge}
            last={last}
            reason={listen && peeked ? `${correct}/${qs.length} richtig, aber Text vor der Antwort angesehen` : qs.length ? `${correct}/${qs.length} richtig` : 'Selbstbewertung'}
          />
        </>
      )}
      {word && <WordSheet word={word} onClose={() => setWord(null)} />}
    </>
  );
}
