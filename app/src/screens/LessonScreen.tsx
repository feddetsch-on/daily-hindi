import { CARRIER_ID, displayText, promptTranslit } from '../chars/chars';
import { isSitting, PASS_RATIO } from '../lesson/engine';
import { freeHref, lessonTest, MODULE_HOME, refreshHref } from '../lesson/links';
import { MODULE_LABEL, MY_TEST_MIN, type LessonStatus } from '../lesson/lessons';
import { plural, shortDate } from '../lib/text';
import { itemTitleDe, itemTitleHi, KIND_LABEL, readItems } from '../read/read';
import { SPEAK_KIND_LABEL, speakItems } from '../speak/speak';
import { useApp } from '../state';
import { AppBar, Hi } from '../ui/common';
import { LessonCta, PhaseBadge, SitBar } from '../ui/LessonParts';

function CardState({ ids }: { ids: string[] }) {
  const { progress } = useApp();
  const ps = ids.map((id) => progress.get(id));
  const sit = ps.filter((p) => isSitting(p)).length;
  const open = ps.filter((p) => p?.status === 'open').length;
  return (
    <span class={`badge-st ${sit === ids.length ? 'ok' : open ? 'due' : 'new'}`}>
      {sit === ids.length ? 'sitzt' : open ? 'offen' : sit ? `${sit}/${ids.length}` : 'neu'}
    </span>
  );
}

function Contents({ st }: { st: LessonStatus }) {
  const app = useApp();
  const { content, settings } = app;
  const l = st.lesson;
  if (!content) return null;
  if (l.module === 'vocab') {
    return (
      <ul class="word-list">
        {l.items.map((id) => {
          const v = app.vocabById.get(id)!;
          return (
            <li class="word-row">
              <Hi cls="wl-hi">{v.hi}</Hi>
              <span class="wl-de">{settings.helpTranslation === 'off' ? '' : v.de.join(', ')}</span>
              <CardState ids={l.facets.map((f) => `vocab:${id}:${f}`)} />
              {l.personal && (
                <button type="button" class="mini rm" aria-label={`${v.hi} aus „Meine Wörter“ entfernen`} onClick={() => app.removeMyWord(id)}>Entfernen</button>
              )}
            </li>
          );
        })}
      </ul>
    );
  }
  if (l.module === 'listen') {
    const items = new Map(readItems(content).map((i) => [i.id, i]));
    return (
      <ul class="read-list">
        {l.items.map((id, n) => {
          const it = items.get(id)!;
          return (
            <li>
              <a class="read-row" href={freeHref('listen', `&id=${id}`)}>
                <div class="rr-main">
                  <small class="muted">{KIND_LABEL[it.kind]} {n + 1}</small>
                  <span>{it.kind === 'sentence' ? 'Satz hören' : itemTitleDe(it)}</span>
                </div>
                <CardState ids={[`listen:${id}:listen_item`]} />
              </a>
            </li>
          );
        })}
      </ul>
    );
  }
  if (l.module === 'speak') {
    const items = new Map(speakItems(content).map((i) => [i.id, i]));
    return (
      <ul class="read-list">
        {l.items.map((id) => {
          const it = items.get(id)!;
          return (
            <li>
              <a class="read-row" href={freeHref('speak', `&id=${encodeURIComponent(id)}`)}>
                <div class="rr-main">
                  <small class="muted">{SPEAK_KIND_LABEL[it.kind]}{it.dialogueTitleDe ? ` · ${it.dialogueTitleDe}` : ''}</small>
                  <span>{it.promptDe}</span>
                </div>
                <CardState ids={[`speak:${id}:speak_prompt`]} />
              </a>
            </li>
          );
        })}
      </ul>
    );
  }
  if (l.module === 'read') {
    const items = new Map(readItems(content).map((i) => [i.id, i]));
    return (
      <ul class="read-list">
        {l.items.map((id) => {
          const it = items.get(id)!;
          return (
            <li>
              <a class="read-row" href={freeHref('read', `&id=${id}`)}>
                <div class="rr-main">
                  <small class="muted">{KIND_LABEL[it.kind]}</small>
                  <Hi cls="rr-hi">{itemTitleHi(it)}</Hi>
                  {it.kind !== 'sentence' && settings.helpTranslation !== 'off' && <small>{itemTitleDe(it)}</small>}
                </div>
                <CardState ids={[`read:${id}:read_item`]} />
              </a>
            </li>
          );
        })}
      </ul>
    );
  }
  const carrier = content.characters.find((c) => c.id === CARRIER_ID);
  const chars = l.items.map((id) => content.characters.find((c) => c.id === id)!);
  return (
    <div class="char-grid">
      {chars.map((c) => {
        const p = app.progress.get(`char:${c.id}:write`);
        const s = !p || p.status === 'new' ? 'neu' : p.status === 'mastered' ? 'gefestigt' : isSitting(p) ? 'sitzt' : 'offen';
        return (
          <a class={`char-tile st-${s === 'neu' ? 'new' : s === 'offen' ? 'learn' : 'safe'}`} href={freeHref('char', `&id=${c.id}`)} aria-label={`${c.glyph} üben, ${s}`}>
            <Hi cls="cg">{displayText(c)}</Hi>
            <small>{carrier ? promptTranslit(c, carrier, settings) : c.translit.de}</small>
            <i>{s}</i>
          </a>
        );
      })}
    </div>
  );
}

