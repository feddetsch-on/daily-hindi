import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readContentDir } from '../content-plugin';
import { characterSchema, validatePackage, vocabSchema } from '../src/content/schema';

const DIR = resolve(__dirname, '../../daten');

describe('Inhaltspaket ../daten (schemaVersion 1.1.0)', () => {
  const raw = readContentDir(DIR);
  const res = validatePackage(raw);

  it('ist schema-konform (0 Fehler)', () => {
    expect(res.errors).toEqual([]);
    expect(res.pkg).toBeDefined();
  });
  it('hat die erwarteten Mengen', () => {
    const p = res.pkg!;
    expect(p.manifest.schemaVersion).toBe('1.1.0');
    expect(p.characters.length).toBe(54);
    expect(p.vocab.length).toBe(175);
    expect(p.sentences.length).toBeGreaterThan(0);
    expect(p.dialogues.length).toBeGreaterThan(0);
    expect(p.stories.length).toBeGreaterThan(0);
  });
  it('Entwürfe sind nur eine Warnung, kein Fehler', () => {
    expect(res.warnings.some((w) => w.includes('Entwürfe'))).toBe(true);
  });
  it('Eigennamen sind getaggt', () => {
    const names = res.pkg!.vocab.filter((v) => v.tags.includes('eigenname')).map((v) => v.hi);
    expect(names).toEqual(expect.arrayContaining(['राहुल', 'सीमा']));
  });
  it('MVP-Zeichen: nur Vokale, Konsonanten und Matras, alle mit Strichen', () => {
    const types = new Set(res.pkg!.characters.map((c) => c.type));
    expect([...types].sort()).toEqual(['consonant', 'matra', 'vowel']);
    expect(res.pkg!.characters.every((c) => c.strokes.length > 0)).toBe(true);
  });
});

describe('Validierung erkennt Fehler', () => {
  const raw = readContentDir(DIR);
  const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

  it('lehnt falsche schemaVersion ab', () => {
    const r = validatePackage({ manifest: { ...clone(raw.manifest), schemaVersion: '2.0.0' }, files: raw.files });
    expect(r.errors.length).toBeGreaterThan(0);
    expect(r.pkg).toBeUndefined();
  });
  it('lehnt unbekannte Felder ab (additionalProperties: false)', () => {
    const files = clone(raw.files) as Record<string, unknown[]>;
    (files.vocab[0] as Record<string, unknown>).foo = 1;
    expect(validatePackage({ manifest: raw.manifest, files }).errors.join()).toMatch(/vocab/);
  });
  it('lehnt fehlende Umschrift ab', () => {
    const v = clone((raw.files.vocab as unknown[])[0]) as Record<string, unknown>;
    delete (v.translit as Record<string, unknown>).iast;
    expect(vocabSchema.safeParse(v).success).toBe(false);
  });
  it('lehnt Strichpunkte außerhalb des Einheitsquadrats ab', () => {
    const c = clone((raw.files.characters as unknown[])[0]) as { strokes: { points: number[][] }[] };
    c.strokes[0].points[0] = [1.2, 0.5];
    expect(characterSchema.safeParse(c).success).toBe(false);
  });
  it('erkennt unbekannte vocabId-Verweise und doppelte IDs', () => {
    const files = clone(raw.files) as Record<string, { id: string; words?: { vocabId?: string }[] }[]>;
    files.sentences[0].words![0].vocabId = 'vocab.9999';
    files.vocab[1].id = files.vocab[0].id;
    const errs = validatePackage({ manifest: raw.manifest, files }).errors.join('\n');
    expect(errs).toMatch(/unbekannte vocabId vocab\.9999/);
    expect(errs).toMatch(/Doppelte ID/);
  });
  it('erkennt answer außerhalb der Optionen', () => {
    const files = clone(raw.files) as Record<string, { questions: { answer: number }[] }[]>;
    files.sentences[0].questions[0].answer = 9;
    expect(validatePackage({ manifest: raw.manifest, files }).errors.join()).toMatch(/answer/);
  });
});
