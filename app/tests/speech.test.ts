import { describe, expect, it } from 'vitest';
import { judgeSpeech, levenshtein, matchTokens, normalizeHi, SPEAK_PASS, tokens } from '../src/speak/compare';

describe('Normalisierung', () => {
  it('Satzzeichen (auch Danda) und Leerraum', () => {
    expect(normalizeHi('नमस्ते! आप कैसे हैं?')).toBe('नमस्ते आप कैसे हैं');
    expect(normalizeHi('यह मेरा घर है।')).toBe('यह मेरा घर है');
    expect(normalizeHi('  ठीक   हूँ ,  धन्यवाद ॥ ')).toBe('ठीक हूं धन्यवाद');
  });
  it('Nukta: vorkomponiert und kombiniert → Grundzeichen', () => {
    expect(normalizeHi('ज़रूर')).toBe(normalizeHi('जरूर'));
    expect(normalizeHi('\u095B\u0930\u0942\u0930')).toBe('जरूर');
    expect(normalizeHi('पढ़ना')).toBe(normalizeHi('पढना'));
  });
  it('Chandrabindu = Anusvara', () => {
    expect(normalizeHi('हूँ')).toBe(normalizeHi('हूं'));
    expect(normalizeHi('यहाँ')).toBe('यहां');
  });
  it('Lateinische Ergebnisse: klein, ohne Diakritika', () => {
    expect(normalizeHi('Namaste, Āp kaise haiṃ?')).toBe('namaste ap kaise haim');
  });
  it('Tokens', () => {
    expect(tokens('मैं ठीक हूँ, धन्यवाद।')).toEqual(['मैं', 'ठीक', 'हूं', 'धन्यवाद']);
    expect(tokens(' । ')).toEqual([]);
  });
});

describe('Wortvergleich', () => {
  it('Levenshtein auf Codepunkten', () => {
    expect(levenshtein('घर', 'घर')).toBe(0);
    expect(levenshtein('कैसे', 'कैसा')).toBe(1);
    expect(levenshtein('', 'abc')).toBe(3);
  });
  it('identisch = 1, Satzzeichen/Nasal-Varianten egal', () => {
    expect(matchTokens('मैं ठीक हूं धन्यवाद', 'मैं ठीक हूँ, धन्यवाद।').score).toBe(1);
  });
  it('Wortfolge vertauscht: weiterhin über der Schwelle, aber unter 1', () => {
    const m = matchTokens('धन्यवाद मैं ठीक हूँ', 'मैं ठीक हूँ, धन्यवाद।');
    expect(m.score).toBeGreaterThanOrEqual(SPEAK_PASS);
    expect(m.score).toBeLessThan(1);
    expect(m.hits.every(Boolean)).toBe(true);
  });
  it('ein Wort leicht falsch erkannt (कैसा statt कैसे): noch richtig', () => {
    expect(matchTokens('आप कैसा हैं', 'आप कैसे हैं?').score).toBeGreaterThanOrEqual(SPEAK_PASS);
  });
  it('fehlende Hälfte bzw. anderer Satz: falsch', () => {
    expect(matchTokens('मैं ठीक', 'मैं ठीक हूँ, धन्यवाद।').score).toBeLessThan(SPEAK_PASS);
    expect(matchTokens('यह मेरा घर है', 'आप कैसे हैं?').score).toBeLessThan(0.3);
    expect(matchTokens('', 'आप कैसे हैं?').score).toBe(0);
  });
  it('zusätzliche Wörter mindern', () => {
    const a = matchTokens('आप कैसे हैं', 'आप कैसे हैं').score;
    const b = matchTokens('अरे आप कैसे हैं जी भाई', 'आप कैसे हैं').score;
    expect(b).toBeLessThan(a);
  });
});

describe('Urteil über Alternativen und Varianten', () => {
  const target = { hi: 'मैं ठीक हूँ, धन्यवाद।', variants: ['मैं ठीक हूँ।', 'ठीक हूँ, धन्यवाद।'], translit: { de: 'main thik hun, dhanjawad.', iast: 'maiṃ ṭhīk hūṃ, dhanyavād.' } };
  it('beste Alternative zählt', () => {
    const v = judgeSpeech(['मैं ठीक', 'मैं ठीक हूं धन्यवाद'], target);
    expect(v.ok).toBe(true);
    expect(v.said).toBe('मैं ठीक हूं धन्यवाद');
  });
  it('akzeptierte Variante (expectedVariants)', () => {
    const v = judgeSpeech(['मैं ठीक हूं'], target);
    expect(v.ok).toBe(true);
    expect(v.against).toBe('मैं ठीक हूँ।');
  });
  it('lateinisches Ergebnis: Vergleich mit der Umschrift', () => {
    expect(judgeSpeech(['main theek hoon dhanyavaad'], target).score).toBeGreaterThan(0.5);
    expect(judgeSpeech(['maim thik hum dhanyavad'], target).ok).toBe(true);
  });
  it('nichts erkannt: falsch, ohne Fehler', () => {
    const v = judgeSpeech([], target);
    expect(v.ok).toBe(false);
    expect(v.score).toBe(0);
  });
});
