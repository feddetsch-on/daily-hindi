import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readContentDir } from '../content-plugin';
import { CHAR_MODULE, charCardId, charStats, planNewChars, practiceChars, promptTranslit, displayText, refStrokes } from '../src/chars/chars';
import { validatePackage } from '../src/content/schema';
import type { ReviewLogEntry } from '../src/db/types';
import { DEFAULT_SETTINGS } from '../src/lib/settings';
import { newBudgets, todayOverview } from '../src/lib/today';
import { planNewRead, readCardId, readItems, segmentItem, segmentTexts, suggestReadGrade, READ_MODULE } from '../src/read/read';
import { newCard, review, type Card } from '../src/srs/srs';
import { cardId, enabledFacets, introducedToday, planNew, VOCAB_MODULE } from '../src/vocab/vocab';

const pkg = validatePackage(readContentDir(resolve(__dirname, '../../daten'))).pkg!;
const T0 = new Date(2026, 11, 5, 10).getTime();
const s = DEFAULT_SETTINGS;
const ch = (id: string) => pkg.characters.find((c) => c.id === id)!;

function logFor(c: Card, ts: number): ReviewLogEntry {
  return { id: `${ts}`, cardId: c.id, itemId: c.itemId, module: c.module, facet: c.facet, grade: 2, ts, durationMs: 1000, prevState: 'new', prevIntervalDays: 0, newIntervalDays: 0, newDue: ts, wasNew: true };
}

describe('Buchstaben', () => {
  it('Gruppen: 11 Vokale, 33 Konsonanten, 10 Matras, keine Konjunkte', () => {
    expect(practiceChars(pkg.characters, 'vowel')).toHaveLength(11);
    expect(practiceChars(pkg.characters, 'consonant')).toHaveLength(33);
    expect(practiceChars(pkg.characters, 'matra')).toHaveLength(10);
    expect(practiceChars(pkg.characters).some((c) => c.type === 'conjunct')).toBe(false);
  });
  it('Vorgabe-Lautschrift: Matras am Träger क ohne inhärentes a', () => {
    const ka = ch('char.ka');
    expect(promptTranslit(ch('char.matra.i'), ka, s)).toBe('ki');
    expect(promptTranslit(ch('char.matra.aa'), ka, s)).toBe('kaa');
    expect(promptTranslit(ch('char.matra.aa'), ka, { ...s, translitMode: 'iast' })).toBe('kā');
    // Umschrift aus: Aufgabe braucht trotzdem eine Vorgabe
    expect(promptTranslit(ch('char.kha'), ka, { ...s, translitMode: 'off' })).toBe(ch('char.kha').translit.de);
    expect(displayText(ch('char.matra.i'))).toBe('कि');
  });
  it('Referenzstriche nach order sortiert', () => {
    const r = refStrokes(ch('char.a'));
    expect(r.length).toBe(ch('char.a').strokes.length);
    expect(r[0]).toEqual([...ch('char.a').strokes].sort((a, b) => a.order - b.order)[0].points);
  });
  it('neue Zeichen pro Tag begrenzt, heutige Einführungen zählen', () => {
    const plan = planNewChars(pkg.characters, new Map(), s, [], T0, 'consonant');
    expect(plan).toHaveLength(s.newCharsPerDay);
    expect(plan[0].itemId).toBe('char.ka');
    const c = review(newCard('char.ka', 'write', CHAR_MODULE, T0), 2, T0);
    const cards = new Map([[c.id, c]]);
    const p2 = planNewChars(pkg.characters, cards, s, [logFor(c, T0)], T0 + 1000, 'consonant');
    expect(p2).toHaveLength(s.newCharsPerDay - 1);
    expect(p2.some((x) => x.id === charCardId('char.ka'))).toBe(false);
    expect(charStats(pkg.characters, cards, s, [logFor(c, T0)], T0 + 1000).started).toBe(1);
  });
});

