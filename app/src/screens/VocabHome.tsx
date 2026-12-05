import { useState } from 'preact/hooks';
import { FACET_LABELS, VOCAB_FACETS, type VocabFacet } from '../lib/settings';
import { plural } from '../lib/text';
import { dueToday } from '../srs/queue';
import { newBudgets } from '../lib/today';
import { useApp } from '../state';
import { AppBar } from '../ui/common';
import { FilterChip } from '../ui/FilterChip';
import { IconList } from '../ui/icons';
import { enabledFacets, introducedToday, learnableVocab, planNew, vocabCards, vocabStats } from '../vocab/vocab';

type Dir = 'mix' | VocabFacet;

export function VocabHome() {
  const { content, settings, cards, recentLog } = useApp();
  const [dir, setDir] = useState<Dir>('mix');
  const now = Date.now();
  if (!content) return <div class="screen"><AppBar title="Vokabeln" /><p class="pad">Lade Inhalte …</p></div>;

  const other = newBudgets(content, cards, settings, recentLog, now).vocabOther;
  const st = vocabStats(content.vocab, cards, settings, recentLog, now, other);
  const active = enabledFacets(settings);
  const facets = dir === 'mix' ? active : [dir];
  const ids = new Set(learnableVocab(content.vocab).map((v) => v.id));
  const due = dueToday(vocabCards(cards.values(), facets, ids), now).length;
  const fresh = planNew(content.vocab, cards, settings, facets, introducedToday(recentLog, now), now, other).cards.length;
  const href = `#/vokabeln/ueben${dir === 'mix' ? '' : `?r=${dir}`}`;

  return (
    <div class="screen">
      <AppBar title="Vokabeln" sub={`${st.totalWords} Wörter · Familie & Alltag`} />
      <div class="scr-body">
        <section class="card due">
          <small class="lbl">Jetzt üben</small>
          <div class="big">{plural(due, 'Wiederholung', 'Wiederholungen')}</div>
          <div class="chips">
            <span class="chip">{plural(fresh, 'neue Karte', 'neue Karten')}</span>
            <span class="chip">{plural(st.knownWords, 'Wort', 'Wörter')} „kann ich schon“</span>
          </div>
          <a class={`btn primary${due + fresh === 0 ? ' disabled' : ''}`} href={due + fresh ? href : undefined} aria-disabled={due + fresh === 0}>
            {due + fresh ? 'Abfrage starten' : 'Gerade nichts fällig'}
          </a>
        </section>

        <section class="grp">
          <h3>Richtung</h3>
          <div class="chips" role="radiogroup" aria-label="Richtung">
            <button type="button" role="radio" aria-checked={dir === 'mix'} class={`chip${dir === 'mix' ? ' sel' : ''}`} onClick={() => setDir('mix')}>
              Gemischt
            </button>
            {VOCAB_FACETS.filter((f) => active.includes(f)).map((f) => (
              <button type="button" role="radio" aria-checked={dir === f} class={`chip${dir === f ? ' sel' : ''}`} onClick={() => setDir(f)}>
                {FACET_LABELS[f].short}
              </button>
            ))}
          </div>
          <small class="muted">Abgeschaltete Richtungen kannst du in den Einstellungen wieder aktivieren.</small>
        </section>

        <FilterChip />

        <section class="card prog">
          <div class="row"><b>Sicher</b><span>{Math.round(st.safeShare * 100)} %</span></div>
          <div class="bar thin"><i style={{ width: `${st.safeShare * 100}%` }} /></div>
          <div class="row sub"><b>Gefestigt</b><span>{Math.round(st.consolidatedShare * 100)} %</span></div>
          <div class="bar thin"><i style={{ width: `${st.consolidatedShare * 100}%` }} /></div>
          <small class="muted">Sicher: nächster Termin in ≥ 7 Tagen. Gefestigt: ≥ 21 Tage ohne Fehler in den letzten 3 Abfragen.</small>
          {st.leeches > 0 && <small class="muted">{plural(st.leeches, 'Problemfall', 'Problemfälle')} markiert (8× vergessen) – sie bleiben in der Abfrage.</small>}
        </section>

        <a class="btn ghost" href="#/kann-ich-schon">
          <span class="ic"><IconList /></span> Liste „kann ich schon“
        </a>
      </div>
    </div>
  );
}
