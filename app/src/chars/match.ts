/**
 * Abgleich einer Zeichnung mit den Strichdaten (Kap. 5a): ohne ML, über
 * Resampling der Polylinien und eine weiche, symmetrische Punktabstands-Bewertung
 * (Überdeckung der Vorlage × Genauigkeit der Zeichnung, F1-artig kombiniert).
 *
 * Koordinaten: Einheitsquadrat, y nach unten (wie characters.json).
 * - Modus "shape" (Vokale, Konsonanten): Zeichnung und Vorlage werden jeweils auf
 *   ihre eigene Bounding-Box normiert (zentriert, Seitenverhältnis erhalten) –
 *   Größe und Lage auf der Fläche spielen keine Rolle.
 * - Modus "frame" (Matras): Die Zeichnung liegt bereits im Silbenrahmen क+Matra;
 *   die Lage relativ zum Träger zählt mit.
 */

export type Pt = [number, number];
export type Stroke = Pt[];

export interface MatchResult {
  /** 0–100 */
  score: number;
  /** Anteil der Vorlage, der von der Zeichnung abgedeckt ist (0–1) */
  coverage: number;
  /** Anteil der Zeichnung, der auf der Vorlage liegt (0–1) */
  precision: number;
  userStrokes: number;
  refStrokes: number;
}

export const MATCH_PARAMS = {
  samples: 96,
  /** Richtungsabweichung (Grad), bis zu der volle Punktzahl gilt / ab der keine mehr */
  angleFull: 25,
  angleZero: 70,
  useAngle: true,
  /** Längenverhältnis Zeichnung/Vorlage (nach Normierung): ab hier volle Punktzahl, bis hier 0 */
  lengthRatioFull: 0.6,
  lengthRatioZero: 0.25,
  /** bis zu diesem Abstand volle Punktzahl (Einheitsquadrat) */
  fullCredit: 0.04,
  /** ab diesem Abstand keine Punkte mehr */
  zeroCredit: 0.15,
};

const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function strokeLength(s: Stroke): number {
  let l = 0;
  for (let i = 1; i < s.length; i++) l += dist(s[i - 1], s[i]);
  return l;
}

/** Punkte im gleichen Abstand entlang einer Polylinie (inkl. Anfang und Ende). */
export function resampleStroke(s: Stroke, spacing: number): Pt[] {
  if (s.length === 0) return [];
  if (s.length === 1 || spacing <= 0) return [s[0]];
  const out: Pt[] = [s[0]];
  let carry = 0;
  for (let i = 1; i < s.length; i++) {
    const a = s[i - 1];
    const b = s[i];
    const seg = dist(a, b);
    if (seg === 0) continue;
    let t = spacing - carry;
    while (t <= seg) {
      const r = t / seg;
      out.push([a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r]);
      t += spacing;
    }
    carry = seg - (t - spacing);
  }
  const last = s[s.length - 1];
  if (dist(out[out.length - 1], last) > spacing * 0.25) out.push(last);
  return out;
}

/** Alle Striche zusammen auf ca. n Punkte verteilen (proportional zur Länge). */
export function sampleStrokes(strokes: Stroke[], n = MATCH_PARAMS.samples): Pt[] {
  const total = strokes.reduce((s, st) => s + strokeLength(st), 0);
  if (total === 0) return strokes.flatMap((s) => (s.length ? [s[0]] : []));
  const spacing = total / n;
  return strokes.flatMap((s) => resampleStroke(s, spacing));
}

interface SP {
  p: Pt;
  /** Tangentenwinkel (Bogenmaß, 0..π, ungerichtet) oder NaN bei Einzelpunkten */
  a: number;
}

function sampleWithTangents(strokes: Stroke[], n = MATCH_PARAMS.samples): SP[] {
  const total = strokes.reduce((s, st) => s + strokeLength(st), 0);
  const spacing = total > 0 ? total / n : 0;
  const out: SP[] = [];
  for (const st of strokes) {
    const pts = spacing ? resampleStroke(st, spacing) : st.slice(0, 1);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      let ang = dx === 0 && dy === 0 ? NaN : Math.atan2(dy, dx);
      if (ang < 0) ang += Math.PI;
      if (ang >= Math.PI) ang -= Math.PI;
      out.push({ p: pts[i], a: ang });
    }
  }
  return out;
}

function angleCredit(a: number, b: number): number {
  if (!MATCH_PARAMS.useAngle || Number.isNaN(a) || Number.isNaN(b)) return 1;
  let d = Math.abs(a - b);
  if (d > Math.PI / 2) d = Math.PI - d;
  const deg = (d * 180) / Math.PI;
  const { angleFull, angleZero } = MATCH_PARAMS;
  if (deg <= angleFull) return 1;
  if (deg >= angleZero) return 0;
  return 1 - (deg - angleFull) / (angleZero - angleFull);
}

