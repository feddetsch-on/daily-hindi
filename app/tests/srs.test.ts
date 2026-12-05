import { describe, expect, it } from 'vitest';
import {
  applyFuzz,
  dayIndex,
  dayStartTs,
  endOfLearningDay,
  intervalLabel,
  isConsolidated,
  isSafe,
  knownCard,
  newCard,
  review,
  SRS_CONFIG,
  type Card,
  type Grade,
} from '../src/srs/srs';

const MIN = 60_000;
// Samstag, 5.12.2026, 10:00 lokale Zeit
const T0 = new Date(2026, 11, 5, 10, 0, 0).getTime();
const at = (days: number, hour = 10) => new Date(2026, 11, 5 + days, hour, 0, 0).getTime();

function graduate(): Card {
  // neu → Gut (10 Min) → Gut (1 Tag)
  let c = newCard('vocab.0001', 'hi_deva2de', 'vocab', T0);
  c = review(c, 2, T0);
  c = review(c, 2, T0 + 10 * MIN);
  return c;
}

describe('Tagesgrenze 04:00', () => {
  it('03:59 gehört noch zum Vortag, 04:00 zum neuen Tag', () => {
    const a = new Date(2026, 11, 6, 3, 59).getTime();
    const b = new Date(2026, 11, 6, 4, 0).getTime();
    expect(dayIndex(a)).toBe(dayIndex(T0));
    expect(dayIndex(b)).toBe(dayIndex(T0) + 1);
  });
  it('dayStartTs liefert 04:00 lokale Zeit', () => {
    const d = new Date(dayStartTs(dayIndex(T0)));
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 11, 5, 4]);
    expect(endOfLearningDay(T0)).toBe(new Date(2026, 11, 6, 4, 0).getTime());
  });
});

describe('Lernschritte (neu)', () => {
  it('Nochmal → Schritt 0, 1 Min', () => {
    const c = review(newCard('x', 'f', 'vocab', T0), 0, T0);
    expect(c.state).toBe('learning');
    expect(c.step).toBe(0);
    expect(c.due).toBe(T0 + 1 * MIN);
  });
  it('Gut → 10 Min, dann 1 Tag', () => {
    let c = review(newCard('x', 'f', 'vocab', T0), 2, T0);
    expect(c.state).toBe('learning');
    expect(c.due).toBe(T0 + 10 * MIN);
    c = review(c, 2, T0 + 10 * MIN);
    expect(c.state).toBe('review');
    expect(c.intervalDays).toBe(1);
    expect(c.due).toBe(dayStartTs(dayIndex(T0) + 1));
  });
  it('Schwer wiederholt den Schritt', () => {
    let c = review(newCard('x', 'f', 'vocab', T0), 2, T0); // Schritt 1 (10 Min)
    c = review(c, 1, T0 + 10 * MIN);
    expect(c.state).toBe('learning');
    expect(c.step).toBe(1);
    expect(c.due).toBe(T0 + 20 * MIN);
  });
  it('Leicht → direkt 3 Tage', () => {
    const c = review(newCard('x', 'f', 'vocab', T0), 3, T0);
    expect(c.state).toBe('review');
    expect(c.intervalDays).toBe(3);
  });
  it('Ease bleibt in Lernschritten unverändert', () => {
    const c = review(review(newCard('x', 'f', 'vocab', T0), 0, T0), 1, T0 + MIN);
    expect(c.ease).toBe(2.5);
  });
});

describe('Review-Intervalle (feste Zeit-Logik, Kap. 3.3)', () => {
  it('nur „Gut“, ease 2,5, ohne Fuzz: 1 → 3 → 8 → 20 → 50 → 125 → 313', () => {
    let c = graduate();
    const seq = [c.intervalDays];
    for (let i = 0; i < 6; i++) {
      c = review(c, 2, c.due); // pünktlich
      seq.push(c.intervalDays);
    }
    expect(seq).toEqual([1, 3, 8, 20, 50, 125, 313]);
    expect(c.ease).toBe(2.5);
  });
  it('Max. Intervall 365 Tage', () => {
    let c: Card = { ...graduate(), intervalDays: 300 };
    c = review(c, 3, c.due);
    expect(c.intervalDays).toBe(SRS_CONFIG.maxIntervalDays);
  });
  it('Schwer: ×1,2, mind. +1 Tag, ease −0,15', () => {
    const base: Card = { ...graduate(), intervalDays: 10 };
    const c = review(base, 1, base.due);
    expect(c.intervalDays).toBe(12);
    expect(c.ease).toBeCloseTo(2.35);
    const small = review({ ...graduate(), intervalDays: 1 }, 1, at(1));
    expect(small.intervalDays).toBe(2);
  });
  it('Leicht: ease +0,15 und Bonus ×1,3', () => {
    const base: Card = { ...graduate(), intervalDays: 10 };
    const c = review(base, 3, base.due);
    expect(c.ease).toBeCloseTo(2.65);
    expect(c.intervalDays).toBe(Math.round(10 * 2.65 * 1.3)); // 34
  });
  it('Verspätung: Gut base+d/2, Leicht base+d', () => {
    const base: Card = { ...graduate(), intervalDays: 10, due: dayStartTs(dayIndex(T0)) };
    const late = at(4); // 4 Tage zu spät
    expect(review(base, 2, late).intervalDays).toBe(Math.round((10 + 2) * 2.5)); // 30
    expect(review(base, 3, late).intervalDays).toBe(Math.round((10 + 4) * 2.65 * 1.3)); // 48
  });
  it('Ease-Grenzen 1,3 … 3,0', () => {
    let c: Card = { ...graduate(), ease: 1.35 };
    c = review(c, 0, c.due);
    expect(c.ease).toBe(1.3);
    let d: Card = { ...graduate(), ease: 2.95 };
    d = review(d, 3, d.due);
    expect(d.ease).toBe(3.0);
  });
});

