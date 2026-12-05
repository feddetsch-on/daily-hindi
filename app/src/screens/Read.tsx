import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ReviewLogEntry } from '../db/types';
import { withinFilter } from '../lib/settings';
import { plural, shortDate } from '../lib/text';
import { MODULE_NAME, newBudgets, todayOverview } from '../lib/today';
import { KIND_LABEL, KIND_PLURAL, planNewRead, READ_FACET, READ_MODULE, readCardId, readCards, readItems, type ReadItem, type ReadKind } from '../read/read';
import { ReadExercise } from '../read/ReadExercise';
import { dueToday, isDue, pickNext } from '../srs/queue';
import { type Card, newCard } from '../srs/srs';
import { useApp } from '../state';
import { AppBar, Hi } from '../ui/common';
import { FilterChip } from '../ui/FilterChip';
import { IconCheck } from '../ui/icons';

type KindFilter = 'all' | ReadKind;
const KINDS: KindFilter[] = ['all', 'sentence', 'dialogue', 'story'];

function qp(name: string): string | null {
  return new URLSearchParams(location.hash.split('?')[1] ?? '').get(name);
}
function kindFromHash(): KindFilter {
  const k = qp('art') as KindFilter | null;
  return k && KINDS.includes(k) ? k : 'all';
}

export function ReadHome() {
  const { content, settings, cards, recentLog } = useApp();
  const [kind, setKind] = useState<KindFilter>(kindFromHash);
  if (!content) return <div class="screen"><AppBar title="Lesen" /><p class="pad">Lade Inhalte …</p></div>;
  const now = Date.now();
  const items = readItems(content);
  const k = kind === 'all' ? undefined : kind;
  const shown = items.filter((i) => !k || i.kind === k);
  const inFilter = shown.filter((i) => withinFilter(i.data, settings));
  const mine = readCards(cards.values(), new Set(shown.map((i) => i.id)));
  const due = dueToday(mine, now).length;
  const budget = newBudgets(content, cards, settings, recentLog, now).read;
  const fresh = planNewRead(items, cards, settings, budget, now, k).length;
  const href = `#/lesen/ueben${k ? `?art=${k}` : ''}`;
  const set = (v: KindFilter) => {
    setKind(v);
    history.replaceState(null, '', `#/lesen${v === 'all' ? '' : `?art=${v}`}`);
  };
  const count = (v: KindFilter) => items.filter((i) => (v === 'all' || i.kind === v) && withinFilter(i.data, settings)).length;

  return (
    <div class="screen">
      <AppBar title="Lesen" sub="Sätze, Dialoge, Geschichten · Familie & Alltag" />
      <div class="scr-body">
        <section class="card due">
          <small class="lbl">Jetzt lesen</small>
          <div class="big">{plural(due, 'Wiederholung', 'Wiederholungen')}</div>
          <div class="chips">
            <span class="chip">{plural(fresh, 'neuer Text', 'neue Texte')}</span>
          </div>
          <a class={`btn primary${due + fresh === 0 ? ' disabled' : ''}`} href={due + fresh ? href : undefined} aria-disabled={due + fresh === 0}>
            {due + fresh ? 'Lesen starten' : 'Gerade nichts fällig'}
          </a>
          <small class="muted">Neue Texte teilen sich das Tageslimit „Neue Items“ mit den Vokabeln. Tippe unten auf einen Text, um ihn direkt zu lesen.</small>
        </section>

        <div class="chips" role="radiogroup" aria-label="Textart">
          {KINDS.map((v) => (
            <button type="button" role="radio" aria-checked={kind === v} class={`chip${kind === v ? ' sel' : ''}`} onClick={() => set(v)}>
              {v === 'all' ? 'Alle' : KIND_PLURAL[v]} ({count(v)})
            </button>
          ))}
        </div>
        <FilterChip />

        <ul class="read-list">
          {inFilter.map((it) => {
            const c = cards.get(readCardId(it.id));
            const st = !c || c.state === 'new' ? 'neu' : isDue(c, now) ? 'fällig' : `ab ${shortDate(c.due)}`;
            return (
              <li>
                <a class="read-row" href={`#/lesen/text?id=${it.id}`}>
                  <div class="rr-main">
                    <small class="muted">{KIND_LABEL[it.kind]} · Stufe {it.data.difficulty}</small>
                    <Hi cls="rr-hi">{it.kind === 'sentence' ? it.data.hi : it.data.title.hi}</Hi>
                    {it.kind !== 'sentence' && settings.helpTranslation !== 'off' && <small>{it.data.title.de}</small>}
                  </div>
                  <span class={`badge-st ${st === 'fällig' ? 'due' : st === 'neu' ? 'new' : ''}`}>{st}</span>
                </a>
              </li>
            );
          })}
        </ul>
        {shown.length > inFilter.length && (
          <small class="muted center">{plural(shown.length - inFilter.length, 'weiterer Text liegt', 'weitere Texte liegen')} über deiner Schwierigkeit – Filter oben anpassen.</small>
        )}
      </div>
    </div>
  );
}

