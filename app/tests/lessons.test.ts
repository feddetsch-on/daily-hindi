import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readContentDir } from '../content-plugin';
import { validatePackage } from '../src/content/schema';
import { markKnown, newProgress, TEST_MAX } from '../src/lesson/engine';
import {
  buildLessons,
  currentLesson,
  CHAR_BLOCKS,
  lessonStatus,
  MAX_READ_PER_LESSON,
  MAX_VOCAB_PER_LESSON,
  moduleStatuses,
  splitCeil,
  splitEven,
} from '../src/lesson/lessons';
import { buildTest, freeQueue, lessonQueue, mulberry32, quotas, refreshQueue } from '../src/lesson/plan';
import type { LessonRecord, Progress } from '../src/lesson/types';
import { DEFAULT_SETTINGS } from '../src/lib/settings';

const pkg = validatePackage(readContentDir(resolve(__dirname, '../../daten'))).pkg!;
const T0 = new Date(2026, 11, 5, 10).getTime();
const s = DEFAULT_SETTINGS;
const L = buildLessons(pkg, s);
const rec = (id: string, passed: boolean): LessonRecord => ({ id, passedAt: passed ? T0 : null, attempts: 1, lastScore: 90, bestScore: 90, lastTestAt: T0, updatedAt: T0 });
const sit = (ids: string[]): Map<string, Progress> =>
  new Map(ids.map((id) => {
    const [m, item, facet] = id.split(':');
    return [id, markKnown(undefined, item, facet, m, T0, false)];
  }));

describe('Lektionsableitung aus den Daten', () => {
  it('splitEven: gleich große Teile, nie über dem Maximum', () => {
    expect(splitEven([...Array(102).keys()], 15).map((x) => x.length)).toEqual([15, 15, 15, 15, 14, 14, 14]);
    expect(splitEven([...Array(65).keys()], 8).map((x) => x.length)).toEqual([8, 8, 7, 7, 7, 7, 7, 7, 7]);
    expect(splitEven([...Array(108).keys()], 8).map((x) => x.length)).toEqual([8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 7, 7, 7, 7]);
    // alter Zuschnitt (nur für die Überführung): feste Teilgröße
    expect(splitCeil([...Array(108).keys()], 15).map((x) => x.length)).toEqual([14, 14, 14, 14, 14, 14, 14, 10]);
    expect(splitEven([...Array(21).keys()], 20).map((x) => x.length)).toEqual([11, 10]);
    expect(splitEven([], 5)).toEqual([]);
  });
  it('Vokabeln: alle lernbaren Wörter genau einmal, Eigennamen nie, Stufe = Schwierigkeit', () => {
    const items = L.vocab.flatMap((l) => l.items);
    const learnable = pkg.vocab.filter((v) => !v.tags.includes('eigenname'));
    expect(items.length).toBe(learnable.length);
    expect(new Set(items).size).toBe(items.length);
    for (const l of L.vocab) {
      expect(l.items.length).toBeLessThanOrEqual(MAX_VOCAB_PER_LESSON);
      for (const id of l.items) expect(pkg.vocab.find((v) => v.id === id)!.difficulty).toBe(l.stufe);
      expect(l.cardIds.length).toBe(l.items.length * 4);
    }
    // aufsteigend nach Stufe
    const stufen = L.vocab.map((l) => l.stufe);
    expect(stufen).toEqual([...stufen].sort());
    expect(L.vocab[0].title).toBe('A1 · Stufe 1 · Teil 1');
  });
  it('Vokabeln: abgeschaltete Richtungen fehlen in den Aufgaben, je 4 Wörter in allen Richtungen', () => {
    const l2 = buildLessons(pkg, { ...s, vocabFacets: { ...s.vocabFacets, de2hi_deva: false, hi_latn2de: false } });
    expect(l2.vocab[0].facets).toEqual(['hi_deva2de', 'de2hi_latn']);
    expect(l2.vocab[0].cardIds.length).toBe(l2.vocab[0].items.length * 2);
    const first = L.vocab[0];
    // erste 4 Aufgaben = 4 Wörter in der ersten Richtung
    expect(new Set(first.cardIds.slice(0, 4).map((c) => c.split(':')[2]))).toEqual(new Set(['hi_deva2de']));
    expect(new Set(first.cardIds.slice(0, 4).map((c) => c.split(':')[1])).size).toBe(4);
  });
  it('Lesen: alle Texte genau einmal, Stufe = Schwierigkeit, Teile ≤ 20', () => {
    const all = [...pkg.sentences, ...pkg.dialogues, ...pkg.stories].map((x) => x.id).sort();
    expect(L.read.flatMap((l) => l.items).sort()).toEqual(all);
    for (const l of L.read) {
      expect(l.items.length).toBeLessThanOrEqual(MAX_READ_PER_LESSON);
      expect(Object.keys(l.kinds!)).toHaveLength(l.items.length);
    }
    expect(L.read.map((l) => l.stufe)).toEqual([...L.read.map((l) => l.stufe)].sort());
  });
  it('Buchstaben: 7 Lektionen, Vereinigung = alle 54 Zeichen, keine Überschneidung, Reihenfolge Vokale → Konsonanten → Matras', () => {
    expect(L.char).toHaveLength(7);
    const items = L.char.flatMap((l) => l.items);
    expect(items).toHaveLength(54);
    expect(new Set(items).size).toBe(54);
    const all = pkg.characters.filter((c) => ['vowel', 'consonant', 'matra'].includes(c.type)).map((c) => c.id);
    expect([...items].sort()).toEqual([...all].sort());
    expect(L.char.map((l) => l.items.length)).toEqual(CHAR_BLOCKS.map((b) => b.to - b.from));
    expect(L.char[0].sub.startsWith('अ आ')).toBe(true);
    expect(L.char[2].items[0]).toBe('char.ka');
    expect(L.char[5].items[0]).toBe('char.matra.aa');
  });
});

