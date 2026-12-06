import { useEffect, useState } from 'preact/hooks';
import { getMeta } from '../db/db';
import { currentLesson, MODULE_LABEL, MODULES, type LessonStatus } from '../lesson/lessons';
import { freeHref, lessonHref, lessonStart, MODULE_HOME, refreshHref } from '../lesson/links';
import type { ModuleId } from '../lesson/types';
import { longToday, plural } from '../lib/text';
import { useApp } from '../state';
import { BottomNav, Hi } from '../ui/common';
import { IconEar, IconMic } from '../ui/icons';
import { LessonCta, PhaseBadge, SitBar } from '../ui/LessonParts';
import { minutesToday } from '../vocab/vocab';
import { exportNow } from './Settings';

const GLYPH: Record<ModuleId, string> = { char: 'क', vocab: 'पानी', read: 'माँ' };

function ModuleCard({ module, sts, mine }: { module: ModuleId; sts: LessonStatus[]; mine?: LessonStatus | null }) {
  const cur = currentLesson(sts);
  const refresh = sts.reduce((n, s) => n + s.refresh, 0);
  const passed = sts.filter((s) => s.passed).length;
  const allDone = sts.length > 0 && passed === sts.length;
  const next = cur ? sts.find((s) => s.lesson.index === cur.lesson.index + 1) : undefined;
  return (
    <section class="card modcard" aria-label={MODULE_LABEL[module]}>
      <div class="row">
        <span class="g"><Hi>{GLYPH[module]}</Hi></span>
        <div class="mc-head">
          <b>{MODULE_LABEL[module]}</b>
          <small class="muted">{passed} von {sts.length} Lektionen bestanden</small>
        </div>
        <a class="mini" href={MODULE_HOME[module]}>Alle</a>
      </div>
      {cur && (
        <>
          <div class="row">
            <a class="mc-title" href={lessonHref(cur.lesson)}>{cur.lesson.title}</a>
            <PhaseBadge st={cur} />
          </div>
          <SitBar st={cur} />
          {cur.recheck > 0 && <small class="muted">{plural(cur.recheck, 'Aufgabe', 'Aufgaben')} von gestern zur Kontrolle</small>}
          {allDone ? <small class="muted">Alle Lektionen bestanden – frei üben oder auffrischen.</small> : <LessonCta st={cur} />}
        </>
      )}
      {mine && mine.total > 0 && mine.sitting < mine.total && (
        <a class="btn ghost" href={lessonStart(mine.lesson)}>Meine Wörter üben · {mine.total - mine.sitting} offen</a>
      )}
      {refresh > 0 && <a class="btn ghost" href={refreshHref(module)}>Auffrischen fällig · {refresh}</a>}
      {allDone && refresh === 0 && <a class="btn ghost" href={freeHref(module)}>Freies Üben</a>}
      {!allDone && next && !next.unlocked && (
        <small class="muted lock-hint">Danach: {next.lesson.title} (gesperrt bis zum Test)</small>
      )}
    </section>
  );
}

export function Home() {
  const app = useApp();
  const { settings, statuses, recentLog } = app;
  const now = Date.now();
  const minutes = minutesToday(recentLog, now);
  const goalPct = Math.min(100, (minutes / settings.dailyGoalMin) * 100);
  const [backupDue, setBackupDue] = useState(false);

  useEffect(() => {
    (async () => {
      const since = await getMeta('reviewsSinceExport', 0);
      const last = await getMeta<number | null>('lastExportAt', null);
      const first = await getMeta<number | null>('firstUseAt', null);
      const ref = last ?? first ?? Date.now();
      setBackupDue(since >= 100 || (since > 0 && Date.now() - ref > 14 * 86_400_000));
    })();
  }, [recentLog.length]);

  const refreshAll = MODULES.reduce((n, m) => n + statuses[m].reduce((k, s) => k + s.refresh, 0), 0);
  const recheckAll = MODULES.reduce((n, m) => n + statuses[m].reduce((k, s) => k + s.recheck, 0), 0);

  return (
    <div class="screen">
      <div class="scr-body home">
        <header class="hero">
          <div>
            <small>{longToday(now)}</small>
            <h1>Daily Hindi</h1>
          </div>
          <Hi cls="namaste">नमस्ते</Hi>
        </header>

        {app.contentError && (
          <section class="card error" role="alert">
            <b>Inhalte konnten nicht geladen werden.</b>
            <small>{app.contentError}</small>
          </section>
        )}

        <section class="card prog">
          <div class="row">
            <b>Heute</b>
            <span>
              {Math.floor(minutes)} von {settings.dailyGoalMin} Min
            </span>
          </div>
          <div class="bar" role="progressbar" aria-label="Tagesziel" aria-valuenow={Math.round(goalPct)} aria-valuemin={0} aria-valuemax={100}>
            <i style={{ width: `${goalPct}%` }} />
          </div>
          <small class="muted">
            {recheckAll + refreshAll === 0
              ? 'Keine Kontrollen oder Auffrischungen fällig.'
              : `${recheckAll > 0 ? plural(recheckAll, 'Kontrolle von gestern', 'Kontrollen von gestern') : ''}${recheckAll > 0 && refreshAll > 0 ? ' · ' : ''}${refreshAll > 0 ? `${plural(refreshAll, 'Auffrischung', 'Auffrischungen')} fällig` : ''}`}
          </small>
        </section>

        {MODULES.map((m) => <ModuleCard module={m} sts={statuses[m]} mine={m === 'vocab' ? app.mine : null} />)}

        {backupDue && (
          <section class="card notice">
            <div>
              <b>Sicherung empfohlen</b>
              <small class="muted">Dein Lernstand liegt nur auf diesem Gerät.</small>
            </div>
            <button type="button" class="mini" onClick={() => exportNow().then(() => setBackupDue(false))}>
              Exportieren
            </button>
          </section>
        )}

        <section class="tiles">
          <div class="tile soon" aria-disabled="true">
            <span class="g"><span class="ic"><IconEar /></span></span>
            <b>Hören</b>
            <small>kommt bald</small>
          </div>
          <div class="tile soon" aria-disabled="true">
            <span class="g"><span class="ic"><IconMic /></span></span>
            <b>Sprechen</b>
            <small>kommt bald</small>
          </div>
        </section>
      </div>
      <BottomNav active="home" />
    </div>
  );
}
