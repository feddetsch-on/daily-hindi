import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readContentDir } from '../content-plugin';
import { validatePackage } from '../src/content/schema';
import { buildOptions, looseLatn, matchHi, matchLatn, rng } from '../src/lib/answer';
import { DEFAULT_SETTINGS, withinFilter } from '../src/lib/settings';
import { enabledFacets } from '../src/vocab/vocab';

const pkg = validatePackage(readContentDir(resolve(__dirname, '../../daten'))).pkg!;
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
});

describe('Schwierigkeitsfilter (freies Üben)', () => {
  it('withinFilter: Niveau und Schwierigkeit', () => {
    const s = DEFAULT_SETTINGS;
    expect(withinFilter({ level: 'A1', difficulty: 2 }, { ...s, maxDifficulty: 1 })).toBe(false);
    expect(withinFilter({ level: 'A1', difficulty: 2 }, { ...s, maxDifficulty: 2 })).toBe(true);
    expect(withinFilter({ level: 'A1', difficulty: 5 }, { ...s, maxLevel: 'A2', maxDifficulty: 1 })).toBe(true);
  });
  it('abgeschaltete Richtungen erscheinen nicht', () => {
    const only = enabledFacets({ ...DEFAULT_SETTINGS, vocabFacets: { ...DEFAULT_SETTINGS.vocabFacets, de2hi_deva: false, hi_latn2de: false } });
    expect(only).toEqual(['hi_deva2de', 'de2hi_latn']);
  });
});
