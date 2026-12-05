import { useState } from 'preact/hooks';
import { CARRIER_ID, CHAR_GROUPS, charCardId, charStats, displayText, practiceChars, promptTranslit, type CharGroup } from '../chars/chars';
import { ACCURACY } from '../lib/settings';
import { plural } from '../lib/text';
import { isDue } from '../srs/queue';
import { isConsolidated, isSafe } from '../srs/srs';
import { useApp } from '../state';
import { AppBar, Hi, Seg } from '../ui/common';

function groupFromHash(): CharGroup {
  const g = new URLSearchParams(location.hash.split('?')[1] ?? '').get('gruppe');
  return (CHAR_GROUPS.find((x) => x.value === g)?.value ?? 'vowel') as CharGroup;
}

export function CharHome() {
  const { content, settings, cards, recentLog } = useApp();
  const [group, setGroup] = useState<CharGroup>(groupFromHash);
  if (!content) return <div class="screen"><AppBar title="Buchstaben" /><p class="pad">Lade Inhalte …</p></div>;
  const now = Date.now();
  const all = charStats(content.characters, cards, settings, recentLog, now);
  const st = charStats(content.characters, cards, settings, recentLog, now, group);
  const list = practiceChars(content.characters, group);
  const carrier = content.characters.find((c) => c.id === CARRIER_ID);
  const href = `#/buchstaben/ueben?gruppe=${group}`;
  const pick = (g: CharGroup) => {
    setGroup(g);
    history.replaceState(null, '', `#/buchstaben?gruppe=${g}`);
  };

  return (
    <div class="screen">
      <AppBar title="Buchstaben" sub={`${all.total} Zeichen · Vokale, Konsonanten, Matras`} />
      <div class="scr-body">
        <Seg label="Gruppe" value={group} onChange={pick} options={CHAR_GROUPS.map((g) => ({ value: g.value, label: g.label }))} />
        <section class="card due">
          <small class="lbl">Jetzt üben · {CHAR_GROUPS.find((g) => g.value === group)!.label}</small>
          <div class="big">{plural(st.due, 'Wiederholung', 'Wiederholungen')}</div>
          <div class="chips">
            <span class="chip">{plural(st.fresh, 'neues Zeichen', 'neue Zeichen')}</span>
            <span class="chip">Genauigkeit: {ACCURACY[settings.drawAccuracy].label}</span>
          </div>
          <a class={`btn primary${st.due + st.fresh === 0 ? ' disabled' : ''}`} href={st.due + st.fresh ? href : undefined} aria-disabled={st.due + st.fresh === 0}>
            {st.due + st.fresh ? 'Zeichnen starten' : 'Gerade nichts fällig'}
          </a>
          {st.due + st.fresh === 0 && <small class="muted">Tippe unten auf ein Zeichen, um es gezielt zu üben.</small>}
        </section>

        <section class="grp">
          <h3>Alle Zeichen</h3>
          <div class="char-grid">
            {list.map((c) => {
              const card = cards.get(charCardId(c.id));
              const status = !card || card.state === 'new' ? 'neu' : isDue(card, now) ? 'fällig' : isConsolidated(card) ? 'gefestigt' : isSafe(card) ? 'sicher' : 'lernt';
              return (
                <a class={`char-tile st-${status === 'fällig' ? 'due' : status === 'neu' ? 'new' : status === 'lernt' ? 'learn' : 'safe'}`} href={`#/buchstaben/ueben?gruppe=${group}&id=${c.id}`} aria-label={`${c.glyph} üben, ${status}`}>
                  <Hi cls="cg">{displayText(c)}</Hi>
                  <small>{carrier ? promptTranslit(c, carrier, settings) : c.translit.de}</small>
                  <i>{status}</i>
                </a>
              );
            })}
          </div>
          {group === 'matra' && <small class="muted">Matras übst du am Träger क. Die Striche gelten nur für das Vokalzeichen.</small>}
        </section>

        <section class="card prog">
          <div class="row"><b>Gefestigt</b><span>{Math.round(st.consolidatedShare * 100)} %</span></div>
          <div class="bar thin"><i style={{ width: `${st.consolidatedShare * 100}%` }} /></div>
          <small class="muted">{st.started} von {st.total} Zeichen begonnen. Neue Zeichen pro Tag: {settings.newCharsPerDay} (Einstellungen).</small>
          <small class="muted">Strichdaten und -reihenfolge sind noch nicht fachlich geprüft.</small>
        </section>
      </div>
    </div>
  );
}
