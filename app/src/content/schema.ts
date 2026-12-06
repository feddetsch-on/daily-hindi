/**
 * Zod-Schema für das Inhaltspaket (Spezifikation Kap. 6, schemaVersion 1.1.0).
 * Spiegelt inhalte-tools/schema/v1.1.0.json (JSON Schema Draft 2020-12).
 * Wird zur Build-Zeit (vite.config.ts), in den Tests und zur Laufzeit genutzt.
 */
import { z } from 'zod';

export const SUPPORTED_SCHEMA_MAJOR = 1;
export const CONTENT_SCHEMA_VERSION = '1.1.0';

const nonEmpty = z.string().min(1);
const tag = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const tags = z
  .array(tag)
  .refine((t) => new Set(t).size === t.length, { message: 'tags müssen eindeutig sein' });
const level = z.enum(['A1', 'A2', 'B1']);
const difficulty = z.number().int().min(1).max(5);
const translit = z.strictObject({ de: nonEmpty, iast: nonEmpty });
const vocabIdPattern = /^vocab\.[0-9]{4,}$/;

const source = z.strictObject({
  origin: nonEmpty,
  license: z.literal('CC-BY-4.0').optional(),
  derivedFrom: z.string().optional(),
  reviewed: z.strictObject({
    by: z.string().nullable(),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable(),
  }),
});

const common = {
  level,
  tags,
  source,
  draft: z.boolean().optional(),
  notes: z.string().optional(),
};

export const manifestSchema = z.strictObject({
  schemaVersion: z.literal(CONTENT_SCHEMA_VERSION),
  contentVersion: z.string().regex(/^\d{4}-\d{2}-\d{2}\.\d+$/),
  targetLocale: z.literal('hi-IN'),
  sourceLocale: z.literal('de'),
  transliterationSchemes: z.tuple([z.literal('de'), z.literal('iast')]),
  notes: z.string().optional(),
  files: z
    .array(
      z.strictObject({
        type: z.enum(['characters', 'vocab', 'sentences', 'dialogues', 'stories']),
        path: nonEmpty,
      }),
    )
    .min(1),
});

const point = z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]);

export const characterSchema = z.strictObject({
  id: z.string().regex(/^char\.[a-z]+(\.[a-z]+)?$/),
  ...common,
  type: z.enum(['vowel', 'consonant', 'matra', 'conjunct', 'mark']),
  glyph: nonEmpty,
  translit,
  stage: z.number().int().min(1).optional(),
  strokes: z
    .array(
      z.strictObject({
        order: z.number().int().min(1),
        dir: z.enum(['ltr', 'rtl', 'ttb', 'btt']),
        points: z.array(point).min(2),
      }),
    )
    .min(1),
  confusableWith: z.array(nonEmpty).optional(),
  // optional, additiv (Spec 6.4, Änderung 2026-12-06): kurzer deutscher Aussprachehinweis
  pronunciationDe: z.string().min(1).max(200).optional(),
});

const variants = z.array(nonEmpty);

export const vocabSchema = z.strictObject({
  id: z.string().regex(vocabIdPattern),
  ...common,
  hi: nonEmpty,
  translit,
  de: z.array(nonEmpty).min(1),
  pos: z.enum(['noun', 'verb', 'adj', 'adv', 'pron', 'postp', 'num', 'other']),
  gender: z.enum(['m', 'f']).nullable().optional(),
  difficulty,
  example: z.strictObject({ hi: nonEmpty, translit, de: nonEmpty }).optional(),
  acceptedVariants: z
    .strictObject({ hi: variants, translitDe: variants, translitIast: variants, de: variants })
    .optional(),
});

const word = z.strictObject({
  hi: nonEmpty,
  vocabId: z.string().regex(vocabIdPattern).optional(),
  translit: translit.optional(),
  de: nonEmpty.optional(),
});