/** Beste Punktzahl eines Punkts gegen eine Menge: Abstand × Richtung (nur nahe Kandidaten). */
function bestCredit(p: SP, set: SP[]): number {
  let best = 0;
  const zc2 = MATCH_PARAMS.zeroCredit ** 2;
  for (const q of set) {
    const d2 = (p.p[0] - q.p[0]) ** 2 + (p.p[1] - q.p[1]) ** 2;
    if (d2 >= zc2) continue;
    const c = credit(Math.sqrt(d2)) * angleCredit(p.a, q.a);
    if (c > best) {
      best = c;
      if (best === 1) break;
    }
  }
  return best;
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export function bbox(strokes: Stroke[]): Box | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of strokes)
    for (const [x, y] of s) {
      x0 = Math.min(x0, x); y0 = Math.min(y0, y);
      x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
  return Number.isFinite(x0) ? { x0, y0, x1, y1 } : null;
}

/** Normiert auf das Einheitsquadrat: größte Seite = 1, zentriert (wie die Vorlage erzeugt wurde). */
export function normalizeToBox(strokes: Stroke[]): Stroke[] | null {
  const b = bbox(strokes);
  if (!b) return null;
  const w = b.x1 - b.x0;
  const h = b.y1 - b.y0;
  const s = Math.max(w, h);
  if (s < 1e-6) return null;
  const ox = b.x0 - (s - w) / 2;
  const oy = b.y0 - (s - h) / 2;
  return strokes.map((st) => st.map(([x, y]) => [(x - ox) / s, (y - oy) / s] as Pt));
}

function credit(d: number): number {
  const { fullCredit, zeroCredit } = MATCH_PARAMS;
  if (d <= fullCredit) return 1;
  if (d >= zeroCredit) return 0;
  return 1 - (d - fullCredit) / (zeroCredit - fullCredit);
}

export function compareStrokes(user: Stroke[], ref: Stroke[], mode: 'shape' | 'frame'): MatchResult {
  const userClean = user.filter((s) => s.length > 0);
  const empty: MatchResult = { score: 0, coverage: 0, precision: 0, userStrokes: userClean.length, refStrokes: ref.length };
  if (!userClean.length || !ref.length) return empty;
  let u: Stroke[] | null = userClean;
  let r: Stroke[] | null = ref;
  if (mode === 'shape') {
    u = normalizeToBox(userClean);
    r = normalizeToBox(ref);
    if (!u || !r) return empty;
  }
  const U = sampleWithTangents(u);
  const R = sampleWithTangents(r);
  const coverage = R.reduce((s, p) => s + bestCredit(p, U), 0) / R.length;
  const precision = U.reduce((s, p) => s + bestCredit(p, R), 0) / U.length;
  const f = coverage + precision === 0 ? 0 : (2 * coverage * precision) / (coverage + precision);
  // Gekritzel bzw. viel zu wenig Tinte: Längenverhältnis als Dämpfung
  const lu = u.reduce((a, st) => a + strokeLength(st), 0);
  const lr = r.reduce((a, st) => a + strokeLength(st), 0);
  const ratio = Math.min(lu, lr) / Math.max(lu, lr, 1e-9);
  const { lengthRatioFull: rf, lengthRatioZero: rz } = MATCH_PARAMS;
  const lf = ratio >= rf ? 1 : ratio <= rz ? 0 : (ratio - rz) / (rf - rz);
  return { score: Math.round(f * lf * 100), coverage, precision, userStrokes: userClean.length, refStrokes: ref.length };
}

/** Notenvorschlag aus Punktzahl und Schwelle (Kap. 3.2 / 5a). */
export function gradeFromScore(score: number, threshold: number): 0 | 1 | 2 | 3 {
  if (score < threshold) return 0;
  if (score < threshold + 8) return 1;
  if (score >= Math.max(threshold + 18, 92)) return 3;
  return 2;
}

/* ---------- Hilfen für die Glyphen-Überlagerung (reine Funktionen auf Alphamasken) ---------- */

/** Bounding-Box der Tinte in einer Alphamaske (Werte > thr). */
export function inkBBox(alpha: Uint8ClampedArray | number[], w: number, h: number, thr = 128): Box | null {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (alpha[y * w + x] > thr) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  return x1 < 0 ? null : { x0, y0, x1: x1 + 1, y1: y1 + 1 };
}

/** Horizontale Verschiebung von b, bei der b am besten in a liegt (für den Träger क in क+Matra). */
export function bestShift(a: ArrayLike<number>, b: ArrayLike<number>, w: number, h: number, range: number, thr = 128): number {
  let best = 0;
  let bestScore = -1;
  for (let dx = -range; dx <= range; dx++) {
    let s = 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (b[y * w + x] <= thr) continue;
        const xa = x + dx;
        if (xa >= 0 && xa < w && a[y * w + xa] > thr) s++;
      }
    if (s > bestScore) {
      bestScore = s;
      best = dx;
    }
  }
  return best;
}
