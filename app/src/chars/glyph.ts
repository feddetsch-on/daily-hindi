/**
 * Glyphen der Schrift Noto Sans Devanagari im gleichen Rahmen wie die Strichdaten:
 * Tinten-Bounding-Box, größte Seite = Einheitsquadrat, zentriert (siehe inhalte-tools/render.py).
 * Für Matras ist der Rahmen die Silbe क+Matra; der Träger क wird per Überdeckungssuche platziert.
 */
import { bestShift, inkBBox, type Box } from './match';

const R = 320; // Arbeitsauflösung der Offscreen-Canvas
const FONT_PX = 200;
const FONT = `400 ${FONT_PX}px "Noto Sans Devanagari"`;

export interface GlyphRender {
  canvas: HTMLCanvasElement;
  /** Rahmen im Offscreen-Pixelraum */
  frame: { ox: number; oy: number; s: number };
}

export async function ensureDevaFont(text: string): Promise<void> {
  try {
    await document.fonts.load(FONT, text);
  } catch {
    /* Fallback-Schrift */
  }
}

function drawText(text: string, color: string, dx = 0): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = R;
  c.height = R;
  const ctx = c.getContext('2d')!;
  ctx.font = FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(text, R / 2 + dx, R * 0.66);
  return c;
}

function alphaOf(c: HTMLCanvasElement): Uint8ClampedArray {
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  const a = new Uint8ClampedArray(c.width * c.height);
  for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
  return a;
}

function frameOf(b: Box) {
  const w = b.x1 - b.x0;
  const h = b.y1 - b.y0;
  const s = Math.max(w, h);
  return { ox: b.x0 - (s - w) / 2, oy: b.y0 - (s - h) / 2, s };
}

function downsample(a: Uint8ClampedArray, w: number, h: number, f: number): Uint8ClampedArray {
  const W = Math.floor(w / f), H = Math.floor(h / f);
  const out = new Uint8ClampedArray(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let m = 0;
      for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) m = Math.max(m, a[(y * f + j) * w + x * f + i]);
      out[y * W + x] = m;
    }
  return out;
}

const cache = new Map<string, GlyphRender>();

/** Ganze Glyphe (bzw. Silbe) im eigenen Rahmen. */
export function renderGlyph(text: string, color: string): GlyphRender | null {
  const key = `${text}|${color}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = drawText(text, color);
  const b = inkBBox(alphaOf(canvas), R, R);
  if (!b) return null;
  const r = { canvas, frame: frameOf(b) };
  cache.set(key, r);
  return r;
}

/** Nur der Träger क, platziert im Rahmen der Silbe क+Matra. */
export function renderCarrier(syllable: string, carrier: string, color: string): GlyphRender | null {
  const key = `carrier|${syllable}|${color}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const syl = drawText(syllable, '#000');
  const sa = alphaOf(syl);
  const sb = inkBBox(sa, R, R);
  if (!sb) return null;
  const car = drawText(carrier, '#000');
  const f = 4;
  const dx = bestShift(downsample(sa, R, R, f), downsample(alphaOf(car), R, R, f), R / f, R / f, Math.floor(R / f / 2)) * f;
  const r = { canvas: drawText(carrier, color, dx), frame: frameOf(sb) };
  cache.set(key, r);
  return r;
}

/** Zeichnet eine gerenderte Glyphe so, dass ihr Rahmen das Zielquadrat (x, y, size) füllt. */
export function drawInFrame(ctx: CanvasRenderingContext2D, g: GlyphRender, x: number, y: number, size: number): void {
  const k = size / g.frame.s;
  ctx.drawImage(g.canvas, x - g.frame.ox * k, y - g.frame.oy * k, R * k, R * k);
}
