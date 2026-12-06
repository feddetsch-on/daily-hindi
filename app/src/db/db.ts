import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { migrateSettings, type Settings } from '../lib/settings';
import type { Card } from '../srs/srs';
import type { LearningState } from './backup';
import type { ReviewLogEntry, UserVocab } from './types';

interface HindiDB extends DBSchema {
  cards: { key: string; value: Card; indexes: { byModule: string } };
  reviewLog: { key: string; value: ReviewLogEntry; indexes: { byTs: number } };
  userVocab: { key: string; value: UserVocab };
  kv: { key: string; value: unknown };
}

export const DB_NAME = 'daily-hindi';
let dbp: Promise<IDBPDatabase<HindiDB>> | null = null;

export function db(): Promise<IDBPDatabase<HindiDB>> {
  if (!dbp) {
    dbp = openDB<HindiDB>(DB_NAME, 1, {
      upgrade(d) {
        const cards = d.createObjectStore('cards', { keyPath: 'id' });
        cards.createIndex('byModule', 'module');
        const log = d.createObjectStore('reviewLog', { keyPath: 'id' });
        log.createIndex('byTs', 'ts');
        d.createObjectStore('userVocab', { keyPath: 'id' });
        d.createObjectStore('kv');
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

export async function allCards(): Promise<Card[]> {
  return (await db()).getAll('cards');
}

export async function putCards(cards: Card[]): Promise<void> {
  const tx = (await db()).transaction('cards', 'readwrite');
  await Promise.all([...cards.map((c) => tx.store.put(c)), tx.done]);
}

export async function deleteCards(ids: string[]): Promise<void> {
  const tx = (await db()).transaction('cards', 'readwrite');
  await Promise.all([...ids.map((id) => tx.store.delete(id)), tx.done]);
}

/** Karte speichern und Review-Log schreiben – in einer Transaktion. */
export async function recordReview(card: Card, entry: ReviewLogEntry): Promise<void> {
  const tx = (await db()).transaction(['cards', 'reviewLog'], 'readwrite');
  await Promise.all([tx.objectStore('cards').put(card), tx.objectStore('reviewLog').put(entry), tx.done]);
}

export async function reviewLogSince(ts: number): Promise<ReviewLogEntry[]> {
  return (await db()).getAllFromIndex('reviewLog', 'byTs', IDBKeyRange.lowerBound(ts));
}

export async function reviewCount(): Promise<number> {
  return (await db()).count('reviewLog');
}

export async function exportState(): Promise<LearningState> {
  const d = await db();
  return {
    settings: await loadSettings(),
    cards: await d.getAll('cards'),
    reviewLog: await d.getAll('reviewLog'),
    userVocab: await d.getAll('userVocab'),
  };
}

/** Ersetzt den kompletten Lernstand atomar. */
export async function writeState(state: LearningState): Promise<void> {
  const d = await db();
  const tx = d.transaction(['cards', 'reviewLog', 'userVocab', 'kv'], 'readwrite');
  const cards = tx.objectStore('cards');
  const log = tx.objectStore('reviewLog');
  const uv = tx.objectStore('userVocab');
  await Promise.all([cards.clear(), log.clear(), uv.clear()]);
  await Promise.all([
    ...state.cards.map((c) => cards.put(c)),
    ...state.reviewLog.map((l) => log.put(l)),
    ...state.userVocab.map((u) => uv.put(u)),
    tx.objectStore('kv').put(state.settings, 'settings'),
  ]);
  await tx.done;
}

export async function resetAll(): Promise<void> {
  const d = await db();
  const tx = d.transaction(['cards', 'reviewLog', 'userVocab', 'kv'], 'readwrite');
  await Promise.all([
    tx.objectStore('cards').clear(),
    tx.objectStore('reviewLog').clear(),
    tx.objectStore('userVocab').clear(),
    tx.objectStore('kv').clear(),
    tx.done,
  ]);
}
