import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Vocab } from '../content/schema';
import type { ReviewLogEntry } from '../db/types';
import { buildOptions, matchHi, matchLatn } from '../lib/answer';
import { FACET_LABELS, VOCAB_FACETS, type VocabFacet } from '../lib/settings';
import { POS_LABEL, TAG_LABEL, plural, schemeName, shortDate, translitFor, translitForced } from '../lib/text';
import { pickNext } from '../srs/queue';
import { type Card, type Grade, GRADE_LABELS, intervalLabel, previewAll, review } from '../srs/srs';
import { MODULE_NAME, newBudgets, todayOverview } from '../lib/today';
import { useApp } from '../state';
import { AppBar, Hi, ListenButton } from '../ui/common';
import { IconCheck, IconX } from '../ui/icons';
import { Baukasten } from '../vocab/Baukasten';
import { enabledFacets, introducedToday, learnableVocab, orderNewCards, planNew, vocabCards } from '../vocab/vocab';

interface Current {
  card: Card;
  isNew: boolean;
  vocab: Vocab;
  options: Vocab[];
  shownAt: number;
}

interface Result {
  correct: boolean;
  given?: string;
  skipped?: boolean;
  ms: number;
}

function facetFromHash(): VocabFacet | null {
  const q = location.hash.split('?')[1] ?? '';
  const r = new URLSearchParams(q).get('r');
  return VOCAB_FACETS.includes(r as VocabFacet) ? (r as VocabFacet) : null;
}

export function suggestGrade(res: Result, facet: string): Grade {
  if (!res.correct) return 0;
  const choice = facet === 'hi_deva2de' || facet === 'hi_latn2de';
  return choice && res.ms < 3000 ? 3 : 2;
}

