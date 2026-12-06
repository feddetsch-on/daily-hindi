import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { beforeEach, describe, expect, it } from 'vitest';
import { backupFileName, createBackup, mergeState, parseBackup, replaceState, summarize, type LearningState } from '../src/db/backup';
import * as store from '../src/db/db';
import { migrateCard, migrateCards, migrateLog, MIGRATE_SIT_DAYS, type LegacyCard } from '../src/db/legacy';
import { completeLesson, markKnown, newProgress } from '../src/lesson/engine';
import type { LessonRecord } from '../src/lesson/types';
import { DEFAULT_SETTINGS } from '../src/lib/settings';

const T0 = new Date(2026, 11, 5, 10).getTime();
const DAY = 86_400_000;

function sampleState(): LearningState {
  const a = { ...newProgress('vocab.0001', 'hi_deva2de', 'vocab', T0), status: 'sits' as const, reps: 2, lastAnswerAt: T0, updatedAt: T0 };
  const k = markKnown(undefined, 'vocab.0002', 'de2hi_latn', 'vocab', T0, false);
  const m = completeLesson([{ ...a, id: 'vocab:vocab.0003:hi_deva2de', itemId: 'vocab.0003' }], T0)[0];
  return {
    settings: { ...DEFAULT_SETTINGS, theme: 'dark', dailyGoalMin: 20, unlockAll: true },
    progress: [a, k, m],
    lessons: [{ id: 'vocab:A1:s1:p1', passedAt: T0, attempts: 2, lastScore: 83, bestScore: 92, lastTestAt: T0, updatedAt: T0 }],
    reviewLog: [
      { id: 'l1', cardId: a.id, itemId: a.itemId, module: 'vocab', facet: a.facet, ts: T0, durationMs: 2000, correct: true, mode: 'lesson', wasNew: true },
    ],
    userVocab: [],
  };
}

function legacyCard(p: Partial<LegacyCard>): LegacyCard {
  return {
    id: 'vocab:vocab.0001:hi_deva2de', itemId: 'vocab.0001', facet: 'hi_deva2de', module: 'vocab', state: 'review', ease: 2.5,
    intervalDays: 5, due: T0 + 5 * DAY, reps: 3, lapses: 0, step: 0, lastReviewedAt: T0 - DAY, createdAt: T0 - 5 * DAY, ...p,
  };
}

/** Sicherung im alten Format (schemaVersion 1) wie in Etappe 1/2 exportiert */
function v1Backup() {
  const cards = [
    legacyCard({}),
    legacyCard({ id: 'vocab:vocab.0002:hi_deva2de', itemId: 'vocab.0002', intervalDays: 1, state: 'learning' }),
    legacyCard({ id: 'vocab:vocab.0003:hi_deva2de', itemId: 'vocab.0003', state: 'new', reps: 0, lastReviewedAt: null, intervalDays: 0 }),
    legacyCard({ id: 'vocab:vocab.0004:hi_deva2de', itemId: 'vocab.0004', intervalDays: 14, reps: 0, knownMarkedAt: T0 - 2 * DAY, lastReviewedAt: null }),
  ];
  return {
    app: 'daily-hindi', schemaVersion: 1, exportedAt: new Date(T0).toISOString(), contentVersion: '2026-12-05.2',
    settings: { theme: 'dark', helpTranslit: 'after', helpTranslation: 'after', translitMode: 'de', drawAccuracy: 'medium', dailyGoalMin: 15, newPerDay: 6, newCharsPerDay: 2, settingsRev: 2 },
    cards,
    reviewLog: [
      { id: 'a', cardId: cards[0].id, itemId: 'vocab.0001', module: 'vocab', facet: 'hi_deva2de', grade: 0, ts: T0 - DAY, durationMs: 3000, prevState: 'new', prevIntervalDays: 0, newIntervalDays: 0, newDue: T0, wasNew: true },
      { id: 'b', cardId: cards[0].id, itemId: 'vocab.0001', module: 'vocab', facet: 'hi_deva2de', grade: 2, ts: T0 - 1000, durationMs: 2000, prevState: 'learning', prevIntervalDays: 0, newIntervalDays: 1, newDue: T0, wasNew: false },
    ],
    userVocab: [],
  };
}

