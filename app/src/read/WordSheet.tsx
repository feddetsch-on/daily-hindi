import { isLearnable } from '../content/load';
import { POS_LABEL, translitForced } from '../lib/text';
import { knownCard, newCard, type Card } from '../srs/srs';
import { useApp } from '../state';
import { Hi, ListenButton } from '../ui/common';
import { cardId, enabledFacets, FACET_ORDER, VOCAB_MODULE } from '../vocab/vocab';
import type { Word } from './read';

/** Bottom-Sheet nach Wort-Tipp: Bedeutung, Umschrift, TTS, „Zu Vokabeln hinzufügen“ / „Kenne ich schon“. */
export function WordSheet({ word, onClose }: { word: Word; onClose: () => void }) {
  const app = useApp();
  const { settings, cards } = app;
  const vocab = word.vocabId ? app.vocabById.get(word.vocabId) : undefined;
  const isName = !!vocab && !isLearnable(vocab);
  const tl = word.translit ?? (vocab && vocab.hi === word.hi ? vocab.translit : undefined);
  const facets = FACET_ORDER.filter((f) => enabledFacets(settings).includes(f));
  const existing = vocab ? facets.map((f) => cards.get(cardId(vocab.id, f))).filter((c): c is Card => !!c) : [];
  const missing = vocab ? facets.filter((f) => !cards.has(cardId(vocab.id, f))) : [];
  const tapped = existing.length > 0 && existing.every((c) => c.state === 'new');
  const known = existing.some((c) => c.knownMarkedAt);

  async function add(kind: 'learn' | 'known') {
    if (!vocab || !missing.length) return;
    const now = Date.now();
    const list = missing.map((f) =>
      kind === 'learn' ? { ...newCard(vocab.id, f, VOCAB_MODULE, now), origin: 'word-tap' as const } : knownCard(vocab.id, f, VOCAB_MODULE, now),
    );
    await app.putCards(list);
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
        {vocab && !isName && missing.length > 0 && existing.length === 0 && (
          <>
            <button type="button" class="btn primary" onClick={() => add('learn')}>+ Zu Vokabeln hinzufügen</button>
            <button type="button" class="btn ghost" onClick={() => add('known')}>Kenne ich schon</button>
          </>
        )}
        {vocab && !isName && existing.length > 0 && (
          <div class="feedback ok" role="status">
            {tapped
              ? 'Übernommen – kommt in der nächsten Vokabel-Abfrage (zusätzlich zum Tageslimit).'
              : known
                ? '„Kann ich schon“ – kommt in 14 Tagen zur Auffrischung.'
                : 'Schon in deinen Vokabeln.'}
          </div>
        )}
        {vocab && !isName && existing.length > 0 && missing.length > 0 && (
          <button type="button" class="btn ghost" onClick={() => add(tapped || !known ? 'learn' : 'known')}>
            Fehlende Richtungen ergänzen ({missing.length})
          </button>
        )}
        <button type="button" class="link" onClick={onClose}>Schließen</button>
      </div>
    </div>
  );
}
