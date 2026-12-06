/**
 * Toleranter Vergleich von Spracherkennung und Soll-Satz (ohne KI).
 * Normalisierung: Unicode NFC, Satzzeichen weg, Nukta weg (क़ → क), Chandrabindu → Anusvara,
 * ZWJ/ZWNJ weg, Kleinschreibung (Lateinisch) und Diakritika weg (für Umschrift-Ergebnisse).
 * Bewertung: Wörter werden unabhängig von der Reihenfolge einander zugeordnet (Token-Ähnlichkeit über
 * Editierdistanz); die Reihenfolge zählt nur leicht.
 */

const PUNCT = /[\u0964\u0965.,!?;:"'“”‘’()[\]{}\-–—…/\\|]+/gu;
/** क़ ख़ ग़ ज़ ड़ ढ़ फ़ य़ (U+0958–U+095F) → Grundzeichen */
const NUKTA_PRE: Record<string, string> = {
  '\u0958': '\u0915', '\u0959': '\u0916', '\u095A': '\u0917', '\u095B': '\u091C',
  '\u095C': '\u0921', '\u095D': '\u0922', '\u095E': '\u092B', '\u095F': '\u092F',
};

export function normalizeHi(text: string): string {
  let t = text.normalize('NFC');
  t = t.replace(/[\u0958-\u095F]/gu, (c) => NUKTA_PRE[c] ?? c);
  t = t.replace(/\u093C/gu, ''); // Nukta
  t = t.replace(/\u0901/gu, '\u0902'); // Chandrabindu → Anusvara
  t = t.replace(/[\u200C\u200D]/gu, '');
  t = t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/gu, '').normalize('NFC'); // nur Latein betroffen
  t = t.replace(PUNCT, ' ');
  return t.replace(/\s+/gu, ' ').trim();
}

export const tokens = (text: string): string[] => (normalizeHi(text) ? normalizeHi(text).split(' ') : []);

export function levenshtein(a: string, b: string): number {
  const A = [...a], B = [...b];
  if (!A.length) return B.length;
  if (!B.length) return A.length;
  let prev = Array.from({ length: B.length + 1 }, (_, i) => i);
  for (let i = 1; i <= A.length; i++) {
    const cur = [i];
    for (let j = 1; j <= B.length; j++)
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[B.length];
}

/** Ähnlichkeit zweier Wörter 0…1 */
export function tokenSim(a: string, b: string): number {
  if (a === b) return 1;
  const n = Math.max([...a].length, [...b].length);
  return n ? 1 - levenshtein(a, b) / n : 1;
}

export interface MatchResult {
  /** 0…1 */
  score: number;
  /** je Soll-Wort: getroffen? */
  hits: boolean[];
  targetTokens: string[];
  saidTokens: string[];
}

/** Ab dieser Wortähnlichkeit gilt ein Wort als getroffen */
export const TOKEN_HIT = 0.75;
/** Vorschlag „Richtig“ ab diesem Gesamtwert */
export const SPEAK_PASS = 0.8;

export function matchTokens(said: string, target: string): MatchResult {
  const S = tokens(said);
  const T = tokens(target);
  if (!T.length) return { score: S.length ? 0 : 1, hits: [], targetTokens: T, saidTokens: S };
  // gierige 1:1-Zuordnung nach bester Ähnlichkeit (reihenfolgeunabhängig)
  const pairs: { i: number; j: number; s: number }[] = [];
  T.forEach((t, i) => S.forEach((s, j) => pairs.push({ i, j, s: tokenSim(t, s) })));
  pairs.sort((a, b) => b.s - a.s || Math.abs(a.i - a.j) - Math.abs(b.i - b.j));
  const usedT = new Set<number>(), usedS = new Set<number>();
  const matchOf = new Map<number, { j: number; s: number }>();
  for (const p of pairs) {
    if (usedT.has(p.i) || usedS.has(p.j) || p.s < 0.5) continue;
    usedT.add(p.i);
    usedS.add(p.j);
    matchOf.set(p.i, { j: p.j, s: p.s });
  }
  let sum = 0;
  for (const m of matchOf.values()) sum += m.s;
  // Zusätzliche (nicht zugeordnete) gesprochene Wörter mindern leicht
  const extra = S.length - matchOf.size;
  let score = sum / (T.length + 0.5 * Math.max(0, extra));
  // Reihenfolge: leichte Minderung für vertauschte Paare (höchstens 10 %)
  const seq = [...matchOf.entries()].sort((a, b) => a[0] - b[0]).map(([, m]) => m.j);
  let inversions = 0;
  for (let a = 0; a < seq.length; a++) for (let b = a + 1; b < seq.length; b++) if (seq[a] > seq[b]) inversions++;
  const maxInv = (seq.length * (seq.length - 1)) / 2;
  if (maxInv > 0) score *= 1 - 0.1 * (inversions / maxInv);
  const hits = T.map((_, i) => (matchOf.get(i)?.s ?? 0) >= TOKEN_HIT);
  return { score: Math.max(0, Math.min(1, score)), hits, targetTokens: T, saidTokens: S };
}

export interface SpeechTarget {
  hi: string;
  variants?: string[];
  /** Umschrift (falls die Erkennung lateinisch liefert) */
  translit?: { de: string; iast: string };
}

const hasDeva = (s: string) => /[\u0900-\u097F]/u.test(s);

export interface SpeechVerdict {
  score: number;
  ok: boolean;
  /** beste erkannte Alternative */
  said: string;
  /** Vergleichstext, der am besten passt */
  against: string;
  match: MatchResult;
}

/** Bestes Ergebnis über alle Erkennungs-Alternativen und alle akzeptierten Formen. */
export function judgeSpeech(alternatives: string[], target: SpeechTarget): SpeechVerdict {
  let best: SpeechVerdict | null = null;
  for (const said of alternatives.filter((a) => a && a.trim())) {
    const forms = hasDeva(said)
      ? [target.hi, ...(target.variants ?? [])]
      : [target.translit?.iast, target.translit?.de].filter((x): x is string => !!x);
    for (const f of forms) {
      const m = matchTokens(said, f);
      if (!best || m.score > best.score) best = { score: m.score, ok: m.score >= SPEAK_PASS, said, against: f, match: m };
    }
  }
  return best ?? { score: 0, ok: false, said: '', against: target.hi, match: matchTokens('', target.hi) };
}
