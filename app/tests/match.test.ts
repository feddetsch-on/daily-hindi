import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  bbox,
  bestShift,
  compareStrokes,
  gradeFromScore,
  inkBBox,
  normalizeToBox,
  resampleStroke,
  sampleStrokes,
  strokeLength,
  type Stroke,
} from '../src/chars/match';
import { ACCURACY } from '../src/lib/settings';

const chars: { id: string; glyph: string; type: string; strokes: { points: [number, number][] }[] }[] = JSON.parse(
  readFileSync(resolve(__dirname, '../../daten/characters.json'), 'utf8'),
);
const S = (id: string): Stroke[] => chars.find((c) => c.id === id)!.strokes.map((s) => s.points);
let seed = 42;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

/** „Handschrift“: verschoben, skaliert, leicht geschert, gewellt, verrauscht – in Canvas-Pixeln */
function hand(st: Stroke[], k = 1, scale = 240, off: [number, number] = [30, 40]): Stroke[] {
  const sh = (rnd() - 0.5) * 0.3 * k, sx = 1 + (rnd() - 0.5) * 0.3 * k, sy = 1 + (rnd() - 0.5) * 0.3 * k;
  const ph = rnd() * 6, ph2 = rnd() * 6, a = 0.03 * k;
  return st.map((s) =>
    s.map(([x, y]) => [
      off[0] + scale * (x * sx + y * sh + a * Math.sin(y * 5 + ph) + (rnd() - 0.5) * 0.02 * k),
      off[1] + scale * (y * sy + a * Math.sin(x * 5 + ph2) + (rnd() - 0.5) * 0.02 * k),
    ]),
  );
}

describe('Resampling & Normierung', () => {
  it('resampleStroke verteilt Punkte gleichmäßig und behält Anfang/Ende', () => {
    const r = resampleStroke([[0, 0], [1, 0]], 0.25);
    expect(r).toHaveLength(5);
    expect(r[0]).toEqual([0, 0]);
    expect(r[4][0]).toBeCloseTo(1);
    expect(r[2][0]).toBeCloseTo(0.5);
  });
  it('sampleStrokes verteilt proportional zur Länge', () => {
    const pts = sampleStrokes([[[0, 0], [3, 0]], [[0, 1], [1, 1]]], 40);
    const first = pts.filter((p) => p[1] === 0).length;
    const second = pts.filter((p) => p[1] === 1).length;
    expect(first).toBeGreaterThan(second * 2);
    expect(strokeLength([[0, 0], [3, 4]])).toBe(5);
  });
  it('normalizeToBox: größte Seite = 1, zentriert', () => {
    const n = normalizeToBox([[[10, 10], [30, 20]]])!;
    const b = bbox(n)!;
    expect(b.x0).toBeCloseTo(0);
    expect(b.x1).toBeCloseTo(1);
    expect(b.y0).toBeCloseTo(0.25);
    expect(b.y1).toBeCloseTo(0.75);
    expect(normalizeToBox([[[5, 5]]])).toBeNull();
  });
});


function mulberry(seed: number) {
  return () => ((seed = (seed + 0x6d2b79f5) | 0), (seed = Math.imul(seed ^ (seed >>> 15), seed | 1)), (((seed ^ (seed + Math.imul(seed ^ (seed >>> 7), seed | 61))) ^ (seed >>> 14)) >>> 0) / 4294967296);
}

/** Dichte, wackelige Fingerzeichnung: optional verschoben, skaliert, rotiert, verrauscht. */
function finger(st: Stroke[], seed: number, o: { dx?: number; dy?: number; scale?: number; rot?: number; noise?: number; aspect?: number } = {}): Stroke[] {
  const rnd = mulberry(seed);
  const dx = o.dx ?? 0, dy = o.dy ?? 0, scale = o.scale ?? 1, rot = ((o.rot ?? 0) * Math.PI) / 180;
  const noise = o.noise ?? 0.035, aspect = o.aspect ?? 1;
  const cx = 0.5, cy = 0.5;
  const co = Math.cos(rot), si = Math.sin(rot);
  return st.map((stroke) =>
    resampleStroke(stroke, 0.018).map(([x, y]) => {
      const px = (x - cx) * scale * aspect, py = (y - cy) * scale;
      return [cx + px * co - py * si + dx + (rnd() - 0.5) * 2 * noise, cy + px * si + py * co + dy + (rnd() - 0.5) * 2 * noise] as [number, number];
    }),
  );
}

