/**
 * Lektions-Logik (reine Funktionen, ohne Zeitangaben-Raster):
 *  - Richtig/Falsch je Aufgabe, Zustandsmaschine Progress.status
 *  - Wiederholung in der Sitzung nach 3–5 anderen Aufgaben, Kontrolle am nächsten Lerntag
 *  - Abschlusstest (≥ 80 %), Auffrischplan 1 Woche / 1 Monat / 3 Monate / 6 Monate
 */
import { endOfLearningDay, inDays } from './time';
import type { Mode, Progress } from './types';

/** Abstände der Auffrischung in Tagen: Stufe 0 → nach 1 Woche, 1 → 1 Monat, 2 → 3 Monate, 3 → 6 Monate (bleibt) */
export const REFRESH_DAYS = [7, 30, 90, 180] as const;
export const PASS_RATIO = 0.8;
export const TEST_MAX = 12;
/** Anzahl anderer Aufgaben, bevor eine falsch beantwortete in der Sitzung wiederkommt */
export const RETRY_GAP: [number, number] = [3, 5];
/** Wie oft eine falsche Aufgabe in einer Sitzung höchstens wiederkommt */
export const RETRY_MAX = 3;
/** gleiche Items nicht direkt hintereinander (Geschwister-Richtungen) */
export const BURY_GAP = 5;

export const isSitting = (p: Progress | undefined | null): boolean => !!p && (p.status === 'sits' || p.status === 'mastered');

