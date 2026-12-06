/**
 * Sitzungsablauf für Lektion, Test, Auffrischung und freies Üben (gemeinsam für alle Module).
 * Alle Entscheidungen über den Lernstand liegen in lesson/engine.ts; hier nur der Ablauf.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  applyAnswer,
  completeLesson,
  dropRetry,
  newSession,
  pickNext,
  recordShown,
  scheduleRetry,
  scoreTest,
  type SessionState,
  type TestScore,
} from '../lesson/engine';
import type { Lesson } from '../lesson/lessons';
import { buildTest, cardOrNew, freeQueue, lessonQueue, mulberry32, refreshQueue, splitCardId, type FreeFilter, type TestTask } from '../lesson/plan';
import type { LessonRecord, Mode, ModuleId, Progress, ReviewLogEntry } from '../lesson/types';
import { useApp } from '../state';

/** Aufgaben je freier Runde */
export const FREE_ROUND = 20;

export interface Task {
  p: Progress;
  isNew: boolean;
  retry: boolean;
  qIndex?: number;
  shownAt: number;
  /** Nummer in der Sitzung (1-basiert) */
  n: number;
}

export interface TestOutcome extends TestScore {
  lesson: Lesson;
  record: LessonRecord;
  wrong: string[];
  /** Test war schon vorher bestanden */
  wasPassed: boolean;
}

export interface SessionConfig {
  module: ModuleId;
  mode: Mode;
  lesson?: Lesson | null;
  /** Nur diese Item-ID (einmalige Aufgabe, freies Üben) */
  forcedItem?: string | null;
  itemOk?: (itemId: string) => boolean;
  facets?: string[] | null;
  /** Lesen: Anzahl Fragen je Text (für den Test) */
  qCount?: (itemId: string) => number;
}

export interface SessionApi {
  ready: boolean;
  mode: Mode;
  cur: Task | null;
  done: boolean;
  counts: { answered: number; correct: number; wrong: number; fresh: number };
  /** Test: Gesamtzahl der Aufgaben */
  testTotal: number;
  outcome: TestOutcome | null;
  answer: (correct: boolean) => Promise<void>;
  /** neue freie Runde */
  again: () => void;
}

function entryFor(p: Progress, correct: boolean, mode: Mode, shownAt: number, now: number): ReviewLogEntry {
  return {
    id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
    cardId: p.id,
    itemId: p.itemId,
    module: p.module,
    facet: p.facet,
    ts: now,
    durationMs: Math.min(now - shownAt, 10 * 60_000),
    correct,
    mode,
    wasNew: p.status === 'new',
  };
}

