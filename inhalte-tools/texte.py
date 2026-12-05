# -*- coding: utf-8 -*-
"""Tokenisierung und Auflösung der Text-Tokens gegen die Vokabelliste."""
import re, unicodedata
from quelle_vokabeln import VOCAB
from quelle_texte import FORMS
from umschrift import translit_word, iast_to_de

PUNCT = '।?!,.'
BY_HI = {}
for v in VOCAB:
    BY_HI.setdefault(v['hi'], v['key'])      # erster Eintrag gewinnt (bei Homographen: Nomen खाना)
BY_KEY = {v['key']: v for v in VOCAB}
SURF_OV = {  # IAST-Overrides für Oberflächenformen, wo die Heuristik falsch liegt (nach Sichtprüfung gefüllt)
    'कृपया': 'kr̥payā',
}

def tokenize(text):
    """-> Liste (token, punct_after). Satzzeichen hängen am vorhergehenden Token."""
    out = []
    for raw in text.split(' '):
        core = raw.rstrip(PUNCT); tail = raw[len(core):]
        out.append((core, tail))
    return out

def resolve(tok):
    """-> (key, gloss|None) oder None"""
    forced = None
    if '@' in tok:
        tok, forced = tok.split('@', 1)
    if forced: return forced, None
    if tok in FORMS:
        k, g = FORMS[tok]
        if g is None and tok in BY_HI: return BY_HI[tok], None
        return k, g
    if tok in BY_HI: return BY_HI[tok], None
    return None

def iast(tok):
    if tok in SURF_OV: return SURF_OV[tok]
    return translit_word(tok)

def sent_translit(text):
    ia, de = [], []
    for core, tail in tokenize(text):
        i = iast(core)
        ia.append(i + tail.replace('।', '.')); de.append(iast_to_de(i) + tail.replace('।', '.'))
    return ' '.join(de), ' '.join(ia)