export function VocabSession() {
  const app = useApp();
  const { content, settings } = app;
  const only = useMemo(facetFromHash, []);
  const facets = enabledFacets(settings, only ? [only] : null);
  const cardsRef = useRef(new Map(app.cards));
  const logRef = useRef<ReviewLogEntry[]>([...app.recentLog]);
  const recentRef = useRef<string[]>([]);
  const [cur, setCur] = useState<Current | null>(null);
  const [done, setDone] = useState(false);
  const [res, setRes] = useState<Result | null>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [showTranslit, setShowTranslit] = useState(settings.helpTranslit === 'on');
  const [count, setCount] = useState({ done: 0, again: 0, fresh: 0 });

  const pool = useMemo(() => (content ? learnableVocab(content.vocab) : []), [content]);
  const ids = useMemo(() => new Set(pool.map((v) => v.id)), [pool]);

  function next() {
    if (!content) return;
    const now = Date.now();
    const known = vocabCards(cardsRef.current.values(), facets, ids);
    const other = newBudgets(content, cardsRef.current, settings, logRef.current, now).vocabOther;
    const plan = planNew(content.vocab, cardsRef.current, settings, facets, introducedToday(logRef.current, now), now, other);
    const picked = pickNext({
      cards: known,
      newCards: orderNewCards(plan.cards),
      newBudget: plan.cards.length,
      recentItemIds: recentRef.current,
      now,
    });
    setRes(null);
    setInput('');
    setShowTranslit(settings.helpTranslit === 'on');
    if (!picked) {
      setCur(null);
      setDone(true);
      return;
    }
    const vocab = app.vocabById.get(picked.card.itemId)!;
    const seed = (now ^ picked.card.id.length * 2654435761) >>> 0;
    let s = seed;
    const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    setCur({ ...picked, vocab, options: buildOptions(vocab, pool, rand), shownAt: now });
  }

  useEffect(() => {
    if (content && !cur && !done) next();
  }, [content]);

  // Nach der Antwort die Bewertung ins Bild holen
  useEffect(() => {
    if (res) document.querySelector('.rate')?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [res]);

  if (!content) return <div class="screen"><AppBar title="Vokabeln" back="#/vokabeln" /><p class="pad">Lade Inhalte …</p></div>;

  const nextMod = done ? todayOverview(content, app.cards, settings, app.recentLog, Date.now(), 'vocab').next : null;
  if (done)
    return (
      <div class="screen">
        <AppBar title="Vokabeln" sub="Abfrage beendet" back="#/vokabeln" />
        <div class="scr-body">
          <section class="card flash">
            <div class="badge"><span class="ic"><IconCheck /></span></div>
            <div class="q">Geschafft!</div>
            <p>Für jetzt ist nichts mehr fällig.</p>
            <small class="muted">
              {plural(count.done, 'Karte', 'Karten')} geübt, davon {count.fresh} neu und {count.again}× „Nochmal“.
              Karten in Lernschritten kommen in ein paar Minuten wieder.
            </small>
          </section>
          {nextMod && <a class="btn primary" href={nextMod.href}>Weiter mit {MODULE_NAME[nextMod.module]}</a>}
          <a class={`btn ${nextMod ? 'ghost' : 'primary'}`} href="#/">Zur Startseite</a>
          <a class="btn ghost" href="#/vokabeln">Zu den Vokabeln</a>
        </div>
      </div>
    );

  if (!cur) return <div class="screen"><AppBar title="Vokabeln" back="#/vokabeln" /></div>;

  const { card, vocab } = cur;
  const facet = card.facet as VocabFacet;
  const answered = !!res;
  const tl = translitFor(vocab.translit, settings);

  function finish(r: Omit<Result, 'ms'>) {
    setRes({ ...r, ms: Date.now() - cur!.shownAt });
  }

  async function rate(grade: Grade) {
    if (busy || !cur || !res) return;
    setBusy(true);
    const now = Date.now();
    const updated = review(cur.card, grade, now, { rand: Math.random });
    const entry: ReviewLogEntry = {
      id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
      cardId: updated.id,
      itemId: updated.itemId,
      module: updated.module,
      facet: updated.facet,
      grade,
      ts: now,
      durationMs: Math.min(now - cur.shownAt, 10 * 60_000),
      prevState: cur.card.state,
      prevIntervalDays: cur.card.intervalDays,
      newIntervalDays: updated.intervalDays,
      newDue: updated.due,
      wasNew: cur.card.state === 'new',
    };
    await app.saveReview(updated, entry);
    cardsRef.current.set(updated.id, updated);
    logRef.current.push(entry);
    recentRef.current = [...recentRef.current, updated.itemId].slice(-10);
    setCount((c) => ({ done: c.done + 1, again: c.again + (grade === 0 ? 1 : 0), fresh: c.fresh + (cur.isNew ? 1 : 0) }));
    setBusy(false);
    next();
  }

  const preview = answered ? previewAll(card, Date.now()) : null;
  const suggested = res ? suggestGrade(res, facet) : 2;
  const toDe = facet === 'hi_deva2de' || facet === 'hi_latn2de';
  const sugCard = preview?.[suggested];
  const sugWhen = sugCard
    ? sugCard.state === 'review'
      ? `nächster Termin ${shortDate(sugCard.due)}`
      : `nochmal in ${intervalLabel(sugCard, Date.now())}`
    : '';

  return (
    <div class="screen">
      <AppBar title="Vokabeln" sub={`Karte ${count.done + 1}${cur.isNew ? ' · neu' : ''}`} back="#/vokabeln" />
      <div class="scr-body session">
        <div class="chips">
          <span class="chip sel">{toDe ? 'Hindi → Deutsch' : 'Deutsch → Hindi'}</span>
          <span class="chip">{facet.endsWith('deva') || facet === 'hi_deva2de' ? 'Devanagari' : `Lautschrift · ${schemeName(settings)}`}</span>
          <span class="chip">{vocab.level}</span>
          {facet === 'hi_deva2de' && settings.translitMode !== 'off' && !answered && (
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
              {tl && (showTranslit || (answered && settings.helpTranslit !== 'off')) && <span class="ph">{tl}</span>}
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
              {!toDe && (tl || facet === 'de2hi_latn') && <span class="ph">{facet === 'de2hi_latn' ? translitForced(vocab.translit, settings) : tl}</span>}
              {toDe && <div class="mean">{vocab.de.join(', ')}</div>}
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
          {!answered && facet === 'hi_deva2de' && <ListenButton text={vocab.hi} showHint={false} />}
        </section>

        {!answered && toDe && (
          <div class="options" role="group" aria-label="Antworten">
            {cur.options.map((o) => (
              <button type="button" class="btn ghost opt-btn" onClick={() => finish({ correct: o.id === vocab.id, given: o.id })}>
                {o.de.join(', ')}
              </button>
            ))}
            <button type="button" class="link" onClick={() => finish({ correct: false, skipped: true })}>Weiß ich nicht</button>
          </div>
        )}

        {!answered && facet === 'de2hi_latn' && (
          <form
            class="typein"
            onSubmit={(e) => {
              e.preventDefault();
              if (input.trim()) finish({ correct: matchLatn(input, vocab), given: input });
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
              <button type="button" class="btn ghost" onClick={() => finish({ correct: false, skipped: true })}>Weiß ich nicht</button>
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
              <button type="button" class="btn ghost" onClick={() => finish({ correct: false, skipped: true })}>Weiß ich nicht</button>
              <button type="button" class="btn primary" disabled={!input.trim()} onClick={() => finish({ correct: matchHi(input, vocab), given: input })}>
                Prüfen
              </button>
            </div>
          </div>
        )}

        {answered && !toDe && (
          <div class={`feedback ${res!.correct ? 'ok' : 'bad'}`} role="status">
            <span class="ic sm">{res!.correct ? <IconCheck /> : <IconX />}</span>
            {res!.correct ? 'Richtig!' : res!.skipped ? 'Kein Problem – merk dir die Lösung.' : (
              <span>Nicht ganz. Deine Antwort: <b class={facet === 'de2hi_deva' ? 'hi' : ''} lang={facet === 'de2hi_deva' ? 'hi' : undefined}>{res!.given}</b></span>
            )}
          </div>
        )}
        {answered && toDe && (
          <div class={`feedback ${res!.correct ? 'ok' : 'bad'}`} role="status">
            <span class="ic sm">{res!.correct ? <IconCheck /> : <IconX />}</span>
            {res!.correct ? 'Richtig!' : res!.skipped ? 'Kein Problem – merk dir die Lösung.' : (
              <span>Nicht ganz. Deine Wahl: <b>{cur.options.find((o) => o.id === res!.given)?.de.join(', ')}</b></span>
            )}
          </div>
        )}

        {answered && preview && (
          <>
            <p class="q-help">Wie gut wusstest du es?</p>
            <div class="rate" role="group" aria-label="Bewertung">
              {([0, 1, 2, 3] as Grade[]).map((g) => (
                <button type="button" class={`r r${g}${g === suggested ? ' sug' : ''}`} disabled={busy} onClick={() => rate(g)}>
                  <b>{GRADE_LABELS[g]}</b>
                  <small>{intervalLabel(preview[g], Date.now())}</small>
                </button>
              ))}
            </div>
            <small class="muted center">
              Vorschlag: „{GRADE_LABELS[suggested]}“ – {sugWhen}{sugWhen.endsWith('.') ? '' : '.'}
            </small>
          </>
        )}
        {!answered && <small class="muted center">{FACET_LABELS[facet].long}</small>}
      </div>
    </div>
  );
}
