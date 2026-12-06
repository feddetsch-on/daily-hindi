import { useEffect, useMemo, useState } from 'preact/hooks';
import { buildOptions, matchHi, matchLatn } from '../lib/answer';
import type { Mode, Progress } from '../lesson/types';
import { FACET_LABELS, type VocabFacet } from '../lib/settings';
import { POS_LABEL, TAG_LABEL, schemeName, translitFor, translitForced } from '../lib/text';
import { useApp } from '../state';
import { Hi, ListenButton } from '../ui/common';
import { IconCheck, IconX } from '../ui/icons';
import { JudgeBar } from '../ui/JudgeBar';
import { Baukasten } from './Baukasten';
import { learnableVocab } from './vocab';

interface Result {
  correct: boolean;
  given?: string;
  skipped?: boolean;
}

/** Eine Vokabelaufgabe (Karte = Wort × Richtung). Im Test ohne Umschrift-Hilfe, Beispiel und Sprachausgabe. */
export function VocabTask({ p, mode, last, onDone }: { p: Progress; mode: Mode; last?: boolean; onDone: (correct: boolean) => void }) {
  const app = useApp();
  const { content, settings } = app;
  const test = mode === 'test';
  const vocab = app.vocabById.get(p.itemId)!;
  const facet = p.facet as VocabFacet;
  const toDe = facet === 'hi_deva2de' || facet === 'hi_latn2de';
  const [res, setRes] = useState<Result | null>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [showTranslit, setShowTranslit] = useState(!test && settings.helpTranslit === 'on');
  const pool = useMemo(() => (content ? learnableVocab(content.vocab) : []), [content]);
  const options = useMemo(() => {
    let s = (Date.now() ^ (p.id.length * 2654435761)) >>> 0;
    const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    return toDe ? buildOptions(vocab, pool, rand) : [];
  }, [p.id]);
  const answered = !!res;
  const tl = translitFor(vocab.translit, settings);

  useEffect(() => {
    if (res) document.querySelector('.judge, .btn.primary.next')?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [res]);

  async function judge(c: boolean) {
    if (busy) return;
    setBusy(true);
    await onDone(c);
  }

  const helpAfter = !test && settings.helpTranslit !== 'off';

  return (
    <div class="scr-body session">
      <div class="chips">
        <span class="chip sel">{toDe ? 'Hindi → Deutsch' : 'Deutsch → Hindi'}</span>
        <span class="chip">{facet.endsWith('deva') || facet === 'hi_deva2de' ? 'Devanagari' : `Lautschrift · ${schemeName(settings)}`}</span>
        {facet === 'hi_deva2de' && settings.translitMode !== 'off' && !answered && !test && (
          <button type="button" class={`chip${showTranslit ? ' sel' : ''}`} aria-pressed={showTranslit} onClick={() => setShowTranslit(!showTranslit)}>
            Umschrift {showTranslit ? 'an' : 'aus'}
          </button>
        )}
      </div>

      <section class="card flash">
        {facet === 'hi_deva2de' && (
          <>
            <small class="lbl">Was bedeutet das?</small>
            <Hi cls="ans">{vocab.hi}</Hi>
            {tl && (showTranslit || (answered && helpAfter)) && <span class="ph">{tl}</span>}
          </>
        )}
        {facet === 'hi_latn2de' && (
          <>
            <small class="lbl">Was bedeutet das?</small>
            <div class="q latn">{translitForced(vocab.translit, settings)}</div>
            {answered && <Hi cls="ans sm">{vocab.hi}</Hi>}
          </>
        )}
        {!toDe && (
          <>
            <small class="lbl">Wie heißt das auf Hindi?</small>
            <div class="q">{vocab.de.join(', ')}</div>
            <small class="muted">
              {facet === 'de2hi_deva' ? 'In Devanagari, mit dem Baukasten unten' : `In Lautschrift (${schemeName(settings)})`}
              {vocab.gender && vocab.pos === 'noun' ? ` · ${vocab.gender === 'm' ? 'maskulin' : 'feminin'}` : ''}
            </small>
          </>
        )}

        {answered && (
          <>
            <hr />
            {!toDe && <Hi cls="ans">{vocab.hi}</Hi>}
            {!toDe && (facet === 'de2hi_latn' || (tl && helpAfter)) && (
              <span class="ph">{facet === 'de2hi_latn' ? translitForced(vocab.translit, settings) : tl}</span>
            )}
            {toDe && <div class="mean">{vocab.de.join(', ')}</div>}
            {!test && (
              <>
                <small class="muted">
                  {[POS_LABEL[vocab.pos], vocab.gender ? (vocab.gender === 'm' ? 'm' : 'f') : null, ...vocab.tags.map((t) => TAG_LABEL[t]).filter(Boolean).slice(0, 1)]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
                <ListenButton text={vocab.hi} />
                {vocab.example && (
                  <div class="example">
                    <Hi cls="ex-hi">{vocab.example.hi}</Hi>
                    {settings.translitMode !== 'off' && settings.helpTranslit !== 'off' && (
                      <span class="ph sm">{settings.translitMode === 'iast' ? vocab.example.translit.iast : vocab.example.translit.de}</span>
                    )}
                    {settings.helpTranslation !== 'off' && <small>{vocab.example.de}</small>}
                  </div>
                )}
              </>
            )}
          </>
        )}
        {!answered && facet === 'hi_deva2de' && !test && <ListenButton text={vocab.hi} showHint={false} />}
      </section>

      {!answered && toDe && (
        <div class="options" role="group" aria-label="Antworten">
          {options.map((o) => (
            <button type="button" class="btn ghost opt-btn" onClick={() => setRes({ correct: o.id === vocab.id, given: o.id })}>
              {o.de.join(', ')}
            </button>
          ))}
          <button type="button" class="link" onClick={() => setRes({ correct: false, skipped: true })}>Weiß ich nicht</button>
        </div>
      )}

      {!answered && facet === 'de2hi_latn' && (
        <form
          class="typein"
          onSubmit={(e) => {
            e.preventDefault();
            if (input.trim()) setRes({ correct: matchLatn(input, vocab), given: input });
          }}
        >
          <input
            class="field"
            value={input}
            onInput={(e) => setInput((e.target as HTMLInputElement).value)}
            placeholder={settings.translitMode === 'iast' ? 'z. B. pānī' : 'z. B. pani'}
            autocomplete="off"
            autocapitalize="off"
            spellcheck={false}
            aria-label="Antwort in Lautschrift"
          />
          <div class="actions two">
            <button type="button" class="btn ghost" onClick={() => setRes({ correct: false, skipped: true })}>Weiß ich nicht</button>
            <button type="submit" class="btn primary" disabled={!input.trim()}>Prüfen</button>
          </div>
        </form>
      )}

      {!answered && facet === 'de2hi_deva' && (
        <div class="typein">
          <div class="field hi deva-out" lang="hi" aria-live="polite" aria-label="Deine Eingabe">
            {input || <span class="muted placeholder">Tippe die Zeichen unten</span>}
          </div>
          <Baukasten value={input} onChange={setInput} />
          <div class="actions two">
            <button type="button" class="btn ghost" onClick={() => setRes({ correct: false, skipped: true })}>Weiß ich nicht</button>
            <button type="button" class="btn primary" disabled={!input.trim()} onClick={() => setRes({ correct: matchHi(input, vocab), given: input })}>
              Prüfen
            </button>
          </div>
        </div>
      )}

      {answered && (
        <div class={`feedback ${res!.correct ? 'ok' : 'bad'}`} role="status">
          <span class="ic sm">{res!.correct ? <IconCheck /> : <IconX />}</span>
          {res!.correct
            ? 'Richtig!'
            : res!.skipped
              ? 'Kein Problem – merk dir die Lösung.'
              : toDe
                ? <span>Nicht ganz. Deine Wahl: <b>{options.find((o) => o.id === res!.given)?.de.join(', ')}</b></span>
                : <span>Nicht ganz. Deine Antwort: <b class={facet === 'de2hi_deva' ? 'hi' : ''} lang={facet === 'de2hi_deva' ? 'hi' : undefined}>{res!.given}</b></span>}
        </div>
      )}

      {answered && <JudgeBar mode={mode} suggested={res!.correct} busy={busy} onJudge={judge} last={last} />}
      {!answered && <small class="muted center">{FACET_LABELS[facet].long}</small>}
    </div>
  );
}
