/**
 * Altes Datenmodell (Etappe 1/2, SM-2-light mit Nochmal/Schwer/Gut/Leicht) – nur noch zum
 * Überführen bestehender Lernstände und zum Import alter Sicherungen (schemaVersion 1).
 */
import { z } from 'zod';
import type { Mode, Progress, ReviewLogEntry } from '../lesson/types';

export const legacyCardZ = z.object({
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
export type LegacyCard = z.infer<typeof legacyCardZ>;

export const legacyLogZ = z.object({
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
export type LegacyLog = z.infer<typeof legacyLogZ>;

/** Ab diesem Intervall (Tage) in der alten Planung gilt eine Karte als „sitzt“. */
export const MIGRATE_SIT_DAYS = 3;

/**
 * Alte Karte → Lernstand.
 *  - nie geübt (Zustand „neu“): entfällt
 *  - „kann ich schon“ oder Intervall ≥ 3 Tage: sitzt
 *  - sonst (Lern-/Wiederlernphase, kurzes Intervall): offen
 * Bestandene Lektionen werden nicht übernommen – der Abschlusstest wird neu abgelegt.
 */
export function migrateCard(c: LegacyCard): Progress | null {
  if (c.state === 'new' && !c.knownMarkedAt) return null;
  const known = !!c.knownMarkedAt;
  const sits = known || (c.state === 'review' && c.intervalDays >= MIGRATE_SIT_DAYS);
  const last = c.lastReviewedAt ?? c.knownMarkedAt ?? c.createdAt;
  return {
    id: c.id,
    itemId: c.itemId,
    facet: c.facet,
    module: c.module,
    status: sits ? 'sits' : 'open',
    recheckAt: null,
    stage: 0,
    dueAt: null,
    reps: c.reps,
    lapses: c.lapses,
    lastAnswerAt: c.lastReviewedAt,
    createdAt: c.createdAt,
    updatedAt: last,
    knownMarkedAt: c.knownMarkedAt ?? null,
  };
}

export function migrateCards(cards: LegacyCard[]): Progress[] {
  return cards.map(migrateCard).filter((p): p is Progress => p !== null);
}

/** Alter Log-Eintrag → neuer (Nochmal = falsch, sonst richtig). */
export function migrateLog(l: LegacyLog): ReviewLogEntry {
  return {
    id: l.id,
    cardId: l.cardId,
    itemId: l.itemId,
    module: l.module,
    facet: l.facet,
    ts: l.ts,
    durationMs: l.durationMs,
    correct: l.grade >= 1,
    mode: 'lesson' as Mode,
    wasNew: l.wasNew,
  };
}

