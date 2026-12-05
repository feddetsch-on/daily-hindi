import type { Translit } from '../content/schema';
import type { Settings } from './settings';

export const POS_LABEL: Record<string, string> = {
  noun: 'Nomen',
  verb: 'Verb',
  adj: 'Adjektiv',
  adv: 'Adverb',
  pron: 'Pronomen',
  postp: 'Postposition',
  num: 'Zahl',
  other: 'Sonstiges',
};

export const TAG_LABEL: Record<string, string> = {
  familie: 'Familie',
  zuhause: 'Zuhause',
  'essen-trinken': 'Essen & Trinken',
  zeit: 'Zeit',
  gegenstand: 'Gegenstand',
  haushalt: 'Haushalt',
  alltag: 'Alltag',
  ort: 'Ort',
  zahl: 'Zahl',
  frage: 'Frage',
  begruessung: 'Begrüßung',
  hoeflichkeit: 'Höflichkeit',
  grammatik: 'Grammatik',
};

/** Lautschrift gemäß Umschrift-Modus; bei „Aus“ null. */
export function translitFor(t: Translit, s: Settings): string | null {
  if (s.translitMode === 'off') return null;
  return s.translitMode === 'iast' ? t.iast : t.de;
}

/** Für Lautschrift-Richtungen braucht es immer eine Umschrift: bei „Aus“ deutschfreundlich. */
export function translitForced(t: Translit, s: Settings): string {
  return s.translitMode === 'iast' ? t.iast : t.de;
}

export function schemeName(s: Settings): string {
  return s.translitMode === 'iast' ? 'IAST' : 'deutschfreundlich';
}

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const MON = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];
const MONTHS_LONG = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const WD_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

export function shortDate(ts: number): string {
  const d = new Date(ts);
  return `${WD[d.getDay()]}, ${d.getDate()}. ${MON[d.getMonth()]}`;
}

export function longToday(ts: number): string {
  const d = new Date(ts);
  return `${WD_LONG[d.getDay()]}, ${d.getDate()}. ${MONTHS_LONG[d.getMonth()]}`;
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