describe('Export/Import (reine Funktionen)', () => {
  it('Dateiname daily-hindi-backup-YYYY-MM-DD.json', () => {
    expect(backupFileName(new Date(2026, 11, 5))).toBe('daily-hindi-backup-2026-12-05.json');
  });
  it('schemaVersion 2: Round-Trip über JSON inkl. Lektionen', () => {
    const b = createBackup(sampleState(), new Date(T0), '2026-12-05.2');
    expect(b.schemaVersion).toBe(2);
    const r = parseBackup(JSON.stringify(b));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.fromVersion).toBe(2);
      expect(replaceState(r.backup)).toEqual(sampleState());
      expect(summarize(r.backup)).toMatchObject({ progress: 3, sitting: 3, lessonsPassed: 1, reviews: 1 });
    }
  });
  it('alte Sicherung (Version 1) bleibt importierbar und wird überführt', () => {
    const r = parseBackup(JSON.stringify(v1Backup()));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.fromVersion).toBe(1);
    const b = r.backup;
    expect(b.schemaVersion).toBe(2);
    // 4 alte Karten: eine nie geübte entfällt
    expect(b.progress.map((p) => [p.itemId, p.status])).toEqual([
      ['vocab.0001', 'sits'],
      ['vocab.0002', 'open'],
      ['vocab.0004', 'sits'],
    ]);
    expect(b.progress[2].knownMarkedAt).toBe(T0 - 2 * DAY);
    expect(b.lessons).toEqual([]);
    expect(b.reviewLog.map((l) => [l.id, l.correct])).toEqual([['a', false], ['b', true]]);
    // Einstellungen: alte Felder fallen weg, unlockAll = aus
    expect(b.settings.unlockAll).toBe(false);
    expect('newPerDay' in b.settings).toBe(false);
    expect(b.settings.theme).toBe('dark');
    expect(b.settings.settingsRev).toBe(3);
  });
  it('Version 1 ohne settingsRev: Hilfe „An“ wird einmalig „Nach Antwort“', () => {
    const raw = v1Backup() as Record<string, any>;
    delete raw.settings.settingsRev;
    raw.settings.helpTranslit = 'on';
    const r = parseBackup(JSON.stringify(raw));
    expect(r.ok && r.backup.settings.helpTranslit).toBe('after');
  });
  it('lehnt ungültige Dateien ab', () => {
    expect(parseBackup('kein json').ok).toBe(false);
    expect(parseBackup('{"foo":1}').ok).toBe(false);
    const b = createBackup(sampleState(), new Date(T0));
    expect(parseBackup(JSON.stringify({ ...b, schemaVersion: 3 }))).toMatchObject({ ok: false, error: expect.stringMatching(/zu neu/) });
    expect(parseBackup(JSON.stringify({ ...b, schemaVersion: 0 })).ok).toBe(false);
    const broken = JSON.parse(JSON.stringify(b));
    broken.progress[0].status = 'kaputt';
    expect(parseBackup(JSON.stringify(broken)).ok).toBe(false);
    const broken1 = v1Backup();
    (broken1.cards[0] as any).state = 'kaputt';
    expect(parseBackup(JSON.stringify(broken1)).ok).toBe(false);
  });
  it('Zusammenführen: neuerer Stand gewinnt, Lektion „bestanden“ geht nie verloren, Log wird vereinigt, Einstellungen bleiben', () => {
    const cur = sampleState();
    const newer = { ...cur.progress[0], reps: 9, updatedAt: T0 + 1000 };
    const older = { ...cur.progress[0], reps: 1, updatedAt: T0 - 1000 };
    const extra = newProgress('vocab.0009', 'hi_deva2de', 'vocab', T0);
    const lessonOther: LessonRecord = { id: 'vocab:A1:s1:p1', passedAt: null, attempts: 5, lastScore: 50, bestScore: 60, lastTestAt: T0 + 10, updatedAt: T0 + 10 };
    const lessonNew: LessonRecord = { id: 'vocab:A1:s1:p2', passedAt: T0, attempts: 1, lastScore: 80, bestScore: 80, lastTestAt: T0, updatedAt: T0 };
    const mk = (progress: typeof cur.progress) =>
      createBackup({ ...cur, settings: DEFAULT_SETTINGS, progress, lessons: [lessonOther, lessonNew], reviewLog: [...cur.reviewLog, { ...cur.reviewLog[0], id: 'l2' }] }, new Date());
    const m1 = mergeState(cur, mk([newer, extra]));
    expect(m1.progress.find((c) => c.id === newer.id)?.reps).toBe(9);
    expect(m1.progress).toHaveLength(4);
    expect(m1.reviewLog.map((l) => l.id)).toEqual(['l1', 'l2']);
    expect(m1.settings.theme).toBe('dark');
    const l1 = m1.lessons.find((l) => l.id === 'vocab:A1:s1:p1')!;
    expect(l1.passedAt).toBe(T0); // nicht überschrieben durch „nicht bestanden“
    expect(l1.attempts).toBe(5);
    expect(l1.bestScore).toBe(92);
    expect(m1.lessons.find((l) => l.id === 'vocab:A1:s1:p2')).toBeTruthy();
    const m2 = mergeState(cur, mk([older]));
    expect(m2.progress.find((c) => c.id === older.id)?.reps).toBe(cur.progress[0].reps);
  });
});

