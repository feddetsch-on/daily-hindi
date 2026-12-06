# -*- coding: utf-8 -*-
"""Erzeugt /workspace/hindi-lern-app/daten/*.json aus den Quelltexten (quelle_*.py) und work/strokes.json.
Aufruf: python3 build_daten.py   (danach: python3 pruefe_inhalte.py)"""
import json, os, unicodedata
from quelle_vokabeln import VOCAB, EX
from quelle_texte import SENT, DLG, STORY
from texte import tokenize, resolve, iast, sent_translit, BY_KEY, PUNCT
from umschrift import translit_word, iast_to_de, de_variants_long
from glyphs import VOWELS, CONS, MATRAS

OUT = '/workspace/hindi-lern-app/daten'
HERE = os.path.dirname(os.path.abspath(__file__))
os.makedirs(OUT, exist_ok=True)
N = lambda s: unicodedata.normalize('NFC', s)
SRC = {"origin": "content-bot", "license": "CC-BY-4.0", "reviewed": {"by": None, "date": None}}
def source(): return json.loads(json.dumps(SRC))
def source_char():
    s = source()
    s["derivedFrom"] = "Formvorlage: Noto Sans Devanagari (SIL OFL 1.1); Schrift nicht Teil des Pakets. Striche selbst konstruiert (CC BY 4.0)."
    return s
def make_questions(prefix, qs):
    out = []
    for qn, q in enumerate(qs, 1):
        prompt, opts, ans = q[:3]
        typ = q[3] if len(q) > 3 else ('tf' if opts == ['richtig', 'falsch'] else 'mc')
        out.append({"id": "%s.q%d" % (prefix, qn), "type": typ, "prompt": {"de": prompt},
                    "options": [{"de": o} for o in opts], "answer": ans})
    return out
review = []   # (id, Grund)

def write(name, data):
    with open(os.path.join(OUT, name), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2); f.write('\n')

# ------------------------------------------------------------------ Vokabeln
vid = {}
for n, v in enumerate(VOCAB, 1):
    vid[v['key']] = 'vocab.%04d' % n

def vocab_iast(v):
    from texte import SURF_OV
    return v['ov'] or SURF_OV.get(v['hi']) or translit_word(v['hi'])

def tok_obj(core):
    r = resolve(core)
    key, gloss = r
    ia = iast(core)
    o = {"hi": N(core.split('@')[0]), "vocabId": vid[key], "translit": {"de": iast_to_de(ia), "iast": ia}}
    if gloss: o["de"] = gloss
    return o

def words_of(text):
    return [tok_obj(c) for c, _ in tokenize(text)]

def lemma_ids(text):
    seen = []
    for c, _ in tokenize(text):
        i = vid[resolve(c)[0]]
        if i not in seen: seen.append(i)
    return seen

# Sätze vorab bauen (für Beispielsätze der Vokabeln)
sentences = []
for n, (hi, de, d, tags, qs) in enumerate(SENT, 1):
    sid = 'sent.a1.%03d' % n
    td, ti = sent_translit(hi)
    s = {"id": sid, "hi": N(hi), "translit": {"de": td, "iast": ti}, "de": de, "level": "A1", "difficulty": d,
         "tags": tags, "words": words_of(hi),
         "questions": make_questions(sid, qs), "requires": lemma_ids(hi), "source": source(), "draft": True}
    sentences.append(s)

example_for = {}
def offer(lemmas, hi, translit, de, weight):
    for i in lemmas:
        cur = example_for.get(i)
        if cur is None or weight < cur[0]:
            example_for[i] = (weight, {"hi": hi, "translit": translit, "de": de})
for s in sentences:
    offer(s['requires'], s['hi'], s['translit'], s['de'], (len(s['words']), s['difficulty']))
for dd in DLG:   # Dialogzüge als Rückfall
    for sp, hi, de, var in dd['turns']:
        td, ti = sent_translit(hi)
        offer(lemma_ids(hi), N(hi), {"de": td, "iast": ti}, de, (len(tokenize(hi)) + 100, 3))

for key, (hi, de) in EX.items():   # kuratierte Beispiele für Wörter ohne Satz im Paket
    ids = lemma_ids(hi)
    if vid[key] not in ids: raise SystemExit('EX %s enthält das Wort nicht: %s' % (key, hi))
    if vid[key] not in example_for:
        td, ti = sent_translit(hi)
        example_for[vid[key]] = (0, {"hi": N(hi), "translit": {"de": td, "iast": ti}, "de": de})