describe('Freischaltung und Fortschritt', () => {
  it('erste Lektion frei, jede weitere erst nach bestandenem Test der vorigen', () => {
    const recs = new Map<string, LessonRecord>();
    const a = moduleStatuses(L.vocab, new Map(), recs, false, T0);
    expect(a.map((x) => x.unlocked).filter(Boolean)).toHaveLength(1);
    expect(a[0].phase).toBe('new');
    expect(a[1].phase).toBe('locked');
    recs.set(L.vocab[0].id, rec(L.vocab[0].id, true));
    const b = moduleStatuses(L.vocab, new Map(), recs, false, T0);
    expect(b[1].unlocked).toBe(true);
    expect(b[2].unlocked).toBe(false);
    expect(currentLesson(b)!.lesson.id).toBe(L.vocab[1].id);
  });
  it('„Alle Stufen freischalten“ öffnet alles', () => {
    expect(moduleStatuses(L.vocab, new Map(), new Map(), true, T0).every((x) => x.unlocked)).toBe(true);
  });
  it('Phasen: neu → läuft → Test bereit → bestanden', () => {
    const l = L.char[0];
    const none = lessonStatus(l, new Map(), new Map(), true, T0);
    expect(none).toMatchObject({ phase: 'new', sitting: 0, total: 6, fresh: 6 });
    const some = lessonStatus(l, sit(l.cardIds.slice(0, 3)), new Map(), true, T0);
    expect(some).toMatchObject({ phase: 'learning', sitting: 3 });
    const all = lessonStatus(l, sit(l.cardIds), new Map(), true, T0);
    expect(all).toMatchObject({ phase: 'test-ready', allSit: true });
    const passed = lessonStatus(l, sit(l.cardIds), new Map([[l.id, rec(l.id, true)]]), true, T0);
    expect(passed.phase).toBe('passed');
  });
  it('Lektion fertig durch „kann ich schon“: alles sitzt → Test freigegeben', () => {
    const l = L.vocab[0];
    expect(lessonStatus(l, sit(l.cardIds), new Map(), true, T0).phase).toBe('test-ready');
  });
});

