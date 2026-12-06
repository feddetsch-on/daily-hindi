/** Vokabel-Modul: Konstanten und Hilfen (Lektionen siehe lesson/lessons.ts). */
import { isLearnable } from '../content/load';
import type { Vocab } from '../content/schema';
import { dayIndex, dayStartTs } from '../lesson/time';
import type { ReviewLogEntry } from '../lesson/types';
import { VOCAB_FACETS, type Settings, type VocabFacet } from '../lib/settings';

export const VOCAB_MODULE = 'vocab';
/** Reihenfolge, in der die Richtungen eines neuen Worts eingeführt werden */
export const FACET_ORDER: VocabFacet[] = ['hi_deva2de', 'hi_latn2de', 'de2hi_latn', 'de2hi_deva'];

export const cardId = (itemId: string, facet: string) => `${VOCAB_MODULE}:${itemId}:${facet}`;

export function enabledFacets(s: Settings, only?: VocabFacet[] | null): VocabFacet[] {
  return VOCAB_FACETS.filter((f) => s.vocabFacets[f] && (!only || only.includes(f)));
}

export function learnableVocab(vocab: Vocab[]): Vocab[] {
  return vocab.filter(isLearnable);
}

/** Wörter in Einführungsreihenfolge: leichte zuerst, dann nach ID. */
export function introductionOrder(vocab: Vocab[]): Vocab[] {
  return [...vocab].sort((a, b) => a.difficulty - b.difficulty || a.id.localeCompare(b.id));
}

/** Lernzeit heute in Minuten (je Antwort max. 60 s gezählt). */
export function minutesToday(log: ReviewLogEntry[], now: number): number {
  const start = dayStartTs(dayIndex(now));
  const ms = log.filter((l) => l.ts >= start).reduce((s, l) => s + Math.min(60_000, l.durationMs), 0);
  return ms / 60_000;
}
