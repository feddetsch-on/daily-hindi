/** Aufgabenlisten für Lektion, Auffrischung, freies Üben und den Abschlusstest. */
import { type Settings, withinFilter } from '../lib/settings';
import { isSitting, newProgress, recheckDue, TEST_MAX } from './engine';
import type { Lesson, LessonStatus } from './lessons';
import { refreshCards } from './lessons';
import type { Progress } from './types';

export function splitCardId(id: string): { module: string; itemId: string; facet: string } {
  const [module, itemId, facet] = id.split(':');
  return { module, itemId, facet };
}

/** Gespeicherten Stand oder einen neuen (virtuellen) Eintrag liefern */
export function cardOrNew(id: string, progress: Map<string, Progress>, now: number): Progress {
  const p = progress.get(id);
  if (p) return p;
  const { module, itemId, facet } = splitCardId(id);
  return newProgress(itemId, facet, module, now);
}

/**
 * Lektion üben: zuerst Kontrollen von „gestern falsch“, dann offene (zuletzt falsche), dann neue Aufgaben
 * in Einführungsreihenfolge. Was sitzt, kommt nicht wieder.
 */
export function lessonQueue(lesson: Lesson, progress: Map<string, Progress>, now: number): Progress[] {
  const checks: Progress[] = [];
  const open: Progress[] = [];
  const fresh: Progress[] = [];
  for (const id of lesson.cardIds) {
    const p = progress.get(id);
    if (!p || p.status === 'new') fresh.push(cardOrNew(id, progress, now));
    else if (recheckDue(p, now)) checks.push(p);
    else if (p.status === 'open') open.push(p);
  }
  checks.sort((a, b) => (a.recheckAt ?? 0) - (b.recheckAt ?? 0));
  open.sort((a, b) => (a.lastAnswerAt ?? 0) - (b.lastAnswerAt ?? 0));
  return [...checks, ...open, ...fresh];
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(list: T[], rand: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export interface FreeFilter {
  /** nur Lektionen dieses Moduls (immer gesetzt) */
  module: string;
  /** Lesen: Art, Buchstaben: Typ-Gruppe über Lektions-IDs */
  itemOk?: (itemId: string) => boolean;
  facets?: string[] | null;
  /** Schwierigkeitsfilter ignorieren (einzelnes Item gezielt geöffnet) */
  noDifficulty?: boolean;
}

/**
 * Freies Üben: alle Karten des Moduls im Schwierigkeitsfilter (Vokabeln/Lesen); noch nicht sitzende zuerst.
 * Der Filter betrifft nur das freie Üben, nicht die Lektionen.
 */
export function freeQueue(
  statuses: LessonStatus[],
  progress: Map<string, Progress>,
  s: Settings,
  f: FreeFilter,
  now: number,
  rand: () => number,
): Progress[] {
  const loose: Progress[] = [];
  const done: Progress[] = [];
  for (const st of statuses) {
    if (f.module !== 'char' && !f.noDifficulty && !withinFilter({ level: st.lesson.level as 'A1' | 'A2' | 'B1', difficulty: st.lesson.stufe }, s)) continue;
    for (const id of st.lesson.cardIds) {
      const { itemId, facet } = splitCardId(id);
      if (f.itemOk && !f.itemOk(itemId)) continue;
      if (f.facets && !f.facets.includes(facet)) continue;
      const p = cardOrNew(id, progress, now);
      (isSitting(p) ? done : loose).push(p);
    }
  }
  return [...shuffle(loose, rand), ...shuffle(done, rand)];
}

export function refreshQueue(statuses: LessonStatus[], progress: Map<string, Progress>, now: number): Progress[] {
  return refreshCards(statuses, progress, now);
}

// ---------------------------------------------------------------------------
// Abschlusstest
// ---------------------------------------------------------------------------

export interface TestTask {
  cardId: string;
  itemId: string;
  facet: string;
  /** Lesen: Index der einen Verständnisfrage */
  qIndex?: number;
}

/** Anteile je Gruppe (größter Rest), jede vorhandene Gruppe mindestens 1 */
export function quotas(sizes: number[], total: number): number[] {
  const sum = sizes.reduce((a, b) => a + b, 0);
  if (sum <= total) return [...sizes];
  const q = sizes.map((n) => Math.max(1, Math.floor((n * total) / sum)));
  let used = q.reduce((a, b) => a + b, 0);
  const rem = sizes.map((n, i) => ({ i, r: (n * total) / sum - Math.floor((n * total) / sum) })).sort((a, b) => b.r - a.r);
  for (let k = 0; used < total; k = (k + 1) % rem.length) {
    const i = rem[k].i;
    if (q[i] < sizes[i]) {
      q[i]++;
      used++;
    } else if (q.every((v, j) => v >= sizes[j])) break;
  }
  // zu viele (durch Mindestanteil 1): vom größten Anteil abziehen
  while (used > total) {
    const i = q.indexOf(Math.max(...q));
    if (q[i] <= 1) break;
    q[i]--;
    used--;
  }
  return q;
}

/**
 * 10–15 gemischte Aufgaben der Lektion (alle, wenn es weniger sind):
 * verschiedene Items (nicht dasselbe Wort in mehreren Richtungen), je Item eine zufällige Aufgabe,
 * bei Lesen nach Art geschichtet und je Text eine zufällige Frage. Reihenfolge gemischt.
 */
export function buildTest(lesson: Lesson, rand: () => number, qCount?: (itemId: string) => number, max = TEST_MAX): TestTask[] {
  const byItem = new Map<string, string[]>();
  for (const id of lesson.cardIds) {
    const { itemId } = splitCardId(id);
    byItem.set(itemId, [...(byItem.get(itemId) ?? []), id]);
  }
  const groups = new Map<string, string[]>();
  for (const itemId of byItem.keys()) {
    const g = lesson.kinds?.[itemId] ?? '_';
    groups.set(g, [...(groups.get(g) ?? []), itemId]);
  }
  const keys = [...groups.keys()];
  const q = quotas(keys.map((k) => groups.get(k)!.length), max);
  const picked: string[] = [];
  keys.forEach((k, gi) => picked.push(...shuffle(groups.get(k)!, rand).slice(0, q[gi])));
  const tasks = picked.map((itemId): TestTask => {
    const cards = byItem.get(itemId)!;
    const cid = cards[Math.floor(rand() * cards.length)];
    const { facet } = splitCardId(cid);
    const n = qCount?.(itemId) ?? 0;
    return { cardId: cid, itemId, facet, qIndex: n > 0 ? Math.floor(rand() * n) : undefined };
  });
  // zu wenige verschiedene Items (z. B. kleine Lektion): mit weiteren Aufgaben auffüllen, bis 10 erreicht sind
  const want = Math.min(10, lesson.cardIds.length, max);
  if (tasks.length < want) {
    const have = new Set(tasks.map((t) => t.cardId));
    for (const cid of shuffle(lesson.cardIds.filter((c) => !have.has(c)), rand)) {
      if (tasks.length >= want) break;
      const { itemId, facet } = splitCardId(cid);
      const n = qCount?.(itemId) ?? 0;
      tasks.push({ cardId: cid, itemId, facet, qIndex: n > 0 ? Math.floor(rand() * n) : undefined });
    }
  }
  return shuffle(tasks, rand);
}
