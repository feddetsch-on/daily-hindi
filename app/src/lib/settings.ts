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
  helpTranslit: help.default('on'),
  helpTranslation: help.default('on'),
  translitMode: z.enum(['de', 'iast', 'off']).default('de'),
  drawAccuracy: z.enum(['low', 'medium', 'high']).default('medium'),
  dailyGoalMin: z.number().int().min(5).max(30).default(15),
  newPerDay: z.number().int().min(0).max(30).default(6),
  /** Buchstaben zählen nicht zu den neuen Inhalts-Items (Spez. 3.4: sonst max. 1–2 neue Zeichen/Tag) */
  newCharsPerDay: z.number().int().min(0).max(10).default(2),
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
});

export type Settings = z.infer<typeof settingsSchema>;
export const DEFAULT_SETTINGS: Settings = settingsSchema.parse({});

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
