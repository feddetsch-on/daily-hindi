/**
 * Export/Import des Lernstands (Kap. 2.5). Reine Funktionen; das Schreiben in IndexedDB passiert in db.ts.
 * schemaVersion 2 = Lektionsmodell (progress, lessons). Sicherungen der Version 1 (SM-2-light) bleiben importierbar
 * und werden beim Einlesen überführt.
 */
import { z } from 'zod';
import { lessonRecordZ, progressZ, reviewLogZ, userVocabZ, type LessonRecord, type Progress, type ReviewLogEntry, type UserVocab } from '../lesson/types';
import { migrateSettings, settingsSchema, type Settings } from '../lib/settings';
import { legacyCardZ, legacyLogZ, migrateCards, migrateLog } from './legacy';

export const BACKUP_SCHEMA_VERSION = 2;

export const backupSchema = z.object({
  app: z.literal('daily-hindi'),
  schemaVersion: z.literal(BACKUP_SCHEMA_VERSION),
  exportedAt: z.string().min(10),
  contentVersion: z.string().optional(),
  settings: settingsSchema,
  progress: z.array(progressZ),
  lessons: z.array(lessonRecordZ),
  reviewLog: z.array(reviewLogZ),
  userVocab: z.array(userVocabZ),
});

const backupV1Schema = z.object({
  app: z.literal('daily-hindi'),
  schemaVersion: z.literal(1),
  exportedAt: z.string().min(10),
  contentVersion: z.string().optional(),
  settings: settingsSchema,
  cards: z.array(legacyCardZ),
  reviewLog: z.array(legacyLogZ),
  userVocab: z.array(userVocabZ),
});

export type Backup = z.infer<typeof backupSchema>;

export interface LearningState {
  settings: Settings;
  progress: Progress[];
  lessons: LessonRecord[];
  reviewLog: ReviewLogEntry[];
  userVocab: UserVocab[];
}

export function createBackup(state: LearningState, now: Date, contentVersion?: string): Backup {
  return {
    app: 'daily-hindi',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    contentVersion,
    settings: state.settings,
    progress: state.progress,
    lessons: state.lessons,
    reviewLog: state.reviewLog,
    userVocab: state.userVocab,
  };
}

export function backupFileName(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `daily-hindi-backup-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}

export type ParseResult = { ok: true; backup: Backup; fromVersion: number } | { ok: false; error: string };

/** Datei prüfen. Ungültige oder zu neue Dateien werden abgelehnt, ohne etwas zu ändern. */
export function parseBackup(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Die Datei ist kein gültiges JSON.' };
  }
  if (!raw || typeof raw !== 'object' || (raw as { app?: unknown }).app !== 'daily-hindi')
    return { ok: false, error: 'Das ist keine Daily-Hindi-Sicherung.' };
  const v = (raw as { schemaVersion?: unknown }).schemaVersion;
  if (typeof v !== 'number') return { ok: false, error: 'Die Sicherung hat keine schemaVersion.' };
  if (v > BACKUP_SCHEMA_VERSION)
    return { ok: false, error: `Die Sicherung ist zu neu (Version ${v}). Bitte aktualisiere die App.` };
  if (v !== 1 && v !== 2) return { ok: false, error: `Unbekannte Sicherungsversion ${v}.` };
  const settingsRaw = (raw as { settings?: unknown }).settings;
  if (v === 1) {
    const r = backupV1Schema.safeParse(raw);
    if (!r.success) return { ok: false, error: damaged(r.error) };
    const { settings } = migrateSettings(settingsRaw);
    const b = r.data;
    return {
      ok: true,
      fromVersion: 1,
      backup: {
        app: 'daily-hindi',
        schemaVersion: BACKUP_SCHEMA_VERSION,
        exportedAt: b.exportedAt,
        contentVersion: b.contentVersion,
        settings,
        progress: migrateCards(b.cards),
        lessons: [],
        reviewLog: b.reviewLog.map(migrateLog),
        userVocab: b.userVocab,
      },
    };
  }
  const r = backupSchema.safeParse(raw);
  if (!r.success) return { ok: false, error: damaged(r.error) };
  const { settings } = migrateSettings(settingsRaw);
  return { ok: true, fromVersion: 2, backup: { ...r.data, settings } };
}

function damaged(e: z.ZodError): string {
  const first = e.issues[0];
  return `Die Sicherung ist beschädigt (${first.path.join('.')}: ${first.message}).`;
}

export interface BackupSummary {
  exportedAt: string;
  progress: number;
  sitting: number;
  lessonsPassed: number;
  reviews: number;
  userVocab: number;
}

export function summarize(b: Backup): BackupSummary {
  return {
    exportedAt: b.exportedAt,
    progress: b.progress.length,
    sitting: b.progress.filter((p) => p.status === 'sits' || p.status === 'mastered').length,
    lessonsPassed: b.lessons.filter((l) => l.passedAt).length,
    reviews: b.reviewLog.length,
    userVocab: b.userVocab.length,
  };
}

/** Ersetzen: Sicherung übernimmt alles. */
export function replaceState(b: Backup): LearningState {
  return { settings: b.settings, progress: b.progress, lessons: b.lessons, reviewLog: b.reviewLog, userVocab: b.userVocab };
}

/**
 * Zusammenführen: je Aufgabe gewinnt der neuere updatedAt; je Lektion gilt „bestanden“, wenn eine Seite bestanden hat
 * (früherer Zeitpunkt, mehr Versuche, bester Wert). Review-Log und Nutzervokabeln werden vereinigt (nach ID).
 * Die aktuellen Einstellungen bleiben.
 */
export function mergeState(current: LearningState, b: Backup): LearningState {
  const progress = new Map(current.progress.map((c) => [c.id, c]));
  for (const c of b.progress) {
    const mine = progress.get(c.id);
    if (!mine || c.updatedAt > mine.updatedAt) progress.set(c.id, c);
  }
  const lessons = new Map(current.lessons.map((l) => [l.id, l]));
  for (const l of b.lessons) {
    const mine = lessons.get(l.id);
    if (!mine) {
      lessons.set(l.id, l);
      continue;
    }
    const newer = l.updatedAt > mine.updatedAt ? l : mine;
    const passed = [mine.passedAt, l.passedAt].filter((x): x is number => x !== null);
    const best = [mine.bestScore, l.bestScore].filter((x): x is number => x !== null);
    lessons.set(l.id, {
      ...newer,
      passedAt: passed.length ? Math.min(...passed) : null,
      attempts: Math.max(mine.attempts, l.attempts),
      bestScore: best.length ? Math.max(...best) : null,
    });
  }
  const log = new Map(current.reviewLog.map((l) => [l.id, l]));
  for (const l of b.reviewLog) if (!log.has(l.id)) log.set(l.id, l);
  const uv = new Map(current.userVocab.map((u) => [u.id, u]));
  for (const u of b.userVocab) if (!uv.has(u.id)) uv.set(u.id, u);
  return {
    settings: current.settings,
    progress: [...progress.values()],
    lessons: [...lessons.values()],
    reviewLog: [...log.values()].sort((a, c) => a.ts - c.ts),
    userVocab: [...uv.values()],
  };
}
