# -*- coding: utf-8 -*-
"""Skelett -> Kantengraph (skan), Spur-Bereinigung, nummerierte Kanten."""
import math
import numpy as np
from skan import Skeleton, summarize
from skimage.morphology import skeletonize
from render import render, norm_frame

def prune(sk, thr, rounds=3):
    sk = sk.copy()
    for _ in range(rounds):
        s = Skeleton(sk)
        df = summarize(s, separator='-')
        changed = False
        for i, r in df.iterrows():
            if r['branch-type'] == 1 and r['branch-distance'] < thr:
                rc = s.path_coordinates(i)
                # Endpunkt ist der Pfadpunkt mit Grad 1: wir entfernen alle außer dem Knotenpunkt
                src, dst = int(r['node-id-src']), int(r['node-id-dst'])
                from scipy.ndimage import convolve
                deg = convolve(sk.astype(int), np.ones((3,3),int), mode='constant') - 1
                deg = deg * sk
                def isjunction(p): return deg[int(p[0]), int(p[1])] >= 3
                coords = [tuple(p) for p in rc]
                keep_junction = [p for p in coords if isjunction(p)]
                for p in coords:
                    if p not in keep_junction[:1]:
                        sk[int(p[0]), int(p[1])] = False
                changed = True
        sk = skeletonize(sk)
        if not changed: break
    return sk

class EdgeGraph:
    def __init__(self, text, prune_frac=0.045):
        a, bb = render(text)
        self.ox, self.oy, self.s = norm_frame(bb)
        self.a = a
        sk = skeletonize(a)
        sk = prune(sk, prune_frac * self.s)
        self.sk = sk
        s = Skeleton(sk)
        df = summarize(s, separator='-')
        self.edges = []
        for i, r in df.iterrows():
            rc = s.path_coordinates(i)
            pts = [self.unit((c, rr)) for rr, c in rc]   # (x,y) im Einheitsquadrat, Reihenfolge src->dst
            self.edges.append({'id': len(self.edges)+1, 'pts': pts,
                               'src': int(r['node-id-src']), 'dst': int(r['node-id-dst']), 'len': float(r['branch-distance'])})
    def unit(self, q): return ((q[0]-self.ox)/self.s, (q[1]-self.oy)/self.s)

def stroke_from_edges(g, spec):
    """spec: Liste von Kanten-IDs; negatives Vorzeichen am ERSTEN = Kante umdrehen. Folgende Kanten werden über gemeinsamen Knoten verkettet."""
    E = {e['id']: e for e in g.edges}
    pts = []; cur_end = None
    for k, tok in enumerate(spec):
        eid = abs(tok); e = E[eid]
        if k == 0:
            fwd = tok > 0
            ordered = e['pts'] if fwd else e['pts'][::-1]
            end_node = e['dst'] if fwd else e['src']
            pts = list(ordered); cur_end = end_node
        else:
            if e['src'] == cur_end:
                ordered = e['pts']; cur_end = e['dst']
            elif e['dst'] == cur_end:
                ordered = e['pts'][::-1]; cur_end = e['src']
            else:
                raise ValueError('Kante %d schließt nicht an (Knoten %s)' % (eid, cur_end))
            pts += list(ordered)[1:]
    return pts
