# -*- coding: utf-8 -*-
import sys, math
from PIL import Image, ImageDraw, ImageFont
from edges import EdgeGraph
from glyphs import *
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 20)
FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
COL = [(220,0,0),(0,130,0),(0,0,230),(200,110,0),(150,0,150),(0,150,150),(110,110,110),(200,0,100)]
def draw(g, label, cell=500):
    im = Image.new('RGB', (cell, cell), 'white'); px = im.load()
    for y in range(cell):
        for x in range(cell):
            X = int(g.ox + x/cell*g.s); Y = int(g.oy + y/cell*g.s)
            if 0 <= X < g.a.shape[1] and 0 <= Y < g.a.shape[0] and g.a[Y, X]: px[x, y] = (225, 225, 225)
    d = ImageDraw.Draw(im)
    for t in range(1, 10):
        p = int(t/10*cell); d.line([(p,0),(p,cell)], fill=(215,230,255)); d.line([(0,p),(cell,p)], fill=(215,230,255))
        d.text((p+2,2), '.%d'%t, fill=(80,80,200), font=FS); d.text((2,p+2), '.%d'%t, fill=(80,80,200), font=FS)
    for e in g.edges:
        c = COL[(e['id']-1) % len(COL)]
        P = [(x*cell, y*cell) for x, y in e['pts']]
        if len(P) > 1: d.line(P, fill=c, width=4)
        # Pfeil am Ende (src->dst)
        if len(P) > 6:
            x1,y1 = P[-1]; xp,yp = P[-6]
            ang = math.atan2(y1-yp, x1-xp)
            for s in (0.45,-0.45): d.line([(x1,y1),(x1-12*math.cos(ang+s), y1-12*math.sin(ang+s))], fill=c, width=3)
        m = P[len(P)//2]
        d.rectangle([m[0]-11, m[1]-12, m[0]+11, m[1]+12], fill='white', outline=c)
        d.text((m[0]-9 if e['id']>9 else m[0]-5, m[1]-11), str(e['id']), fill=c, font=F)
    d.text((6, cell-26), label, fill=(0,120,0), font=F)
    return im
if __name__ == '__main__':
    kind, lo, hi = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
    items = {'v': VOWELS, 'c': CONS, 'm': MATRAS}[kind][lo:hi]
    cols = 3; cell = 500
    rows = math.ceil(len(items)/cols)
    sheet = Image.new('RGB', (cols*cell, rows*cell), 'white')
    for k, (cid, gl) in enumerate(items):
        txt = gl if kind != 'm' else 'क' + gl
        g = EdgeGraph(txt)
        sheet.paste(draw(g, cid), ((k%cols)*cell, (k//cols)*cell))
    sheet.save('work/e_%s_%d.png' % (kind, lo))
