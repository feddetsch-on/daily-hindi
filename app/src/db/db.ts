import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { migrateSettings, type Settings } from '../lib/settings';
import type { LessonRecord, Progress, ReviewLogEntry, UserVocab } from '../lesson/types';
import type { LearningState } from './backup';
import { legacyLogZ, migrateCards, migrateLog, type LegacyCard } from './legacy';

interface HindiDB extends DBSchema {
  /** Altes Modell (bis Etappe 2). Wird nur noch beim Überführen gelesen und bleibt als Rückfallkopie liegen. */
  cards: { key: string; value: LegacyCard; indexes: { byModule: string } };
  progress: { key: string; value: Progress; indexes: { byModule: string } };
  lessons: { key: string; value: LessonRecord };
  reviewLog: { key: string; value: ReviewLogEntry | Record<string, unknown>; indexes: { byTs: number } };
  userVocab: { key: string; value: UserVocab };
  kv: { key: string; value: unknown };
}

export const DB_NAME = 'daily-hindi';
export const DB_VERSION = 2;
/** Datenmodell-Stand in kv (meta:dataRev): 2 = Lektionsmodell */
export const DATA_REV = 2;
let dbp: Promise<IDBPDatabase<HindiDB>> | null = null;

export function db(): Promise<IDBPDatabase<HindiDB>> {
  if (!dbp) {
    dbp = openDB<HindiDB>(DB_NAME, DB_VERSION, {
      upgrade(d, oldVersion) {
        if (oldVersion < 1) {
          const cards = d.createObjectStore('cards', { keyPath: 'id' });
          cards.createIndex('byModule', 'module');
          const log = d.createObjectStore('reviewLog', { keyPath: 'id' });
          log.createIndex('byTs', 'ts');
          d.createObjectStore('userVocab', { keyPath: 'id' });
          d.createObjectStore('kv');
        }
        if (oldVersion < 2) {
          const p = d.createObjectStore('progress', { keyPath: 'id' });
          p.createIndex('byModule', 'module');
          d.createObjectStore('lessons', { keyPath: 'id' });
        }
      },
    });
  }
  return dbp;
}

/** Nur für Tests: Verbindung schließen und neu öffnen lassen. */
export async function _resetConnection(): Promise<void> {
  if (dbp) (await dbp).close();
  dbp = null;
}

/**
 * Einmalige Überführung des alten SM-2-Lernstands (Store `cards`) in das Lektionsmodell.
 * Idempotent (meta:dataRev). Die alten Karten bleiben unverändert als Rückfallkopie liegen,
 * Log-Einträge im alten Format werden umgeschrieben.
 */
export async function migrateLegacyIfNeeded(): Promise<{ migrated: boolean; progress: number }> {
  const d = await db();
  const rev = ((await d.get('kv', 'meta:dataRev')) as number | undefined) ?? 0;
  if (rev >= DATA_REV) return { migrated: false, progress: 0 };
  const tx = d.transaction(['cards', 'progress', 'reviewLog', 'kv'], 'readwrite');
  const legacy = await tx.objectStore('cards').getAll();
  const converted = migrateCards(legacy);
  const logStore = tx.objectStore('reviewLog');
  const logs = await logStore.getAll();
  const puts: Promise<unknown>[] = [];
  for (const l of converted) puts.push(tx.objectStore('progress').put(l));
  for (const l of logs) {
    const old = legacyLogZ.safeParse(l);
    if (old.success) puts.push(logStore.put(migrateLog(old.data)));
  }
  puts.push(tx.objectStore('kv').put(DATA_REV, 'meta:dataRev'));
  await Promise.all([...puts, tx.done]);
  return { migrated: legacy.length > 0, progress: converted.length };
}

export async function loadSettings(): Promise<Settings> {
  const raw = await (await db()).get('kv', 'settings');
  const { settings, changed } = migrateSettings(raw);
  if (changed) await saveSettings(settings);
  return settings;
}

export async function saveSettings(s: Settings): Promise<void> {
  await (await db()).put('kv', s, 'settings');
}

export async function getMeta<T>(key: string, fallback: T): Promise<T> {
  const v = await (await db()).get('kv', `meta:${key}`);
  return (v as T) ?? fallback;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await (await db()).put('kv', value, `meta:${key}`);
}

export async function allProgress(): Promise<Progress[]> {
  return (await db()).getAll('progress');
}

export async function putProgress(list: Progress[]): Promise<void> {
  const tx = (await db()).transaction('progress', 'readwrite');
  await Promise.all([...list.map((c) => tx.store.put(c)), tx.done]);
}

export async function deleteProgress(ids: string[]): Promise<void> {
  const tx = (await db()).transaction('progress', 'readwrite');
  await Promise.all([...ids.map((id) => tx.store.delete(id)), tx.done]);
}

