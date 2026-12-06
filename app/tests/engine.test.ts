import { describe, expect, it } from 'vitest';
import {
  applyAnswer,
  completeLesson,
  dropRetry,
  markKnown,
  newProgress,
  newSession,
  pickNext,
  PASS_RATIO,
  recheckDue,
  recordShown,
  refreshDue,
  REFRESH_DAYS,
  RETRY_MAX,
  scheduleRetry,
  scoreTest,
  type SessionState,
} from '../src/lesson/engine';
import { dayIndex, endOfLearningDay, inDays } from '../src/lesson/time';
import type { Mode, Progress } from '../src/lesson/types';

const T0 = new Date(2026, 11, 5, 10).getTime();
const DAY = 86_400_000;
const fresh = (id = 'vocab.0001', facet = 'hi_deva2de') => newProgress(id, facet, 'vocab', T0);
const ans = (p: Progress, ok: boolean, mode: Mode = 'lesson', now = T0, lessonPassed = false) => applyAnswer(p, ok, { mode, lessonPassed, now });

describe('Lerntag 04:00', () => {
  it('vor 04:00 gehört noch zum Vortag, endOfLearningDay = nächster 04:00', () => {
    const a = new Date(2026, 11, 6, 3, 30).getTime();
    const b = new Date(2026, 11, 6, 4, 30).getTime();
    expect(dayIndex(b) - dayIndex(a)).toBe(1);
    expect(endOfLearningDay(a)).toBe(new Date(2026, 11, 6, 4, 0).getTime());
    expect(endOfLearningDay(b)).toBe(new Date(2026, 11, 7, 4, 0).getTime());
    expect(inDays(T0, 7)).toBe(new Date(2026, 11, 12, 4, 0).getTime());
  });
});

describe('Lektion üben: Richtig / Falsch', () => {
  it('richtig → sitzt, keine Kontrolle nötig', () => {
    const p = ans(fresh(), true);
    expect(p.status).toBe('sits');
    expect(p.recheckAt).toBeNull();
    expect(p.reps).toBe(1);
  });
  it('falsch → offen, Kontrolle am nächsten Lerntag um 04:00', () => {
    const p = ans(fresh(), false);
    expect(p.status).toBe('open');
    expect(p.recheckAt).toBe(endOfLearningDay(T0));
    expect(p.lapses).toBe(1);
    expect(recheckDue(p, T0)).toBe(false);
    expect(recheckDue(p, endOfLearningDay(T0))).toBe(true);
  });
  it('falsch, später in der Sitzung richtig → sitzt, Kontrolle morgen bleibt', () => {
    const w = ans(fresh(), false);
    const r = ans(w, true, 'lesson', T0 + 5 * 60_000);
    expect(r.status).toBe('sits');
    expect(r.recheckAt).toBe(endOfLearningDay(T0));
  });
  it('Kontrolle am nächsten Tag: richtig → erledigt, falsch → wieder offen mit neuer Kontrolle', () => {
    const w = ans(ans(fresh(), false), true, 'lesson', T0 + 60_000);
    const next = endOfLearningDay(T0) + 3600_000;
    expect(ans(w, true, 'lesson', next).recheckAt).toBeNull();
    const bad = ans(w, false, 'lesson', next);
    expect(bad.status).toBe('open');
    expect(bad.recheckAt).toBe(endOfLearningDay(next));
  });
  it('Richtig kommt nicht wieder: keine Zeitangaben nötig, nur Status', () => {
    const p = ans(fresh(), true);
    expect(p.dueAt).toBeNull();
    expect(p.stage).toBe(0);
  });
});

