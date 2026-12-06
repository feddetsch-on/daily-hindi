/** Buchstaben-Modul: Gruppen, Karten, Hilfen (Lektionen siehe lesson/lessons.ts). */
import type { Character } from '../content/schema';
import type { Settings } from '../lib/settings';
import { translitForced } from '../lib/text';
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
