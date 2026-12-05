/** Buchstaben-Modul: Gruppen, Karten, neue Zeichen pro Tag, Zahlen. */
import type { Character } from '../content/schema';
import type { ReviewLogEntry } from '../db/types';
import type { Settings } from '../lib/settings';
import { translitForced } from '../lib/text';
import { dueToday } from '../srs/queue';
import { type Card, isConsolidated, newCard } from '../srs/srs';
import { introducedToday } from '../vocab/vocab';
import type { Stroke } from './match';

export const CHAR_MODULE = 'char';
export const CHAR_FACET = 'write';
/** Träger für Matras (wie in den Strichdaten: Silbe क + Matra) */
export const CARRIER_ID = 'char.ka';
export const CARRIER = 'क';

export type CharGroup = 'vowel' | 'consonant' | 'matra';
export const CHAR_GROUPS: { value: CharGroup; label: string }[] = [
  { value: 'vowel', label: 'Vokale' },
  { value: 'consonant', label: 'Konsonanten' },
  { value: 'matra', label: 'Matras' },
];

export const charCardId = (id: string) => `${CHAR_MODULE}:${id}:${CHAR_FACET}`;

/** Nur Standard-Vokale, -Konsonanten und Matras (keine Konjunkte/Zeichen im MVP) */
export function practiceChars(chars: Character[], group?: CharGroup): Character[] {
  return chars.filter((c) => (c.type === 'vowel' || c.type === 'consonant' || c.type === 'matra') && (!group || c.type === group));
}

/** Was gezeichnet bzw. angezeigt wird: bei Matras die Silbe क + Matra */
export function displayText(c: Character): string {
  return c.type === 'matra' ? CARRIER + c.glyph : c.glyph;
}

/** Referenzstriche als Punktlisten (Reihenfolge laut Daten) */
export function refStrokes(c: Character): Stroke[] {
  return [...c.strokes].sort((a, b) => a.order - b.order).map((s) => s.points as Stroke);
}

/**
 * Vorgabe-Lautschrift. Bei „Umschrift aus“ trotzdem deutschfreundlich (die Aufgabe braucht eine Vorgabe).
 * Matras: Lautschrift des Trägers ohne inhärentes „a“ + Lautschrift der Matra, z. B. k + i → „ki“.
 */
export function promptTranslit(c: Character, carrier: Character | undefined, s: Settings): string {
  const own = translitForced(c.translit, s);
  if (c.type !== 'matra' || !carrier) return own;
  const k = translitForced(carrier.translit, s).replace(/a$/, '');
  return k + own;
}

export function charCards(cards: Iterable<Card>, ids: Set<string>): Card[] {
  return [...cards].filter((c) => c.module === CHAR_MODULE && ids.has(c.itemId));
}

/** Neue Zeichen für heute (Datenreihenfolge innerhalb der Gruppe), Limit „Neue Zeichen pro Tag“ */
export function planNewChars(
  chars: Character[],
  cards: Map<string, Card>,
  s: Settings,
  log: ReviewLogEntry[],
  now: number,
  group?: CharGroup,
): Card[] {
  const budget = Math.max(0, s.newCharsPerDay - introducedToday(log, now, CHAR_MODULE).size);
  const out: Card[] = [];
  for (const c of practiceChars(chars, group)) {
    if (out.length >= budget) break;
    if (!cards.has(charCardId(c.id))) out.push(newCard(c.id, CHAR_FACET, CHAR_MODULE, now));
  }
  return out;
}

export interface CharStats {
  due: number;
  fresh: number;
  total: number;
  started: number;
  consolidatedShare: number;
}

export function charStats(chars: Character[], cards: Map<string, Card>, s: Settings, log: ReviewLogEntry[], now: number, group?: CharGroup): CharStats {
  const list = practiceChars(chars, group);
  const mine = charCards(cards.values(), new Set(list.map((c) => c.id)));
  return {
    due: dueToday(mine, now).length,
    fresh: planNewChars(chars, cards, s, log, now, group).length,
    total: list.length,
    started: mine.filter((c) => c.state !== 'new').length,
    consolidatedShare: list.length ? mine.filter(isConsolidated).length / list.length : 0,
  };
}