export async function allUserVocab(): Promise<UserVocab[]> {
  return (await db()).getAll('userVocab');
}

/** Wort in „Meine Wörter“ (Store userVocab) plus geänderte Aufgaben in einer Transaktion */
export async function addUserVocab(u: UserVocab, progress: Progress[]): Promise<void> {
  const tx = (await db()).transaction(['userVocab', 'progress'], 'readwrite');
  await Promise.all([tx.objectStore('userVocab').put(u), ...progress.map((p) => tx.objectStore('progress').put(p)), tx.done]);
}

export async function deleteUserVocab(id: string): Promise<void> {
  await (await db()).delete('userVocab', id);
}

export async function putLessons(list: LessonRecord[]): Promise<void> {
  const tx = (await db()).transaction('lessons', 'readwrite');
  await Promise.all([...list.map((l) => tx.store.put(l)), tx.done]);
}

export async function allLessons(): Promise<LessonRecord[]> {
  return (await db()).getAll('lessons');
}

export async function putLesson(rec: LessonRecord): Promise<void> {
  await (await db()).put('lessons', rec);
}

/** Antwort speichern (Lernstand optional, wenn unverändert) und Log schreiben – in einer Transaktion. */
export async function recordAnswer(p: Progress | null, entry: ReviewLogEntry): Promise<void> {
  const tx = (await db()).transaction(['progress', 'reviewLog'], 'readwrite');
  const ops: Promise<unknown>[] = [tx.objectStore('reviewLog').put(entry), tx.done];
  if (p) ops.push(tx.objectStore('progress').put(p));
  await Promise.all(ops);
}

/** Test abschließen: geänderte Aufgaben, Lektionsstand und Log in einer Transaktion. */
export async function recordTest(progress: Progress[], lesson: LessonRecord, entries: ReviewLogEntry[]): Promise<void> {
  const tx = (await db()).transaction(['progress', 'lessons', 'reviewLog'], 'readwrite');
  await Promise.all([
    ...progress.map((p) => tx.objectStore('progress').put(p)),
    tx.objectStore('lessons').put(lesson),
    ...entries.map((e) => tx.objectStore('reviewLog').put(e)),
    tx.done,
  ]);
}

export async function reviewLogSince(ts: number): Promise<ReviewLogEntry[]> {
  const rows = await (await db()).getAllFromIndex('reviewLog', 'byTs', IDBKeyRange.lowerBound(ts));
  return rows.filter((r): r is ReviewLogEntry => 'correct' in r);
}

export async function reviewCount(): Promise<number> {
  return (await db()).count('reviewLog');
}

export async function exportState(): Promise<LearningState> {
  const d = await db();
  const log = await d.getAll('reviewLog');
  return {
    settings: await loadSettings(),
    progress: await d.getAll('progress'),
    lessons: await d.getAll('lessons'),
    reviewLog: log.filter((r): r is ReviewLogEntry => 'correct' in r),
    userVocab: await d.getAll('userVocab'),
  };
}

/** Ersetzt den kompletten Lernstand atomar. */
export async function writeState(state: LearningState): Promise<void> {
  const d = await db();
  const tx = d.transaction(['cards', 'progress', 'lessons', 'reviewLog', 'userVocab', 'kv'], 'readwrite');
  const progress = tx.objectStore('progress');
  const lessons = tx.objectStore('lessons');
  const log = tx.objectStore('reviewLog');
  const uv = tx.objectStore('userVocab');
  await Promise.all([progress.clear(), lessons.clear(), log.clear(), uv.clear(), tx.objectStore('cards').clear()]);
  await Promise.all([
    ...state.progress.map((c) => progress.put(c)),
    ...state.lessons.map((l) => lessons.put(l)),
    ...state.reviewLog.map((l) => log.put(l)),
    ...state.userVocab.map((u) => uv.put(u)),
    tx.objectStore('kv').put(state.settings, 'settings'),
    tx.objectStore('kv').put(DATA_REV, 'meta:dataRev'),
  ]);
  await tx.done;
}

export async function resetAll(): Promise<void> {
  const d = await db();
  const tx = d.transaction(['cards', 'progress', 'lessons', 'reviewLog', 'userVocab', 'kv'], 'readwrite');
  await Promise.all([
    tx.objectStore('cards').clear(),
    tx.objectStore('progress').clear(),
    tx.objectStore('lessons').clear(),
    tx.objectStore('reviewLog').clear(),
    tx.objectStore('userVocab').clear(),
    tx.objectStore('kv').clear(),
    tx.done,
  ]);
  // Neuer Stand ist bereits Lektionsmodell: nicht erneut aus (leeren) alten Karten überführen
  await (await db()).put('kv', DATA_REV, 'meta:dataRev');
}
