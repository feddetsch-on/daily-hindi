import { useState } from 'preact/hooks';
import { CARRIER_ID, CHAR_GROUPS, displayText, promptTranslit } from '../chars/chars';
import { currentLesson, MODULE_LABEL, nextRefreshAt, refreshCards } from '../lesson/lessons';
import { freeHref, lessonHref, refreshHref } from '../lesson/links';
import { plural, shortDate } from '../lib/text';
import { isSitting } from '../lesson/engine';
import { KIND_PLURAL, type ReadKind } from '../read/read';
import { useApp } from '../state';
import { AppBar, Hi } from '../ui/common';
import { FilterChip } from '../ui/FilterChip';
import { IconList } from '../ui/icons';
import { LessonCta, LessonRow, PhaseBadge, SitBar } from '../ui/LessonParts';
import type { ModuleId } from '../lesson/types';
import { FACET_LABELS, VOCAB_FACETS, type VocabFacet } from '../lib/settings';
import { enabledFacets } from '../vocab/vocab';
import { SPEAK_KIND_PLURAL, type SpeakKind } from '../speak/speak';
import { ModuleCheck } from '../ui/ModuleCheck';

const SUBTITLE: Record<ModuleId, string> = {
  vocab: 'Wörter · Familie & Alltag',
  read: 'Sätze, Dialoge, Geschichten · Familie & Alltag',
  char: 'Vokale, Konsonanten, Matras',
  listen: 'Sätze, Dialoge, Geschichten hören',
  speak: 'Deutsch vorgegeben – Hindi sprechen',
};