const question = z
  .strictObject({
    id: nonEmpty,
    type: z.enum(['mc', 'tf']),
    prompt: z.strictObject({ de: nonEmpty, hi: z.string().optional() }),
    options: z.array(z.strictObject({ de: nonEmpty, hi: z.string().optional() })).min(2),
    answer: z.number().int().min(0),
  })
  .refine((q) => q.answer < q.options.length, {
    message: 'answer zeigt auf keine vorhandene Option',
    path: ['answer'],
  })
  .refine((q) => q.type !== 'tf' || q.options.length === 2, {
    message: 'tf-Fragen haben genau zwei Optionen',
    path: ['options'],
  });

const title = z.strictObject({ hi: nonEmpty, de: nonEmpty, translit: translit.optional() });

export const sentenceSchema = z.strictObject({
  id: z.string().regex(/^sent\.a1\.[0-9]{3,}$/),
  ...common,
  hi: nonEmpty,
  translit,
  de: nonEmpty,
  difficulty,
  words: z.array(word).min(1),
  questions: z.array(question).min(1),
  requires: z.array(nonEmpty).optional(),
});

export const dialogueSchema = z.strictObject({
  id: z.string().regex(/^dlg\.a1\.[0-9]{3,}$/),
  ...common,
  title,
  situationDe: nonEmpty.optional(),
  difficulty,
  speakers: z.array(nonEmpty).min(2),
  learnerRole: nonEmpty,
  turns: z
    .array(
      z.strictObject({
        id: z.string().regex(/^t[0-9]+$/),
        speaker: nonEmpty,
        hi: nonEmpty,
        translit,
        de: nonEmpty,
        situationDe: nonEmpty.optional(),
        expectedVariants: z.array(nonEmpty),
      }),
    )
    .min(2),
  words: z.array(word).min(1),
  questions: z.array(question),
});

export const storySchema = z.strictObject({
  id: z.string().regex(/^story\.a1\.[0-9]{3,}$/),
  ...common,
  title,
  difficulty,
  paragraphs: z
    .array(
      z.strictObject({
        id: z.string().regex(/^p[0-9]+$/),
        hi: nonEmpty,
        translit,
        de: nonEmpty,
        words: z.array(word).min(1),
      }),
    )
    .min(2),
  questions: z.array(question).min(2),
});

export type Manifest = z.infer<typeof manifestSchema>;
export type Character = z.infer<typeof characterSchema>;
export type Vocab = z.infer<typeof vocabSchema>;
export type Sentence = z.infer<typeof sentenceSchema>;
export type Dialogue = z.infer<typeof dialogueSchema>;
export type Story = z.infer<typeof storySchema>;
export type Translit = z.infer<typeof translit>;

export const fileSchemas = {
  characters: z.array(characterSchema),
  vocab: z.array(vocabSchema),
  sentences: z.array(sentenceSchema),
  dialogues: z.array(dialogueSchema),
  stories: z.array(storySchema),
} as const;

export type FileType = keyof typeof fileSchemas;

export interface ContentPackage {
  manifest: Manifest;
  characters: Character[];
  vocab: Vocab[];
  sentences: Sentence[];
  dialogues: Dialogue[];
  stories: Story[];
}

export interface ValidationResult {
  errors: string[];
  warnings: string[];
}

function formatIssues(file: string, err: z.ZodError): string[] {
  return err.issues.map((i) => `${file}: ${i.path.join('.') || '(root)'}: ${i.message}`);
}

/**
 * Validiert ein komplettes Paket (Rohdaten je Datei) inkl. Querverweisen.
 * Fehler blockieren den Build, Warnungen nicht (Regel 6.10 gilt für v1 als Warnung).
 */
