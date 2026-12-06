/**
 * Lektionen: feste Inhalte je Stufe, aus den vorhandenen Feldern (Niveau, Schwierigkeit, Typ) abgeleitet.
 * Es werden keine Inhalte erfunden – nur gruppiert. Große Stufen werden in Teile (≤ MAX_*) geteilt.
 */
import type { ContentPackage } from '../content/schema';
import { CHAR_FACET, CHAR_MODULE, practiceChars } from '../chars/chars';
import { isLearnable } from '../content/load';
import { VOCAB_FACETS, type Settings, type VocabFacet } from '../lib/settings';
import { FACET_ORDER, VOCAB_MODULE } from '../vocab/vocab';
import { READ_FACET, READ_MODULE, readItems } from '../read/read';
import { SPEAK_FACET, SPEAK_MODULE, speakItems } from '../speak/speak';

export const LISTEN_MODULE = 'listen';
export const LISTEN_FACET = 'listen_item';
import { endOfLearningDay } from './time';
import { isSitting, PASS_RATIO, recheckDue, refreshDue } from './engine';
import type { LessonRecord, ModuleId, Progress } from './types';

/** höchstens 8 Wörter je Vokabel-Lektion (bei 4 Richtungen ≤ 32 Aufgaben) */
export const MAX_VOCAB_PER_LESSON = 8;
/** Zuschnitt bis Etappe 3 (für die Überführung bestandener Lektionen) */
export const OLD_MAX_VOCAB_PER_LESSON = 15;
/** Persönliche Lektion „Meine Wörter“ */
export const MY_LESSON_ID = 'vocab:mine';
/** Abschlusstest „Meine Wörter“ ab so vielen Wörtern */
export const MY_TEST_MIN = 10;
export const MAX_READ_PER_LESSON = 20;
/** Sprechen: höchstens 15 Aufgaben je Lektion */
export const MAX_SPEAK_PER_LESSON = 15;
/** Wörter, die innerhalb einer Lektion gemeinsam in allen Richtungen eingeführt werden */
export const VOCAB_BLOCK = 4;

export const makeCardId = (module: string, itemId: string, facet: string) => `${module}:${itemId}:${facet}`;

export interface Lesson {
  id: string;
  module: ModuleId;
  level: string;
  stufe: number;
  part: number;
  parts: number;
  /** z. B. „A1 · Stufe 1 · Teil 2“ */
  title: string;
  /** Inhaltsangabe, z. B. „Wörter 16–30“ */
  sub: string;
  items: string[];
  facets: string[];
  /** Karten (Item × Facette) in Einführungsreihenfolge */
  cardIds: string[];
  /** Position in der Kette des Moduls (0-basiert) */
  index: number;
  /** nur Lesen: Art je Item (für die Testauswahl) */
  kinds?: Record<string, string>;
  /** persönliche Lektion („Meine Wörter“): immer frei, nicht Teil der Kette */
  personal?: boolean;
}

/** Aufteilung in möglichst gleich große Teile mit höchstens `max` Einträgen (Größen unterscheiden sich um höchstens 1) */
export function splitEven<T>(list: T[], max: number): T[][] {
  if (!list.length) return [];
  const n = Math.ceil(list.length / max);
  const base = Math.floor(list.length / n);
  const extra = list.length % n;
  const out: T[][] = [];
  let at = 0;
  for (let i = 0; i < n; i++) {
    const size = base + (i < extra ? 1 : 0);
    out.push(list.slice(at, at + size));
    at += size;
  }
  return out;
}

