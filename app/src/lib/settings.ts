import { z } from 'zod';

export const VOCAB_FACETS = ['hi_deva2de', 'hi_latn2de', 'de2hi_deva', 'de2hi_latn'] as const;
export type VocabFacet = (typeof VOCAB_FACETS)[number];

export const FACET_LABELS: Record<VocabFacet, { short: string; long: string }> = {
  hi_deva2de: { short: 'Hindi → Deutsch · Devanagari', long: 'Devanagari lesen, Bedeutung wählen' },
  hi_latn2de: { short: 'Hindi → Deutsch · Lautschrift', long: 'Lautschrift lesen, Bedeutung wählen' },
  de2hi_deva: { short: 'Deutsch → Hindi · Devanagari', long: 'Hindi in Devanagari bauen' },
  de2hi_latn: { short: 'Deutsch → Hindi · Lautschrift', long: 'Hindi in Lautschrift tippen' },
};

const help = z.enum(['on', 'off', 'after']);

export const settingsSchema = z.object({
  theme: z.enum(['system', 'light', 'dark']).default('system'),
  helpTranslit: help.default('after'),
  helpTranslation: help.default('after'),
  translitMode: z.enum(['de', 'iast', 'off']).default('de'),
  drawAccuracy: z.enum(['low', 'medium', 'high']).default('medium'),
  dailyGoalMin: z.number().int().min(5).max(30).default(15),
  /** Alle Stufen/Lektionen ohne bestandenen Test freischalten (Standard: aus) */
  unlockAll: z.boolean().default(false),
  vocabFacets: z
    .object({
      hi_deva2de: z.boolean().default(true),
      hi_latn2de: z.boolean().default(true),
      de2hi_deva: z.boolean().default(true),
      de2hi_latn: z.boolean().default(true),
    })
    .default({ hi_deva2de: true, hi_latn2de: true, de2hi_deva: true, de2hi_latn: true }),
  maxLevel: z.enum(['A1', 'A2', 'B1']).default('A1'),
  maxDifficulty: z.number().int().min(1).max(5).default(2),
  ttsRate: z.number().min(0.7).max(1).default(0.9),
  /** 2 = Hilfe-Standard „Nach Antwort“ (Migration aus Etappe 1/2, dort war der Standard „An“); 3 = Lektionsmodell (unlockAll) */
  settingsRev: z.number().int().optional(),
});

export type Settings = z.infer<typeof settingsSchema>;
export const CURRENT_SETTINGS_REV = 3;
export const DEFAULT_SETTINGS: Settings = settingsSchema.parse({ settingsRev: CURRENT_SETTINGS_REV });

/**
 * Lädt und migriert gespeicherte Einstellungen.
 * Einmalig (settingsRev < 2): alter Standard Umschrift/Übersetzung „An“ wird zu „Nach Antwort“.
 * Bewusst gewähltes „Aus“ bleibt. Fehlt der Datensatz, gelten die neuen Defaults.
 */
export function migrateSettings(raw: unknown): { settings: Settings; changed: boolean } {
  const had = raw !== null && raw !== undefined && typeof raw === 'object';
  const src = had ? (raw as Record<string, unknown>) : {};
  const parsed = settingsSchema.safeParse(had ? src : { settingsRev: CURRENT_SETTINGS_REV });
  const s = parsed.success ? parsed.data : DEFAULT_SETTINGS;
  const rev = typeof src.settingsRev === 'number' ? src.settingsRev : had ? 0 : CURRENT_SETTINGS_REV;
  if (rev >= CURRENT_SETTINGS_REV)
    return { settings: { ...s, settingsRev: CURRENT_SETTINGS_REV }, changed: false };
  return {
    settings: {
      ...s,
      ...(rev < 2
        ? {
            helpTranslit: s.helpTranslit === 'on' ? ('after' as const) : s.helpTranslit,
            helpTranslation: s.helpTranslation === 'on' ? ('after' as const) : s.helpTranslation,
          }
        : {}),
      settingsRev: CURRENT_SETTINGS_REV,
    },
    changed: true,
  };
}

export const ACCURACY: Record<Settings['drawAccuracy'], { label: string; threshold: number }> = {
  low: { label: 'Locker', threshold: 55 },
  medium: { label: 'Mittel', threshold: 70 },
  high: { label: 'Streng', threshold: 85 },
};

export const LEVEL_ORDER = { A1: 1, A2: 2, B1: 3 } as const;

export function withinFilter(item: { level: 'A1' | 'A2' | 'B1'; difficulty: number }, s: Settings): boolean {
  const l = LEVEL_ORDER[item.level];
  const max = LEVEL_ORDER[s.maxLevel];
  if (l < max) return true;
  if (l > max) return false;
  return item.difficulty <= s.maxDifficulty;
}
