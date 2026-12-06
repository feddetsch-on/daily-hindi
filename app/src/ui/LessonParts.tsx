import { lessonHref, lessonStart, lessonTest } from '../lesson/links';
import type { LessonPhase, LessonStatus } from '../lesson/lessons';
import { plural } from '../lib/text';
import { IconLock } from './icons';

export const PHASE_LABEL: Record<LessonPhase, string> = {
  locked: 'gesperrt',
  new: 'neu',
  learning: 'läuft',
  'test-ready': 'Test bereit',
  passed: 'bestanden',
};

export function PhaseBadge({ st }: { st: LessonStatus }) {
  return (
    <span class={`badge-st ph-${st.phase}`}>
      {st.phase === 'locked' && <span class="ic sm"><IconLock /></span>}
      {PHASE_LABEL[st.phase]}
      {st.phase === 'passed' && st.bestScore !== null ? ` · ${st.bestScore} %` : ''}
    </span>
  );
}

export function SitBar({ st, label }: { st: LessonStatus; label?: string }) {
  const pct = st.total ? (st.sitting / st.total) * 100 : 0;
  return (
    <>
      <div class="bar thin" role="progressbar" aria-label={label ?? 'Fortschritt'} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <i style={{ width: `${pct}%` }} />
      </div>
      <small class="muted">{st.sitting} von {st.total} sitzen</small>
    </>
  );
}

/** Zeile in der Lektionsliste eines Moduls */
export function LessonRow({ st }: { st: LessonStatus }) {
  return (
    <li>
      <a class={`lesson-row ph-${st.phase}`} href={lessonHref(st.lesson)}>
        <div class="lr-main">
          <b>{st.lesson.title}</b>
          <small class="muted">{st.lesson.sub}</small>
          <small class="muted">{st.sitting} von {st.total} sitzen{st.refresh > 0 ? ` · ${plural(st.refresh, 'Auffrischung', 'Auffrischungen')} fällig` : ''}</small>
        </div>
        <PhaseBadge st={st} />
      </a>
    </li>
  );
}

/** Hauptknopf je Stand der Lektion */
export function LessonCta({ st }: { st: LessonStatus }) {
  if (st.lesson.personal && st.total === 0)
    return <span class="btn primary disabled" aria-disabled="true">Noch keine Wörter – beim Lesen ein Wort antippen und übernehmen</span>;
  if (st.lesson.personal && st.allSit && !st.canTest && !st.passed)
    return <span class="btn primary disabled" aria-disabled="true">Alles sitzt</span>;
  if (!st.unlocked) return <span class="btn primary disabled" aria-disabled="true">Gesperrt – erst den Test der vorigen Lektion bestehen</span>;
  if (st.phase === 'test-ready') return <a class="btn primary" href={lessonTest(st.lesson)}>Abschlusstest starten</a>;
  if (st.phase === 'passed') {
    const more = st.open + st.fresh + st.recheck;
    return more > 0 ? (
      <a class="btn primary" href={lessonStart(st.lesson)}>Offene Aufgaben üben ({more})</a>
    ) : (
      <a class="btn primary" href={lessonTest(st.lesson)}>Test wiederholen</a>
    );
  }
  return (
    <a class="btn primary" href={lessonStart(st.lesson)}>
      {st.phase === 'new' ? 'Lektion starten' : 'Lektion fortsetzen'}
    </a>
  );
}
