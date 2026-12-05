/** Antwortvergleich (Kap. 5b): NFC, Interpunktion ignorieren, tolerant bei Lautschrift. */
import type { Vocab } from '../content/schema';

const PUNCT = /[।॥.,!?;:'"“”„‚‘’()\[\]{}…\-–—_/\\]/gu;

export function normalizeHi(s: string): string {
  return s.normalize('NFC').replace(PUNCT, ' ').replace(/\s+/gu, ' ').trim();
}

/** Lautschrift grob vereinheitlichen: klein, ohne Diakritika, ohne Satzzeichen. */
export function normalizeLatn(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(PUNCT, ' ')
    .replace(/\s+/gu, ' ')
    .trim();
}

/** Noch toleranter: doppelte Vokale zusammenziehen (paani = pani), Leerzeichen ignorieren. */
export function looseLatn(s: string): string {
  return normalizeLatn(s)
    .replace(/([aeiou])\1+/g, '$1')
    .replace(/\s+/g, '');
}

export function matchHi(input: string, v: Vocab): boolean {
  const i = normalizeHi(input);
  if (!i) return false;
  return [v.hi, ...(v.acceptedVariants?.hi ?? [])].some((x) => normalizeHi(x) === i);
}

export function matchLatn(input: string, v: Vocab): boolean {
  const i = looseLatn(input);
  if (!i) return false;
  const candidates = [
    v.translit.de,
    v.translit.iast,
    ...(v.acceptedVariants?.translitDe ?? []),
    ...(v.acceptedVariants?.translitIast ?? []),
  ];
  return candidates.some((c) => looseLatn(c) === i);
}

/** Einfacher, seedbarer Zufall (mulberry32) */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Vier Antwortoptionen (richtig + 3 Ablenker, bevorzugt gleiche Wortart). */
export function buildOptions(target: Vocab, pool: Vocab[], rand: () => number, n = 4): Vocab[] {
  const taken = new Set(target.de.map((d) => d.toLowerCase()));
  const ok = (v: Vocab) =>
    v.id !== target.id && v.hi !== target.hi && !v.de.some((d) => taken.has(d.toLowerCase()));
  const same = shuffle(pool.filter((v) => ok(v) && v.pos === target.pos), rand);
  const other = shuffle(pool.filter((v) => ok(v) && v.pos !== target.pos), rand);
  const picked: Vocab[] = [];
  for (const v of [...same, ...other]) {
    if (picked.length >= n - 1) break;
    if (picked.some((p) => p.de[0].toLowerCase() === v.de[0].toLowerCase() || p.hi === v.hi)) continue;
    picked.push(v);
  }
  return shuffle([target, ...picked], rand);
}
