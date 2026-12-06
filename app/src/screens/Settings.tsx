import { useState } from 'preact/hooks';
import { backupFileName, createBackup, mergeState, parseBackup, replaceState, summarize, type Backup } from '../db/backup';
import * as store from '../db/db';
import { loadContent } from '../content/load';
import { ACCURACY, FACET_LABELS, VOCAB_FACETS, type Settings as S } from '../lib/settings';
import { NO_VOICE_HINT, speak, useTts } from '../lib/tts';
import { useApp } from '../state';
import { BottomNav, Hi, Seg } from '../ui/common';

declare const __APP_VERSION__: string;
declare const __BUILD_SHA__: string;

export async function exportNow(): Promise<void> {
  const state = await store.exportState();
  let contentVersion: string | undefined;
  try {
    contentVersion = (await loadContent()).manifest.contentVersion;
  } catch {
    /* offline ohne Inhalte – egal */
  }
  const now = new Date();
  const blob = new Blob([JSON.stringify(createBackup(state, now, contentVersion), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = backupFileName(now);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  await store.setMeta('lastExportAt', now.getTime());
  await store.setMeta('reviewsSinceExport', 0);
}

const HELP = [
  { value: 'on' as const, label: 'An' },
  { value: 'off' as const, label: 'Aus' },
  { value: 'after' as const, label: <>Nach<br />Antwort</> },
];
const ACC_KEYS: S['drawAccuracy'][] = ['low', 'medium', 'high'];

function Stepper({ value, min, max, step = 1, unit, onChange, label }: { value: number; min: number; max: number; step?: number; unit: string; onChange: (v: number) => void; label: string }) {
  return (
    <div class="step">
      <button type="button" aria-label={`${label} verringern`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}>−</button>
      <span><b>{value}</b> {unit}</span>
      <button type="button" aria-label={`${label} erhöhen`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}>+</button>
    </div>
  );
}

export function Settings() {
  const app = useApp();
  const { settings: s, updateSettings: set, content } = app;
  const tts = useTts();
  const [pending, setPending] = useState<Backup | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const accIdx = ACC_KEYS.indexOf(s.drawAccuracy);

  async function onFile(e: Event) {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const r = parseBackup(await file.text());
    if (!r.ok) {
      setMsg({ kind: 'bad', text: `Import abgelehnt: ${r.error} Dein Lernstand wurde nicht verändert.` });
      return;
    }
    setMsg(null);
    setPending(r.backup);
  }

  async function doImport(mode: 'replace' | 'merge') {
    if (!pending) return;
    const current = await store.exportState();
    const next = mode === 'replace' ? replaceState(pending) : mergeState(current, pending);
    await store.writeState(next);
    await app.reload();
    setPending(null);
    setMsg({ kind: 'ok', text: mode === 'replace' ? 'Lernstand ersetzt.' : 'Lernstand zusammengeführt.' });
  }

  async function doReset() {
    await store.resetAll();
    await app.reload();
    setConfirmReset(false);
    setMsg({ kind: 'ok', text: 'Lernstand gelöscht.' });
  }

  const sum = pending ? summarize(pending) : null;
  const facetCount = VOCAB_FACETS.filter((f) => s.vocabFacets[f]).length;

  return (
    <div class="screen">
      <header class="appbar"><h2 class="pad-l">Einstellungen</h2></header>
      <div class="scr-body set">
        <section class="grp">
          <h3>Darstellung</h3>
          <Seg label="Darstellung" value={s.theme} onChange={(v) => set({ theme: v })} options={[
            { value: 'system', label: 'System' }, { value: 'light', label: 'Hell' }, { value: 'dark', label: 'Dunkel' }]} />
        </section>

        <section class="grp">
          <h3>Hilfe-Anzeige</h3>
          <span class="set-label">Umschrift</span>
          <Seg cls="three" label="Umschrift anzeigen" value={s.helpTranslit} onChange={(v) => set({ helpTranslit: v })} options={HELP} />
          <span class="set-label">Übersetzung</span>
          <Seg cls="three" label="Übersetzung anzeigen" value={s.helpTranslation} onChange={(v) => set({ helpTranslation: v })} options={HELP} />
          <small class="muted">Standard ist „Nach Antwort“: Umschrift und Übersetzung bleiben verborgen, bis du geantwortet oder sie eingeblendet hast. In der Übung gilt das Umschalten nur für den aktuellen Text; der nächste startet wieder mit dieser Einstellung. Bei Vokabeln betrifft das vor allem die Umschrift (Hindi → Deutsch · Devanagari). Die Übersetzungseinstellung blendet dort nicht die Aufgabe selbst aus. Im Abschlusstest sind Umschrift und Übersetzung immer aus.</small>
        </section>

        <section class="grp">
          <h3>Umschrift</h3>
          <Seg cls="scheme" label="Umschrift-Modus" value={s.translitMode} onChange={(v) => set({ translitMode: v })} options={[
            { value: 'de', label: 'Deutschfreundlich' }, { value: 'iast', label: 'IAST' }, { value: 'off', label: 'Aus' }]} />
          <small class="muted">Deutschfreundlich z. B. „pani“ · IAST z. B. „pānī“ für <Hi>पानी</Hi>.</small>
        </section>

        <section class="grp">
          <h3>Zeichengenauigkeit</h3>
          <div class="slider">
            <input type="range" min={0} max={2} step={1} value={accIdx} aria-label="Zeichengenauigkeit" aria-valuetext={ACCURACY[s.drawAccuracy].label}
              onInput={(e) => set({ drawAccuracy: ACC_KEYS[Number((e.target as HTMLInputElement).value)] })} />
            <div class="ticks">{ACC_KEYS.map((k) => <span class={k === s.drawAccuracy ? 'on' : ''}>{ACCURACY[k].label}</span>)}</div>
          </div>
          <small class="muted">{ACCURACY[s.drawAccuracy].label}: Schwelle {ACCURACY[s.drawAccuracy].threshold} %. Gilt für das Buchstaben-Modul. Die Lösung siehst du immer.</small>
        </section>

        <section class="grp">
          <h3>Tagesziel &amp; Lektionen</h3>
          <Stepper label="Tagesziel" value={s.dailyGoalMin} min={5} max={30} step={5} unit="Min pro Tag" onChange={(v) => set({ dailyGoalMin: v })} />
          <label class={`opt check ${s.unlockAll ? 'on' : ''}`}>
            <input type="checkbox" checked={s.unlockAll} onChange={() => set({ unlockAll: !s.unlockAll })} />
            <span class="box" aria-hidden="true" />
            <span>Alle Stufen freischalten</span>
          </label>
          <small class="muted">Standard: Die nächste Lektion wird erst nach bestandenem Abschlusstest frei (die erste ist immer frei). Mit diesem Schalter sind alle Lektionen offen; die Tests bleiben trotzdem möglich.</small>
        </section>

        <section class="grp">
          <h3>Vokabel-Richtungen</h3>
          {VOCAB_FACETS.map((f) => (
            <label class={`opt check ${s.vocabFacets[f] ? 'on' : ''}`}>
              <input type="checkbox" checked={s.vocabFacets[f]} disabled={s.vocabFacets[f] && facetCount === 1}
                onChange={() => set({ vocabFacets: { ...s.vocabFacets, [f]: !s.vocabFacets[f] } })} />
              <span class="box" aria-hidden="true" />
              <span>{FACET_LABELS[f].short}</span>
            </label>
          ))}
          <small class="muted">Mindestens eine Richtung bleibt aktiv.</small>
        </section>

        <section class="grp">
          <h3>Sprachausgabe (Hindi)</h3>
          {!tts.supported ? (
            <small class="muted">Dieser Browser unterstützt keine Sprachausgabe.</small>
          ) : tts.voice ? (
            <small class="muted">Stimme: {tts.voice.name} ({tts.voice.lang}){tts.voice.localService ? ' · offline verfügbar' : ' · braucht Internet'}</small>
          ) : (
            <small class="muted">{tts.ready ? NO_VOICE_HINT : 'Suche Stimmen …'}</small>
          )}
          <button type="button" class="btn ghost" disabled={!tts.voice} onClick={() => speak('नमस्ते, आप कैसे हैं?', tts.voice, s.ttsRate)}>
            Probehören
          </button>
        </section>

        <section class="grp">
          <h3>Daten</h3>
          <small class="muted">Dein Lernstand liegt nur auf diesem Gerät. Sichere ihn ab und zu als Datei.</small>
          <div class="actions two">
            <button type="button" class="btn ghost" onClick={() => exportNow().then(() => setMsg({ kind: 'ok', text: 'Sicherung gespeichert.' }))}>Exportieren</button>
            <label class="btn ghost">
              Importieren
              <input type="file" accept="application/json,.json" class="hidden-input" onChange={onFile} />
            </label>
          </div>
          {msg && <div class={`feedback ${msg.kind}`} role="status">{msg.text}</div>}
          <a class="btn ghost" href="#/kann-ich-schon">Liste „kann ich schon“</a>
          {!confirmReset ? (
            <button type="button" class="link danger" onClick={() => setConfirmReset(true)}>Lernstand zurücksetzen …</button>
          ) : (
            <div class="confirm">
              <small>Wirklich alles löschen? Exportiere vorher, wenn du den Stand behalten willst.</small>
              <div class="actions two">
                <button type="button" class="btn ghost" onClick={() => setConfirmReset(false)}>Abbrechen</button>
                <button type="button" class="btn danger" onClick={doReset}>Löschen</button>
              </div>
            </div>
          )}
        </section>

        <section class="grp about">
          <h3>Über Daily Hindi</h3>
          <small class="muted">
            Version {__APP_VERSION__} ({__BUILD_SHA__}) · Inhalte {content?.manifest.contentVersion ?? '–'}
          </small>
          <small class="muted">
            Die Inhalte sind ein erster Entwurf und noch nicht von einem Menschen geprüft. Kein Konto, kein Tracking – alles bleibt lokal.
          </small>
          <small class="muted">
            Code: MIT · Inhalte: CC BY 4.0 · Schriften Noto Sans Devanagari und Inter: SIL OFL 1.1 (
            <a href={`${import.meta.env.BASE_URL}licenses/`}>Lizenzen</a>)
          </small>
        </section>
      </div>
      <BottomNav active="settings" />

      {pending && sum && (
        <div class="overlay" onClick={() => setPending(null)}>
          <div class="sheet" role="dialog" aria-label="Import-Vorschau" onClick={(e) => e.stopPropagation()}>
            <div class="grab" />
            <h3>Sicherung importieren?</h3>
            <small>Exportiert am {new Date(sum.exportedAt).toLocaleString('de-DE')}</small>
            <ul class="summary">
              <li>{sum.progress} Aufgaben im Lernstand, davon {sum.sitting} „sitzt“</li>
              <li>{sum.lessonsPassed} bestandene Lektionen</li>
              <li>{sum.reviews} Antworten im Verlauf</li>
              <li>{sum.userVocab} eigene Vokabeln</li>
            </ul>
            <small class="muted">Ersetzen: übernimmt alles aus der Datei. Zusammenführen: je Aufgabe gewinnt der neuere Stand; deine Einstellungen bleiben.</small>
            <button type="button" class="btn primary" onClick={() => doImport('merge')}>Zusammenführen</button>
            <button type="button" class="btn ghost" onClick={() => doImport('replace')}>Ersetzen</button>
            <button type="button" class="link" onClick={() => setPending(null)}>Abbrechen</button>
          </div>
        </div>
      )}
    </div>
  );
}