describe('Lesen', () => {
  const items = readItems(pkg);
  it('alle Texte: jedes Token einem Wort aus words zugeordnet, alle Wörter benutzt', () => {
    for (const it of items) {
      const r = segmentItem(it);
      expect(r.unmatched, it.id).toBe(0);
      const used = r.segments.flat().filter((x) => x.word !== undefined).length;
      const total = it.kind === 'story' ? it.data.paragraphs.reduce((n, p) => n + p.words.length, 0) : it.data.words.length;
      expect(used, it.id).toBe(total);
    }
  });
  it('Segmentierung: Satzzeichen bleiben Text, Wortreihenfolge über Dialogzüge', () => {
    const w = [{ hi: 'नमस्ते' }, { hi: 'धन्यवाद' }];
    const r = segmentTexts(['नमस्ते!', 'धन्यवाद।'], w);
    expect(r.segments[0]).toEqual([{ text: 'नमस्ते', word: 0 }, { text: '!' }]);
    expect(r.segments[1][0]).toEqual({ text: 'धन्यवाद', word: 1 });
    expect(segmentTexts(['अज्ञात शब्द'], [{ hi: 'और' }]).unmatched).toBe(2);
  });
  it('Fragen: tf mit zwei Optionen, Antwort ist ein gültiger Index', () => {
    for (const it of items)
      for (const q of it.data.questions) {
        expect(q.answer).toBeLessThan(q.options.length);
        if (q.type === 'tf') expect(q.options.map((o) => o.de)).toEqual(['richtig', 'falsch']);
      }
  });
  it('Bewertungsvorschlag nach Fragen', () => {
    expect(suggestReadGrade(2, 2)).toBe(2);
    expect(suggestReadGrade(0, 0)).toBe(2);
    expect(suggestReadGrade(2, 3)).toBe(1);
    expect(suggestReadGrade(1, 2)).toBe(0);
    expect(suggestReadGrade(0, 1)).toBe(0);
  });
  it('neue Texte nur im Filter und im Budget, leichte zuerst', () => {
    const p = planNewRead(items, new Map(), s, 3, T0);
    expect(p).toHaveLength(3);
    for (const c of p) expect(items.find((i) => i.id === c.itemId)!.data.difficulty).toBeLessThanOrEqual(s.maxDifficulty);
    expect(items.find((i) => i.id === p[0].itemId)!.data.difficulty).toBe(1);
    expect(planNewRead(items, new Map(), s, 0, T0)).toHaveLength(0);
    const nur = planNewRead(items, new Map(), s, 5, T0, 'dialogue');
    expect(nur.every((c) => c.itemId.startsWith('dlg.'))).toBe(true);
  });
  it('falsch gelöster Text kommt über das SRS wieder (Lernschritt)', () => {
    const c = review(newCard('sent.a1.001', 'read_item', READ_MODULE, T0), 0, T0);
    expect(c.id).toBe(readCardId('sent.a1.001'));
    expect(c.state).toBe('learning');
    expect(c.due).toBeLessThanOrEqual(T0 + 60_000);
  });
});

describe('Gemeinsames Tageslimit & Wort-Tipp', () => {
  it('Lesen bekommt bis zu 2/3 der neuen Items, Vokabeln den Rest', () => {
    const b = newBudgets(pkg, new Map(), s, [], T0);
    expect(b.read).toBe(4);
    const facets = enabledFacets(s);
    const plan = planNew(pkg.vocab, new Map(), s, facets, new Set(), T0, b.vocabOther);
    expect(plan.newWords).toBe(2);
    const ov = todayOverview(pkg, new Map(), s, [], T0);
    expect(ov.read.fresh).toBe(4);
    expect(ov.vocab.newWords).toBe(2);
    expect(ov.next?.module).toBe('read');
  });
  it('per Wort-Tipp übernommene Vokabeln kommen zusätzlich und zählen nicht zum Limit', () => {
    const facets = enabledFacets(s);
    const v = pkg.vocab.find((x) => x.hi === 'घर')!;
    const tapped: Card[] = facets.map((f) => ({ ...newCard(v.id, f, VOCAB_MODULE, T0), origin: 'word-tap' as const }));
    const cards = new Map<string, Card>(tapped.map((c) => [c.id, c]));
    const base = planNew(pkg.vocab, new Map(), s, facets, new Set(), T0);
    const plan = planNew(pkg.vocab, cards, s, facets, new Set(), T0);
    expect(plan.cards.filter((c) => c.itemId === v.id)).toHaveLength(facets.length);
    expect(plan.newWords).toBe(base.newWords);
    // nach der ersten Abfrage: zählt trotzdem nicht als neues Wort
    const r = review(tapped[0], 2, T0);
    cards.set(r.id, r);
    const log = [logFor(r, T0)];
    const p2 = planNew(pkg.vocab, cards, s, facets, introducedToday(log, T0 + 1), T0 + 1);
    expect(p2.newWords).toBe(base.newWords);
    expect(p2.cards.some((c) => c.id === cardId(v.id, facets[1]))).toBe(true);
  });
});
