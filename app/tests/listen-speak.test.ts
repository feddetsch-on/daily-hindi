import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readContentDir } from '../content-plugin';
import { validatePackage } from '../src/content/schema';
import { buildLessons, MAX_READ_PER_LESSON, MAX_SPEAK_PER_LESSON, MODULES } from '../src/lesson/lessons';
import { buildTest, mulberry32 } from '../src/lesson/plan';
import { DEFAULT_SETTINGS } from '../src/lib/settings';
import { speakItems } from '../src/speak/speak';

const pkg = validatePackage(readContentDir(resolve(__dirname, '../../daten'))).pkg!;
const L = buildLessons(pkg, DEFAULT_SETTINGS);

describe('Hören', () => {
  it('gleicher Zuschnitt wie Lesen, eigene Aufgaben (listen_item)', () => {
    expect(L.listen.map((l) => l.items)).toEqual(L.read.map((l) => l.items));
    for (const l of L.listen) {
      expect(l.module).toBe('listen');
      expect(l.id.startsWith('listen:')).toBe(true);
      expect(l.items.length).toBeLessThanOrEqual(MAX_READ_PER_LESSON);
      expect(l.cardIds.every((c) => c.startsWith('listen:') && c.endsWith(':listen_item'))).toBe(true);
    }
  });
  it('Test: je Text eine Frage', () => {
    const t = buildTest(L.listen[0], mulberry32(3), (id) => [...pkg.sentences, ...pkg.dialogues, ...pkg.stories].find((x) => x.id === id)!.questions.length);
    expect(t.every((x) => x.qIndex !== undefined)).toBe(true);
  });
});

describe('Sprechen', () => {
  const items = speakItems(pkg);
  it('alle Sätze und alle Züge der Lernrolle, nichts erfunden', () => {
    const turns = pkg.dialogues.flatMap((d) => d.turns.filter((t) => t.speaker === d.learnerRole).map((t) => ({ d, t })));
    expect(items.filter((i) => i.kind === 'sentence')).toHaveLength(pkg.sentences.length);
    expect(items.filter((i) => i.kind === 'turn')).toHaveLength(turns.length);
    for (const { d, t } of turns) {
      const it = items.find((i) => i.id === `${d.id}~${t.id}`)!;
      expect(it.promptDe).toBe(t.de);
      expect(it.target.hi).toBe(t.hi);
      expect(it.variants).toEqual(t.expectedVariants);
      expect(it.situationDe).toBe(t.situationDe ?? d.situationDe);
      const idx = d.turns.indexOf(t);
      if (idx > 0) expect(it.context?.hi).toBe(d.turns[idx - 1].hi);
    }
  });
  it('Lektionen nach Stufe, ≤ 15 Aufgaben, jede Aufgabe genau einmal', () => {
    expect(L.speak.flatMap((l) => l.items).sort()).toEqual(items.map((i) => i.id).sort());
    for (const l of L.speak) {
      expect(l.items.length).toBeLessThanOrEqual(MAX_SPEAK_PER_LESSON);
      expect(new Set(l.items.map((id) => items.find((i) => i.id === id)!.difficulty)).size).toBe(1);
      expect(l.cardIds.every((c) => c.split(':').length === 3 && c.endsWith(':speak_prompt'))).toBe(true);
    }
  });
  it('Test gemischt aus Sätzen und Dialogzeilen, wenn beide vorkommen', () => {
    const l = L.speak.find((x) => new Set(Object.values(x.kinds!)).size === 2)!;
    const t = buildTest(l, mulberry32(9));
    expect(new Set(t.map((x) => l.kinds![x.itemId])).size).toBe(2);
  });
  it('Module: Hören und Sprechen sind aktiv', () => {
    expect(MODULES).toEqual(['char', 'vocab', 'read', 'listen', 'speak']);
  });
});
