/** Vokabel-Logik: Karten je Facette, neue Karten im Tageslimit, Tageszahlen. */
import { isLearnable } from '../content/load';
import type { Vocab } from '../content/schema';
import type { ReviewLogEntry } from '../db/types';
import { VOCAB_FACETS, withinFilter, type Settings, type VocabFacet } from '../lib/settings';
import { dueToday } from '../srs/queue';
import { type Card, dayIndex, dayStartTs, isConsolidated, isSafe, newCard } from '../srs/srs';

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

/** Neue Wörter in Einführungsreihenfolge: leichte zuerst, dann nach ID. */
export function introductionOrder(vocab: Vocab[]): Vocab[] {
  return [...vocab].sort((a, b) => a.difficulty - b.difficulty || a.id.localeCompare(b.id));
}

/** Item-IDs der Wörter, die heute neu eingeführt wurden. */
export function introducedToday(log: ReviewLogEntry[], now: number, module = VOCAB_MODULE): Set<string> {
  const start = dayStartTs(dayIndex(now));
  return new Set(log.filter((l) => l.module === module && l.wasNew && l.ts >= start).map((l) => l.itemId));
}

export interface NewPlan {
  cards: Card[];
  /** Anzahl Wörter, die dadurch neu begonnen würden */
  newWords: number;
}

/**
 * Neue (virtuelle) Karten für heute: zuerst restliche Richtungen von heute
 * begonnenen Wörtern, dann neue Wörter bis zum Tageslimit (Neue Items/Tag).
 * Nur Wörter innerhalb des Schwierigkeitsfilters; keine Eigennamen.
 */
export function planNew(
  vocab: Vocab[],
  cards: Map<string, Card>,
  s: Settings,
  facets: VocabFacet[],
  startedToday: Set<string>,
  now: number,
  /** heute schon verbrauchte neue Items anderer Module (Lesen), gemeinsames Tageslimit */
  otherNewToday = 0,
): NewPlan {
  // per Wort-Tipp übernommene Wörter zählen nicht zum Tageslimit
  const tapped = new Set([...cards.values()].filter((c) => c.module === VOCAB_MODULE && c.origin === 'word-tap').map((c) => c.itemId));
  const counted = [...startedToday].filter((id) => !tapped.has(id)).length;
  const budget = Math.max(0, s.newPerDay - counted - otherNewToday);
  const out: Card[] = [];
  let newWords = 0;
  const ordered = introductionOrder(learnableVocab(vocab));
  const learnIds = new Set(ordered.map((v) => v.id));
  // 0. per Wort-Tipp übernommene Karten (gespeichert im Zustand „neu“), außerhalb des Limits
  for (const c of cards.values())
    if (c.module === VOCAB_MODULE && c.state === 'new' && facets.includes(c.facet as VocabFacet) && learnIds.has(c.itemId))
      out.push(c);
  const missing = (v: Vocab) => facets.filter((f) => !cards.has(cardId(v.id, f)));
  // 1. heute begonnene Wörter vervollständigen
  for (const v of ordered) {
    if (!startedToday.has(v.id)) continue;
    for (const f of missing(v)) out.push(newCard(v.id, f, VOCAB_MODULE, now));
  }
  // 2. neue Wörter bzw. Wörter mit noch fehlenden Richtungen
  for (const v of ordered) {
    if (newWords >= budget) break;
    if (startedToday.has(v.id) || !withinFilter(v, s)) continue;
    // fehlende aktive Richtungen (auch wenn eine Richtung später eingeschaltet wurde)
    const m = FACET_ORDER.filter((f) => facets.includes(f) && !cards.has(cardId(v.id, f)));
    if (!m.length) continue;
    newWords++;
    for (const f of m) out.push(newCard(v.id, f, VOCAB_MODULE, now));
  }
  return { cards: out, newWords };
}

/** Für die Sitzungsreihenfolge: Facetten eines Worts nach FACET_ORDER, Wörter abwechselnd. */
export function orderNewCards(cards: Card[]): Card[] {
  return [...cards].sort(
    (a, b) => FACET_ORDER.indexOf(a.facet as VocabFacet) - FACET_ORDER.indexOf(b.facet as VocabFacet),
  );
}

export function vocabCards(cards: Iterable<Card>, facets: VocabFacet[], vocabIds: Set<string>): Card[] {
  return [...cards].filter(
    (c) => c.module === VOCAB_MODULE && facets.includes(c.facet as VocabFacet) && vocabIds.has(c.itemId),
  );
}

export interface VocabStats {
  due: number;
  newWords: number;
  /** neue Karten heute (Richtungen neuer/heute begonnener Wörter) */
  newCards: number;
  totalWords: number;
  knownWords: number;
  safeShare: number;
  consolidatedShare: number;
  leeches: number;
}

export function vocabStats(
  vocab: Vocab[],
  cards: Map<string, Card>,
  s: Settings,
  log: ReviewLogEntry[],
  now: number,
  otherNewToday = 0,
): VocabStats {
  const learnable = learnableVocab(vocab);
  const ids = new Set(learnable.map((v) => v.id));
  const facets = enabledFacets(s);
  const mine = vocabCards(cards.values(), facets, ids);
  const plan = planNew(vocab, cards, s, facets, introducedToday(log, now), now, otherNewToday);
  const totalCards = learnable.length * facets.length || 1;
  const known = new Set(mine.filter((c) => c.knownMarkedAt).map((c) => c.itemId));
  return {
    due: dueToday(mine, now).length,
    newWords: plan.newWords,
    newCards: plan.cards.length,
    totalWords: learnable.length,
    knownWords: known.size,
    safeShare: mine.filter(isSafe).length / totalCards,
    consolidatedShare: mine.filter(isConsolidated).length / totalCards,
    leeches: mine.filter((c) => c.leech).length,
  };
}

/** Lernzeit heute in Minuten (je Antwort max. 60 s gezählt). */
export function minutesToday(log: ReviewLogEntry[], now: number): number {
  const start = dayStartTs(dayIndex(now));
  const ms = log.filter((l) => l.ts >= start).reduce((s, l) => s + Math.min(60_000, l.durationMs), 0);
  return ms / 60_000;
}
