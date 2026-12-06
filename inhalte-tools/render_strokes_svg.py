# -*- coding: utf-8 -*-
"""Kontrollbilder der Strichdaten aus daten/characters.json: SVG (Glyphe als Hintergrund, Striche farbig mit
Nummer am Startpunkt und Pfeil am Ende) -> PNG via cairosvg.
Aufruf: python3 render_strokes_svg.py [vowel|consonant|matra|IDs...]  -> work/svg/*.svg, work/svg/*.png"""
import base64, io, json, os, sys
import numpy as np
from PIL import Image
import cairosvg
from edges import EdgeGraph

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'work', 'svg'); os.makedirs(OUT, exist_ok=True)
chars = json.load(open(os.path.join(HERE, '..', 'daten', 'characters.json'), encoding='utf-8'))
COLS = ['#d62728', '#2ca02c', '#1f77b4', '#ff7f0e', '#9467bd', '#17becf', '#8c564b', '#e377c2']
CELL = 260; PAD = 30

def bg_png(text):
    g = EdgeGraph(text)
    a = (~g.a).astype(np.uint8) * 255
    H, W = a.shape
    im = Image.fromarray(a).convert('L')
    x0, y0, s = g.ox, g.oy, g.s
    box = (int(round(x0)), int(round(y0)), int(round(x0 + s)), int(round(y0 + s)))
    big = Image.new('L', (W + 400, H + 400), 255); big.paste(im, (200, 200))
    crop = big.crop((box[0] + 200, box[1] + 200, box[2] + 200, box[3] + 200)).resize((CELL, CELL))
    crop = Image.eval(crop, lambda v: 215 if v < 128 else 255)
    buf = io.BytesIO(); crop.save(buf, 'PNG'); return base64.b64encode(buf.getvalue()).decode()

def cell_svg(c, ox, oy):
    text = c['glyph'] if c['type'] != 'matra' else 'क' + c['glyph']
    out = ['<image x="%d" y="%d" width="%d" height="%d" href="data:image/png;base64,%s"/>' % (ox, oy, CELL, CELL, bg_png(text)),
           '<rect x="%d" y="%d" width="%d" height="%d" fill="none" stroke="#bbb"/>' % (ox, oy, CELL, CELL)]
    for s in sorted(c['strokes'], key=lambda s: s['order']):
        col = COLS[(s['order'] - 1) % len(COLS)]
        pts = ' '.join('%.1f,%.1f' % (ox + x * CELL, oy + y * CELL) for x, y in s['points'])
        out.append('<polyline points="%s" fill="none" stroke="%s" stroke-width="3" marker-end="url(#a%d)"/>' % (pts, col, (s['order'] - 1) % len(COLS)))
        x, y = s['points'][0]
        out.append('<circle cx="%.1f" cy="%.1f" r="5" fill="%s"/>' % (ox + x * CELL, oy + y * CELL, col))
        out.append('<text x="%.1f" y="%.1f" font-size="16" font-family="sans-serif" font-weight="bold" fill="%s">%d%s</text>' % (ox + x * CELL + 6, oy + y * CELL - 4, col, s['order'], s['dir']))
    out.append('<text x="%d" y="%d" font-size="14" font-family="sans-serif">%s</text>' % (ox, oy + CELL + 18, c['id']))
    return '\n'.join(out)

def sheet(items, name):
    cols = 4; rows = (len(items) + cols - 1) // cols
    W = cols * (CELL + PAD) + PAD; H = rows * (CELL + PAD + 20) + PAD
    defs = ''.join('<marker id="a%d" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="%s"/></marker>' % (i, c) for i, c in enumerate(COLS))
    body = [cell_svg(c, PAD + (k % cols) * (CELL + PAD), PAD + (k // cols) * (CELL + PAD + 20)) for k, c in enumerate(items)]
    svg = '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d"><defs>%s</defs><rect width="100%%" height="100%%" fill="white"/>%s</svg>' % (W, H, defs, '\n'.join(body))
    open(os.path.join(OUT, name + '.svg'), 'w', encoding='utf-8').write(svg)
    cairosvg.svg2png(bytestring=svg.encode(), write_to=os.path.join(OUT, name + '.png'))

args = sys.argv[1:] or ['vowel', 'consonant', 'matra']
ids = [a for a in args if a.startswith('char.')]
if ids:
    sheet([next(c for c in chars if c['id'] == i) for i in ids], 'auswahl'); args = [a for a in args if a not in ids]
for a in args:
    if a in ('vowel', 'consonant', 'matra'):
        items = [c for c in chars if c['type'] == a]
        for i in range(0, len(items), 8):
            sheet(items[i:i + 8], '%s_%02d' % (a, i))
print('ok', os.listdir(OUT))
