import type { ReviewLogEntry } from '../db/types';
import { type Card, type Grade, review } from './srs';

/** Bewertet eine Karte und baut den passenden Review-Log-Eintrag. */
export function reviewWithLog(card: Card, grade: Grade, shownAt: number, now = Date.now()): { updated: Card; entry: ReviewLogEntry } {
  const updated = review(card, grade, now, { rand: Math.random });
  const entry: ReviewLogEntry = {
    id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
    cardId: updated.id,
    itemId: updated.itemId,
    module: updated.module,
    facet: updated.facet,
    grade,
    ts: now,
    durationMs: Math.min(now - shownAt, 10 * 60_000),
    prevState: card.state,
    prevIntervalDays: card.intervalDays,
    newIntervalDays: updated.intervalDays,
    newDue: updated.due,
    wasNew: card.state === 'new',
  };
  return { updated, entry };
}
