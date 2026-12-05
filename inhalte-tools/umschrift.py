# -*- coding: utf-8 -*-
"""Devanagari -> Lautschrift (Konvention siehe data/LAUTSCHRIFT.md).

Wird vom Generator (Gegenprobe) und vom Prüfskript (Konsistenz-Warnungen) genutzt.
Die Schwa-Tilgung ist eine Heuristik; Abweichungen sind *Warnungen*, keine Fehler.
"""
import unicodedata

CONS = {
 'क':'k','ख':'kh','ग':'g','घ':'gh','ङ':'ṅ',
 'च':'c','छ':'ch','ज':'j','झ':'jh','ञ':'ñ',
 'ट':'ṭ','ठ':'ṭh','ड':'ḍ','ढ':'ḍh','ण':'ṇ',
 'त':'t','थ':'th','द':'d','ध':'dh','न':'n',
 'प':'p','फ':'ph','ब':'b','भ':'bh','म':'m',
 'य':'y','र':'r','ल':'l','व':'v',
 'श':'ś','ष':'ṣ','स':'s','ह':'h',
}
NUKTA = {'क':'q','ख':'x','ग':'ġ','ज':'z','ड':'ṛ','ढ':'ṛh','फ':'f'}
IND_V = {'अ':'a','आ':'ā','इ':'i','ई':'ī','उ':'u','ऊ':'ū','ऋ':'r̥','ए':'e','ऐ':'ai','ओ':'o','औ':'au','ऑ':'ŏ'}
MATRA = {'ा':'ā','ि':'i','ी':'ī','ु':'u','ू':'ū','ृ':'r̥','े':'e','ै':'ai','ो':'o','ौ':'au','ॉ':'ŏ'}
VIRAMA, NUKTA_C, ANUSVARA, CHANDRA, VISARGA = '्','़','ं','ँ','ः'
# homorganische Nasale vor Verschlusslauten
NASAL_BEFORE = {}
for ch_, n_ in (('कखगघ','ṅ'),('चछजझ','ñ'),('टठडढ','ṇ'),('तथदध','n'),('पफबभ','m')):
    for c in ch_:
        NASAL_BEFORE[c] = n_

def _tokens(word):
    """-> Liste von Einheiten dict(cons=[...], v=str|None, schwa=bool, nasal=None|'a'|'c', raw_next_cons=...)"""
    word = unicodedata.normalize('NFC', word)
    units = []
    i = 0
    n = len(word)
    cur = None  # aktuelle Einheit mit offenem Konsonantencluster
    def close(u, v, schwa):
        u['v'] = v; u['schwa'] = schwa
        units.append(u)
    while i < n:
        c = word[i]
        if c in CONS:
            rom = CONS[c]
            j = i + 1
            if j < n and word[j] == NUKTA_C:
                rom = NUKTA[c]; j += 1
                key = c
            else:
                key = c
            if cur is None:
                cur = {'cons': [], 'first_dev': key, 'nasal': None, 'devs': []}
            cur['cons'].append(rom); cur['devs'].append(key)
            if j < n and word[j] == VIRAMA:
                i = j + 1
                continue
            if j < n and word[j] in MATRA:
                close(cur, MATRA[word[j]], False); cur = None; i = j + 1
                continue
            close(cur, 'a', True); cur = None; i = j
            continue
        if c in IND_V:
            u = {'cons': [], 'devs': [], 'nasal': None}
            close(u, IND_V[c], c == 'अ' and False); i += 1
            continue
        if c in (ANUSVARA, CHANDRA):
            units[-1]['nasal'] = 'a' if c == ANUSVARA else 'c'
            i += 1; continue
        if c == VISARGA:
            units[-1]['visarga'] = True; i += 1; continue
        if cur is not None:   # Cluster endet auf Virama am Wortende
            close(cur, None, False); cur = None
        raise ValueError('Unbekanntes Zeichen %r (U+%04X) in %r' % (c, ord(c), word))
    if cur is not None:
        close(cur, None, False)
    return units

