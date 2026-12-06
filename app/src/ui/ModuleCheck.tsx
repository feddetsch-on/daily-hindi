import { asrCtor, useMicPermission, useOnline } from '../lib/asr';
import { NO_VOICE_NOTE, NO_VOICE_STEPS, useTts } from '../lib/tts';

/** Technik-Check oben in Hören/Sprechen: Hindi-Stimme, Spracherkennung, Internet, Mikrofon. */
export function ModuleCheck({ module }: { module: 'listen' | 'speak' }) {
  const tts = useTts();
  const online = useOnline();
  const mic = useMicPermission();
  const asr = !!asrCtor();
  const voiceLine = !tts.supported
    ? 'Keine Sprachausgabe in diesem Browser.'
    : !tts.ready
      ? 'Suche Hindi-Stimme …'
      : tts.voice
        ? `Hindi-Stimme: ${tts.voice.name}${tts.voice.localService ? ' (offline verfügbar)' : ' (braucht Internet)'}`
        : 'Keine Hindi-Stimme gefunden.';
  const voiceOk = !!tts.voice;
  if (module === 'listen')
    return (
      <section class={`card check ${voiceOk ? 'ok' : 'bad'}`} aria-label="Technik-Check">
        <small class="lbl">Technik-Check</small>
        <span>{voiceLine}</span>
        {tts.supported && tts.ready && !voiceOk && (
          <>
            <ol class="steps">{NO_VOICE_STEPS.map((s) => <li>{s}</li>)}</ol>
            <small class="muted">{NO_VOICE_NOTE} Ohne Stimme kannst du die Texte in den Aufgaben lesen statt hören.</small>
          </>
        )}
        <small class="muted">Die Sprachausgabe ist eine Computerstimme – sie klingt je nach Gerät nicht ganz natürlich.</small>
      </section>
    );
  const asrOk = asr && online && mic !== 'denied';
  return (
    <section class={`card check ${asrOk ? 'ok' : 'bad'}`} aria-label="Technik-Check">
      <small class="lbl">Technik-Check</small>
      <span>
        {!asr ? 'Keine Spracherkennung in diesem Browser – du bewertest dich selbst.' : !online ? 'Offline: Spracherkennung ist aus (braucht in der Regel Internet) – du bewertest dich selbst.' : mic === 'denied' ? 'Mikrofon ist für diese Seite gesperrt – in Chrome über das Symbol links neben der Adresse erlauben.' : 'Spracherkennung (Hindi) verfügbar.'}
      </span>
      <small class="muted">{voiceLine} Zum Anhören der Lösung.</small>
      <small class="muted">Die Erkennung von Chrome schickt die Aufnahme in der Regel an Google. Daily Hindi speichert keine Aufnahmen.</small>
    </section>
  );
}
