# -*- coding: utf-8 -*-
import json, sys, math
from PIL import Image, ImageDraw, ImageFont
from edges import EdgeGraph
from make_strokes import ALL
from stroke_tools import overlay, Glyph
class G:  # Adapter fuer overlay (nutzt a, ox, oy, s)
    def __init__(s, g): s.a, s.ox, s.oy, s.s = g.a, g.ox, g.oy, g.s
strokes = json.load(open('work/strokes.json'))
sel = sys.argv[1]; lo = int(sys.argv[2]); hi = int(sys.argv[3])
items = [x for x in ALL if x[2] == sel][lo:hi]
cols = 3; cell = 420
rows = math.ceil(len(items)/cols)
sheet = Image.new('RGB', (cols*cell, rows*cell), 'white')
for k, (cid, text, kind) in enumerate(items):
    g = EdgeGraph(text)
    im = overlay(G(g), strokes[cid], size=cell, label=cid)
    sheet.paste(im, ((k%cols)*cell, (k//cols)*cell))
sheet.save('work/chk_%s_%d.png' % (sel, lo))