function DoneScreen({ count, back }: { count: { done: number; again: number }; back: string }) {
  const app = useApp();
  const ov = app.content ? todayOverview(app.content, app.cards, app.settings, app.recentLog, Date.now(), 'read') : null;
  return (
    <div class="screen">
      <AppBar title="Lesen" sub="Übung beendet" back={back} />
      <div class="scr-body">
        <section class="card flash">
          <div class="badge"><span class="ic"><IconCheck /></span></div>
          <div class="q">Geschafft!</div>
          <p>Für jetzt ist nichts mehr zum Lesen fällig.</p>
          <small class="muted">{plural(count.done, 'Text', 'Texte')} gelesen, davon {count.again}× „Nochmal“. Falsch gelöste Texte kommen nach kurzem Abstand wieder.</small>
        </section>
        {ov?.next && <a class="btn primary" href={ov.next.href}>Weiter mit {MODULE_NAME[ov.next.module]}</a>}
        <a class={`btn ${ov?.next ? 'ghost' : 'primary'}`} href="#/">Zur Startseite</a>
        <a class="btn ghost" href={back}>Zur Textübersicht</a>
      </div>
    </div>
  );
}

/** Lese-Sitzung: fällige Texte zuerst, dann neue im Tageslimit. */
export function ReadSession() {
  const app = useApp();
  const { content, settings } = app;
  const kind = useMemo(() => {
    const k = kindFromHash();
    return k === 'all' ? undefined : k;
  }, []);
  const items = useMemo(() => (content ? readItems(content) : []), [content]);
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const cardsRef = useRef(new Map(app.cards));
  const logRef = useRef<ReviewLogEntry[]>([...app.recentLog]);
  const recentRef = useRef<string[]>([]);
  const [cur, setCur] = useState<{ item: ReadItem; card: Card; isNew: boolean; n: number } | null>(null);
  const [done, setDone] = useState(false);
  const [count, setCount] = useState({ done: 0, again: 0 });
  const back = `#/lesen${kind ? `?art=${kind}` : ''}`;

  function next() {
    if (!content) return;
    const now = Date.now();
    const ids = new Set(items.filter((i) => !kind || i.kind === kind).map((i) => i.id));
    const budget = newBudgets(content, cardsRef.current, settings, logRef.current, now).read;
    const fresh = planNewRead(items, cardsRef.current, settings, budget, now, kind);
    const picked = pickNext({ cards: readCards(cardsRef.current.values(), ids), newCards: fresh, newBudget: fresh.length, recentItemIds: recentRef.current, now });
    if (!picked) {
      setCur(null);
      setDone(true);
      return;
    }
    setCur((c) => ({ item: byId.get(picked.card.itemId)!, card: picked.card, isNew: picked.isNew, n: (c?.n ?? 0) + 1 }));
    window.scrollTo(0, 0);
  }

  useEffect(() => {
    if (content && !cur && !done) next();
  }, [content]);

  if (!content) return <div class="screen"><AppBar title="Lesen" back={back} /><p class="pad">Lade Inhalte …</p></div>;
  if (done) return <DoneScreen count={count} back={back} />;
  if (!cur) return <div class="screen"><AppBar title="Lesen" back={back} /></div>;

  return (
    <div class="screen">
      <AppBar title="Lesen" sub={`Text ${count.done + 1}${cur.isNew ? ' · neu' : ''} · ${cur.item.data.level}`} back={back} />
      <div class="scr-body session">
        <ReadExercise
          key={`${cur.item.id}-${cur.n}`}
          item={cur.item}
          card={cur.card}
          onRated={(updated, g) => {
            cardsRef.current.set(updated.id, updated);
            recentRef.current = [...recentRef.current, updated.itemId].slice(-10);
            logRef.current.push({ id: 'local', cardId: updated.id, itemId: updated.itemId, module: READ_MODULE, facet: READ_FACET, grade: g, ts: Date.now(), durationMs: 0, prevState: cur.card.state, prevIntervalDays: cur.card.intervalDays, newIntervalDays: updated.intervalDays, newDue: updated.due, wasNew: cur.card.state === 'new' });
            setCount((c) => ({ done: c.done + 1, again: c.again + (g === 0 ? 1 : 0) }));
            next();
          }}
        />
      </div>
    </div>
  );
}

function Navigate({ to }: { to: string }) {
  useEffect(() => {
    location.hash = to;
  }, []);
  return null;
}

/** Einzelnen Text direkt öffnen (aus der Liste). */
export function ReadText() {
  const app = useApp();
  const { content } = app;
  const id = useMemo(() => qp('id'), []);
  const [rated, setRated] = useState(false);
  const [card] = useState<Card | null>(() => (id ? app.cards.get(readCardId(id)) ?? newCard(id, READ_FACET, READ_MODULE, Date.now()) : null));
  if (!content) return <div class="screen"><AppBar title="Lesen" back="#/lesen" /><p class="pad">Lade Inhalte …</p></div>;
  const item = readItems(content).find((i) => i.id === id);
  if (!item || !card)
    return (
      <div class="screen">
        <AppBar title="Lesen" back="#/lesen" />
        <p class="pad">Text nicht gefunden.</p>
      </div>
    );
  if (rated) return <Navigate to="#/lesen" />;
  return (
    <div class="screen">
      <AppBar title="Lesen" sub={`${KIND_LABEL[item.kind]} · ${item.data.level}${card.state === 'new' ? ' · neu' : ''}`} back="#/lesen" />
      <div class="scr-body session">
        <ReadExercise item={item} card={card} onRated={() => setRated(true)} />
      </div>
    </div>
  );
}