vocab = []
for v in VOCAB:
    i = vocab_iast(v); i_id = vid[v['key']]
    var_de = list(v['de'][:0])
    if v['pos'] == 'noun' and v['art']: var_de.append('%s %s' % (v['art'], v['de'][0]))
    if v['pos'] == 'verb' and ' ' not in v['de'][0]: var_de.append('zu ' + v['de'][0])
    item = {"id": i_id, "hi": N(v['hi']), "translit": {"de": iast_to_de(i), "iast": i}, "de": v['de'], "pos": v['pos'],
            "gender": v['gender'] if v['pos'] == 'noun' else None, "level": "A1", "difficulty": v['d'],
            "tags": sorted(set(v['tags'] + ['zuhause-familie'])) if False else v['tags']}
    if i_id in example_for: item["example"] = example_for[i_id][1]
    item["acceptedVariants"] = {"hi": [], "translitDe": de_variants_long(i), "translitIast": [], "de": var_de}
    if v['note']: item["notes"] = v['note']
    item["source"] = source(); item["draft"] = True
    if v['check']:
        item["notes"] = (item.get("notes", "") + ' ' + v['check']).strip(); review.append((i_id, v['hi'] + ': ' + v['check']))
    vocab.append(item)
write('vocab.json', vocab)

# ------------------------------------------------------------------ Sätze
SENT_CHECK = {  # nach Sichtprüfung: Natürlichkeit zur Gegenprüfung durch Muttersprachler
 # 2026-12-06: sent.a1.045 bestätigt (मेरा एक छोटा भाई है। ist natürliches Standard-Hindi), sent.a1.057 umgeschrieben -> keine offenen Punkte
}
for s in sentences:
    if s['hi'] in SENT_CHECK:
        s['notes'] = SENT_CHECK[s['hi']]; review.append((s['id'], SENT_CHECK[s['hi']]))
write('sentences.json', sentences)

# ------------------------------------------------------------------ Dialoge
dialogues = []
for n, dd in enumerate(DLG, 1):
    did = 'dlg.a1.%03d' % n
    thi, tde = dd['title']; tt = sent_translit(thi)
    turns, words = [], []
    for k, (sp, hi, de, var) in enumerate(dd['turns'], 1):
        td, ti = sent_translit(hi)
        turns.append({"id": "t%d" % k, "speaker": sp, "hi": N(hi), "translit": {"de": td, "iast": ti}, "de": de,
                      "expectedVariants": [N(x) for x in var]})
        words += words_of(hi)
    dqs = dd.get('qs') or [dd['q']]
    dialogues.append({"id": did, "title": {"hi": N(thi), "de": tde, "translit": {"de": tt[0], "iast": tt[1]}},
        "situationDe": dd['situation'], "level": "A1", "difficulty": dd['d'], "tags": dd['tags'],
        "speakers": ["A", "B"], "learnerRole": dd['learner'], "turns": turns, "words": words,
        "questions": make_questions(did, dqs),
        "source": source(), "draft": True})
write('dialogues.json', dialogues)

# ------------------------------------------------------------------ Geschichten
stories = []
for n, st in enumerate(STORY, 1):
    sid = 'story.a1.%03d' % n
    thi, tde = st['title']; tt = sent_translit(thi)
    paras = []
    for k, (hi, de) in enumerate(st['paras'], 1):
        td, ti = sent_translit_multi(hi) if False else (None, None)
        # Absatz mit mehreren Sätzen: satzweise (nach '।') umschreiben, dann verbinden
        parts = [p.strip() for p in hi.replace('।', '।\n').split('\n') if p.strip()]
        td = ' '.join(sent_translit(p)[0] for p in parts); ti = ' '.join(sent_translit(p)[1] for p in parts)
        paras.append({"id": "p%d" % k, "hi": N(hi), "translit": {"de": td, "iast": ti}, "de": de, "words": words_of(hi)})
    stories.append({"id": sid, "title": {"hi": N(thi), "de": tde, "translit": {"de": tt[0], "iast": tt[1]}}, "level": "A1",
                    "difficulty": st['d'], "tags": st['tags'], "paragraphs": paras, "questions": make_questions(sid, st['qs']), "source": source(), "draft": True})
write('stories.json', stories)

