import { useEffect, useState } from 'preact/hooks';
import { getMeta } from '../db/db';
import { longToday, plural } from '../lib/text';
import { useApp } from '../state';
import { BottomNav, Hi } from '../ui/common';
import { FilterChip } from '../ui/FilterChip';
import { IconEar, IconMic } from '../ui/icons';
import { minutesToday, vocabStats } from '../vocab/vocab';
import { exportNow } from './Settings';

export function Home() {
  const app = useApp();
  const { content, settings, cards, recentLog } = app;
  const now = Date.now();
  const st = content ? vocabStats(content.vocab, cards, settings, recentLog, now) : null;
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

  const due = st?.due ?? 0;
  const fresh = st?.newCards ?? 0;
  const startLabel = due > 0 ? 'Wiederholen starten' : fresh > 0 ? 'Neues lernen' : 'Für heute erledigt';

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

        <section class="card due">
          <small class="lbl">Heute fällig</small>
          <div class="big">{plural(due, 'Wiederholung', 'Wiederholungen')}</div>
          <div class="chips">
            <span class="chip">{plural(due, 'Vokabel', 'Vokabeln')}</span>
            <span class="chip">{plural(fresh, 'neue Karte', 'neue Karten')}</span>
          </div>
          <a
            class={`btn primary${due + fresh === 0 ? ' disabled' : ''}`}
            href={due + fresh > 0 ? '#/vokabeln/ueben' : undefined}
            aria-disabled={due + fresh === 0}
          >
            {startLabel}
          </a>
        </section>

        <section class="card prog">
          <div class="row">
            <b>Tagesziel</b>
            <span>
              {Math.floor(minutes)} von {settings.dailyGoalMin} Min
            </span>
          </div>
          <div class="bar" role="progressbar" aria-label="Tagesziel" aria-valuenow={Math.round(goalPct)} aria-valuemin={0} aria-valuemax={100}>
            <i style={{ width: `${goalPct}%` }} />
          </div>
          {st && (
            <>
              <div class="row sub">
                <span class="muted">Vokabeln gefestigt</span>
                <span class="muted">{Math.round(st.consolidatedShare * 100)} %</span>
              </div>
              <div class="bar thin" role="progressbar" aria-label="Vokabeln gefestigt" aria-valuenow={Math.round(st.consolidatedShare * 100)} aria-valuemin={0} aria-valuemax={100}>
                <i style={{ width: `${st.consolidatedShare * 100}%` }} />
              </div>
            </>
          )}
          <small class="muted">Falsche Antworten kommen nach kurzem Abstand wieder.</small>
        </section>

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

        <FilterChip />

        <section class="tiles">
          <div class="tile soon" aria-disabled="true">
            <span class="g"><Hi>क</Hi></span>
            <b>Buchstaben</b>
            <small>kommt bald</small>
          </div>
          <a class="tile" href="#/vokabeln">
            <span class="g"><Hi>पानी</Hi></span>
            <b>Vokabeln</b>
            <small>{st ? `${due} fällig · ${fresh} neu` : '…'}</small>
          </a>
          <div class="tile soon" aria-disabled="true">
            <span class="g"><Hi>माँ</Hi></span>
            <b>Lesen</b>
            <small>kommt bald</small>
          </div>
          <div class="tile soon" aria-disabled="true">
            <span class="g"><span class="ic"><IconEar /></span></span>
            <b>Hören</b>
            <small>kommt bald</small>
          </div>
          <div class="tile wide soon" aria-disabled="true">
            <span class="g"><span class="ic"><IconMic /></span></span>
            <div>
              <b>Sprechen</b>
              <small>kommt bald</small>
            </div>
          </div>
        </section>
      </div>
      <BottomNav active="home" />
    </div>
  );
}
