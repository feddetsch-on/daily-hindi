import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readContentDir } from '../content-plugin';
import { isLearnable } from '../src/content/load';
import { validatePackage } from '../src/content/schema';
import { adoptWord, markKnown, newProgress } from '../src/lesson/engine';
import {
  buildLessons,
  lessonStatus,
  MAX_VOCAB_PER_LESSON,
  MY_LESSON_ID,
  MY_TEST_MIN,
  myLesson,
  refreshCards,
  remapVocabRecords,
  vocabLessons,
} from '../src/lesson/lessons';
import type { LessonRecord, Progress } from '../src/lesson/types';
import { DEFAULT_SETTINGS } from '../src/lib/settings';

const pkg = validatePackage(readContentDir(resolve(__dirname, '../../daten'))).pkg!;
const s = DEFAULT_SETTINGS;
const T0 = new Date(2026, 11, 6, 10).getTime();
const L = buildLessons(pkg, s);
const learn = pkg.vocab.filter(isLearnable).map((v) => v.id);
const map = (list: Progress[]) => new Map(list.map((p) => [p.id, p]));

describe('Vokabel-Zuschnitt', () => {
  it('höchstens 8 Wörter (≤ 32 Aufgaben) je Lektion, alle Wörter genau einmal', () => {
    expect(MAX_VOCAB_PER_LESSON).toBe(8);
    for (const l of L.vocab) {
      expect(l.items.length).toBeLessThanOrEqual(8);
      expect(l.cardIds.length).toBeLessThanOrEqual(32);
      expect(l.id).toMatch(/^vocab:A\d:s\d+:t\d+$/);
    }
    expect(L.vocab.flatMap((l) => l.items).sort()).toEqual([...learn].sort());
  });
});

describe('Meine Wörter', () => {
  it('nur bekannte, lernbare Wörter, ohne Dubletten; gleiche Aufgaben-IDs wie die reguläre Lektion', () => {
    const name = pkg.vocab.find((v) => !isLearnable(v));
    const ids = [learn[3], learn[3], 'vocab.gibtsnicht', ...(name ? [name.id] : []), learn[20]];
    const m = myLesson(pkg, s, ids);
    expect(m.id).toBe(MY_LESSON_ID);
    expect(m.personal).toBe(true);
    expect(m.items).toEqual([learn[3], learn[20]]);
    const regular = L.vocab.find((l) => l.items.includes(learn[3]))!;
    for (const c of m.cardIds.filter((c) => c.includes(`:${learn[3]}:`))) expect(regular.cardIds).toContain(c);
  });
  it('übernommenes Wort: neue Aufgaben werden sofort „offen“, begonnene behalten ihren Stand', () => {
    const facets = ['hi_deva2de', 'hi_latn2de', 'de2hi_deva', 'de2hi_latn'];
    const sitting = markKnown(undefined, learn[0], 'hi_deva2de', 'vocab', T0, false);
    const fresh = newProgress(learn[0], 'hi_latn2de', 'vocab', T0);
    const out = adoptWord([sitting, fresh, undefined, undefined], learn[0], facets, 'vocab', T0 + 1);
    expect(out.map((p) => p.facet)).toEqual(['hi_latn2de', 'de2hi_deva', 'de2hi_latn']);
    expect(out.every((p) => p.status === 'open' && p.recheckAt === null)).toBe(true);
  });
  it('zählt auch in der regulären Lektion (ein Lernstand je Wort und Richtung)', () => {
    const m = myLesson(pkg, s, [learn[0]]);
    const prog = map(m.cardIds.map((id) => { const [, it, f] = id.split(':'); return markKnown(undefined, it, f, 'vocab', T0, false); }));
    const regular = L.vocab.find((l) => l.items.includes(learn[0]))!;
    expect(lessonStatus(regular, prog, new Map(), true, T0).sitting).toBe(4);
    expect(lessonStatus(m, prog, new Map(), true, T0).sitting).toBe(4);
  });
  it('immer frei; Abschlusstest erst ab 10 Wörtern, wenn alles sitzt', () => {
    const sitAll = (l: ReturnType<typeof myLesson>) => map(l.cardIds.map((id) => { const [, it, f] = id.split(':'); return markKnown(undefined, it, f, 'vocab', T0, false); }));
    const small = myLesson(pkg, s, learn.slice(0, MY_TEST_MIN - 1));
    const st1 = lessonStatus(small, sitAll(small), new Map(), true, T0);
    expect(st1.allSit && !st1.canTest && st1.phase !== 'test-ready').toBe(true);
    const big = myLesson(pkg, s, learn.slice(0, MY_TEST_MIN));
    const st2 = lessonStatus(big, sitAll(big), new Map(), true, T0);
    expect(st2.canTest && st2.phase === 'test-ready').toBe(true);
    const empty = lessonStatus(myLesson(pkg, s, []), new Map(), new Map(), true, T0);
    expect(empty.total).toBe(0);
    expect(empty.canTest).toBe(false);
  });
  it('Auffrischen: Aufgaben, die in zwei bestandenen Lektionen stehen, kommen nur einmal', () => {
    const m = myLesson(pkg, s, [learn[0]]);
    const regular = L.vocab.find((l) => l.items.includes(learn[0]))!;
    const due = map(m.cardIds.map((id) => { const [, it, f] = id.split(':'); return { ...newProgress(it, f, 'vocab', T0), status: 'mastered' as const, dueAt: T0 - 1000 }; }));
    const recs = new Map<string, LessonRecord>([[m.id, { id: m.id, passedAt: T0 - 1, attempts: 1, lastScore: 100, bestScore: 100, lastTestAt: T0, updatedAt: T0 }], [regular.id, { id: regular.id, passedAt: T0 - 1, attempts: 1, lastScore: 100, bestScore: 100, lastTestAt: T0, updatedAt: T0 }]]);
    const sts = [lessonStatus(regular, due, recs, true, T0), lessonStatus(m, due, recs, true, T0)];
    expect(refreshCards(sts, due, T0)).toHaveLength(4);
  });
});

describe('Überführung bestandener Lektionen (alter Zuschnitt 15 Wörter → 8 Wörter)', () => {
  const old = vocabLessons(pkg, s, 15, 'p');
  const recs = (ids: string[]) => new Map(ids.map((id): [string, LessonRecord] => [id, { id, passedAt: T0 - 5, attempts: 2, lastScore: 90, bestScore: 90, lastTestAt: T0, updatedAt: T0 }]));
  it('neue Lektionen, deren Wörter alle in bestandenen alten liegen, gelten als bestanden', () => {
    const r = recs([old[0].id, old[1].id]);
    const add = remapVocabRecords(pkg, s, r, T0);
    const passedWords = new Set([...old[0].items, ...old[1].items]);
    const expected = L.vocab.filter((l) => l.items.every((i) => passedWords.has(i))).map((l) => l.id);
    expect(add.map((x) => x.id)).toEqual(expected);
    expect(expected.length).toBeGreaterThanOrEqual(3);
    expect(add.every((x) => x.passedAt === T0 - 5 && x.attempts === 0)).toBe(true);
  });
  it('idempotent und ohne bestandene alte Lektionen leer', () => {
    const r = recs([old[0].id]);
    const add = remapVocabRecords(pkg, s, r, T0);
    for (const a of add) r.set(a.id, a);
    expect(remapVocabRecords(pkg, s, r, T0)).toEqual([]);
    expect(remapVocabRecords(pkg, s, new Map(), T0)).toEqual([]);
  });
});
