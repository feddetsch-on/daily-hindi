import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readContentDir } from '../content-plugin';
import { validatePackage } from '../src/content/schema';
import { buildOptions, looseLatn, matchHi, matchLatn, rng } from '../src/lib/answer';
import { DEFAULT_SETTINGS, withinFilter } from '../src/lib/settings';
import { knownCard, review, type Card } from '../src/srs/srs';
import { cardId, enabledFacets, introducedToday, planNew, vocabStats } from '../src/vocab/vocab';
import { suggestGrade } from '../src/screens/VocabSession';

const pkg = validatePackage(readContentDir(resolve(__dirname, '../../daten'))).pkg!;
const T0 = new Date(2026, 11, 5, 10).getTime();
const byHi = (hi: string) => pkg.vocab.find((v) => v.hi === hi)!;

describe('Antwortvergleich', () => {
  it('Devanagari: NFC und Interpunktion egal', () => {
    const pani = byHi('पानी');
    expect(matchHi('पानी', pani)).toBe(true);
    expect(matchHi(' पानी। ', pani)).toBe(true);
    expect(matchHi('पानि', pani)).toBe(false);
    // Nukta zerlegt vs. vorkomponiert
    const v = { ...pani, hi: 'फ़ोन', acceptedVariants: undefined };
    expect(matchHi('\u092B\u093C\u094B\u0928', v)).toBe(true);
    expect(matchHi('\u095E\u094B\u0928', v)).toBe(true);
  });
  it('Lautschrift: tolerant bei Groß/Klein, Diakritika und Doppelvokalen', () => {
    const pani = byHi('पानी');
    for (const s of ['pani', 'Pani', 'paani', 'pānī', 'PAANII']) expect(matchLatn(s, pani)).toBe(true);
    expect(matchLatn('bani', pani)).toBe(false);
    expect(looseLatn('maiṃ')).toBe('maim');
  });
  it('Antwortoptionen: 4 verschiedene, richtige enthalten, keine doppelten Bedeutungen', () => {
    const t = byHi('पानी');
    const opts = buildOptions(t, pkg.vocab, rng(1));
    expect(opts).toHaveLength(4);
    expect(opts.some((o) => o.id === t.id)).toBe(true);
    expect(new Set(opts.map((o) => o.de[0])).size).toBe(4);
  });
  it('Notenvorschlag', () => {
    expect(suggestGrade({ correct: false, ms: 1000 }, 'hi_deva2de')).toBe(0);
    expect(suggestGrade({ correct: true, ms: 2000 }, 'hi_deva2de')).toBe(3);
    expect(suggestGrade({ correct: true, ms: 5000 }, 'hi_deva2de')).toBe(2);
    expect(suggestGrade({ correct: true, ms: 1000 }, 'de2hi_latn')).toBe(2);
  });
});

describe('Neue Karten & Filter', () => {
  const s = DEFAULT_SETTINGS;
  const facets = enabledFacets(s);

  it('Tageslimit zählt Wörter; jedes Wort bringt alle aktiven Richtungen', () => {
    const plan = planNew(pkg.vocab, new Map(), s, facets, new Set(), T0);
    expect(plan.newWords).toBe(6);
    expect(plan.cards).toHaveLength(24);
  });
  it('Eigennamen kommen nie ins SRS', () => {
    const plan = planNew(pkg.vocab, new Map(), { ...s, newPerDay: 30 }, facets, new Set(), T0);
    const ids = new Set(plan.cards.map((c) => c.itemId));
    for (const v of pkg.vocab.filter((v) => v.tags.includes('eigenname'))) expect(ids.has(v.id)).toBe(false);
    // auch bei voller Liste nicht
    const all = planNew(pkg.vocab, new Map(), { ...s, newPerDay: 30 }, facets, new Set(), T0);
    expect(all.cards.every((c) => !pkg.vocab.find((v) => v.id === c.itemId)!.tags.includes('eigenname'))).toBe(true);
  });
  it('Schwierigkeitsfilter gilt für neue Wörter', () => {
    const plan = planNew(pkg.vocab, new Map(), { ...s, maxDifficulty: 1, newPerDay: 30 }, facets, new Set(), T0);
    for (const c of plan.cards) expect(pkg.vocab.find((v) => v.id === c.itemId)!.difficulty).toBe(1);
    expect(withinFilter({ level: 'A1', difficulty: 2 }, { ...s, maxDifficulty: 1 })).toBe(false);
    expect(withinFilter({ level: 'A1', difficulty: 5 }, { ...s, maxLevel: 'A2', maxDifficulty: 1 })).toBe(true);
  });
  it('abgeschaltete Richtungen erscheinen nicht', () => {
    const only = enabledFacets({ ...s, vocabFacets: { ...s.vocabFacets, de2hi_deva: false, hi_latn2de: false } });
    expect(only).toEqual(['hi_deva2de', 'de2hi_latn']);
    const plan = planNew(pkg.vocab, new Map(), s, only, new Set(), T0);
    expect(new Set(plan.cards.map((c) => c.facet))).toEqual(new Set(['hi_deva2de', 'de2hi_latn']));
  });
  it('„kann ich schon“-Wörter sind keine neuen Wörter; heute begonnene Wörter verbrauchen kein weiteres Budget', () => {
    const first = planNew(pkg.vocab, new Map(), s, facets, new Set(), T0);
    const w0 = first.cards[0].itemId;
    const cards = new Map<string, Card>();
    for (const f of facets) cards.set(cardId(w0, f), knownCard(w0, f, 'vocab', T0));
    const plan = planNew(pkg.vocab, cards, s, facets, new Set(), T0);
    expect(plan.cards.some((c) => c.itemId === w0)).toBe(false);
    // Wort w1 heute begonnen (1 Richtung bewertet) → restliche 3 Richtungen + 5 neue Wörter
    const w1 = first.cards.find((c) => c.itemId !== w0)!;
    const c2 = new Map(cards);
    c2.set(w1.id, review(w1, 2, T0));
    const log = [{ id: 'x', cardId: w1.id, itemId: w1.itemId, module: 'vocab', facet: w1.facet, grade: 2 as const, ts: T0, durationMs: 1, prevState: 'new' as const, prevIntervalDays: 0, newIntervalDays: 0, newDue: 0, wasNew: true }];
    const started = introducedToday(log, T0);
    const p2 = planNew(pkg.vocab, c2, s, facets, started, T0);
    expect(p2.cards.filter((c) => c.itemId === w1.itemId)).toHaveLength(3);
    expect(p2.newWords).toBe(5);
    const st = vocabStats(pkg.vocab, c2, s, log, T0);
    expect(st.knownWords).toBe(1);
    expect(st.totalWords).toBe(pkg.vocab.length - 2);
  });
});