/** Aufteilung bis Etappe 3 (feste Teilgröße, letzter Teil kleiner) – nur für die Überführung alter Lektions-IDs */
export function splitCeil<T>(list: T[], max: number): T[][] {
  if (!list.length) return [];
  const n = Math.ceil(list.length / max);
  const size = Math.ceil(list.length / n);
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

export function enabledVocabFacets(s: Settings): VocabFacet[] {
  return VOCAB_FACETS.filter((f) => s.vocabFacets[f]);
}

function partTitle(level: string, stufe: number, part: number, parts: number): string {
  return `${level} · Stufe ${stufe}${parts > 1 ? ` · Teil ${part}` : ''}`;
}

function vocabCardIds(items: string[], facets: string[]): string[] {
  // je VOCAB_BLOCK Wörter in allen Richtungen, dann die nächsten
  const cardIds: string[] = [];
  for (let b = 0; b < items.length; b += VOCAB_BLOCK)
    for (const f of facets) for (const id of items.slice(b, b + VOCAB_BLOCK)) cardIds.push(makeCardId(VOCAB_MODULE, id, f));
  return cardIds;
}

/**
 * Vokabel-Lektionen: Stufe = Schwierigkeit, Reihenfolge der Daten (IDs), Eigennamen ausgenommen.
 * IDs `vocab:<Niveau>:s<Stufe>:t<Teil>` (bis Etappe 3: `…:p<Teil>` bei 15 Wörtern, siehe remapVocabRecords).
 */
export function vocabLessons(pkg: ContentPackage, s: Settings, max = MAX_VOCAB_PER_LESSON, tag = 't'): Omit<Lesson, 'index'>[] {
  const facets = FACET_ORDER.filter((f) => enabledVocabFacets(s).includes(f));
  const learnable = pkg.vocab.filter(isLearnable);
  const out: Omit<Lesson, 'index'>[] = [];
  const keys = [...new Set(learnable.map((v) => `${v.level}|${v.difficulty}`))].sort();
  for (const key of keys) {
    const [level, d] = key.split('|');
    const words = learnable.filter((v) => v.level === level && v.difficulty === Number(d)).sort((a, b) => a.id.localeCompare(b.id));
    const chunks = tag === 'p' ? splitCeil(words, max) : splitEven(words, max);
    let from = 1;
    chunks.forEach((chunk, i) => {
      const items = chunk.map((v) => v.id);
      const cardIds = vocabCardIds(items, facets);
      out.push({
        id: `vocab:${level}:s${d}:${tag}${i + 1}`,
        module: 'vocab',
        level,
        stufe: Number(d),
        part: i + 1,
        parts: chunks.length,
        title: partTitle(level, Number(d), i + 1, chunks.length),
        sub: `Wörter ${from}–${from + items.length - 1} von ${words.length}`,
        items,
        facets,
        cardIds,
      });
      from += items.length;
    });
  }
  return out;
}

/** Persönliche Lektion „Meine Wörter“ (aus Lesen/Hören übernommene Wörter, gleicher Lernstand wie die reguläre Lektion) */
export function myLesson(pkg: ContentPackage, s: Settings, wordIds: string[]): Lesson {
  const facets = FACET_ORDER.filter((f) => enabledVocabFacets(s).includes(f));
  const known = new Map(pkg.vocab.map((v) => [v.id, v]));
  const items = wordIds.filter((id, i) => wordIds.indexOf(id) === i && known.has(id) && isLearnable(known.get(id)!));
  return {
    id: MY_LESSON_ID,
    module: 'vocab',
    level: 'A1',
    stufe: 0,
    part: 1,
    parts: 1,
    title: 'Meine Wörter',
    sub: items.length ? `${items.length} übernommene ${items.length === 1 ? 'Wort' : 'Wörter'}` : 'Noch keine Wörter übernommen',
    items,
    facets,
    cardIds: vocabCardIds(items, facets),
    index: -1,
    personal: true,
  };
}

/**
 * Bestandene Vokabel-Lektionen des alten Zuschnitts (15 Wörter, IDs …:p<n>) auf den neuen übertragen:
 * Eine neue Lektion gilt als bestanden, wenn alle ihre Wörter in bestandenen alten Lektionen lagen.
 * Liefert nur fehlende neue Einträge (idempotent); alte Einträge bleiben unverändert liegen.
 */
export function remapVocabRecords(pkg: ContentPackage, s: Settings, records: Map<string, LessonRecord>, now: number): LessonRecord[] {
  const old = vocabLessons(pkg, s, OLD_MAX_VOCAB_PER_LESSON, 'p');
  const passedAt = new Map<string, number>();
  for (const l of old) {
    const r = records.get(l.id);
    if (r?.passedAt) for (const it of l.items) passedAt.set(it, Math.max(passedAt.get(it) ?? 0, r.passedAt));
  }
  if (!passedAt.size) return [];
  const out: LessonRecord[] = [];
  for (const l of vocabLessons(pkg, s)) {
    if (records.has(l.id) || !l.items.length || !l.items.every((it) => passedAt.has(it))) continue;
    const at = Math.max(...l.items.map((it) => passedAt.get(it)!));
    out.push({ id: l.id, passedAt: at, attempts: 0, lastScore: null, bestScore: null, lastTestAt: null, updatedAt: now });
  }
  return out;
}

/** Lese- bzw. Hör-Lektionen: Stufe = Schwierigkeit; Sätze vor Dialogen vor Geschichten (gleicher Zuschnitt). */
export function readLessons(pkg: ContentPackage, module: 'read' | 'listen' = 'read'): Omit<Lesson, 'index'>[] {
  const facet = module === 'read' ? READ_FACET : LISTEN_FACET;
  const mod = module === 'read' ? READ_MODULE : LISTEN_MODULE;
  const items = readItems(pkg);
  const out: Omit<Lesson, 'index'>[] = [];
  const keys = [...new Set(items.map((i) => `${i.data.level}|${i.data.difficulty}`))].sort();
  for (const key of keys) {
    const [level, d] = key.split('|');
    const list = items.filter((i) => i.data.level === level && i.data.difficulty === Number(d));
    const chunks = splitEven(list, MAX_READ_PER_LESSON);
    chunks.forEach((chunk, i) => {
      const kinds: Record<string, string> = {};
      for (const it of chunk) kinds[it.id] = it.kind;
      const n = (k: string) => chunk.filter((c) => c.kind === k).length;
      const sub = [
        n('sentence') ? `${n('sentence')} Sätze` : '',
        n('dialogue') ? `${n('dialogue')} Dialog${n('dialogue') > 1 ? 'e' : ''}` : '',
        n('story') ? `${n('story')} Geschichte${n('story') > 1 ? 'n' : ''}` : '',
      ].filter(Boolean).join(' · ');
      out.push({
        id: `${mod}:${level}:s${d}:p${i + 1}`,
        module,
        level,
        stufe: Number(d),
        part: i + 1,
        parts: chunks.length,
        title: partTitle(level, Number(d), i + 1, chunks.length),
        sub,
        items: chunk.map((c) => c.id),
        facets: [facet],
        cardIds: chunk.map((c) => makeCardId(mod, c.id, facet)),
        kinds,
      });
    });
  }
  return out;
}

/** Sprech-Lektionen: Stufe = Schwierigkeit; Sätze vor Dialogzeilen; Teile ≤ MAX_SPEAK_PER_LESSON. */
export function speakLessons(pkg: ContentPackage): Omit<Lesson, 'index'>[] {
  const items = speakItems(pkg);
  const out: Omit<Lesson, 'index'>[] = [];
  const keys = [...new Set(items.map((i) => `${i.level}|${i.difficulty}`))].sort();
  for (const key of keys) {
    const [level, d] = key.split('|');
    const list = items.filter((i) => i.level === level && i.difficulty === Number(d));
    const chunks = splitEven(list, MAX_SPEAK_PER_LESSON);
    chunks.forEach((chunk, i) => {
      const kinds: Record<string, string> = {};
      for (const it of chunk) kinds[it.id] = it.kind;
      const ns = chunk.filter((c) => c.kind === 'sentence').length;
      const nt = chunk.length - ns;
      out.push({
        id: `speak:${level}:s${d}:p${i + 1}`,
        module: 'speak',
        level,
        stufe: Number(d),
        part: i + 1,
        parts: chunks.length,
        title: partTitle(level, Number(d), i + 1, chunks.length),
        sub: [ns ? `${ns} Sätze` : '', nt ? `${nt} Dialogzeile${nt > 1 ? 'n' : ''}` : ''].filter(Boolean).join(' · '),
        items: chunk.map((c) => c.id),
        facets: [SPEAK_FACET],
        cardIds: chunk.map((c) => makeCardId(SPEAK_MODULE, c.id, SPEAK_FACET)),
        kinds,
      });
    });
  }
  return out;
}

/** Positionsblöcke der Buchstaben in Datenreihenfolge (Vokale, Konsonanten, Matras) */
export const CHAR_BLOCKS: { type: 'vowel' | 'consonant' | 'matra'; from: number; to: number; name: string }[] = [
  { type: 'vowel', from: 0, to: 6, name: 'Vokale 1' },
  { type: 'vowel', from: 6, to: 11, name: 'Vokale 2' },
  { type: 'consonant', from: 0, to: 10, name: 'Konsonanten 1' },
  { type: 'consonant', from: 10, to: 20, name: 'Konsonanten 2' },
  { type: 'consonant', from: 20, to: 33, name: 'Konsonanten 3' },
  { type: 'matra', from: 0, to: 5, name: 'Matras 1' },
  { type: 'matra', from: 5, to: 10, name: 'Matras 2' },
];

export function charLessons(pkg: ContentPackage): Omit<Lesson, 'index'>[] {
  const all = practiceChars(pkg.characters);
  const out: Omit<Lesson, 'index'>[] = [];
  const used = new Set<string>();
  CHAR_BLOCKS.forEach((b, i) => {
    const list = all.filter((c) => c.type === b.type).slice(b.from, b.to);
    if (!list.length) return;
    list.forEach((c) => used.add(c.id));
    const glyphs = list.map((c) => c.glyph);
    out.push({
      id: `char:${b.type}:${i + 1}`,
      module: 'char',
      level: list[0].level,
      stufe: list[0].stage ?? 1,
      part: i + 1,
      parts: CHAR_BLOCKS.length,
      title: `Buchstaben · ${b.name}`,
      sub: b.type === 'matra' ? `Matras ${glyphs.join(' ')}` : glyphs.join(' '),
      items: list.map((c) => c.id),
      facets: [CHAR_FACET],
      cardIds: list.map((c) => makeCardId(CHAR_MODULE, c.id, CHAR_FACET)),
    });
  });
  // Zeichen jenseits der festen Blöcke (falls die Daten wachsen): eigene Lektion je Typ, nichts geht verloren
  for (const type of ['vowel', 'consonant', 'matra'] as const) {
    const rest = all.filter((c) => c.type === type && !used.has(c.id));
    if (!rest.length) continue;
    const n = out.length + 1;
    out.push({
      id: `char:${type}:rest`,
      module: 'char',
      level: rest[0].level,
      stufe: rest[0].stage ?? 1,
      part: n,
      parts: n,
      title: `Buchstaben · ${type === 'vowel' ? 'weitere Vokale' : type === 'consonant' ? 'weitere Konsonanten' : 'weitere Matras'}`,
      sub: rest.map((c) => c.glyph).join(' '),
      items: rest.map((c) => c.id),
      facets: [CHAR_FACET],
      cardIds: rest.map((c) => makeCardId(CHAR_MODULE, c.id, CHAR_FACET)),
    });
  }
  return out;
}

/** Alle Lektionen je Modul, in Kettenreihenfolge */
export function buildLessons(pkg: ContentPackage, s: Settings): Record<ModuleId, Lesson[]> {
  const idx = (l: Omit<Lesson, 'index'>[]): Lesson[] => l.map((x, index) => ({ ...x, index }));
  return {
    vocab: idx(vocabLessons(pkg, s)),
    read: idx(readLessons(pkg)),
    char: idx(charLessons(pkg)),
    listen: idx(readLessons(pkg, 'listen')),
    speak: idx(speakLessons(pkg)),
  };
}

export const MODULE_LABEL: Record<ModuleId, string> = { vocab: 'Vokabeln', read: 'Lesen', char: 'Buchstaben', listen: 'Hören', speak: 'Sprechen' };
export const MODULES: ModuleId[] = ['char', 'vocab', 'read', 'listen', 'speak'];

// ---------------------------------------------------------------------------
// Stand einer Lektion
// ---------------------------------------------------------------------------

export type LessonPhase = 'locked' | 'new' | 'learning' | 'test-ready' | 'passed';

export interface LessonStatus {
  lesson: Lesson;
  total: number;
  /** Aufgaben, die sitzen (richtig beantwortet bzw. gefestigt) */
  sitting: number;
  /** Aufgaben, die noch nicht begonnen sind */
  fresh: number;
  /** Aufgaben, die zuletzt falsch waren */
  open: number;
  /** Kontrolle „gestern falsch“ fällig */
  recheck: number;
  /** Auffrischung fällig (nur bestandene Lektionen) */
  refresh: number;
  passed: boolean;
  unlocked: boolean;
  allSit: boolean;
  phase: LessonPhase;
  bestScore: number | null;
  attempts: number;
  /** Abschlusstest möglich (alles sitzt oder schon bestanden; „Meine Wörter“ erst ab MY_TEST_MIN Wörtern) */
  canTest: boolean;
}

export function lessonStatus(
  lesson: Lesson,
  progress: Map<string, Progress>,
  records: Map<string, LessonRecord>,
  unlocked: boolean,
  now: number,
): LessonStatus {
  let sitting = 0, fresh = 0, open = 0, recheck = 0, refresh = 0;
  for (const id of lesson.cardIds) {
    const p = progress.get(id);
    if (!p || p.status === 'new') fresh++;
    else if (p.status === 'open') open++;
    if (isSitting(p)) sitting++;
    if (p && recheckDue(p, now)) recheck++;
    if (p && refreshDue(p, now)) refresh++;
  }
  const rec = records.get(lesson.id);
  const passed = !!rec?.passedAt;
  const total = lesson.cardIds.length;
  const allSit = total > 0 && sitting === total;
  const bigEnough = !lesson.personal || lesson.items.length >= MY_TEST_MIN;
  const canTest = unlocked && bigEnough && total > 0 && (allSit || passed);
  const phase: LessonPhase = !unlocked ? 'locked' : passed ? 'passed' : allSit && bigEnough ? 'test-ready' : sitting + open > 0 ? 'learning' : 'new';
  return {
    lesson, total, sitting, fresh, open, recheck, refresh, passed, unlocked, allSit, phase, canTest,
    bestScore: rec?.bestScore ?? null,
    attempts: rec?.attempts ?? 0,
  };
}

/** Kette: erste Lektion frei, jede weitere nach bestandenem Test der vorigen. */
export function moduleStatuses(
  lessons: Lesson[],
  progress: Map<string, Progress>,
  records: Map<string, LessonRecord>,
  unlockAll: boolean,
  now: number,
): LessonStatus[] {
  const out: LessonStatus[] = [];
  lessons.forEach((l, i) => {
    const prevPassed = i === 0 || !!records.get(lessons[i - 1].id)?.passedAt;
    out.push(lessonStatus(l, progress, records, unlockAll || prevPassed, now));
  });
  return out;
}

/** Aktuelle Lektion: die erste, die noch nicht bestanden und freigeschaltet ist; sonst die letzte. */
export function currentLesson(statuses: LessonStatus[]): LessonStatus | null {
  if (!statuses.length) return null;
  return statuses.find((s) => s.unlocked && !s.passed) ?? statuses[statuses.length - 1];
}

/** Auffrischungen (nur Karten bestandener Lektionen, die heute fällig sind) */
export function refreshCards(statuses: LessonStatus[], progress: Map<string, Progress>, now: number): Progress[] {
  const out: Progress[] = [];
  const seen = new Set<string>();
  for (const st of statuses) {
    if (!st.passed) continue;
    for (const id of st.lesson.cardIds) {
      const p = progress.get(id);
      if (p && !seen.has(id) && refreshDue(p, now)) (seen.add(id), out.push(p));
    }
  }
  return out.sort((a, b) => (a.dueAt ?? 0) - (b.dueAt ?? 0));
}

export function nextRefreshAt(statuses: LessonStatus[], progress: Map<string, Progress>, now: number): number | null {
  let min: number | null = null;
  for (const st of statuses) {
    if (!st.passed) continue;
    for (const id of st.lesson.cardIds) {
      const p = progress.get(id);
      if (p?.status === 'mastered' && p.dueAt !== null && p.dueAt >= endOfLearningDay(now)) min = min === null ? p.dueAt : Math.min(min, p.dueAt);
    }
  }
  return min;
}

export { PASS_RATIO };
