import { type Card, type Grade, GRADE_LABELS, intervalLabel, previewAll } from '../srs/srs';
import { shortDate } from '../lib/text';

/** Vier Bewertungsknöpfe mit Intervall-Vorschau und Vorschlag. */
export function RateBar({ card, suggested, busy, onRate, reason }: { card: Card; suggested: Grade; busy: boolean; onRate: (g: Grade) => void; reason?: string }) {
  const now = Date.now();
  const preview = previewAll(card, now);
  const sug = preview[suggested];
  const when = sug.state === 'review' ? `nächster Termin ${shortDate(sug.due)}` : `nochmal in ${intervalLabel(sug, now)}`;
  return (
    <>
      <p class="q-help">Wie gut ging es?</p>
      <div class="rate" role="group" aria-label="Bewertung">
        {([0, 1, 2, 3] as Grade[]).map((g) => (
          <button type="button" class={`r r${g}${g === suggested ? ' sug' : ''}`} disabled={busy} onClick={() => onRate(g)}>
            <b>{GRADE_LABELS[g]}</b>
            <small>{intervalLabel(preview[g], now)}</small>
          </button>
        ))}
      </div>
      <small class="muted center">
        Vorschlag: „{GRADE_LABELS[suggested]}“{reason ? ` (${reason})` : ''} – {when}{when.endsWith('.') ? '' : '.'}
      </small>
    </>
  );
}
