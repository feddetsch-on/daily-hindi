import { useMemo, useRef } from 'preact/hooks';
import { CharTask } from '../chars/CharTask';
import { MODULE_HOME, lessonHref, lessonStart, lessonTest, refreshHref } from '../lesson/links';
import { MODULE_LABEL } from '../lesson/lessons';
import type { Mode, ModuleId } from '../lesson/types';
import { plural } from '../lib/text';
import { readItems, type ReadItem } from '../read/read';
import { ReadTask } from '../read/ReadTask';
import { speakItems, type SpeakItem } from '../speak/speak';
import { SpeakTask } from '../speak/SpeakTask';
import { FREE_ROUND, useSession, type TestOutcome } from '../session/useSession';
import { useApp } from '../state';
import { AppBar } from '../ui/common';
import { IconCheck, IconX } from '../ui/icons';
import { VocabTask } from '../vocab/VocabTask';

const MODES: Record<string, Mode> = { lektion: 'lesson', test: 'test', auffrischen: 'refresh', frei: 'free' };
const MODE_LABEL: Record<Mode, string> = { lesson: 'Lektion', test: 'Abschlusstest', refresh: 'Auffrischen', free: 'Freies Üben' };

function Result({ out, module }: { out: TestOutcome; module: ModuleId }) {
  const { statuses } = useApp();
  const l = out.lesson;
  const next = l.personal ? undefined : statuses[module].find((s) => s.lesson.index === l.index + 1);
  return (
    <div class="scr-body">
      <section class={`card flash result-card ${out.passed ? 'ok' : 'bad'}`}>
        <div class={`badge${out.passed ? '' : ' bad'}`}><span class="ic">{out.passed ? <IconCheck /> : <IconX />}</span></div>
        <div class="q">{out.passed ? (out.wasPassed ? 'Wieder bestanden!' : 'Bestanden!') : 'Noch nicht bestanden'}</div>
        <div class="big">{out.percent} %</div>
        <p>{out.correct} von {out.total} richtig · bestanden ab 80 %</p>
        {out.passed && !out.wasPassed && next && <small class="muted">„{next.lesson.title}“ ist jetzt freigeschaltet.</small>}
        {out.passed && out.wrong.length > 0 && (
          <small class="muted">{plural(out.wrong.length, 'falsche Aufgabe geht', 'falsche Aufgaben gehen')} zurück in die Lektion und sollte nochmal sitzen.</small>
        )}
        {!out.passed && (
          <small class="muted">
            {plural(out.wrong.length, 'falsche Aufgabe geht', 'falsche Aufgaben gehen')} zurück in die Lektion. Wenn wieder alles sitzt, kannst du den Test noch einmal machen.
          </small>
        )}
      </section>
      {out.passed && next && next.unlocked && <a class="btn primary" href={lessonHref(next.lesson)}>Weiter: {next.lesson.title}</a>}
      {out.wrong.length > 0 && <a class="btn primary" href={lessonStart(l)}>Falsche Aufgaben üben</a>}
      <a class="btn ghost" href={lessonTest(l)}>Test wiederholen</a>
      <a class="btn ghost" href={lessonHref(l)}>Zur Lektion</a>
      <a class="btn ghost" href="#/">Zur Startseite</a>
    </div>
  );
}