function median(vals: number[]): number {
  const a = [...vals].sort((x, y) => x - y);
  return a[Math.floor(a.length / 2)];
}

describe('compareStrokes', () => {
  const shapes = chars.filter((c) => c.type !== 'matra');

  it('identische Striche → 100', () => {
    for (const c of shapes) expect(compareStrokes(S(c.id), S(c.id), 'shape').score).toBe(100);
  });
  it('Größe und Lage auf der Fläche sind egal (Modus shape)', () => {
    const ka = S('char.ka');
    const moved = ka.map((s) => s.map(([x, y]) => [50 + x * 300, 20 + y * 300] as [number, number]));
    expect(compareStrokes(moved, ka, 'shape').score).toBe(100);
  });
  it('Strichreihenfolge und -richtung sind egal (nur Hinweis)', () => {
    const ka = S('char.ka');
    const reordered = [...ka].reverse().map((s) => [...s].reverse());
    expect(compareStrokes(reordered, ka, 'shape').score).toBe(100);
  });
  it('ordentliche Handschrift erreicht die Schwelle „Mittel“ (≥ 70) bei fast allen Zeichen', () => {
    const scores = shapes.map((c) => compareStrokes(hand(S(c.id), 1), S(c.id), 'shape').score);
    const passing = scores.filter((s) => s >= ACCURACY.medium.threshold).length;
    expect(passing / scores.length).toBeGreaterThanOrEqual(0.85);
  });
  it('ein anderes Zeichen liegt im Mittel klar unter der eigenen Punktzahl', () => {
    let own = 0, other = 0, n = 0;
    for (const a of shapes)
      for (const b of shapes) {
        if (a === b) continue;
        const u = hand(S(a.id), 1);
        own += compareStrokes(u, S(a.id), 'shape').score;
        other += compareStrokes(u, S(b.id), 'shape').score;
        n++;
      }
    expect(own / n).toBeGreaterThan(85);
    expect(other / n).toBeLessThan(60);
  });
  it('deutlich verschiedene Zeichen liegen unter „Mittel“; sehr ähnliche bleiben unter 100 (bekannte Grenze)', () => {
    for (const [a, b] of [['char.ka', 'char.ma'], ['char.a', 'char.ma']])
      expect(compareStrokes(S(a), S(b), 'shape').score).toBeLessThan(ACCURACY.medium.threshold);
    // क/फ, त/न, इ/ह unterscheiden sich nur in kleinen Teilen – Punktzahl hoch, aber nicht perfekt
    for (const [a, b] of [['char.ka', 'char.pha'], ['char.ta', 'char.na'], ['char.i', 'char.ha']])
      expect(compareStrokes(S(a), S(b), 'shape').score).toBeLessThan(97);
  });
  it('fehlende Striche senken die Punktzahl', () => {
    const a = S('char.a');
    const full = compareStrokes(a, a, 'shape').score;
    const missing = compareStrokes(a.slice(0, 2), a, 'shape').score;
    expect(missing).toBeLessThan(full - 15);
  });
  it('Gekritzel und leere Zeichnung → niedrige Punktzahl', () => {
    expect(compareStrokes([], S('char.ka'), 'shape').score).toBe(0);
    const scribble: Stroke[] = [Array.from({ length: 40 }, (_, i) => [rnd(), rnd()] as [number, number])];
    expect(compareStrokes(scribble, S('char.ka'), 'shape').score).toBeLessThan(55);
    expect(compareStrokes([[[0.5, 0.5]]], S('char.ka'), 'shape').score).toBe(0);
  });
  it('Matras (Modus frame): Lage relativ zum Träger zählt', () => {
    for (const c of chars.filter((x) => x.type === 'matra')) {
      const ref = S(c.id);
      const near = ref.map((s) => s.map(([x, y]) => [x + 0.03, y + 0.02] as [number, number]));
      expect(compareStrokes(near, ref, 'frame').score).toBeGreaterThanOrEqual(85);
      const wrongPlace = ref.map((s) => s.map(([x, y]) => [x - 0.35, y] as [number, number]));
      expect(compareStrokes(wrongPlace, ref, 'frame').score).toBeLessThan(55);
    }
  });
  it('Matra ि und ी unterscheiden sich deutlich', () => {
    expect(compareStrokes(S('char.matra.i'), S('char.matra.ii'), 'frame').score).toBeLessThan(55);
  });
});