describe('Lapse (Nochmal im Review)', () => {
  it('lapses++, ease −0,2, relearning 10 Min, danach max(1, round(alt×0,3))', () => {
    const base: Card = { ...graduate(), intervalDays: 20 };
    const now = base.due;
    let c = review(base, 0, now);
    expect(c.state).toBe('relearning');
    expect(c.lapses).toBe(1);
    expect(c.ease).toBeCloseTo(2.3);
    expect(c.due).toBe(now + 10 * MIN);
    expect(c.intervalDays).toBe(6);
    c = review(c, 2, now + 10 * MIN);
    expect(c.state).toBe('review');
    expect(c.intervalDays).toBe(6);
    expect(c.due).toBe(dayStartTs(dayIndex(now) + 6));
  });
  it('kleines Intervall → mindestens 1 Tag', () => {
    const c = review(graduate(), 0, at(1));
    expect(c.intervalDays).toBe(1);
  });
  it('8 Lapses → Problemfall (leech)', () => {
    const base: Card = { ...graduate(), lapses: 7 };
    expect(review(base, 0, base.due).leech).toBe(true);
    expect(review({ ...graduate(), lapses: 6 }, 0, at(1)).leech).toBeFalsy();
  });
});

describe('Fuzz', () => {
  it('kein Fuzz unter 7 Tagen', () => {
    expect(applyFuzz(6, 0)).toBe(6);
    expect(applyFuzz(6, 0.99)).toBe(6);
  });
  it('±5 % ab 7 Tagen', () => {
    expect(applyFuzz(100, 0)).toBe(95);
    expect(applyFuzz(100, 0.5)).toBe(100);
    expect(applyFuzz(100, 0.9999)).toBe(105);
    for (let i = 0; i < 50; i++) {
      const v = applyFuzz(40, Math.random());
      expect(v).toBeGreaterThanOrEqual(38);
      expect(v).toBeLessThanOrEqual(42);
    }
  });
  it('Fuzz wird nur mit rand angewendet und respektiert das Maximum', () => {
    const base: Card = { ...graduate(), intervalDays: 300 };
    expect(review(base, 2, base.due, { rand: () => 0.9999 }).intervalDays).toBeLessThanOrEqual(365);
  });
});

describe('„kann ich schon“, sicher, gefestigt, Labels', () => {
  it('knownCard: Review mit Anfangsintervall 14 Tage', () => {
    const c = knownCard('vocab.0001', 'de2hi_latn', 'vocab', T0);
    expect(c.state).toBe('review');
    expect(c.intervalDays).toBe(14);
    expect(c.due).toBe(dayStartTs(dayIndex(T0) + 14));
    expect(c.knownMarkedAt).toBe(T0);
  });
  it('sicher ab 7 Tagen, gefestigt ab 21 Tagen ohne Lapse in den letzten 3', () => {
    const c: Card = { ...graduate(), intervalDays: 7 };
    expect(isSafe(c)).toBe(true);
    expect(isConsolidated(c)).toBe(false);
    const g: Card = { ...graduate(), intervalDays: 21, lastGrades: [2, 2, 2] };
    expect(isConsolidated(g)).toBe(true);
    expect(isConsolidated({ ...g, lastGrades: [0, 2, 2] })).toBe(false);
  });
  it('lastGrades merkt sich die letzten 3 Bewertungen', () => {
    let c = graduate();
    for (const g of [1, 2, 3, 2] as Grade[]) c = review(c, g, c.due);
    expect(c.lastGrades).toEqual([2, 3, 2]);
  });
  it('intervalLabel', () => {
    const n = newCard('x', 'f', 'vocab', T0);
    expect(intervalLabel(review(n, 0, T0), T0)).toBe('< 1 Min');
    expect(intervalLabel(review(n, 2, T0), T0)).toBe('10 Min');
    expect(intervalLabel(review(n, 3, T0), T0)).toBe('3 Tage');
    expect(intervalLabel({ ...n, state: 'review', intervalDays: 1 }, T0)).toBe('1 Tag');
    expect(intervalLabel({ ...n, state: 'review', intervalDays: 60 }, T0)).toBe('2 Monate');
  });
});