describe('Freies Üben: nur positiv', () => {
  it('falsch ändert nichts (dasselbe Objekt)', () => {
    const p = fresh();
    expect(ans(p, false, 'free')).toBe(p);
    const open = ans(fresh(), false);
    expect(ans(open, false, 'free')).toBe(open);
  });
  it('richtig → sitzt; sitzt/gefestigt bleibt unverändert', () => {
    const s = ans(fresh(), true, 'free');
    expect(s.status).toBe('sits');
    expect(ans(s, true, 'free')).toBe(s);
    const m = completeLesson([s], T0)[0];
    expect(ans(m, true, 'free')).toBe(m);
    expect(ans(m, false, 'free')).toBe(m);
  });
  it('in bestandener Lektion: richtig → gleich gefestigt', () => {
    const p = ans(fresh(), true, 'free', T0, true);
    expect(p.status).toBe('mastered');
    expect(p.dueAt).toBe(inDays(T0, REFRESH_DAYS[0]));
  });
});

describe('Test, Gefestigt, Auffrischen', () => {
  it('completeLesson: nur „sitzt“ wird gefestigt, erste Auffrischung nach 1 Woche', () => {
    const a = ans(fresh('a'), true);
    const b = ans(fresh('b'), false);
    const out = completeLesson([a, b, fresh('c')], T0);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ itemId: 'a', status: 'mastered', stage: 0, dueAt: inDays(T0, 7) });
  });
  it('gefestigt mit offener Kontrolle: kurzer Abstand (Stufe -1) bis zur Kontrolle', () => {
    const w = ans(ans(fresh(), false), true, 'lesson', T0 + 1000);
    const m = completeLesson([w], T0 + 2000)[0];
    expect(m.stage).toBe(-1);
    expect(m.dueAt).toBe(endOfLearningDay(T0));
  });
  it('Test: falsche Aufgabe geht zurück in die Lektion (offen), richtige bleibt', () => {
    const s = ans(fresh(), true);
    expect(ans(s, true, 'test').status).toBe('sits');
    const bad = ans(s, false, 'test');
    expect(bad.status).toBe('open');
    expect(bad.recheckAt).toBe(endOfLearningDay(T0));
    const m = completeLesson([s], T0)[0];
    expect(ans(m, true, 'test').status).toBe('mastered');
    expect(ans(m, false, 'test').status).toBe('open');
  });
  it('scoreTest: bestanden ab 80 %', () => {
    expect(PASS_RATIO).toBe(0.8);
    const r = (n: number, of: number) => scoreTest([...Array(n).fill(true), ...Array(of - n).fill(false)]);
    expect(r(10, 12).passed).toBe(true); // 83 %
    expect(r(9, 12).passed).toBe(false); // 75 %
    expect(r(8, 10).passed).toBe(true); // genau 80 %
    expect(r(8, 10).percent).toBe(80);
    expect(r(4, 5).passed).toBe(true);
    expect(r(3, 5).passed).toBe(false);
    expect(scoreTest([]).passed).toBe(false);
  });
  it('Auffrischen: richtig → 1 Woche → 1 Monat → 3 Monate → 6 Monate (bleibt)', () => {
    let p = completeLesson([ans(fresh(), true)], T0)[0];
    let now = T0;
    const expected = [30, 90, 180, 180];
    for (const days of expected) {
      now = p.dueAt!;
      expect(refreshDue(p, now)).toBe(true);
      p = ans(p, true, 'refresh', now);
      expect(p.status).toBe('mastered');
      expect(p.dueAt).toBe(inDays(now, days));
    }
    expect(p.stage).toBe(3);
  });
  it('Auffrischen: falsch → kurze Abstände (morgen), danach wieder 1 Woche und weiter', () => {
    let p = completeLesson([ans(fresh(), true)], T0)[0];
    let now = p.dueAt!;
    p = ans(p, false, 'refresh', now);
    expect(p.status).toBe('mastered');
    expect(p.stage).toBe(-1);
    expect(p.dueAt).toBe(inDays(now, 1));
    expect(p.lapses).toBe(1);
    now = p.dueAt!;
    p = ans(p, true, 'refresh', now);
    expect(p.stage).toBe(0);
    expect(p.dueAt).toBe(inDays(now, 7));
    now = p.dueAt!;
    p = ans(p, true, 'refresh', now);
    expect(p.dueAt).toBe(inDays(now, 30));
  });
  it('Auffrischung ist ab dem Lerntag (04:00) fällig, nicht am Vortag', () => {
    const m = completeLesson([ans(fresh(), true)], T0)[0];
    expect(refreshDue(m, T0)).toBe(false);
    expect(refreshDue(m, m.dueAt! - 1000)).toBe(false);
    expect(refreshDue(m, m.dueAt!)).toBe(true);
    expect(refreshDue(m, m.dueAt! + 20 * 3600_000)).toBe(true);
  });
  it('„kann ich schon“: sitzt sofort; in bestandener Lektion gefestigt', () => {
    const k = markKnown(undefined, 'vocab.0002', 'de2hi_latn', 'vocab', T0, false);
    expect(k).toMatchObject({ status: 'sits', reps: 0, knownMarkedAt: T0 });
    expect(markKnown(undefined, 'vocab.0002', 'de2hi_latn', 'vocab', T0, true).status).toBe('mastered');
  });
});

