import { z } from 'zod';
import type { Card, Grade } from '../srs/srs';

export interface ReviewLogEntry {
  id: string;
  cardId: string;
  itemId: string;
  module: string;
  facet: string;
  grade: Grade;
  ts: number;
  durationMs: number;
  prevState: Card['state'];
  prevIntervalDays: number;
  newIntervalDays: number;
  newDue: number;
  wasNew: boolean;
}

/** Nutzervokabel (aus Wort-Tipp ohne vocabId, ab Modul Lesen). In Etappe 1 nur im Export. */
export interface UserVocab {
  id: string;
  hi: string;
  translit?: { de: string; iast: string };
  de: string;
  createdAt: number;
}

export const cardZ = z.object({
  id: z.string().min(1),
  itemId: z.string().min(1),
  facet: z.string().min(1),
  module: z.string().min(1),
  state: z.enum(['new', 'learning', 'review', 'relearning']),
  ease: z.number().min(1).max(5),
  intervalDays: z.number().min(0).max(36500),
  due: z.number(),
  reps: z.number().int().min(0),
  lapses: z.number().int().min(0),
  step: z.number().int().min(0),
  lastReviewedAt: z.number().nullable(),
  createdAt: z.number(),
  leech: z.boolean().optional(),
  lastGrades: z.array(z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)])).optional(),
  knownMarkedAt: z.number().nullable().optional(),
  origin: z.literal('word-tap').optional(),
});

export const reviewLogZ = z.object({
  id: z.string().min(1),
  cardId: z.string().min(1),
  itemId: z.string(),
  module: z.string(),
  facet: z.string(),
  grade: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  ts: z.number(),
  durationMs: z.number().min(0),
  prevState: z.enum(['new', 'learning', 'review', 'relearning']),
  prevIntervalDays: z.number(),
  newIntervalDays: z.number(),
  newDue: z.number(),
  wasNew: z.boolean(),
});

export const userVocabZ = z.object({
  id: z.string().min(1),
  hi: z.string().min(1),
  translit: z.object({ de: z.string(), iast: z.string() }).optional(),
  de: z.string(),
  createdAt: z.number(),
});
