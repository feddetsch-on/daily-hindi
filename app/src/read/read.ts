/** Lesen: Texte (Sätze, Dialoge, Geschichten), Wortsegmente (Lektionen siehe lesson/lessons.ts). */
import type { ContentPackage, Dialogue, Sentence, Story } from '../content/schema';

export const READ_MODULE = 'read';
export const READ_FACET = 'read_item';
export const readCardId = (id: string) => `${READ_MODULE}:${id}:${READ_FACET}`;

export type ReadKind = 'sentence' | 'dialogue' | 'story';
export const KIND_LABEL: Record<ReadKind, string> = { sentence: 'Satz', dialogue: 'Dialog', story: 'Geschichte' };
export const KIND_PLURAL: Record<ReadKind, string> = { sentence: 'Sätze', dialogue: 'Dialoge', story: 'Geschichten' };

export type ReadItem =
  | { kind: 'sentence'; id: string; data: Sentence }
  | { kind: 'dialogue'; id: string; data: Dialogue }
  | { kind: 'story'; id: string; data: Story };

export type Word = Sentence['words'][number];
export type Question = Sentence['questions'][number];

const KIND_ORDER: Record<ReadKind, number> = { sentence: 0, dialogue: 1, story: 2 };

/** Alle Lesetexte; Reihenfolge für neue Items: leichtere zuerst, dann Sätze vor Dialogen vor Geschichten. */
export function readItems(pkg: ContentPackage): ReadItem[] {
  const all: ReadItem[] = [
    ...pkg.sentences.map((d) => ({ kind: 'sentence' as const, id: d.id, data: d })),
    ...pkg.dialogues.map((d) => ({ kind: 'dialogue' as const, id: d.id, data: d })),
    ...pkg.stories.map((d) => ({ kind: 'story' as const, id: d.id, data: d })),
  ];
  return all.sort((a, b) => a.data.difficulty - b.data.difficulty || KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.id.localeCompare(b.id));
}

export function questionsOf(it: ReadItem): Question[] {
  return it.data.questions;
}

/** Kurztitel für Listen */
export function itemTitleDe(it: ReadItem): string {
  return it.kind === 'sentence' ? it.data.de : it.data.title.de;
}
export function itemTitleHi(it: ReadItem): string {
  return it.kind === 'sentence' ? it.data.hi : it.data.title.hi;
}

// --- Segmentierung -------------------------------------------------------

/** Trennzeichen zwischen Wörtern (Wortgrenzen kommen aus den Daten, hier nur Zuordnung) */
const SEP = /([\s।॥?!,.;:"“”‘’()\-–—]+)/u;

export interface Segment {
  text: string;
  /** zugeordnetes Wort aus `words` (Index), sonst Satzzeichen/Leerraum */
  word?: number;
}

/**
 * Ordnet die Tokens der Texte der Reihe nach den Einträgen in `words` zu.
 * Mehrere Texte (Dialogzüge) teilen sich eine Wortliste in Reihenfolge.
 * Passt ein Token nicht, wird es ohne Zuordnung angezeigt (kein Raten).
 */
export function segmentTexts(texts: string[], words: Word[]): { segments: Segment[][]; unmatched: number } {
  let wi = 0;
  let unmatched = 0;
  const norm = (s: string) => s.normalize('NFC');
  const segments = texts.map((t) =>
    t
      .split(SEP)
      .filter((p) => p !== '')
      .map((p): Segment => {
        if (SEP.test(p) && p.replace(SEP, '') === '') return { text: p };
        // kleiner Vorgriff, falls ein Wort in den Daten fehlt
        for (let k = wi; k < Math.min(words.length, wi + 3); k++)
          if (norm(words[k].hi) === norm(p)) {
            wi = k + 1;
            return { text: p, word: k };
          }
        unmatched++;
        return { text: p };
      }),
  );
  return { segments, unmatched };
}

/** Texte und Wortlisten je Item: Satz = 1 Text; Dialog = Züge mit gemeinsamer Liste; Geschichte = Absätze mit eigener Liste */
export function segmentItem(it: ReadItem): { segments: Segment[][]; words: Word[][]; unmatched: number } {
  if (it.kind === 'sentence') {
    const r = segmentTexts([it.data.hi], it.data.words);
    return { segments: r.segments, words: [it.data.words], unmatched: r.unmatched };
  }
  if (it.kind === 'dialogue') {
    const r = segmentTexts(it.data.turns.map((t) => t.hi), it.data.words);
    return { segments: r.segments, words: it.data.turns.map(() => it.data.words), unmatched: r.unmatched };
  }
  const parts = it.data.paragraphs.map((p) => segmentTexts([p.hi], p.words));
  return {
    segments: parts.map((p) => p.segments[0]),
    words: it.data.paragraphs.map((p) => p.words),
    unmatched: parts.reduce((s, p) => s + p.unmatched, 0),
  };
}

/** Vorschlag „Richtig“, wenn alle Verständnisfragen stimmen; ohne Fragen: Selbstbewertung, Vorschlag „Richtig“. */
export function suggestReadCorrect(correct: number, total: number): boolean {
  return total === 0 || correct === total;
}