describe('realistische Fingerzeichnungen (Form zählt, Lage/Größe egal)', () => {
  const shapes = chars.filter((c) => c.type !== 'matra');
  const own = (o: Parameters<typeof finger>[2], seed0 = 300) =>
    shapes.map((c, i) => compareStrokes(finger(S(c.id), seed0 + i, o), S(c.id), 'shape').score);

  it('verschoben, skaliert (0,6–1,4) und leicht rotiert (±8°) liegen typischerweise bei 80–95 % und klar über „Mittel“', () => {
    const cases: [string, Parameters<typeof finger>[2]][] = [
      ['verschoben', { dx: 0.25, dy: -0.2, noise: 0.02 }],
      ['scale 0.6', { scale: 0.6, noise: 0.025 }],
      ['scale 1.4', { scale: 1.4, dx: 0.08, noise: 0.025 }],
      ['rot +8°', { rot: 8, noise: 0.025 }],
      ['rot -8°', { rot: -8, noise: 0.025 }],
      ['typisch kombiniert', { dx: 0.18, dy: -0.12, scale: 0.75, rot: 6, noise: 0.04, aspect: 1.08 }],
    ];
    for (const [, o] of cases) {
      const sc = own(o);
      expect(median(sc)).toBeGreaterThanOrEqual(80);
      expect(sc.filter((v) => v >= ACCURACY.medium.threshold).length / sc.length).toBeGreaterThanOrEqual(0.9);
    }
  });

  it('richtige Zeichen liegen klar über „Mittel“, klar falsche typischerweise darunter', () => {
    const self: number[] = [];
    const other: number[] = [];
    shapes.forEach((c, i) => {
      const u = finger(S(c.id), 400 + i, { dx: 0.18, dy: -0.12, scale: 0.75, rot: 6, noise: 0.04, aspect: 1.08 });
      self.push(compareStrokes(u, S(c.id), 'shape').score);
      other.push(compareStrokes(u, S(shapes[(i + 7) % shapes.length].id), 'shape').score);
    });
    expect(median(self)).toBeGreaterThanOrEqual(80);
    expect(median(other)).toBeLessThan(ACCURACY.medium.threshold);
    expect(self.reduce((a, b) => a + b, 0) / self.length).toBeGreaterThan(other.reduce((a, b) => a + b, 0) / other.length + 20);
  });

  it('Matras: leichte Lageabweichung wird toleriert, falsche Seite nicht', () => {
    for (const c of chars.filter((x) => x.type === 'matra')) {
      const ref = S(c.id);
      const near = ref.map((st) => st.map(([x, y]) => [x + 0.08, y + 0.05] as [number, number]));
      expect(compareStrokes(near, ref, 'frame').score).toBeGreaterThanOrEqual(85);
      const far = ref.map((st) => st.map(([x, y]) => [x + 0.35, y] as [number, number]));
      expect(compareStrokes(far, ref, 'frame').score).toBeLessThan(40);
    }
  });
});

describe('Notenvorschlag', () => {
  it('unter Schwelle Nochmal, knapp darüber Schwer, klar darüber Gut/Leicht', () => {
    expect(gradeFromScore(60, 70)).toBe(0);
    expect(gradeFromScore(72, 70)).toBe(1);
    expect(gradeFromScore(82, 70)).toBe(2);
    expect(gradeFromScore(95, 70)).toBe(3);
    expect(gradeFromScore(90, 85)).toBe(1);
  });
});

describe('Glyphen-Hilfen', () => {
  it('inkBBox findet die Tinte', () => {
    const w = 10, h = 8;
    const a = new Uint8ClampedArray(w * h);
    a[2 * w + 3] = 255;
    a[5 * w + 7] = 255;
    expect(inkBBox(a, w, h)).toEqual({ x0: 3, y0: 2, x1: 8, y1: 6 });
    expect(inkBBox(new Uint8ClampedArray(w * h), w, h)).toBeNull();
  });
  it('bestShift findet die horizontale Verschiebung', () => {
    const w = 20, h = 5;
    const a = new Uint8ClampedArray(w * h);
    const b = new Uint8ClampedArray(w * h);
    for (let y = 1; y < 4; y++) {
      for (let x = 4; x < 8; x++) b[y * w + x] = 255;
      for (let x = 10; x < 14; x++) a[y * w + x] = 255;
    }
    expect(bestShift(a, b, w, h, 10)).toBe(6);
  });
});
