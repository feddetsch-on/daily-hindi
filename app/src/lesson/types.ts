import { z } from 'zod';

/**
 * Lernstand je Aufgabe (Karte = Item × Facette).
 * - new:      noch nie beantwortet
 * - open:     zuletzt falsch (oder noch nicht sicher) – „sitzt nicht“
 * - sits:     richtig beantwortet – „sitzt“, kommt in der Lektion nicht wieder
 * - mastered: Lektion bestanden; wird nur noch gelegentlich aufgefrischt
 */
export type Status = 'new' | 'open' | 'sits' | 'mastered';
export type Mode = 'lesson' | 'test' | 'refresh' | 'free';
export type ModuleId = 'vocab' | 'read' | 'char' | 'listen' | 'speak';

export interface Progress {
  /** `${module}:${itemId}:${facet}` */
  id: string;
  itemId: string;
  facet: string;
  module: string;
  status: Status;
  /** Kontrolle fällig ab (ms): gesetzt nach „falsch“ (nächster Lerntag 04:00); null = keine */
  recheckAt: number | null;
  /** nur mastered: Stufe im Auffrischplan (-1 = kurze Abstände nach Fehler, 0…3 = 1 Woche … 6 Monate) */
  stage: number;
  /** nur mastered: nächste Auffrischung (ms) */
  dueAt: number | null;
  reps: number;
  lapses: number;
  lastAnswerAt: number | null;
  createdAt: number;
  updatedAt: number;
  /** über die Liste „kann ich schon“ gesetzt */
  knownMarkedAt?: number | null;
}

export const progressZ = z.object({
  id: z.string().min(1),
  itemId: z.string().min(1),
  facet: z.string().min(1),
  module: z.string().min(1),
  status: z.enum(['new', 'open', 'sits', 'mastered']),
  recheckAt: z.number().nullable(),
  stage: z.number().int().min(-1).max(10),
  dueAt: z.number().nullable(),
  reps: z.number().int().min(0),
  lapses: z.number().int().min(0),
  lastAnswerAt: z.number().nullable(),
  createdAt: z.number(),
  updatedAt: z.number(),
  knownMarkedAt: z.number().nullable().optional(),
});

/** Bestehen/Versuche des Abschlusstests je Lektion */
export interface LessonRecord {
  id: string;
  passedAt: number | null;
  attempts: number;
  lastScore: number | null;
  bestScore: number | null;
  lastTestAt: number | null;
  updatedAt: number;
}

export const lessonRecordZ = z.object({
  id: z.string().min(1),
  passedAt: z.number().nullable(),
  attempts: z.number().int().min(0),
  lastScore: z.number().nullable(),
  bestScore: z.number().nullable(),
  lastTestAt: z.number().nullable(),
  updatedAt: z.number(),
});

export interface ReviewLogEntry {
  id: string;
  cardId: string;
  itemId: string;
  module: string;
  facet: string;
  ts: number;
  durationMs: number;
  correct: boolean;
  mode: Mode;
  /** Aufgabe war vorher noch nie beantwortet */
  wasNew: boolean;
}

export const reviewLogZ = z.object({
  id: z.string().min(1),
  cardId: z.string().min(1),
  itemId: z.string().min(1),
  module: z.string().min(1),
  facet: z.string().min(1),
  ts: z.number(),
  durationMs: z.number().min(0),
  correct: z.boolean(),
  mode: z.enum(['lesson', 'test', 'refresh', 'free']),
  wasNew: z.boolean(),
});

/** Nutzervokabel (aus Wort-Tipp ohne vocabId). Bisher nur im Export. */
export interface UserVocab {
  id: string;
  hi: string;
  translit?: { de: string; iast: string };
  de: string;
  createdAt: number;
}

export const userVocabZ = z.object({
  id: z.string().min(1),
  hi: z.string().min(1),
  translit: z.object({ de: z.string(), iast: z.string() }).optional(),
  de: z.string(),
  createdAt: z.number(),
});