/** Gemeinsame Sitzung für Lektion, Abschlusstest, Auffrischen und freies Üben (alle Module). */
export function Session({ module }: { module: ModuleId }) {
  const app = useApp();
  const { content, statuses } = app;
  const q = useMemo(() => new URLSearchParams(location.hash.split('?')[1] ?? ''), []);
  const mode: Mode = MODES[q.get('modus') ?? 'frei'] ?? 'free';
  const lessonId = q.get('lektion');
  const status = app.findStatus(module, lessonId);
  const lesson = status?.lesson ?? null;
  const forced = q.get('id');
  const art = q.get('art');
  const typ = q.get('gruppe');
  const facet = q.get('r');
  const items = useMemo(() => (content ? readItems(content) : []), [content]);
  const readById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const speakById = useMemo(() => new Map((content ? speakItems(content) : []).map((i) => [i.id, i])), [content]);
  const charType = useMemo(() => new Map((content?.characters ?? []).map((c) => [c.id, c.type])), [content]);

  const itemOk = useMemo(() => {
    if ((module === 'read' || module === 'listen') && art) return (id: string) => readById.get(id)?.kind === art;
    if (module === 'speak' && art) return (id: string) => speakById.get(id)?.kind === art;
    if (module === 'char' && typ) return (id: string) => charType.get(id) === typ;
    return undefined;
  }, [module, art, typ, readById, speakById, charType]);

  const needsLesson = mode === 'lesson' || mode === 'test';
  // Zugang nur beim Start prüfen: während/nach dem Test ändert sich der Stand (falsche Aufgaben werden offen)
  const gate = useRef<boolean | null>(null);
  if (gate.current === null && (status || !needsLesson))
    gate.current = needsLesson && (!status!.unlocked || (mode === 'test' && !status!.canTest));
  const blocked = gate.current ?? false;
  const back = lesson ? lessonHref(lesson) : MODULE_HOME[module];

  const sess = useSession({
    module,
    mode: blocked ? 'free' : mode,
    lesson,
    forcedItem: forced,
    itemOk,
    facets: facet ? [facet] : null,
    qCount: (id) => readById.get(id)?.data.questions.length ?? 0,
  });

  const title = MODULE_LABEL[module];
  if (!content) return <div class="screen"><AppBar title={title} back={back} /><p class="pad">Lade Inhalte …</p></div>;
  if (needsLesson && !status)
    return <div class="screen"><AppBar title={title} back={MODULE_HOME[module]} /><p class="pad">Lektion nicht gefunden.</p></div>;
  if (blocked)
    return (
      <div class="screen">
        <AppBar title={title} sub={lesson?.title} back={back} />
        <div class="scr-body">
          <section class="card flash">
            <div class="q">{!status?.unlocked ? 'Noch gesperrt' : 'Test noch nicht freigeschaltet'}</div>
            <p>{!status?.unlocked ? 'Bestehe zuerst den Abschlusstest der vorigen Lektion.' : status?.lesson.personal ? 'Der Test für „Meine Wörter“ ist frei ab 10 Wörtern, wenn alles sitzt.' : 'Der Test ist frei, sobald in dieser Lektion alles sitzt.'}</p>
          </section>
          <a class="btn primary" href={back}>Zurück</a>
        </div>
      </div>
    );

  const st = lesson ? app.findStatus(module, lesson.id) : undefined;
  const sub =
    mode === 'test'
      ? `${lesson?.title} · Test ${Math.min(sess.counts.answered + 1, sess.testTotal)} von ${sess.testTotal}`
      : mode === 'lesson'
        ? `${lesson?.title} · ${st?.sitting ?? 0} von ${st?.total ?? 0} sitzen`
        : `${MODE_LABEL[mode]} · Aufgabe ${sess.counts.answered + 1}`;

  if (sess.done) {
    if (sess.outcome)
      return (
        <div class="screen">
          <AppBar title={title} sub="Abschlusstest" back={back} />
          <Result out={sess.outcome} module={module} />
        </div>
      );
    const c = sess.counts;
    return (
      <div class="screen">
        <AppBar title={title} sub={`${MODE_LABEL[mode]} beendet`} back={back} />
        <div class="scr-body">
          <section class="card flash">
            <div class="badge"><span class="ic"><IconCheck /></span></div>
            <div class="q">{mode === 'refresh' ? 'Aufgefrischt!' : 'Geschafft!'}</div>
            {c.answered === 0 && <p>Hier ist gerade nichts zu tun.</p>}
            {c.answered > 0 && (
              <p>
                {plural(c.answered, 'Aufgabe', 'Aufgaben')}: {c.correct} richtig, {c.wrong} falsch.
              </p>
            )}
            {mode === 'lesson' && st && (
              <small class="muted">
                {st.sitting} von {st.total} sitzen
                {st.canTest ? ' – der Abschlusstest ist freigeschaltet.' : st.allSit ? ' – alles sitzt.' : ` – ${plural(st.total - st.sitting, 'Aufgabe sitzt', 'Aufgaben sitzen')} noch nicht.`}
              </small>
            )}
            {mode === 'lesson' && st && st.recheck === 0 && st.open > 0 && (
              <small class="muted">Falsche Aufgaben kommen morgen noch einmal zur Kontrolle.</small>
            )}
            {mode === 'free' && <small class="muted">Freies Üben verändert nur positiv: Richtiges sitzt, Falsches schadet nicht.</small>}
          </section>
          {mode === 'lesson' && st?.canTest && !st.passed && <a class="btn primary" href={lessonTest(st.lesson)}>Abschlusstest starten</a>}
          {mode === 'lesson' && st && !st.allSit && st.open + st.fresh > 0 && (
            <button type="button" class="btn primary" onClick={sess.again}>Weiter üben</button>
          )}
          {mode === 'free' && !forced && <button type="button" class="btn primary" onClick={sess.again}>Noch eine Runde ({FREE_ROUND})</button>}
          {mode === 'refresh' && <a class="btn ghost" href={refreshHref(module)}>Prüfen, ob mehr fällig ist</a>}
          <a class="btn ghost" href={back}>{lesson ? 'Zur Lektion' : `Zu ${title}`}</a>
          <a class="btn ghost" href="#/">Zur Startseite</a>
        </div>
      </div>
    );
  }

  if (!sess.cur) return <div class="screen"><AppBar title={title} back={back} /></div>;
  const cur = sess.cur;
  const last = mode === 'test' && cur.n >= sess.testTotal;
  const item: ReadItem | undefined = module === 'read' || module === 'listen' ? readById.get(cur.p.itemId) : undefined;
  const sItem: SpeakItem | undefined = module === 'speak' ? speakById.get(cur.p.itemId) : undefined;
  const sub2 = `${sub}${cur.isNew ? ' · neu' : ''}${cur.retry ? ' · nochmal' : ''}`;

  return (
    <div class="screen">
      <AppBar title={title} sub={sub2} back={back} />
      {mode === 'test' && sess.testTotal > 0 && (
        <div class="bar thin test-bar" role="progressbar" aria-label="Testfortschritt" aria-valuenow={sess.counts.answered} aria-valuemin={0} aria-valuemax={sess.testTotal}>
          <i style={{ width: `${(sess.counts.answered / sess.testTotal) * 100}%` }} />
        </div>
      )}
      {module === 'vocab' && <VocabTask key={cur.n} p={cur.p} mode={sess.mode} last={last} onDone={sess.answer} />}
      {module === 'char' && <CharTask key={cur.n} p={cur.p} mode={sess.mode} last={last} onDone={sess.answer} />}
      {(module === 'read' || module === 'listen') && item && (
        <div class="scr-body session">
          <ReadTask key={cur.n} item={item} mode={sess.mode} qIndex={cur.qIndex} last={last} onDone={sess.answer} listen={module === 'listen'} />
        </div>
      )}
      {module === 'speak' && sItem && <SpeakTask key={cur.n} item={sItem} mode={sess.mode} last={last} onDone={sess.answer} />}
    </div>
  );
}
