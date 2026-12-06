/**
 * Abgleich einer Zeichnung mit den Strichdaten (Kap. 5a): ohne ML, über
 * Resampling der Polylinien und eine weiche, symmetrische Punktabstands-Bewertung
 * (Überdeckung der Vorlage × Genauigkeit der Zeichnung, F1-artig kombiniert).
 *
 * Koordinaten: Einheitsquadrat, y nach unten (wie characters.json).
 * - Modus "shape" (Vokale, Konsonanten): Zeichnung und Vorlage werden auf Bounding-Box
 *   und Schwerpunkt normiert (Seitenverhältnis erhalten). Leichte Drehung (+/-8 Grad)
 *   wird ausprobiert. Größe und Lage auf der Fläche spielen keine Rolle.
 * - Modus "frame" (Matras): Die Lage relativ zum Träger zählt grob mit, aber eine
 *   begrenzte Verschiebung/Skalierung wird toleriert (die Matra muss ungefähr am
 *   richtigen Platz sitzen, darf aber etwas verrutschen).
 * Vor dem Vergleich werden die Striche leicht geglaettet, damit typisches Fingerzittern
 * nicht die Tangenten und die Pfadlänge verfälscht.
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
  angleFull: 40,
  angleZero: 90,
  useAngle: true,
  /** Längenverhältnis Zeichnung/Vorlage (nach Glättung/Normierung) */
  lengthRatioFull: 0.45,
  lengthRatioZero: 0.18,
  /** Abstand mit voller Punktzahl (Einheitsquadrat) – Finger wackelt leicht */
  fullCredit: 0.065,
  /** ab diesem Abstand keine Punkte mehr */
  zeroCredit: 0.20,
  /** leichte Drehung, die im Formvergleich noch ausprobiert wird (Grad) */
  rotMax: 8,
  rotStep: 2,
  /** Matras: maximale Nachführung von Lage und Größe */
  frameShift: 0.14,
  frameShiftStep: 0.035,
  frameScales: [0.8, 0.9, 1, 1.12, 1.28] as const,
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

/** Leichte Glättung (Endpunkte bleiben), dämpft Fingerzittern in Tangenten und Pfadlänge. */
export function smoothStroke(s: Stroke, passes = 2): Stroke {
  if (s.length < 3) return s;
  let cur = s;
  for (let p = 0; p < passes; p++) {
    const n: Stroke = [cur[0]];
    for (let i = 1; i < cur.length - 1; i++)
      n.push([
        (cur[i - 1][0] + 2 * cur[i][0] + cur[i + 1][0]) / 4,
        (cur[i - 1][1] + 2 * cur[i][1] + cur[i + 1][1]) / 4,
      ]);
    n.push(cur[cur.length - 1]);
    cur = n;
  }
  return cur;
}

export function smoothStrokes(strokes: Stroke[]): Stroke[] {
  return strokes.map((st) => smoothStroke(st));
}

export function centroid(strokes: Stroke[]): Pt | null {
  // gleichmäßig nach Bogenlänge, sonst ziehen dicht digitalisierte Stellen den Schwerpunkt
  const pts = sampleStrokes(strokes, 64);
  if (!pts.length) return null;
  let x = 0, y = 0;
  for (const p of pts) { x += p[0]; y += p[1]; }
  return [x / pts.length, y / pts.length];
}

/** Verschiebt so, dass der Schwerpunkt auf das Ziel fällt. */
export function alignCentroid(strokes: Stroke[], target: Pt): Stroke[] {
  const c = centroid(strokes);
  if (!c) return strokes;
  const dx = target[0] - c[0], dy = target[1] - c[1];
  if (dx === 0 && dy === 0) return strokes;
  return strokes.map((st) => st.map(([x, y]) => [x + dx, y + dy] as Pt));
}

export function rotateStrokes(strokes: Stroke[], deg: number, origin: Pt = [0.5, 0.5]): Stroke[] {
  if (deg === 0) return strokes;
  const rad = (deg * Math.PI) / 180;
  const co = Math.cos(rad), si = Math.sin(rad);
  const [ox, oy] = origin;
  return strokes.map((st) =>
    st.map(([x, y]) => {
      const px = x - ox, py = y - oy;
      return [ox + px * co - py * si, oy + px * si + py * co] as Pt;
    }),
  );
}

export function scaleAbout(strokes: Stroke[], scale: number, origin: Pt): Stroke[] {
  if (scale === 1) return strokes;
  const [ox, oy] = origin;
  return strokes.map((st) => st.map(([x, y]) => [ox + (x - ox) * scale, oy + (y - oy) * scale] as Pt));
}

