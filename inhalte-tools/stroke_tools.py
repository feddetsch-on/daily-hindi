# -*- coding: utf-8 -*-
"""Strichdaten-Konstruktion: Wegpunkte (von Hand nach Standard-Schreibreihenfolge gesetzt) werden auf das
Skelett (Mittellinie) der Glyphe in Noto Sans Devanagari (SIL OFL 1.1) eingerastet und entlang des Skeletts
nachgezogen. Ergebnis: Polylinien im Einheitsquadrat. Die Schrift dient nur als Formvorlage; die Strichdaten
sind eigene Konstruktion."""
import heapq, math
import numpy as np
from skimage.morphology import skeletonize
from render import render, norm_frame
from PIL import Image, ImageDraw, ImageFont

class Glyph:
    def __init__(self, text):
        self.a, bb = render(text)
        self.ox, self.oy, self.s = norm_frame(bb)
        self.sk = skeletonize(self.a)
        ys, xs = np.where(self.sk)
        self.pts = set(zip(xs.tolist(), ys.tolist()))
        self.arr = np.array(list(self.pts))
    def to_px(self, p): return (self.ox + p[0]*self.s, self.oy + p[1]*self.s)
    def to_unit(self, q): return ((q[0]-self.ox)/self.s, (q[1]-self.oy)/self.s)
    def snap(self, p):
        x, y = self.to_px(p)
        d = (self.arr[:,0]-x)**2 + (self.arr[:,1]-y)**2
        i = int(np.argmin(d)); return tuple(self.arr[i])
    def path(self, a, b):
        if a == b: return [a]
        dist = {a: 0.0}; prev = {}; h = [(0.0, a)]
        while h:
            d, u = heapq.heappop(h)
            if u == b: break
            if d > dist.get(u, 1e18): continue
            for dx in (-1,0,1):
                for dy in (-1,0,1):
                    if dx == dy == 0: continue
                    v = (u[0]+dx, u[1]+dy)
                    if v in self.pts:
                        nd = d + math.hypot(dx, dy)
                        if nd < dist.get(v, 1e18):
                            dist[v] = nd; prev[v] = u; heapq.heappush(h, (nd, v))
        if b not in prev and a != b: raise RuntimeError('kein Skelettpfad %s -> %s' % (a, b))
        out = [b]
        while out[-1] != a: out.append(prev[out[-1]])
        return out[::-1]

def rdp(pts, eps):
    if len(pts) < 3: return pts
    (x1,y1),(x2,y2) = pts[0], pts[-1]
    dx, dy = x2-x1, y2-y1; n = math.hypot(dx,dy)
    best, bi = -1, 0
    for i in range(1, len(pts)-1):
        px, py = pts[i]
        d = abs(dy*px - dx*py + x2*y1 - y2*x1)/n if n else math.hypot(px-x1, py-y1)
        if d > best: best, bi = d, i
    if best > eps:
        return rdp(pts[:bi+1], eps)[:-1] + rdp(pts[bi:], eps)
    return [pts[0], pts[-1]]

def direction(pts):
    dx = pts[-1][0]-pts[0][0]; dy = pts[-1][1]-pts[0][1]
    if abs(dx) >= abs(dy): return 'ltr' if dx >= 0 else 'rtl'
    return 'ttb' if dy >= 0 else 'btt'

def build_stroke(g, waypoints, snap=True, eps=0.012):
    if not snap:
        pts = [tuple(p) for p in waypoints]
    else:
        snapped = [g.snap(p) for p in waypoints]
        px = [snapped[0]]
        for a, b in zip(snapped, snapped[1:]):
            seg = g.path(a, b); px += seg[1:]
        pts = [g.to_unit(q) for q in px]
        pts = rdp(pts, eps)
    pts = [[round(min(1, max(0, x)), 3), round(min(1, max(0, y)), 3)] for x, y in pts]
    # doppelte Punkte entfernen
    ded = [pts[0]]
    for p in pts[1:]:
        if p != ded[-1]: ded.append(p)
    if len(ded) < 2:
        x, y = ded[0]; ded.append([min(1, round(x+0.02, 3)), y])
    return ded

def overlay(g, strokes, size=420, label=''):
    im = Image.new('RGB', (size, size), 'white')
    px = im.load()
    for y in range(size):
        for x in range(size):
            X = int(g.ox + x/size*g.s); Y = int(g.oy + y/size*g.s)
            if 0 <= X < g.a.shape[1] and 0 <= Y < g.a.shape[0] and g.a[Y, X]: px[x, y] = (215, 215, 215)
    d = ImageDraw.Draw(im)
    f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 18)
    cols = [(220,0,0),(0,130,0),(0,0,220),(200,120,0),(150,0,150),(0,150,150),(90,90,90)]
    for k, st in enumerate(strokes):
        c = cols[k % len(cols)]
        P = [(x*size, y*size) for x, y in st['points']]
        d.line(P, fill=c, width=4)
        x0, y0 = P[0]
        d.ellipse([x0-7, y0-7, x0+7, y0+7], fill=c)
        d.text((x0+9, y0-9), str(st['order']), fill=c, font=f)
        # Pfeilspitze am Ende
        x1, y1 = P[-1]; xp, yp = P[-2]
        ang = math.atan2(y1-yp, x1-xp)
        for s in (2.5, -2.5):
            d.line([(x1, y1), (x1-12*math.cos(ang+s*0.2), y1-12*math.sin(ang+s*0.2))], fill=c, width=3)
    d.text((6, size-24), label, fill=(0,120,0), font=f)
    return im
