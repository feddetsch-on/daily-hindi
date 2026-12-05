/** Tagesübersicht über alle Module: fällig/neu, gemeinsames Tageslimit, Startreihenfolge. */
import { charStats, type CharStats } from '../chars/chars';
import type { ContentPackage } from '../content/schema';
import type { ReviewLogEntry } from '../db/types';
import { planNewRead, readIntroducedToday, readItems, readStats, type ReadStats } from '../read/read';
import type { Card } from '../srs/srs';
import { introducedToday, VOCAB_MODULE, vocabStats, type VocabStats } from '../vocab/vocab';
import type { Settings } from './settings';

/** Neue Inhalts-Items heute (Vokabel-Wörter ohne Wort-Tipp + Lesetexte); Buchstaben zählen nicht */
export function newItemsUsed(cards: Map<string, Card>, log: ReviewLogEntry[], now: number): { vocab: number; read: number } {
  const tapped = new Set([...cards.values()].filter((c) => c.module === VOCAB_MODULE && c.origin === 'word-tap').map((c) => c.itemId));
  const vocab = [...introducedToday(log, now)].filter((id) => !tapped.has(id)).length;
  return { vocab, read: readIntroducedToday(log, now).size };
}

/**
 * Gemeinsames Tageslimit „Neue Items/Tag“ (Spez. 2.2/3.4): Lesen hat Vorrang und bekommt bis zu
 * zwei Drittel, den Rest bekommen Vokabeln. Ungenutztes (z. B. keine Texte im Filter) geht an Vokabeln.
 */
export function newBudgets(content: ContentPackage, cards: Map<string, Card>, s: Settings, log: ReviewLogEntry[], now: number): { read: number; vocabOther: number } {
  const used = newItemsUsed(cards, log, now);
  const left = Math.max(0, s.newPerDay - used.vocab - used.read);
  const readShare = Math.ceil((s.newPerDay * 2) / 3);
  const read = Math.max(0, Math.min(readShare - used.read, left));
  const planned = planNewRead(readItems(content), cards, s, read, now).length;
  return { read, vocabOther: used.read + planned };
}

export interface TodayOverview {
  vocab: VocabStats;
  read: ReadStats;
  char: CharStats;
  /** Reihenfolge laut Spez. 3.4: Lesen → Vokabeln → Buchstaben */
  next: { module: 'read' | 'vocab' | 'char'; href: string; kind: 'due' | 'new' } | null;
}

export const MODULE_HREF = { read: '#/lesen/ueben', vocab: '#/vokabeln/ueben', char: '#/buchstaben/ueben' } as const;
export const MODULE_NAME = { read: 'Lesen', vocab: 'Vokabeln', char: 'Buchstaben' } as const;

export function todayOverview(content: ContentPackage, cards: Map<string, Card>, s: Settings, log: ReviewLogEntry[], now: number, exclude?: 'read' | 'vocab' | 'char'): TodayOverview {
  const b = newBudgets(content, cards, s, log, now);
  const read = readStats(readItems(content), cards, s, b.read, now);
  const vocab = vocabStats(content.vocab, cards, s, log, now, b.vocabOther);
  const char = charStats(content.characters, cards, s, log, now);
  const order = (['read', 'vocab', 'char'] as const).filter((m) => m !== exclude);
  const st = { read, vocab, char };
  const fresh = (m: 'read' | 'vocab' | 'char') => (m === 'vocab' ? st.vocab.newCards : st[m].fresh);
  const dueM = order.find((m) => st[m].due > 0);
  const newM = order.find((m) => fresh(m) > 0);
  const next = dueM ? { module: dueM, href: MODULE_HREF[dueM], kind: 'due' as const } : newM ? { module: newM, href: MODULE_HREF[newM], kind: 'new' as const } : null;
  return { vocab, read, char, next };
}
