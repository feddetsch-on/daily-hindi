import { useMemo, useState } from 'preact/hooks';
import { VOCAB_FACETS } from '../lib/settings';
import { translitFor } from '../lib/text';
import { knownCard, type Card } from '../srs/srs';
import { useApp } from '../state';
import { AppBar, Hi } from '../ui/common';
import { cardId, introductionOrder, learnableVocab, VOCAB_MODULE } from '../vocab/vocab';

type Status = 'known' | 'learning' | 'open';

/** Liste „kann ich schon“ (Kap. 2.2 / US-VOK-03): abgehakte Wörter → Review in 14 Tagen. */
export function KnownList() {
  const { content, cards, settings, putCards, deleteCards } = useApp();
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const words = useMemo(() => (content ? introductionOrder(learnableVocab(content.vocab)) : []), [content]);

  const status = (id: string): Status => {
    const mine = VOCAB_FACETS.map((f) => cards.get(cardId(id, f))).filter(Boolean) as Card[];
    if (mine.some((c) => c.knownMarkedAt)) return 'known';
    if (mine.length) return 'learning';
    return 'open';
  };

  async function toggle(id: string) {
    if (busy) return;
    setBusy(true);
    const st = status(id);
    const now = Date.now();
    if (st === 'open') {
      await putCards(VOCAB_FACETS.map((f) => knownCard(id, f, VOCAB_MODULE, now)));
    } else if (st === 'known') {
      // Nur Karten entfernen, die seit dem Abhaken noch nicht geübt wurden
      const ids = VOCAB_FACETS.map((f) => cards.get(cardId(id, f)))
        .filter((c): c is Card => !!c && !!c.knownMarkedAt && c.reps === 0)
        .map((c) => c.id);
      await deleteCards(ids);
      const rest = VOCAB_FACETS.map((f) => cards.get(cardId(id, f))).filter(
        (c): c is Card => !!c && !!c.knownMarkedAt && c.reps > 0,
      );
      if (rest.length) await putCards(rest.map((c) => ({ ...c, knownMarkedAt: null })));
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
          Hake Wörter ab, die du schon sicher kannst. Sie kommen nicht als neue Wörter, sondern erst in 14 Tagen zur
          Auffrischung. Neue Wörter aus Inhalts-Updates erscheinen hier automatisch.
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