describe('Überführung aus dem alten SM-2-Stand', () => {
  it(`Intervall ≥ ${MIGRATE_SIT_DAYS} Tage oder „kann ich schon“ → sitzt; kürzer → offen; nie geübt → entfällt`, () => {
    expect(migrateCard(legacyCard({ intervalDays: 3 }))!.status).toBe('sits');
    expect(migrateCard(legacyCard({ intervalDays: 2 }))!.status).toBe('open');
    expect(migrateCard(legacyCard({ state: 'learning', intervalDays: 10 }))!.status).toBe('open');
    expect(migrateCard(legacyCard({ state: 'relearning', intervalDays: 0 }))!.status).toBe('open');
    expect(migrateCard(legacyCard({ state: 'new', reps: 0, intervalDays: 0 }))).toBeNull();
    expect(migrateCard(legacyCard({ intervalDays: 0, state: 'review', knownMarkedAt: T0 }))!.status).toBe('sits');
  });
  it('übernimmt Zähler und Zeitstempel, setzt keine Tests als bestanden', () => {
    const p = migrateCard(legacyCard({ reps: 7, lapses: 2 }))!;
    expect(p).toMatchObject({ reps: 7, lapses: 2, lastAnswerAt: T0 - DAY, createdAt: T0 - 5 * DAY, recheckAt: null, dueAt: null, stage: 0 });
    expect(p.id).toBe('vocab:vocab.0001:hi_deva2de');
    expect(migrateCards([legacyCard({})])).toHaveLength(1);
  });
  it('Log: Nochmal = falsch, sonst richtig', () => {
    const l = (grade: 0 | 1 | 2 | 3) => migrateLog({ id: 'x', cardId: 'c', itemId: 'i', module: 'vocab', facet: 'f', grade, ts: T0, durationMs: 1, prevState: 'new', prevIntervalDays: 0, newIntervalDays: 0, newDue: T0, wasNew: false });
    expect([0, 1, 2, 3].map((g) => l(g as 0).correct)).toEqual([false, true, true, true]);
  });
});