describe('Aufgabenlisten', () => {
  it('Lektion: Kontrollen, dann offene, dann neue in Einführungsreihenfolge; was sitzt fehlt', () => {
    const l = L.char[0];
    const [c0, c1, c2] = l.cardIds;
    const map = sit([c0]);
    const check: Progress = { ...markKnown(undefined, 'char.i', 'write', 'char', T0, false), recheckAt: T0 + 1 };
    map.set(check.id, check);
    const open: Progress = { ...newProgress('char.aa', 'write', 'char', T0), status: 'open', lastAnswerAt: T0 };
    map.set(open.id, open);
    const q = lessonQueue(l, map, T0 + 1000).map((p) => p.id);
    expect(q[0]).toBe('char:char.i:write');
    expect(q[1]).toBe('char:char.aa:write');
    expect(q).not.toContain(c0);
    expect(q.slice(2)).toEqual(l.cardIds.filter((id) => !['char:char.i:write', 'char:char.aa:write', c0].includes(id)));
    expect(q).toContain(c1);
    expect(q).toContain(c2);
  });
  it('Auffrischen: nur Karten bestandener Lektionen, die fällig sind', () => {
    const l = L.char[0];
    const stat = (passed: boolean) => moduleStatuses(L.char, new Map(), new Map(passed ? [[l.id, rec(l.id, true)]] : []), false, T0);
    const due: Progress = { ...markKnown(undefined, 'char.a', 'write', 'char', T0, true), dueAt: T0 - 1000 };
    const later: Progress = { ...markKnown(undefined, 'char.aa', 'write', 'char', T0, true), dueAt: T0 + 3 * 86_400_000 };
    const map = new Map([[due.id, due], [later.id, later]]);
    expect(refreshQueue(stat(true), map, T0).map((p) => p.id)).toEqual([due.id]);
    expect(refreshQueue(stat(false), map, T0)).toEqual([]);
  });
  it('Freies Üben: Schwierigkeitsfilter bei Vokabeln/Lesen, nicht bei Buchstaben; nicht Sitzendes zuerst', () => {
    const sts = (m: 'vocab' | 'char') => moduleStatuses(L[m], new Map(), new Map(), true, T0);
    const r = mulberry32(1);
    const easy = { ...s, maxDifficulty: 1 };
    const q = freeQueue(sts('vocab'), new Map(), easy, { module: 'vocab' }, T0, r);
    expect(q.length).toBeGreaterThan(0);
    for (const p of q) expect(pkg.vocab.find((v) => v.id === p.itemId)!.difficulty).toBe(1);
    const all = freeQueue(sts('vocab'), new Map(), { ...s, maxDifficulty: 2 }, { module: 'vocab' }, T0, r);
    expect(all.length).toBeGreaterThan(q.length);
    const chars = freeQueue(sts('char'), new Map(), easy, { module: 'char' }, T0, r);
    expect(chars).toHaveLength(54);
    // nicht Sitzendes zuerst
    const first = L.char[0].cardIds[0];
    const withSit = freeQueue(sts('char'), sit([first]), easy, { module: 'char' }, T0, r);
    expect(withSit[withSit.length - 1].id).toBe(first);
    const only = freeQueue(sts('char'), new Map(), easy, { module: 'char', itemOk: (id) => id === 'char.ka' }, T0, r);
    expect(only.map((p) => p.itemId)).toEqual(['char.ka']);
  });
});

describe('Abschlusstest: Auswahl', () => {
  const r = () => mulberry32(42);
  it('Quoten: jede Gruppe mindestens 1, Summe = Gesamtzahl', () => {
    expect(quotas([10, 5], 12).reduce((a, b) => a + b, 0)).toBe(12);
    const q = quotas([28, 6, 1], 12);
    expect(q.reduce((a, b) => a + b, 0)).toBe(12);
    expect(Math.min(...q)).toBeGreaterThanOrEqual(1);
    expect(quotas([3, 2], 12)).toEqual([3, 2]);
  });
  it('Vokabeln (8 Wörter): 10 Aufgaben, alle Wörter, gemischte Richtungen, keine Aufgabe doppelt', () => {
    const l = L.vocab[0];
    expect(l.items.length).toBeLessThanOrEqual(8);
    const t = buildTest(l, r());
    expect(t).toHaveLength(10);
    expect(new Set(t.map((x) => x.itemId)).size).toBe(l.items.length);
    expect(new Set(t.map((x) => x.cardId)).size).toBe(10);
    expect(new Set(t.map((x) => x.facet)).size).toBeGreaterThan(1);
    for (const x of t) expect(l.cardIds).toContain(x.cardId);
  });
  it('kleine Lektion: alle Aufgaben (Buchstaben-Lektion mit 5 Zeichen = 5 Aufgaben)', () => {
    const l = L.char[5];
    expect(l.cardIds).toHaveLength(5);
    expect(buildTest(l, r())).toHaveLength(5);
    expect(new Set(buildTest(L.char[1], r()).map((x) => x.cardId)).size).toBe(5);
  });
  it('Lesen: nach Art geschichtet, je Text eine Frage', () => {
    const l = L.read.find((x) => Object.values(x.kinds!).includes('dialogue') && Object.values(x.kinds!).includes('sentence'))!;
    const qc = (id: string) => [...pkg.sentences, ...pkg.dialogues, ...pkg.stories].find((x) => x.id === id)!.questions.length;
    const t = buildTest(l, r(), qc);
    expect(t.length).toBe(Math.min(TEST_MAX, l.items.length));
    const kinds = new Set(t.map((x) => l.kinds![x.itemId]));
    expect(kinds.size).toBe(new Set(Object.values(l.kinds!)).size);
    for (const x of t) expect(x.qIndex).toBeLessThan(qc(x.itemId));
  });
  it('kleine Vokabel-Lektion auffüllen: mindestens 10 Aufgaben, wenn es genug Karten gibt', () => {
    const l = { ...L.vocab[0], items: L.vocab[0].items.slice(0, 6), cardIds: L.vocab[0].cardIds.filter((c) => L.vocab[0].items.slice(0, 6).includes(c.split(':')[1])) };
    const t = buildTest(l, r());
    expect(t.length).toBe(10);
    expect(new Set(t.map((x) => x.cardId)).size).toBe(10);
  });
});
