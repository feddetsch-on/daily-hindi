#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Validiert /workspace/hindi-lern-app/daten/ : (1) JSON-Schema (schema/v1.1.0.json, Draft 2020-12), (2) Inhaltsprüfungen.
Aufruf: python3 pruefe_inhalte.py [daten-Verzeichnis]     Exit-Code 1 bei Fehlern."""
import json, os, re, sys, unicodedata
from collections import Counter
import jsonschema

HERE = os.path.dirname(os.path.abspath(__file__))
D = sys.argv[1] if len(sys.argv) > 1 else '/workspace/hindi-lern-app/daten'
errors, warnings, infos = [], [], []
E = lambda m: errors.append(m); W = lambda m: warnings.append(m)

schema = json.load(open(os.path.join(HERE, 'schema', 'v1.1.0.json'), encoding='utf-8'))
def validate(instance, defname, label):
    sub = {"$schema": schema["$schema"], "$ref": "#/$defs/" + defname, "$defs": schema["$defs"]}
    v = jsonschema.Draft202012Validator(sub)
    for err in sorted(v.iter_errors(instance), key=lambda e: list(e.absolute_path)):
        E('%s: Schema: %s: %s' % (label, '/'.join(str(p) for p in err.absolute_path), err.message[:200]))

def load(name):
    p = os.path.join(D, name)
    if not os.path.exists(p): E('Datei fehlt: ' + name); return None
    raw = open(p, encoding='utf-8').read()
    if raw.startswith('\ufeff'): E(name + ': BOM')
    return json.loads(raw)

man = load('manifest.json')
if man is None: sys.exit(1)
validate(man, 'manifest', 'manifest.json')
declared = {f['type']: f['path'] for f in man['files']}
for t in ('characters', 'vocab', 'sentences', 'dialogues', 'stories'):
    if t not in declared: E('Manifest: Typ fehlt: ' + t)
chars = load('characters.json') or []; vocab = load('vocab.json') or []; sents = load('sentences.json') or []
dlgs = load('dialogues.json') or []; stories = load('stories.json') or []
validate(chars, 'characters', 'characters.json'); validate(vocab, 'vocabList', 'vocab.json'); validate(sents, 'sentences', 'sentences.json')
validate(dlgs, 'dialogues', 'dialogues.json'); validate(stories, 'stories', 'stories.json')

# ---------------------------------------------------------------- allgemeine Zeichenprüfungen
DEVA = re.compile(r'^[\u0900-\u097F ।?!,.]+$')       # Devanagari + Leerzeichen + Satzzeichen
HIPUNCT = '।?!,.'
DE_OK = re.compile(r'^[a-z]+([ .,?!]+[a-z]+)*[.,?!]*$')
IAST_LET = set('abcdefghijklmnopqrstuvwxyzāīūṛṅñṭḍṇśṣṃḥ ') | {'\u0325', '.', ',', '?', '!'}  # U+0325 = kombinierendes r̥ (vokalisches r), zulässig
LATIN = re.compile(r'[A-Za-z]')

def walk(o, path=''):
    if isinstance(o, dict):
        for k, v in o.items(): yield from walk(v, path + '/' + k)
    elif isinstance(o, list):
        for i, v in enumerate(o): yield from walk(v, '%s/%d' % (path, i))
    elif isinstance(o, str):
        yield path, o

allobjs = {'characters.json': chars, 'vocab.json': vocab, 'sentences.json': sents, 'dialogues.json': dlgs, 'stories.json': stories}
for fn, obj in allobjs.items():
    for path, s in walk(obj):
        if s != unicodedata.normalize('NFC', s): E('%s%s: nicht NFC' % (fn, path))
        if s != s.strip(): W('%s%s: führende/abschließende Leerzeichen' % (fn, path))
        if '  ' in s: W('%s%s: doppeltes Leerzeichen' % (fn, path))
        last = path.rsplit('/', 1)[-1]
        parent = path.rsplit('/', 2)[-2] if path.count('/') >= 2 else ''
        # Hindi-Felder
        is_hi = last == 'hi' and 'prompt' not in path and 'options' not in path
        if parent == 'expectedVariants' or (path.count('/') >= 2 and 'expectedVariants' in path.split('/')): is_hi = True
        if parent == 'hi' and 'acceptedVariants' in path: is_hi = True
        if last == 'glyph': is_hi = True
        if is_hi and s and not DEVA.match(s): E('%s%s: Hindi-Feld mit unzulässigen/lateinischen Zeichen: %r' % (fn, path, s))
        if 'translit' in path.split('/') and last in ('de',) and not DE_OK.match(s):
            E('%s%s: translit.de enthält unzulässige Zeichen: %r' % (fn, path, s))
        if 'translit' in path.split('/') and last == 'iast':
            bad = [c for c in s if c not in IAST_LET]
            if bad: E('%s%s: translit.iast mit unzulässigen Zeichen %r in %r' % (fn, path, bad, s))
        if last == 'translitDe' or (parent == 'translitDe'):
            if not DE_OK.match(s): E('%s%s: acceptedVariants.translitDe unzulässig: %r' % (fn, path, s))
        # Devanagari in deutschen Feldern
        if re.search(r'[\u0900-\u097F]', s) and not is_hi and 'translit' not in path:
            if last in ('de', 'prompt', 'notes', 'situationDe') or parent in ('de', 'options', 'prompt'):
                if last != 'notes': W('%s%s: Devanagari in deutschem Feld: %r' % (fn, path, s))

# ---------------------------------------------------------------- IDs
ids = Counter()
def addid(i, where):
    ids[i] += 1
    if ids[i] > 1: E('doppelte ID %s (%s)' % (i, where))
for c in chars: addid(c['id'], 'characters')
for v in vocab: addid(v['id'], 'vocab')
for s in sents:
    addid(s['id'], 'sentences')
    for q in s.get('questions', []): addid(q['id'], 'sentences/q')
for d in dlgs:
    addid(d['id'], 'dialogues')
    for q in d.get('questions', []): addid(q['id'], 'dialogues/q')
    tids = Counter(t['id'] for t in d['turns'])
    for t, n in tids.items():
        if n > 1: E('%s: doppelte Turn-ID %s' % (d['id'], t))
for s in stories:
    addid(s['id'], 'stories')
    for q in s.get('questions', []): addid(q['id'], 'stories/q')
    pids = Counter(p['id'] for p in s['paragraphs'])
    for t, n in pids.items():
        if n > 1: E('%s: doppelte Absatz-ID %s' % (s['id'], t))
for fam, items in (('char', chars), ('vocab', vocab), ('sent', sents), ('dlg', dlgs), ('story', stories)):
    for it in items:
        if not it['id'].startswith(fam + '.'): E('%s: falscher ID-Namensraum' % it['id'])

# ---------------------------------------------------------------- Release-Regel (6.10) — für Inhaltspaket v1: Warnung, kein Fehler
n_draft = n_reviewed = n_neither = 0
for fn, items in (('characters', chars), ('vocab', vocab), ('sentences', sents), ('dialogues', dlgs), ('stories', stories)):
    for it in items:
        rv = it.get('source', {}).get('reviewed', {})
        if rv.get('date'):
            n_reviewed += 1
        elif it.get('draft') is True:
            n_draft += 1
        else:
            n_neither += 1
            W('%s: weder reviewed.date noch draft:true (CI-Regel 6.10, in v1 nur Warnung)' % it['id'])
        if it.get('source', {}).get('license') != 'CC-BY-4.0': E('%s: Lizenz fehlt/abweichend' % it['id'])
infos.append('Prüfung 6.10 (v1): %d draft, %d mit reviewed.date, %d ohne beides (Warnung)' % (n_draft, n_reviewed, n_neither))

# ---------------------------------------------------------------- Zeichen
CNT = Counter(c['type'] for c in chars)
if CNT != Counter({'vowel': 11, 'consonant': 33, 'matra': 10}): E('Zeichenumfang abweichend: %s' % dict(CNT))
cids = {c['id'] for c in chars}
EXPECT = set('अ आ इ ई उ ऊ ऋ ए ऐ ओ औ क ख ग घ ङ च छ ज झ ञ ट ठ ड ढ ण त थ द ध न प फ ब भ म य र ल व श ष स ह ा ि ी ु ू ृ े ै ो ौ'.split())
if {c['glyph'] for c in chars} != EXPECT: E('Glyphenmenge weicht vom Auftrag ab: %s' % (EXPECT ^ {c['glyph'] for c in chars}))
for c in chars:
    for x in c.get('confusableWith', []):
        if x not in cids: E('%s: confusableWith %s unbekannt' % (c['id'], x))
        elif c['id'] not in next(y for y in chars if y['id'] == x).get('confusableWith', []): W('%s: confusableWith nicht symmetrisch zu %s' % (c['id'], x))
    st = c['strokes']
    if [s['order'] for s in st] != list(range(1, len(st) + 1)): E('%s: order nicht 1..n lückenlos' % c['id'])
    for s in st:
        P = s['points']
        if len(P) < 2: E('%s: Strich %d < 2 Punkte' % (c['id'], s['order']))
        if len(set(map(tuple, P))) < 2: E('%s: Strich %d degeneriert' % (c['id'], s['order']))
        dx, dy = P[-1][0] - P[0][0], P[-1][1] - P[0][1]
        if abs(dx) < 0.02 and abs(dy) < 0.02: continue
        hint = ('ltr' if dx > 0 else 'rtl') if abs(dx) >= abs(dy) else ('ttb' if dy > 0 else 'btt')
        if hint != s['dir']: W('%s: Strich %d dir=%s, aus Punkten abgeleitet %s' % (c['id'], s['order'], s['dir'], hint))
    xs = [p[0] for s in st for p in s['points']]; ys = [p[1] for s in st for p in s['points']]
    if c['type'] != 'matra' and (max(xs) - min(xs) < 0.5 and max(ys) - min(ys) < 0.5): W('%s: Zeichen füllt Einheitsquadrat kaum' % c['id'])
    if not c.get('draft') and not c.get('source', {}).get('reviewed', {}).get('date'):
        W('%s: Strichdaten ohne Review und ohne draft' % c['id'])
if len({c['glyph'] for c in chars}) != len(chars): E('doppelte Glyphen')
# pronunciationDe (optional, Spec 6.4): wenn vorhanden, nicht leer, kurz; im Paket für alle Zeichen erwartet (Warnung)
for c in chars:
    pr = c.get('pronunciationDe')
    if pr is None: W('%s: pronunciationDe fehlt (optional, im Paket aber für alle Zeichen vorgesehen)' % c['id']); continue
    if not pr.strip(): E('%s: pronunciationDe leer' % c['id'])
    if len(pr) > 200: E('%s: pronunciationDe länger als 200 Zeichen' % c['id'])

# ---------------------------------------------------------------- Vokabeln
POS = {'noun', 'verb', 'adj', 'adv', 'pron', 'postp', 'num', 'other'}
vids = {v['id']: v for v in vocab}
hi_count = Counter(v['hi'] for v in vocab)
for h, n in hi_count.items():
    if n > 1:
        W('Vokabel-Homograph %s (%d×): erwartet nur bei खाना (Nomen/Verb), Hinweis steht in notes' % (h, n))
        if h != 'खाना': E('unerwartete doppelte Vokabel %s' % h)
for v in vocab:
    if v['pos'] != 'noun' and v.get('gender') is not None: E('%s: gender bei Nicht-Nomen' % v['id'])
    if v['pos'] == 'noun' and v.get('gender') is None: W('%s (%s): Nomen ohne gender (markiert?)' % (v['id'], v['hi']) if not v.get('notes') else '')
    if v['pos'] == 'noun' and v.get('gender') is None and not v.get('notes'): E('%s: gender null ohne notes' % v['id'])
    if v['pos'] == 'noun' and v.get('gender') == 'm' and v['hi'].endswith('ी') and v['hi'] not in ('आदमी', 'टीवी', 'पानी', 'पिताजी'):
        W('%s %s: maskulines Nomen auf -ी (prüfen)' % (v['id'], v['hi']))
    if v['hi'] in ('खाना',) and 'Nomen' not in v.get('notes', '') and 'Verb' not in v.get('notes', ''): E('%s: Homograph ohne Hinweis' % v['id'])

# ---------------------------------------------------------------- Texte: Tokens, Übersetzungen, Fragen
def strip_punct(s): return ' '.join(w.rstrip(HIPUNCT) for w in s.split(' ')).strip()
def check_words(label, text_hi, words, tr_de, tr_iast, used):
    exp = strip_punct(text_hi).split(' ')
    got = [w['hi'] for w in words]
    if exp != got: E('%s: words stimmt nicht mit hi überein:\n   hi:    %s\n   words: %s' % (label, exp, got))
    td = tr_de.split(' '); ti = tr_iast.split(' ')
    if len(td) != len(words) or len(ti) != len(words): E('%s: Anzahl translit-Tokens (%d/%d) ≠ words (%d)' % (label, len(td), len(ti), len(words)))
    else:
        for w, a, b in zip(words, td, ti):
            if w.get('translit', {}).get('de') != a.rstrip(HIPUNCT): E('%s: Wort %s: translit.de passt nicht zum Satz-translit (%s vs %s)' % (label, w['hi'], w.get('translit', {}).get('de'), a))
            if w.get('translit', {}).get('iast') != b.rstrip(HIPUNCT): E('%s: Wort %s: translit.iast passt nicht zum Satz-translit' % (label, w['hi']))
    for w in words:
        vid = w.get('vocabId')
        if not vid: E('%s: Wort %s ohne vocabId (alle Wörter müssen in vocab.json stehen)' % (label, w['hi']))
        elif vid not in vids: E('%s: vocabId %s unbekannt' % (label, vid))
        else: used.add(vid)
    # Satzzeichen-Parität hi vs translit
    if [c for c in text_hi if c in '?!,'] != [c for c in tr_de if c in '?!,']: E('%s: Satzzeichen in translit weichen ab' % label)
    if ('।' in text_hi) != ('.' in tr_de): E('%s: Danda/Punkt in translit weicht ab' % label)

def check_questions(label, qs, minimum):
    if len(qs) < minimum: E('%s: weniger als %d Frage(n)' % (label, minimum))
    for q in qs:
        n = len(q['options'])
        opts = [o['de'] for o in q['options']]
        if q['type'] == 'mc' and not (0 <= q['answer'] < n): E('%s: mc-answer außerhalb' % q['id'])
        if q['type'] == 'tf':
            if opts != ['richtig', 'falsch']:
                E('%s: tf-Optionen müssen genau [richtig, falsch] sein (answer 0 = Aussage richtig)' % q['id'])
            if q['answer'] not in (0, 1):
                E('%s: tf-answer muss 0 oder 1 sein' % q['id'])
        if len(set(opts)) != len(opts): E('%s: doppelte Optionen' % q['id'])

used = set()
for s in sents:
    check_words(s['id'], s['hi'], s['words'], s['translit']['de'], s['translit']['iast'], used)
    check_questions(s['id'], s['questions'], 1)
    lemmas = []
    for w in s['words']:
        if w.get('vocabId') and w['vocabId'] not in lemmas: lemmas.append(w['vocabId'])
    if s.get('requires') != lemmas: E('%s: requires ≠ verwendete Vokabel-IDs' % s['id'])
    if not s['hi'].rstrip().endswith(('।', '?', '!')): W('%s: kein Satzzeichen am Ende' % s['id'])
known_surface = set()
for s in sents:
    for w in s['words']: known_surface.add(w['hi'])
for d in dlgs:
    allw = []; 
    for t in d['turns']:
        if t['speaker'] not in d['speakers']: E('%s %s: unbekannter Sprecher' % (d['id'], t['id']))
        tw = [w for w in d['words']]  # global geprüft unten
    if d['learnerRole'] not in d['speakers']: E('%s: learnerRole ∉ speakers' % d['id'])
    full_hi = ' '.join(strip_punct(t['hi']) for t in d['turns'])
    got = ' '.join(w['hi'] for w in d['words'])
    if full_hi != got: E('%s: words ≠ Konkatenation der Züge' % d['id'])
    for t in d['turns']:
        td = t['translit']['de'].split(' '); n = len(strip_punct(t['hi']).split(' '))
        if len(td) != n: E('%s %s: translit-Tokenanzahl' % (d['id'], t['id']))
        if [c for c in t['hi'] if c in '?!,'] != [c for c in t['translit']['de'] if c in '?!,']: E('%s %s: Satzzeichen translit' % (d['id'], t['id']))
    # Wörter je Zug prüfen gegen translit
    pos = 0
    for t in d['turns']:
        ws = strip_punct(t['hi']).split(' '); seg = d['words'][pos:pos + len(ws)]; pos += len(ws)
        check_words('%s %s' % (d['id'], t['id']), t['hi'], seg, t['translit']['de'], t['translit']['iast'], used)
        for v in t['expectedVariants']:
            for tok in strip_punct(v).split(' '):
                if tok not in known_surface and tok not in {w['hi'] for dd in dlgs for w in dd['words']} and tok not in {w['hi'] for st in stories for p in st['paragraphs'] for w in p['words']} and tok not in {x['hi'] for x in vocab}:
                    W('%s %s: Variante enthält Wort außerhalb der Texte/Vokabeln: %s' % (d['id'], t['id'], tok))
            if v == t['hi']: E('%s %s: Variante identisch zu hi' % (d['id'], t['id']))
    check_questions(d['id'], d.get('questions', []), 2)
    if len(d.get('questions', [])) > 3: E('%s: mehr als 3 Fragen (Auftrag: 2–3 je Dialog)' % d['id'])
    if not d.get('situationDe'): E('%s: situationDe fehlt' % d['id'])
    ttl = d['title']; 
    if len(ttl['translit']['de'].split(' ')) != len(strip_punct(ttl['hi']).split(' ')): E('%s: Titel-translit' % d['id'])
for st in stories:
    for p in st['paragraphs']:
        sentences = [x for x in p['hi'].replace('।', '।\n').split('\n') if x.strip()]
        check_words('%s %s' % (st['id'], p['id']), ' '.join(x.strip() for x in sentences), p['words'],
                    p['translit']['de'], p['translit']['iast'], used)
    check_questions(st['id'], st['questions'], 2)
    if len(st['paragraphs']) < 3: W('%s: wenige Absätze' % st['id'])

# Stufe (difficulty) der Texte >= höchste Stufe der verwendeten Vokabeln (App: Filter difficulty <= maxDifficulty)
def text_words(it):
    if 'paragraphs' in it: return [w for p in it['paragraphs'] for w in p['words']]
    return it['words']
for it in list(sents) + list(dlgs) + list(stories):
    ds = [vids[w['vocabId']]['difficulty'] for w in text_words(it) if w.get('vocabId') in vids]
    if ds and max(ds) > it['difficulty']:
        hi = sorted({vids[w['vocabId']]['hi'] for w in text_words(it) if w.get('vocabId') in vids and vids[w['vocabId']]['difficulty'] > it['difficulty']})
        E('%s: difficulty %d < Vokabel-Stufe %d (%s)' % (it['id'], it['difficulty'], max(ds), ' '.join(hi)))
infos.append('Texte je Stufe: Sätze %s, Dialoge %s, Geschichten %s' % (dict(sorted(Counter(x['difficulty'] for x in sents).items())), dict(sorted(Counter(x['difficulty'] for x in dlgs).items())), dict(sorted(Counter(x['difficulty'] for x in stories).items()))))

# Vokabelabdeckung
unused = [v for k, v in vids.items() if k not in used]
infos.append('Vokabeln, die in keinem Text vorkommen: %d von %d' % (len(unused), len(vids)))
unused_core = [v['hi'] for v in unused]
infos.append('  unbenutzt: ' + ' '.join(unused_core))

# Beispielsätze: Tokens müssen über texte.resolve auflösbar sein und das Lemma der Vokabel enthalten; translit konsistent
sys.path.insert(0, HERE)
from texte import resolve, tokenize, sent_translit
from quelle_vokabeln import VOCAB as _V
key_of = {'vocab.%04d' % n: v['key'] for n, v in enumerate(_V, 1)}
for v in vocab:
    ex = v.get('example')
    if not ex: infos.append('Vokabel ohne Beispielsatz: %s %s' % (v['id'], v['hi'])); continue
    keys = []
    for c, _ in tokenize(ex['hi']):
        r = resolve(c)
        if r is None: E('%s: Beispiel enthält Wort außerhalb der Vokabelliste: %s' % (v['id'], c)); continue
        keys.append(r[0])
    if key_of[v['id']] not in keys: E('%s: Beispielsatz enthält das Wort nicht (%s)' % (v['id'], ex['hi']))
    if not DEVA.match(ex['hi']): E('%s: Beispiel-hi ungültig' % v['id'])
    td, ti = sent_translit(ex['hi'])
    if (td, ti) != (ex['translit']['de'], ex['translit']['iast']): E('%s: Beispiel-translit nicht reproduzierbar' % v['id'])

# Mengen (Auftrag v1: Richtwerte; erweitert mit der Nachlieferung 2026-12-06: +≥15 Sätze, +≥4 Dialoge, +2 Geschichten je Stufe 1 und 2)
rng = [('vocab', len(vocab), 120, 180), ('sentences', len(sents), 40, 100), ('dialogues', len(dlgs), 8, 25), ('stories', len(stories), 3, 10)]
for n, c, lo, hi in rng:
    infos.append('Anzahl %s: %d (Richtwert %d–%d)%s' % (n, c, lo, hi, '' if lo <= c <= hi else '  <-- außerhalb'))
    if not lo <= c <= hi: W('Anzahl %s außerhalb Richtwert' % n)
infos.append('Anzahl characters: %d (11 Vokale, 33 Konsonanten, 10 Matras)' % len(chars))


# ---------------------------------------------------------------- translit.de: Wörter einfach, Zeichenkarten Langvokale doppelt
CHAR_DE_LONG = {
    'char.a': 'a', 'char.aa': 'aa', 'char.i': 'i', 'char.ii': 'ii', 'char.u': 'u', 'char.uu': 'uu',
    'char.matra.aa': 'aa', 'char.matra.ii': 'ii', 'char.matra.uu': 'uu',
    'char.matra.i': 'i', 'char.matra.u': 'u',
}
for c in chars:
    if c['id'] in CHAR_DE_LONG and c['translit']['de'] != CHAR_DE_LONG[c['id']]:
        E('%s: translit.de der Zeichenkarte soll %r sein (Langvokale doppelt), ist %r' % (c['id'], CHAR_DE_LONG[c['id']], c['translit']['de']))
    ia = c['translit']['iast']
    if '\u0325' in ia or 'r̥' in ia:
        bad = [ch for ch in ia if ch not in IAST_LET]
        if bad: E('%s: r̥ (U+0325) unerwartet abgelehnt' % c['id'])

def doubled_vowel(s):
    """True, wenn ein einzelnes Umschrift-Token aa/ii/uu enthält (nicht über Leerzeichen hinweg)."""
    for tok in re.split(r'[.,?! ]+', s):
        if tok and ('aa' in tok or 'ii' in tok or 'uu' in tok):
            return True
    return False

def check_simple_de(label, de):
    if doubled_vowel(de):
        E('%s: translit.de der Wörter soll einfach sein (pani, nicht paani): %r' % (label, de))

for v in vocab:
    check_simple_de(v['id'], v['translit']['de'])
    if v.get('example'): check_simple_de(v['id'] + '/example', v['example']['translit']['de'])
    # Varianten dürfen Doppelvokal enthalten
for snt in sents:
    check_simple_de(snt['id'], snt['translit']['de'])
    for w in snt['words']:
        if w.get('translit'): check_simple_de('%s/%s' % (snt['id'], w['hi']), w['translit']['de'])
for d in dlgs:
    if d.get('title', {}).get('translit'): check_simple_de(d['id'] + '/title', d['title']['translit']['de'])
    for t in d['turns']:
        check_simple_de('%s/%s' % (d['id'], t['id']), t['translit']['de'])
    for w in d['words']:
        if w.get('translit'): check_simple_de('%s/w/%s' % (d['id'], w['hi']), w['translit']['de'])
for st in stories:
    if st.get('title', {}).get('translit'): check_simple_de(st['id'] + '/title', st['title']['translit']['de'])
    for para in st['paragraphs']:
        check_simple_de('%s/%s' % (st['id'], para['id']), para['translit']['de'])
        for w in para['words']:
            if w.get('translit'): check_simple_de('%s/%s/%s' % (st['id'], para['id'], w['hi']), w['translit']['de'])

# Eigennamen: Tag eigenname, nicht fürs SRS
eigen = [v for v in vocab if 'eigenname' in v.get('tags', [])]
if not eigen:
    W('keine Vokabeln mit Tag eigenname (erwartet: राहुल, सीमा)')
for v in eigen:
    if 'SRS' not in v.get('notes', '') and 'Eigenname' not in v.get('notes', ''):
        W('%s: Tag eigenname ohne Hinweis in notes' % v['id'])
infos.append('Eigennamen (Tag eigenname, kein SRS): ' + ', '.join('%s %s' % (v['id'], v['hi']) for v in eigen))

# tf-Zählung
tfs = []
for label, items, getter in (
        ('sentences', sents, lambda x: x.get('questions', [])),
        ('dialogues', dlgs, lambda x: x.get('questions', [])),
        ('stories', stories, lambda x: x.get('questions', []))):
    for it in items:
        for q in getter(it):
            if q.get('type') == 'tf':
                tfs.append(q['id'])
infos.append('tf-Fragen: %d (%s)' % (len(tfs), ', '.join(tfs) or 'keine'))
if len(tfs) < 6:  # v1: Korridor 6–10; seit Nachlieferung 2026-12-06 (2–3 Fragen je Dialog) nur noch Untergrenze
    W('Anzahl tf-Fragen %d unter der Untergrenze 6' % len(tfs))

# Freigabeliste
fg_path = os.path.join(HERE, 'freigabe.json')
if not os.path.exists(fg_path):
    W('Freigabeliste fehlt: inhalte-tools/freigabe.json')
else:
    try:
        fg = json.load(open(fg_path, encoding='utf-8'))
        ents = fg.get('entries') or []
        have = {e.get('id') for e in ents}
        need = {c['id'] for c in chars} | {v['id'] for v in vocab} | {x['id'] for x in sents} | {x['id'] for x in dlgs} | {x['id'] for x in stories}
        missing = sorted(need - have)
        extra = sorted(have - need)
        if missing: W('Freigabeliste: %d IDs fehlen (z. B. %s)' % (len(missing), ', '.join(missing[:5])))
        if extra: W('Freigabeliste: %d IDs nicht (mehr) im Paket' % len(extra))
        filled = sum(1 for e in ents if (e.get('reviewed') or {}).get('date'))
        for e in ents:
            rv = e.get('reviewed') or {}
            if 'by' not in rv or 'date' not in rv:
                E('Freigabeliste %s: Felder reviewed.by/date fehlen' % e.get('id'))
            date = rv.get('date')
            if date is not None and not re.match(r'^\d{4}-\d{2}-\d{2}$', str(date)):
                E('Freigabeliste %s: reviewed.date ungültig: %r' % (e.get('id'), date))
        infos.append('Freigabeliste: %d Einträge, %d mit Datum' % (len(ents), filled))
    except Exception as ex:
        E('Freigabeliste unlesbar: %s' % ex)

# Zeichen: source.derivedFrom und Lizenzhinweis in notes
for c in chars:
    if not c.get('source', {}).get('derivedFrom') and 'Noto' not in c.get('notes', ''):
        W('%s: weder source.derivedFrom noch Noto-Hinweis in notes' % c['id'])
if man and 'Noto' not in (man.get('notes') or '') and 'OFL' not in (man.get('notes') or ''):
    W('manifest.notes: Hinweis auf Formvorlage Noto/OFL fehlt')


print('Geprüft: %s' % D)
for i in infos: print('INFO  ', i)
for w in warnings: print('WARN  ', w)
for e in errors: print('FEHLER', e)
print('==> %d Fehler, %d Warnungen' % (len(errors), len(warnings)))
sys.exit(1 if errors else 0)
