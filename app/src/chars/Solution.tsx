import { useEffect, useRef, useState } from 'preact/hooks';
import { cssVar, drawGuides, drawInk, FRAME_MARGIN, useSquareCanvas } from './DrawPad';
import { drawInFrame, ensureDevaFont, renderGlyph } from './glyph';
import { normalizeToBox, type Pt, type Stroke } from './match';

/** Rahmen-Einheitskoordinaten → Flächenkoordinaten (0–1) */
export const frameToPad = ([x, y]: Pt): Pt => [FRAME_MARGIN + x * (1 - 2 * FRAME_MARGIN), FRAME_MARGIN + y * (1 - 2 * FRAME_MARGIN)];
export const padToFrame = ([x, y]: Pt): Pt => [(x - FRAME_MARGIN) / (1 - 2 * FRAME_MARGIN), (y - FRAME_MARGIN) / (1 - 2 * FRAME_MARGIN)];

/** Zeichnung des Nutzers so verschieben/skalieren, dass sie auf der Vorlage liegt (nur Formvergleich). */
export function userOnRef(user: Stroke[], ref: Stroke[]): Stroke[] {
  const u = normalizeToBox(user);
  if (!u) return [];
  // Normierung der Vorlage umkehren
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of ref) for (const [x, y] of s) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const w = x1 - x0, h = y1 - y0, sz = Math.max(w, h);
  const ox = x0 - (sz - w) / 2, oy = y0 - (sz - h) / 2;
  return u.map((st) => st.map(([x, y]) => [ox + x * sz, oy + y * sz] as Pt));
}

/**
 * Lösung: Glyphe (grau), eigene Zeichnung (farbig), Vorlage-Striche animiert mit Nummern.
 * Alle Strich-Koordinaten im Rahmen (Einheitsquadrat).
 */
export function Solution({ text, user, refs, animate }: { text: string; user: Stroke[]; refs: Stroke[]; animate: boolean }) {
  const { wrap, canvas, size } = useSquareCanvas();
  const [fontReady, setFontReady] = useState(false);
  const [run, setRun] = useState(0);
  const raf = useRef(0);

  useEffect(() => {
    ensureDevaFont(text).then(() => setFontReady(true));
  }, [text]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !fontReady) return;
    const ctx = c.getContext('2d')!;
    const dpr = c.width / size;
    const g = renderGlyph(text, cssVar('--color-ghost'));
    const inner = size * (1 - 2 * FRAME_MARGIN);
    const off = size * FRAME_MARGIN;
    const pad = (ss: Stroke[]) => ss.map((s) => s.map(frameToPad));
    const lens = refs.map((s) => s.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) : 0), 0));
    const total = lens.reduce((a, b) => a + b, 0) || 1;
    const dur = Math.min(4000, 700 * refs.length);
    const t0 = performance.now();
    const accent = cssVar('--color-accent');
    const ink = cssVar('--color-text');

    const frame = (t: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      drawGuides(ctx, size);
      if (g) drawInFrame(ctx, g, off, off, inner);
      ctx.globalAlpha = 0.45;
      drawInk(ctx, pad(user), size, ink, Math.max(5, size / 40));
      ctx.globalAlpha = 1;
      // Vorlage bis zur aktuellen Länge
      const p = animate ? Math.min(1, (t - t0) / dur) : 1;
      let left = p * total;
      const partial: Stroke[] = [];
      refs.forEach((s, i) => {
        if (left <= 0) return;
        if (left >= lens[i]) {
          partial.push(s);
          left -= lens[i];
          return;
        }
        const out: Pt[] = [s[0]];
        let acc = 0;
        for (let k = 1; k < s.length; k++) {
          const d = Math.hypot(s[k][0] - s[k - 1][0], s[k][1] - s[k - 1][1]);
          if (acc + d >= left) {
            const f = (left - acc) / d;
            out.push([s[k - 1][0] + f * (s[k][0] - s[k - 1][0]), s[k - 1][1] + f * (s[k][1] - s[k - 1][1])]);
            break;
          }
          acc += d;
          out.push(s[k]);
        }
        partial.push(out);
        left = 0;
      });
      drawInk(ctx, pad(partial), size, accent, Math.max(3, size / 90));
      // Nummern am Strichanfang
      ctx.font = `700 ${Math.round(size / 22)}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      partial.forEach((s, i) => {
        const [x, y] = frameToPad(s[0]);
        const r = size / 30;
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(x * size, y * size, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = cssVar('--color-on-accent');
        ctx.fillText(String(i + 1), x * size, y * size + 1);
      });
      if (p < 1) raf.current = requestAnimationFrame(frame);
    };
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf.current);
  }, [fontReady, size, text, run, user, refs, animate]);

  return (
    <div class="solution">
      <div class="canvas-wrap" ref={wrap}>
        <canvas ref={canvas} class="drawpad" role="img" aria-label={`Lösung: ${text}`} />
      </div>
      <div class="sol-legend">
        <small class="muted">Grau: Vorlage · breit: deine Zeichnung · farbig mit Nummern: Strichfolge (ungeprüft)</small>
        {animate && (
          <button type="button" class="mini" onClick={() => setRun((n) => n + 1)}>
            Nochmal abspielen
          </button>
        )}
      </div>
    </div>
  );
}
