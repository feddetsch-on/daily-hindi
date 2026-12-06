import { useMemo, useState } from 'preact/hooks';
import { markKnown } from '../lesson/engine';
import { enabledVocabFacets } from '../lesson/lessons';
import type { Progress } from '../lesson/types';
import { translitFor } from '../lib/text';
import { useApp } from '../state';
import { AppBar, Hi } from '../ui/common';
import { cardId, introductionOrder, learnableVocab, VOCAB_MODULE } from '../vocab/vocab';

type Status = 'known' | 'learning' | 'open';

/** Liste „kann ich schon“ (US-VOK-03): abgehakte Wörter sitzen sofort und zählen für die Lektion. */
export function KnownList() {
  const { content, progress, settings, records, vocabLessonOf, putProgress, deleteProgress } = useApp();
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const words = useMemo(() => (content ? introductionOrder(learnableVocab(content.vocab)) : []), [content]);
  const facets = enabledVocabFacets(settings);

  const status = (id: string): Status => {
    const mine = facets.map((f) => progress.get(cardId(id, f))).filter(Boolean) as Progress[];
    if (mine.some((c) => c.knownMarkedAt)) return 'known';
    if (mine.some((c) => c.reps > 0)) return 'learning';
    return 'open';
  };

  async function toggle(id: string) {
    if (busy) return;
    setBusy(true);
    const st = status(id);
    const now = Date.now();
    if (st === 'open') {
      const lesson = vocabLessonOf(id);
      const passed = !!lesson && !!records.get(lesson.id)?.passedAt;
      await putProgress(facets.map((f) => markKnown(progress.get(cardId(id, f)), id, f, VOCAB_MODULE, now, passed)));
    } else if (st === 'known') {
      // Nur Aufgaben zurücknehmen, die seit dem Abhaken noch nicht geübt wurden
      const mine = facets.map((f) => progress.get(cardId(id, f))).filter((c): c is Progress => !!c && !!c.knownMarkedAt);
      await deleteProgress(mine.filter((c) => c.reps === 0).map((c) => c.id));
      const rest = mine.filter((c) => c.reps > 0);
      if (rest.length) await putProgress(rest.map((c) => ({ ...c, knownMarkedAt: null })));
    }
    setBusy(false);
  }

  const needle = q.trim().toLowerCase();
  const shown = words.filter(
    (v) =>
      !needle ||
      v.hi.includes(q.trim()) ||
      v.translit.de.includes(needle) ||
      v.translit.iast.toLowerCase().includes(needle) ||
      v.de.some((d) => d.toLowerCase().includes(needle)),
  );
  const knownCount = words.filter((v) => status(v.id) === 'known').length;

  return (
    <div class="screen">
      <AppBar title="Kann ich schon" sub={`${knownCount} von ${words.length} abgehakt`} back="#/vokabeln" />
      <div class="scr-body">
        <small class="muted">
          Hake Wörter ab, die du schon sicher kannst. Sie gelten in der Lektion sofort als „sitzt“ und kommen dort nicht mehr vor. Den
          Abschlusstest der Lektion legst du trotzdem ab.
        </small>
        <input
          class="field"
          type="search"
          placeholder="Suchen (Hindi, Lautschrift oder Deutsch)"
          value={q}
          onInput={(e) => setQ((e.target as HTMLInputElement).value)}
          aria-label="Wörter suchen"
        />
        <ul class="known-list">
          {shown.map((v) => {
            const st = status(v.id);
            const tl = translitFor(v.translit, settings);
            return (
              <li>
                <label class={`opt known ${st === 'known' ? 'on' : ''} ${st === 'learning' ? 'dim' : ''}`}>
                  <input
                    type="checkbox"
                    checked={st === 'known'}
                    disabled={st === 'learning' || busy}
                    onChange={() => toggle(v.id)}
                  />
                  <span class="box" aria-hidden="true" />
                  <span class="kw">
                    <Hi cls="kw-hi">{v.hi}</Hi>
                    {tl && <span class="ph sm">{tl}</span>}
                  </span>
                  <span class="kde">
                    {v.de.join(', ')}
                    {st === 'learning' && <small class="muted">wird schon geübt</small>}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
