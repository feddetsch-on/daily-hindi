import { useEffect, useRef, useState } from 'preact/hooks';
import type { Pt, Stroke } from './match';

/** Rand des Zeichenrahmens (Einheitsquadrat der Strichdaten) innerhalb der Fläche */
export const FRAME_MARGIN = 0.1;

export function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#888';
}

/** Hilfslinien wie im Design (gestrichelt) */
export function drawGuides(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.save();
  ctx.strokeStyle = cssVar('--color-grid');
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  for (const y of [0.34, 0.68]) {
    ctx.beginPath();
    ctx.moveTo(0, y * size);
    ctx.lineTo(size, y * size);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.stroke();
  ctx.restore();
}

export function drawInk(ctx: CanvasRenderingContext2D, strokes: Stroke[], size: number, color: string, width: number): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of strokes) {
    if (s.length === 1) {
      ctx.beginPath();
      ctx.arc(s[0][0] * size, s[0][1] * size, width / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.beginPath();
    s.forEach(([x, y], i) => (i ? ctx.lineTo(x * size, y * size) : ctx.moveTo(x * size, y * size)));
    ctx.stroke();
  }
  ctx.restore();
}

/** Canvas-Größe an Container anpassen (HiDPI) */
export function useSquareCanvas(max = 340) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState(300);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const update = () => setSize(Math.min(max, Math.floor(el.clientWidth)));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(size * dpr);
    c.height = Math.round(size * dpr);
    c.style.width = `${size}px`;
    c.style.height = `${size}px`;
  }, [size]);
  return { wrap, canvas, size };
}

/**
 * Zeichenfläche: Pointer Events, setPointerCapture, touch-action: none.
 * Striche werden in Flächen-Koordinaten (0–1) gespeichert.
 */
export function DrawPad({
  strokes,
  onChange,
  underlay,
  label,
}: {
  strokes: Stroke[];
  onChange: (s: Stroke[]) => void;
  /** zeichnet z. B. den Träger क; bekommt Kontext in CSS-Pixeln und die Seitenlänge */
  underlay?: (ctx: CanvasRenderingContext2D, size: number) => void;
  label: string;
}) {
  const { wrap, canvas, size } = useSquareCanvas();
  const current = useRef<Stroke | null>(null);
  const [, force] = useState(0);

  const redraw = () => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    const dpr = c.width / size;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    drawGuides(ctx, size);
    underlay?.(ctx, size);
    const all = current.current ? [...strokes, current.current] : strokes;
    drawInk(ctx, all, size, cssVar('--color-ink'), Math.max(6, size / 34));
  };
  useEffect(redraw);

  const pos = (e: PointerEvent): Pt => {
    const r = canvas.current!.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
  };

  return (
    <div class="canvas-wrap" ref={wrap}>
      <canvas
        ref={canvas}
        class="drawpad"
        role="img"
        aria-label={label}
        onPointerDown={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
          current.current = [pos(e as unknown as PointerEvent)];
          force((n) => n + 1);
        }}
        onPointerMove={(e) => {
          if (!current.current) return;
          const evs = (e as unknown as PointerEvent).getCoalescedEvents?.() ?? [e as unknown as PointerEvent];
          for (const ev of evs) current.current.push(pos(ev));
          redraw();
        }}
        onPointerUp={() => {
          if (current.current) onChange([...strokes, current.current]);
          current.current = null;
        }}
        onPointerCancel={() => {
          current.current = null;
          force((n) => n + 1);
        }}
      />
    </div>
  );
}
