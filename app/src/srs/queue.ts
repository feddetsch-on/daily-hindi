/**
 * Tageswarteschlange (Kap. 3.4): fällige Karten zuerst (überfälligste zuerst),
 * neue Karten im Rahmen des Tageslimits, Geschwisterkarten (gleiches Item,
 * andere Richtung) nicht direkt hintereinander (mind. 5 andere Karten dazwischen).
 */
import { type Card, endOfLearningDay } from './srs';

export const BURY_GAP = 5;
/** Lernkarten (Minuten-Schritte) dürfen bis zu 20 Min früher kommen, wenn sonst nichts ansteht. */
export const LEARN_AHEAD_MS = 20 * 60_000;

/** Karte ist heute fällig? Review-Karten: bis Tagesende, Lernkarten: bis jetzt (+ learnAhead). */
export function isDue(card: Card, now: number, learnAhead = 0): boolean {
  if (card.state === 'new') return false;
  if (card.state === 'learning' || card.state === 'relearning') return card.due <= now + learnAhead;
  return card.due < endOfLearningDay(now);
}

/** Alle heute noch anstehenden Wiederholungen (inkl. Lernkarten, die heute noch kommen). */
export function dueToday(cards: Card[], now: number): Card[] {
  const end = endOfLearningDay(now);
  return cards
    .filter((c) => c.state !== 'new' && c.due < end)
    .sort((a, b) => a.due - b.due);
}

export interface PickInput {
  /** alle bekannten Karten (nicht neu) */
  cards: Card[];
  /** Kandidaten für neue Karten, in Einführungsreihenfolge */
  newCards: Card[];
  /** wie viele neue Karten dürfen heute noch eingeführt werden */
  newBudget: number;
  /** zuletzt gezeigte Item-IDs (neueste zuletzt) */
  recentItemIds: string[];
  now: number;
}

/**
 * Wählt die nächste Karte. Reihenfolge:
 * 1. fällige Karten (überfälligste zuerst), nicht Geschwister der letzten 5
 * 2. neue Karten im Budget, nicht Geschwister der letzten 5
 * 3. Lernkarten mit learn-ahead
 * 4. Falls nur Geschwister übrig sind: trotzdem die älteste fällige Karte bzw.
 *    eine neue Karte, die nicht direkt auf ihre Geschwisterkarte folgt
 * Gibt null zurück, wenn für jetzt nichts mehr ansteht.
 */
export function pickNext(input: PickInput): { card: Card; isNew: boolean } | null {
  const { cards, newCards, newBudget, recentItemIds, now } = input;
  const blocked = new Set(recentItemIds.slice(-BURY_GAP));
  const due = cards.filter((c) => isDue(c, now)).sort((a, b) => a.due - b.due);
  const fresh = newBudget > 0 ? newCards : [];
  const ahead = cards
    .filter((c) => !isDue(c, now) && isDue(c, now, LEARN_AHEAD_MS))
    .sort((a, b) => a.due - b.due);

  const firstFree = (list: Card[]) => list.find((c) => !blocked.has(c.itemId));

  const d = firstFree(due);
  if (d) return { card: d, isNew: false };
  const n = firstFree(fresh);
  if (n) return { card: n, isNew: true };
  const a = firstFree(ahead);
  if (a) return { card: a, isNew: false };
  // Nur noch Geschwister übrig: lieber zeigen als nichts zu tun
  if (due[0]) return { card: due[0], isNew: false };
  const last = recentItemIds[recentItemIds.length - 1];
  const f = fresh.find((c) => c.itemId !== last);
  if (f) return { card: f, isNew: true };
  if (ahead[0]) return { card: ahead[0], isNew: false };
  return null;
}
