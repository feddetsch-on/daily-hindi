/**
 * Export/Import des Lernstands (Kap. 2.5). Reine Funktionen; das Schreiben in
 * IndexedDB passiert in db.ts.
 */
import { z } from 'zod';
import { migrateSettings, settingsSchema, type Settings } from '../lib/settings';
import type { Card } from '../srs/srs';
import { cardZ, reviewLogZ, userVocabZ, type ReviewLogEntry, type UserVocab } from './types';

export const BACKUP_SCHEMA_VERSION = 1;

export const backupSchema = z.object({
  app: z.literal('daily-hindi'),
  schemaVersion: z.literal(BACKUP_SCHEMA_VERSION),
  exportedAt: z.string().min(10),
  contentVersion: z.string().optional(),
  settings: settingsSchema,
  cards: z.array(cardZ),
  reviewLog: z.array(reviewLogZ),
  userVocab: z.array(userVocabZ),
});

export type Backup = z.infer<typeof backupSchema>;

export interface LearningState {
  settings: Settings;
  cards: Card[];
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
    cards: state.cards,
    reviewLog: state.reviewLog,
    userVocab: state.userVocab,
  };
}

export function backupFileName(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `daily-hindi-backup-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}

export type ParseResult = { ok: true; backup: Backup } | { ok: false; error: string };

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
  if (v < BACKUP_SCHEMA_VERSION) return { ok: false, error: `Unbekannte Sicherungsversion ${v}.` };
  const r = backupSchema.safeParse(raw);
  if (!r.success) {
    const first = r.error.issues[0];
    return { ok: false, error: `Die Sicherung ist beschädigt (${first.path.join('.')}: ${first.message}).` };
  }
  const { settings } = migrateSettings((raw as { settings?: unknown }).settings);
  return { ok: true, backup: { ...r.data, settings } };
}

export interface BackupSummary {
  exportedAt: string;
  cards: number;
  reviewed: number;
  known: number;
  reviews: number;
  userVocab: number;
}

export function summarize(b: Backup): BackupSummary {
  return {
    exportedAt: b.exportedAt,
    cards: b.cards.length,
    reviewed: b.cards.filter((c) => c.reps > 0).length,
    known: b.cards.filter((c) => c.knownMarkedAt).length,
    reviews: b.reviewLog.length,
    userVocab: b.userVocab.length,
  };
}

/** Ersetzen: Sicherung übernimmt alles. */
export function replaceState(b: Backup): LearningState {
  return { settings: b.settings, cards: b.cards, reviewLog: b.reviewLog, userVocab: b.userVocab };
}

/**
 * Zusammenführen: je Karte gewinnt der neuere lastReviewedAt (bei Gleichstand bzw.
 * nie bewertet: neuere knownMarkedAt/createdAt). Review-Log und Nutzervokabeln
 * werden vereinigt (nach ID). Die aktuellen Einstellungen bleiben.
 */
export function mergeState(current: LearningState, b: Backup): LearningState {
  const cards = new Map(current.cards.map((c) => [c.id, c]));
  const stamp = (c: Card) => c.lastReviewedAt ?? c.knownMarkedAt ?? c.createdAt ?? 0;
  for (const c of b.cards) {
    const mine = cards.get(c.id);
    if (!mine || stamp(c) > stamp(mine)) cards.set(c.id, c);
  }
  const log = new Map(current.reviewLog.map((l) => [l.id, l]));
  for (const l of b.reviewLog) if (!log.has(l.id)) log.set(l.id, l);
  const uv = new Map(current.userVocab.map((u) => [u.id, u]));
  for (const u of b.userVocab) if (!uv.has(u.id)) uv.set(u.id, u);
  return {
    settings: current.settings,
    cards: [...cards.values()],
    reviewLog: [...log.values()].sort((a, c) => a.ts - c.ts),
    userVocab: [...uv.values()],
  };
}