export function useSession(cfg: SessionConfig): SessionApi {
  const app = useApp();
  const { content } = app;
  const { module, mode } = cfg;
  const ready = !!content && (mode !== 'lesson' && mode !== 'test' || !!cfg.lesson);
  const progRef = useRef(new Map(app.progress));
  const sref = useRef<SessionState>(newSession());
  const rand = useRef(mulberry32((Date.now() ^ 0x9e3779b9) >>> 0));
  const testRef = useRef<TestTask[]>([]);
  const resultsRef = useRef<{ task: Task; correct: boolean; updated: Progress; entry: ReviewLogEntry }[]>([]);
  const freeRef = useRef<Progress[]>([]);
  const [cur, setCur] = useState<Task | null>(null);
  const [done, setDone] = useState(false);
  const [outcome, setOutcome] = useState<TestOutcome | null>(null);
  const [counts, setCounts] = useState({ answered: 0, correct: 0, wrong: 0, fresh: 0 });
  const [, setRound] = useState(0);
  const busy = useRef(false);
  const answeredRef = useRef(0);
  const started = useRef(false);

  const lessonOfCard = useMemo(() => {
    const m = new Map<string, Lesson>();
    for (const l of app.lessons[module]) for (const id of l.cardIds) m.set(id, l);
    return m;
  }, [app.lessons, module]);

  const passedOf = (cardId: string): boolean => {
    const l = lessonOfCard.get(cardId);
    return !!l && !!app.records.get(l.id)?.passedAt;
  };

  function byId(id: string): Progress | undefined {
    return progRef.current.get(id) ?? freeRef.current.find((p) => p.id === id) ?? cardOrNew(id, progRef.current, Date.now());
  }

  function mainQueue(now: number): Progress[] {
    if (mode === 'lesson' && cfg.lesson) return lessonQueue(cfg.lesson, progRef.current, now);
    if (mode === 'refresh') return refreshQueue(module === 'vocab' && app.mine ? [...app.statuses[module], app.mine] : app.statuses[module], progRef.current, now);
    return freeRef.current.map((p) => progRef.current.get(p.id) ?? p);
  }

  function start() {
    const now = Date.now();
    sref.current = newSession();
    answeredRef.current = 0;
    resultsRef.current = [];
    setCounts({ answered: 0, correct: 0, wrong: 0, fresh: 0 });
    setDone(false);
    setOutcome(null);
    if (mode === 'free') {
      const filter: FreeFilter = { module, itemOk: cfg.forcedItem ? (id) => id === cfg.forcedItem : cfg.itemOk, facets: cfg.facets, noDifficulty: !!cfg.forcedItem };
      let list = freeQueue(app.statuses[module], progRef.current, app.settings, filter, now, rand.current);
      if (cfg.forcedItem) list = list.slice(0, 1);
      freeRef.current = list;
    }
    if (mode === 'test' && cfg.lesson) {
      testRef.current = buildTest(cfg.lesson, rand.current, cfg.qCount);
    }
    next();
  }

  function present(p: Progress, retry: boolean, qIndex?: number) {
    const n = answeredRef.current + 1;
    setCur({ p, isNew: p.status === 'new', retry, qIndex, shownAt: Date.now(), n });
  }

  function next() {
    const now = Date.now();
    if (mode === 'test') {
      const t = testRef.current[answeredRef.current];
      if (!t) return void finishTest();
      present(cardOrNew(t.cardId, progRef.current, now), false, t.qIndex);
      return;
    }
    const limit = cfg.forcedItem ? 1 : mode === 'free' ? FREE_ROUND : Infinity;
    if (answeredRef.current >= limit) {
      setCur(null);
      setDone(true);
      return;
    }
    const pick = pickNext(sref.current, mainQueue(now), byId);
    if (!pick) {
      setCur(null);
      setDone(true);
      return;
    }
    present(pick.task, pick.retry);
  }

  useEffect(() => {
    if (ready && !started.current) {
      started.current = true;
      start();
    }
  }, [ready]);

  async function finishTest() {
    const lesson = cfg.lesson!;
    const now = Date.now();
    const results = resultsRef.current;
    const score = scoreTest(results.map((r) => r.correct));
    const prev = app.records.get(lesson.id);
    const record: LessonRecord = {
      id: lesson.id,
      passedAt: prev?.passedAt ?? (score.passed ? now : null),
      attempts: (prev?.attempts ?? 0) + 1,
      lastScore: score.percent,
      bestScore: Math.max(prev?.bestScore ?? 0, score.percent),
      lastTestAt: now,
      updatedAt: now,
    };
    let changed = results.map((r) => r.updated);
    if (score.passed) {
      const after = new Map(progRef.current);
      for (const c of changed) after.set(c.id, c);
      const sits = completeLesson(
        lesson.cardIds.map((id) => after.get(id)).filter((p): p is Progress => !!p),
        now,
      );
      const byIdMap = new Map(changed.map((c) => [c.id, c]));
      for (const s of sits) byIdMap.set(s.id, s);
      changed = [...byIdMap.values()];
    }
    await app.saveTest(changed, record, results.map((r) => r.entry));
    for (const c of changed) progRef.current.set(c.id, c);
    setCur(null);
    setOutcome({ ...score, lesson, record, wrong: results.filter((r) => !r.correct).map((r) => r.task.p.id), wasPassed: !!prev?.passedAt });
    setDone(true);
  }

  async function answer(correct: boolean) {
    const task = cur;
    if (!task || busy.current) return;
    busy.current = true;
    const now = Date.now();
    const updated = applyAnswer(task.p, correct, { mode, lessonPassed: passedOf(task.p.id), now });
    const entry = entryFor(task.p, correct, mode, task.shownAt, now);
    answeredRef.current += 1;
    setCounts((c) => ({
      answered: c.answered + 1,
      correct: c.correct + (correct ? 1 : 0),
      wrong: c.wrong + (correct ? 0 : 1),
      fresh: c.fresh + (task.isNew ? 1 : 0),
    }));
    if (mode === 'test') {
      resultsRef.current.push({ task, correct, updated, entry });
      busy.current = false;
      next();
      return;
    }
    await app.saveAnswer(updated !== task.p ? updated : null, entry);
    progRef.current.set(updated.id, updated);
    let s = recordShown(sref.current, task.p.id, task.p.itemId);
    s = correct ? dropRetry(s, task.p.id) : scheduleRetry(s, task.p.id, rand.current);
    sref.current = s;
    busy.current = false;
    next();
  }

  function again() {
    started.current = true;
    busy.current = false;
    setRound((n) => n + 1);
    start();
  }

  return { ready, mode, cur, done, counts, testTotal: testRef.current.length, outcome, answer, again };
}

export { splitCardId };