/** Eine Lektion: Stand, Hauptknopf, Test, Inhalte. */
export function LessonScreen() {
  const app = useApp();
  const id = new URLSearchParams(location.hash.split('?')[1] ?? '').get('id');
  const all = [...Object.values(app.statuses).flat(), ...(app.mine ? [app.mine] : [])];
  const st = all.find((s) => s.lesson.id === id);
  if (!app.content) return <div class="screen"><AppBar title="Lektion" /><p class="pad">Lade Inhalte …</p></div>;
  if (!st) return <div class="screen"><AppBar title="Lektion" back="#/" /><p class="pad">Lektion nicht gefunden.</p></div>;
  const l = st.lesson;
  const rec = app.records.get(l.id);
  const prev = app.statuses[l.module].find((s) => s.lesson.index === l.index - 1);
  const canTest = st.canTest;
  return (
    <div class="screen">
      <AppBar title={l.title} sub={MODULE_LABEL[l.module]} back={MODULE_HOME[l.module]} />
      <div class="scr-body">
        <section class="card due">
          <div class="row">
            <small class="lbl">{l.sub}</small>
            <PhaseBadge st={st} />
          </div>
          <SitBar st={st} />
          <div class="chips">
            {st.open > 0 && <span class="chip">{plural(st.open, 'offene Aufgabe', 'offene Aufgaben')}</span>}
            {st.fresh > 0 && <span class="chip">{st.fresh} neu</span>}
            {st.recheck > 0 && <span class="chip">{plural(st.recheck, 'Kontrolle von gestern', 'Kontrollen von gestern')}</span>}
            {st.refresh > 0 && <span class="chip">{plural(st.refresh, 'Auffrischung fällig', 'Auffrischungen fällig')}</span>}
          </div>
          {!st.unlocked && (
            <div class="feedback bad" role="status">
              Gesperrt: {prev ? <>erst „{prev.lesson.title}“ mit dem Abschlusstest bestehen.</> : 'noch nicht verfügbar.'}
            </div>
          )}
          <LessonCta st={st} />
          {st.unlocked && st.phase !== 'test-ready' && (
            <a class={`btn ghost${canTest ? '' : ' disabled'}`} href={canTest ? lessonTest(l) : undefined} aria-disabled={!canTest}>
              {st.passed ? 'Test wiederholen' : canTest ? 'Abschlusstest starten' : l.personal ? `Abschlusstest (optional, ab ${MY_TEST_MIN} Wörtern, wenn alles sitzt)` : 'Abschlusstest (frei, wenn alles sitzt)'}
            </a>
          )}
          {st.refresh > 0 && <a class="btn ghost" href={refreshHref(l.module)}>Auffrischen</a>}
          {rec && rec.attempts > 0 && (
            <small class="muted">
              Test: {rec.attempts}× abgelegt{rec.lastScore !== null ? `, zuletzt ${rec.lastScore} %` : ''}{rec.bestScore !== null ? `, bester ${rec.bestScore} %` : ''}
              {rec.passedAt ? ` · bestanden am ${shortDate(rec.passedAt)}` : ''}.
            </small>
          )}
          <small class="muted">
            Abschlusstest: {Math.max(Math.min(l.items.length, 12), Math.min(10, l.cardIds.length))} gemischte Aufgaben, ohne Hilfe (keine Umschrift, keine Übersetzung), bestanden ab {Math.round(PASS_RATIO * 100)} %. Du kannst ihn beliebig oft wiederholen.
          </small>
        </section>

        <section class="grp">
          <h3>Inhalt</h3>
          <Contents st={st} />
          {l.personal && (
            <small class="muted">
              Wörter übernimmst du beim Lesen (Wort antippen → „In Meine Wörter“). Sie zählen gleichzeitig in ihrer regulären Lektion –
              jede Richtung wird nur einmal abgefragt. „Entfernen“ nimmt das Wort aus der Liste, der Lernstand bleibt.
            </small>
          )}
          {(l.module === 'read' || l.module === 'listen' || l.module === 'speak') && <small class="muted">Tippe auf eine Zeile, um sie einzeln zu üben (freies Üben).</small>}
        </section>
      </div>
    </div>
  );
}