/** Übersicht eines Moduls: aktuelle Lektion, Liste aller Lektionen (gesperrte sichtbar), Auffrischen, freies Üben. */
export function ModuleHome({ module }: { module: ModuleId }) {
  const app = useApp();
  const { content, settings, statuses, progress } = app;
  const [kind, setKind] = useState<'all' | ReadKind>('all');
  const [group, setGroup] = useState<'all' | 'vowel' | 'consonant' | 'matra'>('all');
  const [dir, setDir] = useState<'mix' | VocabFacet>('mix');
  const [skind, setSkind] = useState<'all' | SpeakKind>('all');
  const title = MODULE_LABEL[module];
  if (!content) return <div class="screen"><AppBar title={title} /><p class="pad">Lade Inhalte …</p></div>;
  const now = Date.now();
  const sts = statuses[module];
  const cur = currentLesson(sts);
  const refresh = refreshCards(module === 'vocab' && app.mine ? [...sts, app.mine] : sts, progress, now).length;
  const passedCount = sts.filter((s) => s.passed).length;
  const nextAt = nextRefreshAt(sts, progress, now);
  const active = enabledFacets(settings);

  let extra = '';
  if ((module === 'read' || module === 'listen') && kind !== 'all') extra = `&art=${kind}`;
  if (module === 'speak' && skind !== 'all') extra = `&art=${skind}`;
  if (module === 'char' && group !== 'all') extra = `&gruppe=${group}`;
  if (module === 'vocab' && dir !== 'mix') extra = `&r=${dir}`;

  return (
    <div class="screen">
      <AppBar title={title} sub={`${SUBTITLE[module]} · ${passedCount} von ${sts.length} Lektionen bestanden`} />
      <div class="scr-body">
        {(module === 'listen' || module === 'speak') && <ModuleCheck module={module} />}
        {cur && (
          <section class="card due">
            <small class="lbl">Aktuelle Lektion</small>
            <div class="row">
              <div class="big sm">{cur.lesson.title}</div>
              <PhaseBadge st={cur} />
            </div>
            <small class="muted">{cur.lesson.sub}</small>
            <SitBar st={cur} />
            {cur.recheck > 0 && <small class="muted">{plural(cur.recheck, 'Aufgabe', 'Aufgaben')} von gestern zur Kontrolle.</small>}
            <LessonCta st={cur} />
            <a class="btn ghost" href={lessonHref(cur.lesson)}>Zur Lektion</a>
          </section>
        )}

        {module === 'vocab' && app.mine && (
          <section class="card mine">
            <div class="row">
              <div>
                <small class="lbl">Persönliche Lektion</small>
                <div class="big sm">Meine Wörter</div>
              </div>
              {app.mine.total > 0 && <PhaseBadge st={app.mine} />}
            </div>
            <small class="muted">{app.mine.lesson.sub}{app.mine.total > 0 ? ` · ${app.mine.sitting} von ${app.mine.total} sitzen` : ''}</small>
            {app.mine.total > 0 && <SitBar st={app.mine} />}
            <LessonCta st={app.mine} />
            {app.mine.total > 0 && <a class="btn ghost" href={lessonHref(app.mine.lesson)}>Wörter ansehen</a>}
          </section>
        )}

        {refresh > 0 ? (
          <section class="card due">
            <small class="lbl">Auffrischen</small>
            <div class="big sm">{plural(refresh, 'Aufgabe', 'Aufgaben')} fällig</div>
            <small class="muted">Kurze Wiederholung von bestandenen Lektionen.</small>
            <a class="btn primary" href={refreshHref(module)}>Auffrischen starten</a>
          </section>
        ) : (
          passedCount > 0 && (
            <small class="muted center">Nichts zum Auffrischen fällig{nextAt ? ` – nächste Auffrischung ${shortDate(nextAt)}` : ''}.</small>
          )
        )}

        <section class="grp">
          <h3>Lektionen</h3>
          <ul class="lesson-list">{sts.map((st) => <LessonRow st={st} />)}</ul>
          <small class="muted">Die nächste Lektion ist frei, sobald du den Abschlusstest der vorigen bestanden hast (80 %, ohne Hilfe).</small>
        </section>

        <section class="grp">
          <h3>Freies Üben</h3>
          {module === 'speak' && (
            <div class="chips" role="radiogroup" aria-label="Aufgabenart">
              {(['all', 'sentence', 'turn'] as const).map((v) => (
                <button type="button" role="radio" aria-checked={skind === v} class={`chip${skind === v ? ' sel' : ''}`} onClick={() => setSkind(v)}>
                  {v === 'all' ? 'Alle' : SPEAK_KIND_PLURAL[v]}
                </button>
              ))}
            </div>
          )}
          {(module === 'read' || module === 'listen') && (
            <div class="chips" role="radiogroup" aria-label="Textart">
              {(['all', 'sentence', 'dialogue', 'story'] as const).map((v) => (
                <button type="button" role="radio" aria-checked={kind === v} class={`chip${kind === v ? ' sel' : ''}`} onClick={() => setKind(v)}>
                  {v === 'all' ? 'Alle' : KIND_PLURAL[v]}
                </button>
              ))}
            </div>
          )}
          {module === 'char' && (
            <div class="chips" role="radiogroup" aria-label="Gruppe">
              <button type="button" role="radio" aria-checked={group === 'all'} class={`chip${group === 'all' ? ' sel' : ''}`} onClick={() => setGroup('all')}>Alle</button>
              {CHAR_GROUPS.map((g) => (
                <button type="button" role="radio" aria-checked={group === g.value} class={`chip${group === g.value ? ' sel' : ''}`} onClick={() => setGroup(g.value)}>
                  {g.label}
                </button>
              ))}
            </div>
          )}
          {module === 'vocab' && (
            <div class="chips" role="radiogroup" aria-label="Richtung">
              <button type="button" role="radio" aria-checked={dir === 'mix'} class={`chip${dir === 'mix' ? ' sel' : ''}`} onClick={() => setDir('mix')}>Gemischt</button>
              {VOCAB_FACETS.filter((f) => active.includes(f)).map((f) => (
                <button type="button" role="radio" aria-checked={dir === f} class={`chip${dir === f ? ' sel' : ''}`} onClick={() => setDir(f)}>
                  {FACET_LABELS[f].short}
                </button>
              ))}
            </div>
          )}
          {module !== 'char' && <FilterChip />}
          <a class="btn ghost" href={freeHref(module, extra)}>Freies Üben starten</a>
          <small class="muted">
            Frei üben ohne Druck: nicht Sitzendes zuerst, {module === 'char' ? '20 Aufgaben pro Runde' : '20 Aufgaben pro Runde, nach Schwierigkeit gefiltert'}. Richtige Antworten zählen für „sitzt“, falsche ändern nichts.
          </small>
        </section>

        {module === 'vocab' && (
          <a class="btn ghost" href="#/kann-ich-schon">
            <span class="ic"><IconList /></span> Liste „kann ich schon“
          </a>
        )}
        {module === 'char' && <CharGrid />}
      </div>
    </div>
  );
}

/** Alle Zeichen mit Stand; Tippen übt das Zeichen einzeln (zählt wie freies Üben). */
function CharGrid() {
  const { content, settings, progress } = useApp();
  const carrier = content!.characters.find((c) => c.id === CARRIER_ID);
  return (
    <section class="grp">
      <h3>Alle Zeichen</h3>
      {CHAR_GROUPS.map((g) => (
        <>
          <span class="set-label">{g.label}</span>
          <div class="char-grid">
            {content!.characters.filter((c) => c.type === g.value).map((c) => {
              const p = progress.get(`char:${c.id}:write`);
              const st = !p || p.status === 'new' ? 'neu' : p.status === 'mastered' ? 'gefestigt' : isSitting(p) ? 'sitzt' : 'offen';
              return (
                <a class={`char-tile st-${st === 'neu' ? 'new' : st === 'offen' ? 'learn' : 'safe'}`} href={freeHref('char', `&id=${c.id}`)} aria-label={`${c.glyph} üben, ${st}`}>
                  <Hi cls="cg">{displayText(c)}</Hi>
                  <small>{carrier ? promptTranslit(c, carrier, settings) : c.translit.de}</small>
                  <i>{st}</i>
                </a>
              );
            })}
          </div>
        </>
      ))}
      <small class="muted">Matras übst du am Träger क. Strichdaten und -reihenfolge sind noch nicht fachlich geprüft.</small>
    </section>
  );
}
