import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CARRIER, CARRIER_ID, CHAR_FACET, CHAR_GROUPS, CHAR_MODULE, charCardId, charCards, displayText, planNewChars, practiceChars, promptTranslit, refStrokes, type CharGroup } from '../chars/chars';
import { DrawPad, FRAME_MARGIN } from '../chars/DrawPad';
import { drawInFrame, ensureDevaFont, renderCarrier } from '../chars/glyph';
import { compareStrokes, gradeFromScore, type MatchResult, type Stroke } from '../chars/match';
import { padToFrame, Solution, userOnRef } from '../chars/Solution';
import type { Character } from '../content/schema';
import type { ReviewLogEntry } from '../db/types';
import { ACCURACY } from '../lib/settings';
import { plural, schemeName } from '../lib/text';
import { MODULE_NAME, todayOverview } from '../lib/today';
import { pickNext } from '../srs/queue';
import { reviewWithLog } from '../srs/record';
import { type Card, type Grade, newCard } from '../srs/srs';
import { useApp } from '../state';
import { AppBar, Hi, ListenButton } from '../ui/common';
import { IconCheck } from '../ui/icons';
import { RateBar } from '../ui/RateBar';
import { cssVar } from '../chars/DrawPad';

function params(): { group: CharGroup | null; id: string | null } {
  const q = new URLSearchParams(location.hash.split('?')[1] ?? '');
  const g = q.get('gruppe') as CharGroup | null;
  return { group: CHAR_GROUPS.some((x) => x.value === g) ? g : null, id: q.get('id') };
}

interface Current {
  card: Card;
  isNew: boolean;
  char: Character;
  refs: Stroke[];
  shownAt: number;
}