def translit_word(word, schwa=True, overrides=None):
    word = unicodedata.normalize('NFC', word)
    units = _tokens(word.replace('ज्ञ', 'ग्य'))  # ज्ञ wird im Hindi als gy gesprochen
    # Schwa-Tilgung
    if schwa:
        n = len(units)
        deleted = [False]*n
        # Wortende
        last = units[-1]
        # Schwa nach auslautendem Konjunkt mit -y bleibt erhalten (satya, śūnya)
        keep_final = len(last['cons']) > 1 and last['cons'][-1] == 'y'
        if last['schwa'] and last['nasal'] is None and n > 1 and not keep_final and not last.get('visarga'):
            deleted[-1] = True
        for k in range(n-2, 0, -1):
            u = units[k]
            if not u['schwa'] or u['nasal'] is not None:
                continue
            prev, nxt = units[k-1], units[k+1]
            if deleted[k+1] or nxt['v'] is None:
                continue
            if deleted[k-1]:
                continue
            if len(u['cons']) + len(nxt['cons']) > 2:
                continue
            if nxt['cons'] and nxt['devs'][0] == 'ह' and len(nxt['cons']) == 1:
                continue
            deleted[k] = True
        for k, d in enumerate(deleted):
            if d:
                units[k]['v'] = ''
    out = []
    for k, u in enumerate(units):
        s = ''.join(u['cons'])
        v = u['v'] or ''
        # ie -> iye (Gleitlaut), z.B. लिए liye
        if u['cons'] == [] and v == 'e' and k > 0 and units[k-1]['v'] in ('i', 'ī') and units[k-1]['nasal'] is None:
            v = 'ye'
        s += v
        if u['nasal']:
            nxt = units[k+1] if k+1 < len(units) else None
            nasal_c = None
            if nxt and nxt['devs'] and nxt['devs'][0] in NASAL_BEFORE:
                nasal_c = NASAL_BEFORE[nxt['devs'][0]]
            s += nasal_c if nasal_c else 'ṃ'
        if u.get('visarga'):
            s += 'h' if k == len(units)-1 else ''
        out.append(s)
    return unicodedata.normalize('NFC', ''.join(out))

def translit(text, schwa=True, overrides=None):
    overrides = overrides or {}
    parts = []
    for tok in text.split(' '):
        core = tok.rstrip('?!.,')
        tail = tok[len(core):]
        if core in overrides:
            parts.append(overrides[core] + tail)
        elif core:
            parts.append(translit_word(core, schwa) + tail)
        else:
            parts.append(tok)
    return unicodedata.normalize('NFC', ' '.join(parts))

if __name__ == '__main__':
    import sys
    for w in sys.argv[1:]:
        print(w, translit(w))


LONG2 = {'ā':'aa','ī':'ii','ū':'uu'}
def iast_to_de(t):
    """IAST(-nah) -> deutschfreundliche Umschrift (siehe KONVENTIONEN.md)."""
    t = unicodedata.normalize('NFC', t)
    out = []; i = 0
    while i < len(t):
        c = t[i]; n2 = t[i:i+2]
        if t[i:i+2] == 'r\u0325': out.append('ri'); i += 2; continue
        if n2 == 'ch': out.append('tschh'); i += 2; continue
        if n2 == 'jh': out.append('dschh'); i += 2; continue
        m = {'c':'tsch','j':'dsch','ś':'sch','ṣ':'sch','y':'j','v':'w','ṭ':'t','ḍ':'d','ṇ':'n','ṛ':'r','ṅ':'ng','ñ':'n','ṃ':'n','ḥ':'h',
             'ā':'a','ī':'i','ū':'u','z':'s','q':'k','x':'kh','ġ':'g'}
        if c == 'ṅ':
            out.append('n' if t[i+1:i+2] in ('k', 'g') else 'ng'); i += 1; continue
        out.append(m.get(c, c)); i += 1
    return ''.join(out)

def de_variants_long(iast):
    """Schreibvarianten mit Doppelvokal: nur ā verdoppelt (paani) und alle Langvokale (paanii); ohne Duplikate/Basis."""
    t = unicodedata.normalize('NFC', iast)
    base = iast_to_de(t)
    cands = [iast_to_de(t.replace('ā', 'aa')),
             iast_to_de(''.join(LONG2.get(c, c) for c in t))]
    res = []
    for c in cands:
        if c != base and c not in res:
            res.append(c)
    return res