export function translateStrokes(strokes: Stroke[], dx: number, dy: number): Stroke[] {
  if (dx === 0 && dy === 0) return strokes;
  return strokes.map((st) => st.map(([x, y]) => [x + dx, y + dy] as Pt));
}

/** Mittelwert, bei dem schlecht abgedeckte Teile stärker zählen (unterscheidet ähnliche Grundformen). */
function emphasizedMean(vals: number[]): number {
  if (!vals.length) return 0;
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  const low = vals.filter((v) => v < 0.5);
  if (!low.length) return mean;
  const lowMean = low.reduce((a, b) => a + b, 0) / low.length;
  return 0.55 * mean + 0.45 * lowMean;
}

function pairScore(u: Stroke[], r: Stroke[], userStrokes: number, refStrokes: number): MatchResult {
  const U = sampleWithTangents(u);
  const R = sampleWithTangents(r);
  if (!U.length || !R.length) return { score: 0, coverage: 0, precision: 0, userStrokes, refStrokes };
  const covPts = R.map((p) => bestCredit(p, U));
  const precPts = U.map((p) => bestCredit(p, R));
  const coverage = emphasizedMean(covPts);
  const precision = emphasizedMean(precPts);
  const f = coverage + precision === 0 ? 0 : (2 * coverage * precision) / (coverage + precision);
  const lu = u.reduce((a, st) => a + strokeLength(st), 0);
  const lr = r.reduce((a, st) => a + strokeLength(st), 0);
  const ratio = Math.min(lu, lr) / Math.max(lu, lr, 1e-9);
  const { lengthRatioFull: rf, lengthRatioZero: rz } = MATCH_PARAMS;
  const lf = ratio >= rf ? 1 : ratio <= rz ? 0 : (ratio - rz) / (rf - rz);
  return { score: Math.round(f * lf * 100), coverage, precision, userStrokes, refStrokes };
}

function better(a: MatchResult, b: MatchResult): MatchResult {
  return b.score > a.score ? b : a;
}

export function compareStrokes(user: Stroke[], ref: Stroke[], mode: 'shape' | 'frame'): MatchResult {
  const userClean = user.filter((st) => st.length > 0);
  const empty: MatchResult = { score: 0, coverage: 0, precision: 0, userStrokes: userClean.length, refStrokes: ref.length };
  if (!userClean.length || !ref.length) return empty;
  const u0 = smoothStrokes(userClean);
  const r0 = smoothStrokes(ref);
  if (mode === 'shape') {
    const uN = normalizeToBox(u0);
    const rN = normalizeToBox(r0);
    if (!uN || !rN) return empty;
    const rc = centroid(rN) ?? [0.5, 0.5];
    const u = alignCentroid(uN, rc);
    let best = pairScore(u, rN, userClean.length, ref.length);
    if (best.score === 100) return best;
    const { rotMax, rotStep } = MATCH_PARAMS;
    for (let deg = rotStep; deg <= rotMax; deg += rotStep) {
      best = better(best, pairScore(rotateStrokes(u, deg, rc), rN, userClean.length, ref.length));
      best = better(best, pairScore(rotateStrokes(u, -deg, rc), rN, userClean.length, ref.length));
      if (best.score === 100) return best;
    }
    return best;
  }
  // frame: begrenzte Nachführung; Lage-Abzug nach Abstand der Schwerpunkte (vor Nachführung)
  const { frameShift, frameShiftStep, frameScales } = MATCH_PARAMS;
  const origin = centroid(u0) ?? [0.5, 0.5];
  const rc = centroid(r0) ?? [0.5, 0.5];
  let best = pairScore(u0, r0, userClean.length, ref.length);
  if (best.score < 96) {
    for (let dx = -frameShift; dx <= frameShift + 1e-9; dx += frameShiftStep)
      for (let dy = -frameShift; dy <= frameShift + 1e-9; dy += frameShiftStep)
        for (const sc of frameScales) {
          if (dx === 0 && dy === 0 && sc === 1) continue;
          const t = translateStrokes(scaleAbout(u0, sc, origin), dx, dy);
          best = better(best, pairScore(t, r0, userClean.length, ref.length));
          if (best.score === 100) break;
        }
  }
  const d = Math.hypot(origin[0] - rc[0], origin[1] - rc[1]);
  const posFull = 0.12, posZero = 0.32;
  const pos = d <= posFull ? 1 : d >= posZero ? 0 : 1 - (d - posFull) / (posZero - posFull);
  return { ...best, score: Math.round(best.score * pos) };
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
