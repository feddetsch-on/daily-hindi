import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readContentDir } from '../content-plugin';
import { practiceChars, promptTranslit, displayText, refStrokes } from '../src/chars/chars';
import { validatePackage } from '../src/content/schema';
import { DEFAULT_SETTINGS } from '../src/lib/settings';
import { readItems, segmentItem, segmentTexts, suggestReadCorrect } from '../src/read/read';

const pkg = validatePackage(readContentDir(resolve(__dirname, '../../daten'))).pkg!;
const s = DEFAULT_SETTINGS;
const ch = (id: string) => pkg.characters.find((c) => c.id === id)!;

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
  it('Richtig-Vorschlag nach Fragen: nur wenn alle stimmen (ohne Fragen: Selbstbewertung → Richtig)', () => {
    expect(suggestReadCorrect(2, 2)).toBe(true);
    expect(suggestReadCorrect(0, 0)).toBe(true);
    expect(suggestReadCorrect(2, 3)).toBe(false);
    expect(suggestReadCorrect(0, 1)).toBe(false);
  });
});
