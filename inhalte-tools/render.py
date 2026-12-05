# -*- coding: utf-8 -*-
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from skimage.morphology import skeletonize
from glyphs import *
S = 900
def font(size=560):
    f = ImageFont.truetype(FONT, size, layout_engine=ImageFont.Layout.RAQM)
    try: f.set_variation_by_axes([100, 400])  # wdth, wght
    except Exception as e: pass
    return f
def render(text, size=560):
    f = font(size)
    img = Image.new('L', (S, S), 0)
    d = ImageDraw.Draw(img)
    d.text((S//2, S//2), text, font=f, fill=255, anchor='mm')
    a = np.array(img) > 127
    ys, xs = np.where(a)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    return a, (x0, y0, x1, y1)
def norm_frame(bbox):
    x0, y0, x1, y1 = bbox
    w, h = x1 - x0 + 1, y1 - y0 + 1
    s = max(w, h)
    ox = x0 - (s - w) / 2; oy = y0 - (s - h) / 2
    return ox, oy, s
if __name__ == '__main__':
    import sys
    from PIL import ImageFont
    items = {'v': VOWELS, 'c': CONS, 'm': MATRAS}[sys.argv[1]]
    lo, hi = int(sys.argv[2]), int(sys.argv[3])
    cell = 420
    cols = 3
    rows = (len(items[lo:hi]) + cols - 1) // cols
    sheet = Image.new('RGB', (cols*cell, rows*cell), 'white')
    lab = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 16)
    for k, (cid, g) in enumerate(items[lo:hi]):
        txt = g if sys.argv[1] != 'm' else 'क' + g
        a, bb = render(txt)
        ox, oy, s = norm_frame(bb)
        sk = skeletonize(a)
        im = Image.new('RGB', (cell, cell), 'white')
        px = im.load()
        # glyph (grau) und Skelett (rot) in Einheitsquadrat gerastert
        for y in range(cell):
            for x in range(cell):
                X = int(ox + x / cell * s); Y = int(oy + y / cell * s)
                if 0 <= X < S and 0 <= Y < S:
                    if a[Y, X]: px[x, y] = (200, 200, 200)
        ys, xs = np.where(sk)
        for X, Y in zip(xs, ys):
            x = int((X - ox) / s * cell); y = int((Y - oy) / s * cell)
            if 0 <= x < cell and 0 <= y < cell:
                for dx in (0, 1):
                    for dy in (0, 1):
                        if x+dx < cell and y+dy < cell: px[x+dx, y+dy] = (220, 0, 0)
        d = ImageDraw.Draw(im)
        for t in range(1, 10):
            p = int(t/10*cell)
            d.line([(p, 0), (p, cell)], fill=(180, 210, 255)); d.line([(0, p), (cell, p)], fill=(180, 210, 255))
            d.text((p+2, 2), '.%d' % t, fill=(0, 0, 200), font=lab); d.text((2, p+2), '.%d' % t, fill=(0, 0, 200), font=lab)
        d.text((cell-90, cell-24), cid, fill=(0,120,0), font=lab)
        sheet.paste(im, ((k % cols)*cell, (k // cols)*cell))
    sheet.save('work/sheet_%s_%d.png' % (sys.argv[1], lo))