describe('Wiederholung in der Sitzung nach 3–5 anderen Aufgaben', () => {
  const task = (id: string) => ({ id: `vocab:${id}:f`, itemId: id });
  const byId = (id: string) => (id.startsWith('vocab:') ? task(id.split(':')[1]) : undefined);
  const rand = (v: number) => () => v;

  function play(s: SessionState, id: string, ok: boolean, r = 0): SessionState {
    let n = recordShown(s, `vocab:${id}:f`, id);
    n = ok ? dropRetry(n, `vocab:${id}:f`) : scheduleRetry(n, `vocab:${id}:f`, rand(r));
    return n;
  }

  it('falsch → kommt nach genau 3 (kleinster Zufall) bzw. 5 (größter) anderen Aufgaben wieder', () => {
    for (const [r, gap] of [[0, 3], [0.99, 5]] as const) {
      const main = Array.from({ length: 12 }, (_, i) => task(`w${i}`));
      let s = newSession();
      s = play(s, 'w0', false, r);
      const order: string[] = [];
      for (let i = 0; i < 8; i++) {
        const p = pickNext(s, main, byId);
        if (!p) break;
        order.push(p.task.itemId);
        s = play(s, p.task.itemId, true);
      }
      // w0 war Aufgabe 1; danach `gap` andere, dann w0 wieder
      expect(order.indexOf('w0')).toBe(gap);
    }
  });
  it('mehrfach falsch: höchstens RETRY_MAX Wiederholungen, dann nicht mehr in dieser Sitzung', () => {
    const main = [task('a'), task('b')];
    let s = newSession();
    let shown = 0;
    for (let i = 0; i < 40; i++) {
      const p = pickNext(s, main, byId);
      if (!p) break;
      if (p.task.itemId === 'a') shown++;
      s = play(s, p.task.itemId, p.task.itemId === 'b', 0);
    }
    expect(shown).toBe(1 + RETRY_MAX);
    expect(pickNext(s, main, byId)).toBeNull();
  });
  it('Sitzung endet, wenn nichts mehr offen ist; Rest-Wiederholungen kommen auch ohne volle Lücke', () => {
    const main = [task('a'), task('b')];
    let s = newSession();
    s = play(s, 'a', false);
    const p1 = pickNext(s, main, byId)!;
    expect(p1.task.itemId).toBe('b');
    s = play(s, 'b', true);
    const p2 = pickNext(s, main, byId)!;
    expect(p2).toMatchObject({ retry: true, task: { itemId: 'a' } });
    s = play(s, 'a', true);
    expect(pickNext(s, main, byId)).toBeNull();
  });
  it('Geschwister-Aufgaben (gleiches Item) nicht direkt hintereinander, wenn es Alternativen gibt', () => {
    const mk = (item: string, f: string) => ({ id: `vocab:${item}:${f}`, itemId: item });
    const main = [mk('x', '1'), mk('x', '2'), mk('y', '1'), mk('z', '1')];
    let s = newSession();
    const p1 = pickNext(s, main, () => undefined)!;
    s = recordShown(s, p1.task.id, p1.task.itemId);
    const p2 = pickNext(s, main, () => undefined)!;
    expect(p2.task.itemId).toBe('y');
  });
});
