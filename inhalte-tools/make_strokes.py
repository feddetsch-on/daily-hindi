# -*- coding: utf-8 -*-
import heapq, json, math, sys
import numpy as np
from scipy import ndimage
from edges import EdgeGraph
from glyphs import *
from strokes_def import S
from stroke_tools import rdp, direction
from PIL import Image
from sheets import draw
import sheets

def node_graph(g):
    adj = {}
    for e in g.edges:
        adj.setdefault(e['src'], []).append((e['dst'], e['id'])); adj.setdefault(e['dst'], []).append((e['src'], e['id']))
    return adj

def route(g, spec):
    E = {e['id']: e for e in g.edges}
    adj = node_graph(g)
    pts = []; cur = None
    def attach(e, frm):
        nonlocal pts, cur
        if frm == e['src']: o = e['pts']; cur = e['dst']
        else: o = e['pts'][::-1]; cur = e['src']
        pts += list(o) if not pts else list(o)[1:]
    def shortest(a, targets):
        dist = {a: 0}; prev = {}; h = [(0, a)]
        while h:
            d, u = heapq.heappop(h)
            if u in targets:
                path = []
                while u != a:
                    pu, eid = prev[u]; path.append((pu, eid)); u = pu
                return path[::-1]
            for v, eid in adj.get(u, []):
                nd = d + E[eid]['len']
                if nd < dist.get(v, 1e18): dist[v] = nd; prev[v] = (u, eid); heapq.heappush(h, (nd, v))
        raise ValueError('kein Weg zu %s' % targets)
    for k, tok in enumerate(spec):
        eid = abs(tok); e = E[eid]
        if k == 0:
            if tok > 0: attach(e, e['src'])
            else: attach(e, e['dst'])
        else:
            if cur in (e['src'], e['dst']):
                attach(e, cur)
            else:
                try:
                    for u, mid in shortest(cur, {e['src'], e['dst']}):
                        attach(E[mid], u)
                    attach(e, cur)
                except ValueError:
                    # Lücke im Skelett (Knoten nicht verbunden): an das nähere Kantenende anschließen
                    last = pts[-1]
                    d0 = math.hypot(e['pts'][0][0]-last[0], e['pts'][0][1]-last[1]); d1 = math.hypot(e['pts'][-1][0]-last[0], e['pts'][-1][1]-last[1])
                    pts += list(e['pts'] if d0 <= d1 else e['pts'][::-1]); cur = e['dst'] if d0 <= d1 else e['src']
    return pts

def components_dots(g):
    lab, n = ndimage.label(g.a)
    sizes = ndimage.sum(g.a, lab, range(1, n+1))
    if n <= 1: return []
    big = max(sizes)
    dots = []
    for i, sz in enumerate(sizes, start=1):
        if sz < 0.2 * big:
            ys, xs = np.where(lab == i)
            cx, cy = g.unit((xs.mean(), ys.mean()))
            dots.append((cx, cy, sz))
    return dots

def stroke_points(g, item):
    if isinstance(item, dict):
        pts = route(g, item['edges'])
        if 'ymin' in item: pts = [p for p in pts if p[1] >= item['ymin']]
    else:
        pts = route(g, item)
    pts = rdp(pts, 0.009)
    out = []
    for x, y in pts:
        q = [round(min(1, max(0, x)), 3), round(min(1, max(0, y)), 3)]
        if not out or q != out[-1]: out.append(q)
    return out

def build(cid, text):
    g = EdgeGraph(text)
    strokes = []
    for i, spec in enumerate(S[cid], start=1):
        pts = stroke_points(g, spec)
        strokes.append({'order': i, 'dir': direction(pts), 'points': pts})
    for cx, cy, sz in components_dots(g):
        a = [round(max(0, cx-0.012), 3), round(cy, 3)]; b = [round(min(1, cx+0.012), 3), round(cy, 3)]
        strokes.append({'order': len(strokes)+1, 'dir': 'ltr', 'points': [a, b], 'dot': True})
    return g, strokes

ALL = [('char.'+k, g, 'v') for k, g in VOWELS] + [('char.'+k, g, 'c') for k, g in CONS] + [('char.matra.'+k, 'क'+g, 'm') for k, g in MATRAS]
if __name__ == '__main__':
    out = {}
    only = sys.argv[1:] 
    for cid, text, kind in ALL:
        if only and cid not in only: continue
        try:
            g, st = build(cid, text)
        except Exception as ex:
            print('FEHLER', cid, ex); continue
        out[cid] = st
    json.dump(out, open('work/strokes.json', 'w'), ensure_ascii=False)
    print(len(out), 'Zeichen gebaut')