# ------------------------------------------------------------------ Zeichen
from aussprache import PRON
strokes_all = json.load(open(os.path.join(HERE, 'work', 'strokes.json'), encoding='utf-8'))
CH_TR = {  # id: (de, iast)
 'a': ('a', 'a'), 'aa': ('aa', 'ā'), 'i': ('i', 'i'), 'ii': ('ii', 'ī'), 'u': ('u', 'u'), 'uu': ('uu', 'ū'),
 'ri': ('ri', 'r̥'), 'e': ('e', 'e'), 'ai': ('ai', 'ai'), 'o': ('o', 'o'), 'au': ('au', 'au'),
}
CONS_DE = {'ka':'ka','kha':'kha','ga':'ga','gha':'gha','nga':'nga','ca':'tscha','cha':'tschha','ja':'dscha','jha':'dschha','nya':'nja',
           'tta':'ta','ttha':'tha','dda':'da','ddha':'dha','nna':'na','ta':'ta','tha':'tha','da':'da','dha':'dha','na':'na',
           'pa':'pa','pha':'pha','ba':'ba','bha':'bha','ma':'ma','ya':'ja','ra':'ra','la':'la','va':'wa','sha':'scha','ssa':'scha','sa':'sa','ha':'ha'}
CONS_IAST = {'ka':'ka','kha':'kha','ga':'ga','gha':'gha','nga':'ṅa','ca':'ca','cha':'cha','ja':'ja','jha':'jha','nya':'ña',
             'tta':'ṭa','ttha':'ṭha','dda':'ḍa','ddha':'ḍha','nna':'ṇa','ta':'ta','tha':'tha','da':'da','dha':'dha','na':'na',
             'pa':'pa','pha':'pha','ba':'ba','bha':'bha','ma':'ma','ya':'ya','ra':'ra','la':'la','va':'va','sha':'śa','ssa':'ṣa','sa':'sa','ha':'ha'}
MAT_TR = {'aa': ('aa', 'ā'), 'i': ('i', 'i'), 'ii': ('ii', 'ī'), 'u': ('u', 'u'), 'uu': ('uu', 'ū'), 'ri': ('ri', 'r̥'),
          'e': ('e', 'e'), 'ai': ('ai', 'ai'), 'o': ('o', 'o'), 'au': ('au', 'au')}
CONFUSE = [('ka','pha'),('gha','dha'),('bha','ma'),('ba','va'),('ta','na'),('pa','pha'),('tta','ttha'),('dda','ddha'),('tha','ya'),
           ('ja','jha'),('ca','cha'),('sha','ssa'),('a','aa'),('i','ii'),('u','uu'),('e','ai'),('o','au'),('ma','sa'),('ga','na'),('ra','va')]
conf = {}
for a, b in CONFUSE:
    for x, y in ((a, b), (b, a)):
        conf.setdefault(x, []).append(y)
MCONF = {'i': 'ii', 'ii': 'i', 'u': 'uu', 'uu': 'u', 'e': 'ai', 'ai': 'e', 'o': 'au', 'au': 'o'}
STROKE_NOTE = ('Strichdaten konstruiert: Skelett der Glyphe (Formvorlage: Noto Sans Devanagari, SIL OFL 1.1; Schrift nicht Teil des Pakets), '
               'Striche von Hand gruppiert nach der üblichen Schreibreihenfolge (Kopfstrich/Shirorekha zuletzt), vereinfacht und im Einheitsquadrat normiert '
               '(Seitenverhältnis erhalten, y nach unten). Reihenfolge und Richtung nicht von Lehrkraft oder Muttersprachler geprüft.')
SPECIAL = {
 'char.nga': 'Der Punkt rechts im Zeichen ist als eigener kurzer dritter Strich (nach dem Kopfstrich) enthalten; seine Position in der Reihenfolge ist Konvention.',
 'char.ri': 'ऋ wird im Hindi meist „ri“ gesprochen; Schreibreihenfolge der Glyphe unsicher (PRÜFEN).',
 'char.nya': 'ञ ist selten; Schreibreihenfolge unsicher (PRÜFEN).',
 'char.ssa': 'ष: Schreibreihenfolge der Diagonale unsicher (PRÜFEN).',
 'char.ba': 'ब: Diagonale im Inneren der Schleife, Reihenfolge unsicher (PRÜFEN).',
 'char.la': 'ल: seit 2026-12-06 Beginn am inneren Haken, dann große Schleife, danach Verbindung zum Stamm; Reihenfolge PRÜFEN.',
 'char.matra.uu': 'ू: ein Strich, Beginn am rechten Schwanzende; ob die Schule am Träger/an der Schleife beginnt, ist unsicher (PRÜFEN).',
}
chars = []
def out_strokes(st):
    res = []
    for k, s in enumerate(st, 1):
        res.append({"order": k, "dir": s["dir"], "points": s["points"]})
    return res
