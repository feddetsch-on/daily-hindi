import { useEffect } from 'preact/hooks';
import { isLearnable } from '../content/load';
import { markKnown } from '../lesson/engine';
import { enabledVocabFacets, lessonStatus } from '../lesson/lessons';
import { lessonHref } from '../lesson/links';
import { POS_LABEL, translitForced } from '../lib/text';
import { useApp } from '../state';
import { Hi, ListenButton } from '../ui/common';
import { cardId, VOCAB_MODULE } from '../vocab/vocab';
import type { Word } from './read';

/** Bottom-Sheet nach Wort-Tipp: Bedeutung, Umschrift, TTS, Hinweis auf die Vokabel-Lektion, „Kenne ich schon“. */
export function WordSheet({ word, onClose }: { word: Word; onClose: () => void }) {
  const app = useApp();
  const { settings, progress, records } = app;
  const vocab = word.vocabId ? app.vocabById.get(word.vocabId) : undefined;
  const isName = !!vocab && !isLearnable(vocab);
  const tl = word.translit ?? (vocab && vocab.hi === word.hi ? vocab.translit : undefined);
  const facets = enabledVocabFacets(settings);
  const lesson = vocab && !isName ? app.vocabLessonOf(vocab.id) : undefined;
  const st = lesson ? lessonStatus(lesson, progress, records, true, Date.now()) : undefined;
  const mine = vocab ? facets.map((f) => progress.get(cardId(vocab.id, f))) : [];
  const sitting = mine.length > 0 && mine.every((c) => c && (c.status === 'sits' || c.status === 'mastered'));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const inMine = !!vocab && app.myWords.some((w) => w.id === vocab.id);

  async function known() {
    if (!vocab) return;
    const now = Date.now();
    const passed = !!lesson && !!records.get(lesson.id)?.passedAt;
    await app.putProgress(facets.map((f) => markKnown(progress.get(cardId(vocab.id, f)), vocab.id, f, VOCAB_MODULE, now, passed)));
  }

  return (
    <div class="overlay" onClick={onClose}>
      <div class="sheet word-sheet" role="dialog" aria-label={`Wort ${word.hi}`} onClick={(e) => e.stopPropagation()}>
        <div class="grab" />
        <div class="ws-head">
          <div>
            <Hi cls="ws-hi">{word.hi}</Hi>
            {tl && <span class="ph">{translitForced(tl, settings)}</span>}
          </div>
          <ListenButton text={word.hi} label="" showHint={false} />
        </div>
        {word.de && <div class="ws-de">{word.de}</div>}
        {vocab && (vocab.hi !== word.hi || !word.de) && (
          <div class={word.de ? 'ws-lemma' : 'ws-de'}>
            {vocab.hi !== word.hi && <><span class="muted">Grundform </span><Hi>{vocab.hi}</Hi> <span class="ph sm">{translitForced(vocab.translit, settings)}</span> – </>}
            {vocab.de.join(', ')}
          </div>
        )}
        {vocab && (
          <small class="muted">
            {[POS_LABEL[vocab.pos], vocab.gender && vocab.pos === 'noun' ? (vocab.gender === 'm' ? 'maskulin' : 'feminin') : null, vocab.level].filter(Boolean).join(' · ')}
          </small>
        )}
        {!vocab && <small class="muted">Für dieses Wort gibt es keinen Vokabeleintrag (Lücke in den Daten).</small>}
        {isName && <small class="muted">Eigenname – wird nicht als Vokabel geübt.</small>}
        {lesson && st && (
          <div class="feedback ok" role="status">
            <span>
              Vokabel-Lektion: <a href={lessonHref(lesson)} onClick={onClose}>{lesson.title}</a>
              {sitting ? ' – sitzt schon.' : ` – ${st.sitting} von ${st.total} Aufgaben sitzen.`}
            </span>
          </div>
        )}
        {lesson && vocab && (
          inMine ? (
            <small class="muted center">In „Meine Wörter“ ✓ – <a href={lessonHref(app.mine!.lesson)} onClick={onClose}>ansehen</a></small>
          ) : (
            <button type="button" class="btn primary" onClick={() => app.addMyWord(vocab)}>In Meine Wörter übernehmen</button>
          )
        )}
        {lesson && !sitting && (
          <button type="button" class="btn ghost" onClick={known}>Kenne ich schon</button>
        )}
        <button type="button" class="link" onClick={onClose}>Schließen</button>
      </div>
    </div>
  );
}