export function newProgress(itemId: string, facet: string, module: string, now: number): Progress {
  return {
    id: `${module}:${itemId}:${facet}`,
    itemId,
    facet,
    module,
    status: 'new',
    recheckAt: null,
    stage: 0,
    dueAt: null,
    reps: 0,
    lapses: 0,
    lastAnswerAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

export interface AnswerCtx {
  mode: Mode;
  /** Die Lektion der Aufgabe wurde schon bestanden */
  lessonPassed: boolean;
  now: number;
}

function toMastered(p: Progress, now: number): Progress {
  // offene Kontrolle bleibt erhalten: kurzer Abstand (nächster Lerntag), danach wieder 1 Woche
  const pending = p.recheckAt !== null && p.recheckAt > now;
  return {
    ...p,
    status: 'mastered',
    recheckAt: null,
    stage: pending ? -1 : 0,
    dueAt: pending ? p.recheckAt : inDays(now, REFRESH_DAYS[0]),
  };
}

/**
 * Zustandsübergang nach einer Antwort. Gibt dasselbe Objekt zurück, wenn sich am Lernstand nichts ändert
 * (z. B. falsch im freien Üben).
 */
export function applyAnswer(p: Progress, correct: boolean, ctx: AnswerCtx): Progress {
  const { mode, now } = ctx;
  if (mode === 'test') return testAnswer(p, correct, now);
  const base = { ...p, reps: p.reps + 1, lastAnswerAt: now, updatedAt: now };
  const checkDone = p.recheckAt !== null && p.recheckAt <= now ? null : p.recheckAt;

  if (mode === 'free') {
    if (!correct) return p; // keine Strafe im freien Üben
    if (p.status === 'new' || p.status === 'open') {
      const sits: Progress = { ...base, status: 'sits', recheckAt: checkDone };
      return ctx.lessonPassed ? toMastered(sits, now) : sits;
    }
    return p; // nur positiv: „sitzt“/„gefestigt“ bleibt unverändert
  }

  if (p.status === 'mastered') {
    // Auffrischung
    if (correct) {
      const stage = p.stage < 0 ? 0 : Math.min(p.stage + 1, REFRESH_DAYS.length - 1);
      return { ...base, stage, dueAt: inDays(now, REFRESH_DAYS[stage]) };
    }
    return { ...base, stage: -1, dueAt: inDays(now, 1), lapses: p.lapses + 1 };
  }

  // Lektion üben
  if (correct) {
    const sits: Progress = { ...base, status: 'sits', recheckAt: checkDone };
    return ctx.lessonPassed ? toMastered(sits, now) : sits;
  }
  return { ...base, status: 'open', recheckAt: inDays(now, 1), lapses: p.lapses + 1 };
}

function testAnswer(p: Progress, correct: boolean, now: number): Progress {
  const base = { ...p, reps: p.reps + 1, lastAnswerAt: now, updatedAt: now };
  if (correct) return p.status === 'mastered' ? base : { ...base, recheckAt: p.status === 'sits' ? null : p.recheckAt };
  // falsch im Test: zurück in die Lektion, „sitzt nicht“
  return { ...base, status: 'open', recheckAt: inDays(now, 1), stage: 0, dueAt: null, lapses: p.lapses + 1 };
}

/**
 * Wort in „Meine Wörter“ übernehmen: noch nicht begonnene Aufgaben werden sofort „offen“ (kommen dran);
 * begonnene behalten ihren Stand (ein Lernstand je Wort und Richtung). Liefert nur geänderte Einträge.
 */
export function adoptWord(existing: (Progress | undefined)[], itemId: string, facets: string[], module: string, now: number): Progress[] {
  const out: Progress[] = [];
  facets.forEach((f, i) => {
    const p = existing[i];
    if (p && p.status !== 'new') return;
    out.push({ ...(p ?? newProgress(itemId, f, module, now)), status: 'open', recheckAt: null, updatedAt: now });
  });
  return out;
}

/** „Kann ich schon“: Aufgabe sitzt sofort (in einer bestandenen Lektion direkt gefestigt). */
export function markKnown(existing: Progress | undefined, itemId: string, facet: string, module: string, now: number, lessonPassed: boolean): Progress {
  const base: Progress = {
    ...(existing ?? newProgress(itemId, facet, module, now)),
    status: 'sits',
    recheckAt: null,
    knownMarkedAt: now,
    updatedAt: now,
  };
  return lessonPassed ? toMastered(base, now) : base;
}

/** Bestandener Test: alles, was sitzt, wird „gefestigt“ und geht in den Auffrischplan. */
export function completeLesson(cards: Progress[], now: number): Progress[] {
  const out: Progress[] = [];
  for (const p of cards) {
    if (p.status !== 'sits') continue;
    out.push({ ...toMastered(p, now), updatedAt: now });
  }
  return out;
}

export interface TestScore {
  correct: number;
  total: number;
  ratio: number;
  percent: number;
  passed: boolean;
}

export function scoreTest(results: boolean[]): TestScore {
  const total = results.length;
  const correct = results.filter(Boolean).length;
  const ratio = total ? correct / total : 0;
  return { correct, total, ratio, percent: Math.round(ratio * 100), passed: total > 0 && ratio >= PASS_RATIO };
}

/** Auffrischung fällig? (heute bis Tagesgrenze) */
export function refreshDue(p: Progress, now: number): boolean {
  return p.status === 'mastered' && p.dueAt !== null && p.dueAt < endOfLearningDay(now);
}

/** Kontrolle von „gestern falsch“ fällig? */
export function recheckDue(p: Progress, now: number): boolean {
  return (p.status === 'sits' || p.status === 'open') && p.recheckAt !== null && p.recheckAt <= now;
}

// ---------------------------------------------------------------------------
// Sitzungsablauf: Wiederholung falscher Aufgaben nach 3–5 anderen Aufgaben
// ---------------------------------------------------------------------------

export interface Retry {
  id: string;
  /** frühestens, wenn so viele Aufgaben beantwortet sind */
  showAt: number;
  times: number;
}

export interface SessionState {
  answered: number;
  retries: Retry[];
  /** in dieser Sitzung schon beantwortet (nicht erneut aus der Hauptwarteschlange) */
  seen: Set<string>;
  /** zuletzt gezeigte Item-IDs (neueste zuletzt) */
  recentItems: string[];
}

export function newSession(): SessionState {
  return { answered: 0, retries: [], seen: new Set(), recentItems: [] };
}

/** rand ∈ [0,1) */
export function scheduleRetry(s: SessionState, id: string, rand: () => number): SessionState {
  const prev = s.retries.find((r) => r.id === id);
  const times = (prev?.times ?? 0) + 1;
  const rest = s.retries.filter((r) => r.id !== id);
  if (times > RETRY_MAX) return s.retries.length === rest.length ? s : { ...s, retries: rest };
  const [lo, hi] = RETRY_GAP;
  const gap = lo + Math.floor(rand() * (hi - lo + 1));
  return { ...s, retries: [...rest, { id, showAt: s.answered + gap, times }] };
}

export function recordShown(s: SessionState, id: string, itemId: string): SessionState {
  const seen = new Set(s.seen);
  seen.add(id);
  return { ...s, answered: s.answered + 1, seen, recentItems: [...s.recentItems, itemId].slice(-10) };
}

export function dropRetry(s: SessionState, id: string): SessionState {
  return { ...s, retries: s.retries.filter((r) => r.id !== id) };
}

/**
 * Nächste Aufgabe: fällige Wiederholung → Hauptwarteschlange (ohne Geschwister der letzten 5)
 * → Rest der Wiederholungen → Geschwister aus der Hauptwarteschlange. null = Sitzung fertig.
 */
export function pickNext<T extends { id: string; itemId: string }>(
  s: SessionState,
  main: T[],
  byId: (id: string) => T | undefined,
): { task: T; retry: boolean } | null {
  const due = s.retries.filter((r) => r.showAt <= s.answered).sort((a, b) => a.showAt - b.showAt);
  for (const r of due) {
    const t = byId(r.id);
    if (t) return { task: t, retry: true };
  }
  const waiting = new Set(s.retries.map((r) => r.id));
  const fresh = main.filter((c) => !s.seen.has(c.id) && !waiting.has(c.id));
  const blocked = new Set(s.recentItems.slice(-BURY_GAP));
  const free = fresh.find((c) => !blocked.has(c.itemId));
  if (free) return { task: free, retry: false };
  const rest = [...s.retries].sort((a, b) => a.showAt - b.showAt);
  for (const r of rest) {
    const t = byId(r.id);
    if (t) return { task: t, retry: true };
  }
  if (fresh[0]) return { task: fresh[0], retry: false };
  return null;
}