for k, g in VOWELS:
    cid = 'char.' + k
    de, ia = CH_TR[k]
    chars.append({"id": cid, "type": "vowel", "glyph": g, "translit": {"de": de, "iast": ia}, "level": "A1", "stage": 1,
                  "tags": ["core", "vokal"], "strokes": out_strokes(strokes_all[cid]),
                  "confusableWith": ['char.' + x for x in conf.get(k, [])], "notes": '', "source": source_char(), "draft": True})
for k, g in CONS:
    cid = 'char.' + k
    chars.append({"id": cid, "type": "consonant", "glyph": g, "translit": {"de": CONS_DE[k], "iast": CONS_IAST[k]}, "level": "A1", "stage": 2,
                  "tags": ["core", "konsonant"], "strokes": out_strokes(strokes_all[cid]),
                  "confusableWith": ['char.' + x for x in conf.get(k, [])], "notes": '', "source": source_char(), "draft": True})
for k, g in MATRAS:
    cid = 'char.matra.' + k
    de, ia = MAT_TR[k]
    chars.append({"id": cid, "type": "matra", "glyph": N(g), "translit": {"de": de, "iast": ia}, "level": "A1", "stage": 3,
                  "tags": ["core", "matra"], "strokes": out_strokes(strokes_all[cid]),
                  "confusableWith": (['char.matra.' + MCONF[k]] if k in MCONF else []), "notes": '', "source": source_char(), "draft": True})
for c in chars:
    c['pronunciationDe'] = PRON[c['id']]
    n = STROKE_NOTE
    if c['type'] == 'matra':
        n += ' Koordinaten im Einheitsquadrat der Silbe aus Träger क + Matra; die Striche enthalten nur die Matra selbst (nicht den Träger क).'
    if c['id'] in SPECIAL: n += ' ' + SPECIAL[c['id']]
    c['notes'] = n
    review.append((c['id'], 'PRÜFEN: Strichreihenfolge/-richtung (konstruiert, nicht von Muttersprachler/Lehrkraft geprüft)' + (' – ' + SPECIAL[c['id']] if c['id'] in SPECIAL else '')))
write('characters.json', chars)

# ------------------------------------------------------------------ Manifest
write('manifest.json', {"schemaVersion": "1.1.0", "contentVersion": "2026-12-06.1", "targetLocale": "hi-IN", "sourceLocale": "de",
      "transliterationSchemes": ["de", "iast"],
      "notes": 'Lizenz der eigenen Inhalte und der selbst konstruierten Strichdaten: CC BY 4.0. Formvorlage der Striche: Noto Sans Devanagari (SIL OFL 1.1); die Schrift ist nicht Teil des Pakets. Die App nutzt die Strichreihenfolge nur als Hinweis. Items mit Tag eigenname gehören nicht in den SRS-Lernwortschatz.',
      "files": [{"type": t, "path": t + ".json"} for t in ("characters", "vocab", "sentences", "dialogues", "stories")]})

# Optionale Freigabeliste: vorhandene Freigaben behalten, neue IDs ergänzen
fg_path = os.path.join(HERE, 'freigabe.json')
prev = {}
if os.path.exists(fg_path):
    try:
        for e in json.load(open(fg_path, encoding='utf-8')).get('entries', []):
            if e.get('id'): prev[e['id']] = e
    except Exception:
        prev = {}
all_ids = [c['id'] for c in chars] + [v['id'] for v in vocab] + [x['id'] for x in sentences] + [x['id'] for x in dialogues] + [x['id'] for x in stories]
entries = []
for iid in all_ids:
    old = prev.get(iid)
    rv = (old or {}).get('reviewed') or {}
    by, date = rv.get('by'), rv.get('date')
    entries.append({"id": iid, "reviewed": {"by": by if by else None, "date": date if date else None}})
json.dump({"description": "Optionale Freigabeliste für ein späteres Review (Spec 6.10). reviewed.by (Name) und reviewed.date (YYYY-MM-DD) je Item-ID setzen; null = noch nicht freigegeben. build_daten.py synchronisiert die IDs und behält vorhandene Freigaben.",
           "entries": entries}, open(fg_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
open(fg_path, 'a', encoding='utf-8').write('\n')

json.dump(review, open(os.path.join(HERE, 'work', 'pruefliste_roh.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('Zeichen', len(chars), 'Vokabeln', len(vocab), 'Sätze', len(sentences), 'Dialoge', len(dialogues), 'Geschichten', len(stories))