describe('IndexedDB', () => {
  beforeEach(async () => {
    await store._resetConnection();
    await new Promise<void>((res, rej) => {
      const r = indexedDB.deleteDatabase(store.DB_NAME);
      r.onsuccess = () => res();
      r.onerror = () => rej(r.error);
    });
  });

  it('Round-Trip: Export → Reset → Import mit echtem Speicher (fake-indexeddb)', async () => {
    const s = sampleState();
    await store.writeState(s);
    const exported = createBackup(await store.exportState(), new Date());
    await store.resetAll();
    expect(await store.allProgress()).toHaveLength(0);
    expect((await store.loadSettings()).theme).toBe('system');
    const r = parseBackup(JSON.stringify(exported));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    await store.writeState(replaceState(r.backup));
    const after = await store.exportState();
    const by = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);
    expect(after.progress.sort(by)).toEqual(s.progress.sort(by));
    expect(after.lessons).toEqual(s.lessons);
    expect(after.settings).toEqual(s.settings);
    expect(after.reviewLog).toEqual(s.reviewLog);
  });
  it('ungültiger Import ändert nichts', async () => {
    await store.writeState(sampleState());
    const r = parseBackup('{"app":"daily-hindi","schemaVersion":2}');
    expect(r.ok).toBe(false);
    expect(await store.allProgress()).toHaveLength(3);
  });
  it('Antwort und Test werden transaktional gespeichert', async () => {
    const p = newProgress('vocab.0001', 'hi_deva2de', 'vocab', T0);
    const e = sampleState().reviewLog[0];
    await store.recordAnswer({ ...p, status: 'sits' }, e);
    await store.recordAnswer(null, { ...e, id: 'l2', correct: false });
    expect(await store.allProgress()).toHaveLength(1);
    expect(await store.reviewCount()).toBe(2);
    const rec: LessonRecord = { id: 'x', passedAt: T0, attempts: 1, lastScore: 90, bestScore: 90, lastTestAt: T0, updatedAt: T0 };
    await store.recordTest([{ ...p, status: 'mastered' }], rec, [{ ...e, id: 'l3', mode: 'test' }]);
    expect((await store.allProgress())[0].status).toBe('mastered');
    expect(await store.allLessons()).toEqual([rec]);
    expect(await store.reviewCount()).toBe(3);
  });

  it('Start mit bestehendem Etappe-2-Speicher (DB v1): Karten und Log werden einmalig überführt, alte Karten bleiben als Kopie', async () => {
    const old = await openDB(store.DB_NAME, 1, {
      upgrade(d) {
        d.createObjectStore('cards', { keyPath: 'id' }).createIndex('byModule', 'module');
        d.createObjectStore('reviewLog', { keyPath: 'id' }).createIndex('byTs', 'ts');
        d.createObjectStore('userVocab', { keyPath: 'id' });
        d.createObjectStore('kv');
      },
    });
    const b = v1Backup();
    for (const c of b.cards) await old.put('cards', c);
    for (const l of b.reviewLog) await old.put('reviewLog', l);
    await old.put('kv', { theme: 'dark', helpTranslit: 'off', helpTranslation: 'off', settingsRev: 2, newPerDay: 6 }, 'settings');
    old.close();

    const r1 = await store.migrateLegacyIfNeeded();
    expect(r1).toEqual({ migrated: true, progress: 3 });
    const prog = (await store.allProgress()).sort((a, b) => a.id.localeCompare(b.id));
    expect(prog.map((p) => p.status)).toEqual(['sits', 'open', 'sits']);
    const st = await store.exportState();
    expect(st.reviewLog.map((l) => l.correct)).toEqual([false, true]);
    expect(st.lessons).toEqual([]);
    // Einstellungen: bewusstes „Aus“ bleibt, Rev 3
    expect(st.settings).toMatchObject({ theme: 'dark', helpTranslit: 'off', unlockAll: false, settingsRev: 3 });
    // zweiter Start: nichts mehr zu tun, Stand bleibt (auch nach neuen Antworten)
    await store.putProgress([{ ...prog[1], status: 'sits' }]);
    expect(await store.migrateLegacyIfNeeded()).toEqual({ migrated: false, progress: 0 });
    expect((await store.allProgress()).find((p) => p.id === prog[1].id)!.status).toBe('sits');
    // Rückfallkopie
    const raw = await openDB(store.DB_NAME, store.DB_VERSION);
    expect(await raw.count('cards')).toBe(4);
    raw.close();
  });
  it('frische Installation: nichts zu überführen, Datenmodell-Stand wird gesetzt', async () => {
    expect(await store.migrateLegacyIfNeeded()).toEqual({ migrated: false, progress: 0 });
    expect(await store.getMeta('dataRev', 0)).toBe(store.DATA_REV);
    // nach Zurücksetzen wird nicht erneut aus alten Karten überführt
    await store.resetAll();
    expect(await store.migrateLegacyIfNeeded()).toEqual({ migrated: false, progress: 0 });
  });
});