export function CharSession() {
  const app = useApp();
  const { content, settings } = app;
  const p = useMemo(params, []);
  const cardsRef = useRef(new Map(app.cards));
  const logRef = useRef<ReviewLogEntry[]>([...app.recentLog]);
  const recentRef = useRef<string[]>([]);
  const forced = useRef<string | null>(p.id);
  const [cur, setCur] = useState<Current | null>(null);
  const [done, setDone] = useState(false);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [res, setRes] = useState<{ match: MatchResult | null; skipped: boolean; shown: Stroke[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [count, setCount] = useState({ done: 0, again: 0 });
  const [fontOk, setFontOk] = useState(false);

  const chars = useMemo(() => (content ? practiceChars(content.characters, p.group ?? undefined) : []), [content]);
  const byId = useMemo(() => new Map((content?.characters ?? []).map((c) => [c.id, c])), [content]);
  const carrier = byId.get(CARRIER_ID);

  useEffect(() => {
    ensureDevaFont('कअ').then(() => setFontOk(true));
  }, []);

  function next() {
    if (!content) return;
    const now = Date.now();
    setStrokes([]);
    setRes(null);
    if (forced.current) {
      const id = forced.current;
      forced.current = null;
      const ch = byId.get(id);
      if (ch) {
        const existing = cardsRef.current.get(charCardId(id));
        const card = existing ?? newCard(id, CHAR_FACET, CHAR_MODULE, now);
        setCur({ card, isNew: card.state === 'new', char: ch, refs: refStrokes(ch), shownAt: now });
        return;
      }
    }
    const ids = new Set(chars.map((c) => c.id));
    const picked = pickNext({
      cards: charCards(cardsRef.current.values(), ids),
      newCards: planNewChars(content.characters, cardsRef.current, settings, logRef.current, now, p.group ?? undefined),
      newBudget: settings.newCharsPerDay,
      recentItemIds: recentRef.current,
      now,
    });
    if (!picked) {
      setCur(null);
      setDone(true);
      return;
    }
    const ch = byId.get(picked.card.itemId)!;
    setCur({ ...picked, char: ch, refs: refStrokes(ch), shownAt: now });
  }

  useEffect(() => {
    if (content && !cur && !done) next();
  }, [content]);

  useEffect(() => {
    if (res) document.querySelector('.result')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [res]);

  const back = `#/buchstaben${p.group ? `?gruppe=${p.group}` : ''}`;
  if (!content) return <div class="screen"><AppBar title="Buchstaben" back={back} /><p class="pad">Lade Inhalte …</p></div>;

  if (done) {
    const ov = todayOverview(content, app.cards, settings, app.recentLog, Date.now(), 'char');
    return (
      <div class="screen">
        <AppBar title="Buchstaben" sub="Übung beendet" back={back} />
        <div class="scr-body">
          <section class="card flash">
            <div class="badge"><span class="ic"><IconCheck /></span></div>
            <div class="q">Geschafft!</div>
            <p>Für jetzt sind keine Zeichen mehr fällig.</p>
            <small class="muted">{plural(count.done, 'Zeichen', 'Zeichen')} geübt, davon {count.again}× „Nochmal“. Neue Zeichen heute: bis {settings.newCharsPerDay} (Einstellungen).</small>
          </section>
          {ov.next && <a class="btn primary" href={ov.next.href}>Weiter mit {MODULE_NAME[ov.next.module]}</a>}
          <a class={`btn ${ov.next ? 'ghost' : 'primary'}`} href="#/">Zur Startseite</a>
          <a class="btn ghost" href={back}>Zur Zeichenübersicht</a>
        </div>
      </div>
    );
  }
  if (!cur) return <div class="screen"><AppBar title="Buchstaben" back={back} /></div>;

  const { char } = cur;
  const isMatra = char.type === 'matra';
  const text = displayText(char);
  const refs = cur.refs;
  const acc = ACCURACY[settings.drawAccuracy];
  const grp = CHAR_GROUPS.find((g) => g.value === char.type)!.label;

  function check(skipped = false) {
    if (skipped || !strokes.length) {
      setRes({ match: null, skipped: true, shown: [] });
      return;
    }
    // Matras: Zeichnung liegt im Rahmen der Silbe; sonst Formvergleich
    const user = isMatra ? strokes.map((s) => s.map(padToFrame)) : strokes;
    setRes({ match: compareStrokes(user, refs, isMatra ? 'frame' : 'shape'), skipped: false, shown: isMatra ? user : userOnRef(strokes, refs) });
  }

  async function rate(g: Grade) {
    if (busy || !cur) return;
    setBusy(true);
    const { updated, entry } = reviewWithLog(cur.card, g, cur.shownAt);
    await app.saveReview(updated, entry);
    cardsRef.current.set(updated.id, updated);
    logRef.current.push(entry);
    recentRef.current = [...recentRef.current, updated.itemId].slice(-10);
    setCount((c) => ({ done: c.done + 1, again: c.again + (g === 0 ? 1 : 0) }));
    setBusy(false);
    next();
  }

  const underlay = isMatra && fontOk
    ? (ctx: CanvasRenderingContext2D, size: number) => {
        const g = renderCarrier(text, CARRIER, cssVar('--color-ghost'));
        if (g) drawInFrame(ctx, g, size * FRAME_MARGIN, size * FRAME_MARGIN, size * (1 - 2 * FRAME_MARGIN));
      }
    : undefined;

  const score = res?.match?.score ?? 0;
  const suggested: Grade = res?.skipped ? 0 : gradeFromScore(score, acc.threshold);

  return (
    <div class="screen">
      <AppBar title="Buchstaben" sub={`Aufgabe ${count.done + 1} · ${grp}${cur.isNew ? ' · neu' : ''}`} back={back} />
      <div class="scr-body session">
        <section class="card flash prompt">
          <small class="lbl">Zeichne die Lautschrift</small>
          <div class="q latn big-latn">{carrier ? promptTranslit(char, carrier, settings) : char.translit.de}</div>
          <small class="muted">
            {isMatra ? <>Matra an <Hi>{CARRIER}</Hi> – zeichne nur das Vokalzeichen</> : char.type === 'vowel' ? 'Vokal' : 'Konsonant'}
            {` · ${schemeName(settings)}`}
            {settings.translitMode === 'off' ? ' (Umschrift ist aus; hier nötig als Vorgabe)' : ''}
          </small>
          <ListenButton text={text} label="Hören" showHint={false} />
        </section>

        {!res && (
          <>
            <DrawPad strokes={strokes} onChange={setStrokes} underlay={underlay} label="Zeichenfläche" />
            <div class="actions">
              <button type="button" class="btn ghost" disabled={!strokes.length} onClick={() => setStrokes(strokes.slice(0, -1))}>Rückgängig</button>
              <button type="button" class="btn ghost" disabled={!strokes.length} onClick={() => setStrokes([])}>Löschen</button>
              <button type="button" class="btn primary" disabled={!strokes.length} onClick={() => check()}>Prüfen</button>
            </div>
            <button type="button" class="link" onClick={() => check(true)}>Weiß ich nicht – Lösung zeigen</button>
          </>
        )}

        {res && (
          <>
            <Solution text={text} user={res.shown} refs={refs} animate />
            <section class={`card result ${res.skipped ? '' : score >= acc.threshold ? 'ok' : 'bad'}`}>
              <div class="res-head">
                <Hi cls="res-glyph">{text}</Hi>
                <div>
                  {res.skipped ? <b>Lösung angesehen</b> : <b>Genauigkeit {score} %</b>}
                  <small class="muted">
                    Schwelle {acc.threshold} % ({acc.label}){res.match ? ` · Striche: ${res.match.userStrokes} (Vorlage ${res.match.refStrokes})` : ''}
                  </small>
                </div>
              </div>
              {!res.skipped && (
                <div class="bar score" role="progressbar" aria-label="Genauigkeit" aria-valuenow={score} aria-valuemin={0} aria-valuemax={100}>
                  <i style={{ width: `${score}%` }} />
                  <span class="thr" style={{ left: `${acc.threshold}%` }} />
                </div>
              )}
              <small class="muted">Automatischer Vergleich ohne KI: Form und Lage der Striche. Ähnliche Zeichen werden nicht immer sicher unterschieden – vergleiche selbst und korrigiere die Bewertung.</small>
            </section>
            <RateBar card={cur.card} suggested={suggested} busy={busy} onRate={rate} />
          </>
        )}
      </div>
    </div>
  );
}