export function validatePackage(raw: {
  manifest: unknown;
  files: Partial<Record<FileType, unknown>>;
}): ValidationResult & { pkg?: ContentPackage } {
  const errors: string[] = [];
  const warnings: string[] = [];

  const m = manifestSchema.safeParse(raw.manifest);
  if (!m.success) {
    errors.push(...formatIssues('manifest.json', m.error));
    return { errors, warnings };
  }
  const pkg: ContentPackage = {
    manifest: m.data,
    characters: [],
    vocab: [],
    sentences: [],
    dialogues: [],
    stories: [],
  };
  const listed = new Set(m.data.files.map((f) => f.type));
  for (const type of Object.keys(fileSchemas) as FileType[]) {
    if (!listed.has(type)) {
      errors.push(`manifest.json: Datei vom Typ „${type}“ fehlt im Manifest`);
      continue;
    }
    const data = raw.files[type];
    if (data === undefined) {
      errors.push(`${type}: Datei nicht gefunden`);
      continue;
    }
    const r = fileSchemas[type].safeParse(data);
    if (!r.success) errors.push(...formatIssues(`${type}.json`, r.error));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    else (pkg as any)[type] = r.data;
  }
  if (errors.length) return { errors, warnings };

  // Eindeutige IDs über alle Typen
  const all = [
    ...pkg.characters,
    ...pkg.vocab,
    ...pkg.sentences,
    ...pkg.dialogues,
    ...pkg.stories,
  ];
  const seen = new Set<string>();
  for (const item of all) {
    if (seen.has(item.id)) errors.push(`Doppelte ID: ${item.id}`);
    seen.add(item.id);
  }

  // NFC
  const checkNfc = (id: string, s: string | undefined) => {
    if (s !== undefined && s !== s.normalize('NFC')) errors.push(`${id}: Text nicht NFC-normalisiert: ${s}`);
  };
  for (const v of pkg.vocab) {
    checkNfc(v.id, v.hi);
    v.acceptedVariants?.hi.forEach((h) => checkNfc(v.id, h));
  }
  for (const c of pkg.characters) checkNfc(c.id, c.glyph);
  for (const s of pkg.sentences) checkNfc(s.id, s.hi);

  // Querverweise
  const vocabIds = new Set(pkg.vocab.map((v) => v.id));
  const charIds = new Set(pkg.characters.map((c) => c.id));
  const checkWords = (id: string, words: { vocabId?: string }[]) => {
    for (const w of words)
      if (w.vocabId && !vocabIds.has(w.vocabId)) errors.push(`${id}: unbekannte vocabId ${w.vocabId}`);
  };
  for (const s of pkg.sentences) {
    checkWords(s.id, s.words);
    for (const r of s.requires ?? []) if (!seen.has(r)) errors.push(`${s.id}: requires verweist auf unbekannte ID ${r}`);
  }
  for (const d of pkg.dialogues) {
    checkWords(d.id, d.words);
    for (const t of d.turns)
      if (!d.speakers.includes(t.speaker)) errors.push(`${d.id}.${t.id}: unbekannter Sprecher ${t.speaker}`);
    if (!d.speakers.includes(d.learnerRole)) errors.push(`${d.id}: learnerRole nicht in speakers`);
  }
  for (const st of pkg.stories) for (const p of st.paragraphs) checkWords(`${st.id}.${p.id}`, p.words);
  for (const c of pkg.characters)
    for (const x of c.confusableWith ?? [])
      if (!charIds.has(x)) warnings.push(`${c.id}: confusableWith verweist auf unbekanntes Zeichen ${x}`);

  // Regel 6.10 (v1: Warnung)
  const unreviewed = all.filter((i) => !i.source.reviewed.date && i.draft !== true);
  if (unreviewed.length)
    warnings.push(`Regel 6.10: ${unreviewed.length} Items ohne reviewed.date und ohne draft:true`);
  const drafts = all.filter((i) => i.draft === true).length;
  if (drafts) warnings.push(`Hinweis: ${drafts} Items sind Entwürfe (draft: true) und werden trotzdem angezeigt`);

  return errors.length ? { errors, warnings } : { errors, warnings, pkg };
}
