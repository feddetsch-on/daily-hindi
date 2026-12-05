import { describe, expect, it } from 'vitest';
import { BURY_GAP, dueToday, isDue, pickNext } from '../src/srs/queue';
import { type Card, dayIndex, dayStartTs, newCard, review } from '../src/srs/srs';

const T0 = new Date(2026, 11, 5, 10, 0).getTime();
const MIN = 60_000;

function reviewCard(item: string, facet: string, dueOffsetDays: number): Card {
  return {
    ...newCard(item, facet, 'vocab', T0),
    state: 'review',
    intervalDays: 3,
    due: dayStartTs(dayIndex(T0) + dueOffsetDays),
  };
}

describe('Fälligkeit', () => {
  it('Review-Karten sind bis Tagesende (04:00) fällig, Lernkarten erst zur Minute', () => {
    const today = reviewCard('a', 'f1', 0);
    const tomorrow = reviewCard('b', 'f1', 1);
    expect(isDue(today, T0)).toBe(true);
    expect(isDue(tomorrow, T0)).toBe(false);
    const learning = review(newCard('c', 'f1', 'vocab', T0), 2, T0); // +10 Min
    expect(isDue(learning, T0 + 5 * MIN)).toBe(false);
    expect(isDue(learning, T0 + 10 * MIN)).toBe(true);
    expect(dueToday([today, tomorrow, learning], T0).map((c) => c.itemId)).toEqual(['a', 'c']);
  });
  it('neue Karten zählen nicht als fällig', () => {
    expect(isDue(newCard('n', 'f', 'vocab', T0), T0)).toBe(false);
  });
});

describe('pickNext', () => {
  it('überfälligste Karte zuerst', () => {
    const a = reviewCard('a', 'f', 0);
    const b = reviewCard('b', 'f', -3);
    const r = pickNext({ cards: [a, b], newCards: [], newBudget: 0, recentItemIds: [], now: T0 });
    expect(r?.card.itemId).toBe('b');
  });
  it('fällige Karten vor neuen; neue nur im Budget', () => {
    const due = reviewCard('a', 'f', 0);
    const fresh = newCard('n', 'f', 'vocab', T0);
    expect(pickNext({ cards: [due], newCards: [fresh], newBudget: 1, recentItemIds: [], now: T0 })?.card.itemId).toBe('a');
    expect(pickNext({ cards: [], newCards: [fresh], newBudget: 0, recentItemIds: [], now: T0 })).toBeNull();
    const r = pickNext({ cards: [], newCards: [fresh], newBudget: 1, recentItemIds: [], now: T0 });
    expect(r?.isNew).toBe(true);
  });
  it(`Burying: Geschwisterkarten nicht innerhalb von ${BURY_GAP} Karten`, () => {
    const sib = reviewCard('w1', 'de2hi_latn', -2);
    const other = reviewCard('w2', 'hi_deva2de', 0);
    const r = pickNext({ cards: [sib, other], newCards: [], newBudget: 0, recentItemIds: ['w1'], now: T0 });
    expect(r?.card.itemId).toBe('w2');
    // nach 5 anderen Karten ist das Geschwister wieder erlaubt
    const r2 = pickNext({
      cards: [sib, other],
      newCards: [],
      newBudget: 0,
      recentItemIds: ['w1', 'x1', 'x2', 'x3', 'x4', 'x5'],
      now: T0,
    });
    expect(r2?.card.itemId).toBe('w1');
  });
  it('simulierte Sitzung: zwischen zwei Karten desselben Worts liegen mind. 5 andere, solange möglich', () => {
    const words = ['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7'];
    const facets = ['f1', 'f2'];
    let cards = words.flatMap((w) => facets.map((f) => reviewCard(w, f, 0)));
    const order: string[] = [];
    let now = T0;
    for (;;) {
      const p = pickNext({ cards, newCards: [], newBudget: 0, recentItemIds: order, now });
      if (!p) break;
      order.push(p.card.itemId);
      const next = review(p.card, 2, now);
      cards = cards.map((c) => (c.id === next.id ? next : c));
      now += MIN;
    }
    expect(order).toHaveLength(14);
    // Abstandsverletzungen höchstens ganz am Ende, wenn nur noch Geschwister übrig sind
    const violations: number[] = [];
    for (let i = 0; i < order.length; i++)
      for (let j = i + 1; j < Math.min(order.length, i + BURY_GAP + 1); j++) if (order[j] === order[i]) violations.push(j);
    expect(violations.every((j) => j >= order.length - 2)).toBe(true);
    expect(violations.length).toBeLessThanOrEqual(1);
  });
  it('wenn nur Geschwister übrig sind, wird trotzdem die fällige Karte gezeigt', () => {
    const sib = reviewCard('w1', 'f2', 0);
    const r = pickNext({ cards: [sib], newCards: [], newBudget: 0, recentItemIds: ['w1'], now: T0 });
    expect(r?.card.itemId).toBe('w1');
  });
  it('Lernkarten kommen mit learn-ahead, wenn sonst nichts ansteht', () => {
    const l = review(newCard('a', 'f', 'vocab', T0), 2, T0); // fällig in 10 Min
    expect(pickNext({ cards: [l], newCards: [], newBudget: 0, recentItemIds: [], now: T0 })?.card.itemId).toBe('a');
    const later = { ...l, due: T0 + 60 * MIN };
    expect(pickNext({ cards: [later], newCards: [], newBudget: 0, recentItemIds: [], now: T0 })).toBeNull();
  });
});
