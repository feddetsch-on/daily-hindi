# -*- coding: utf-8 -*-
"""Quelltext der Vokabeln (eigene Inhalte, CC BY 4.0). Reihenfolge = ID-Vergabe (vocab.0001 ...). IDs nie umsortieren/wiederverwenden.
V(key, hi, de, pos, gender=None, art=None, d=1, tags, note=None, ov=None, check=None)
  art: deutscher Artikel des ersten de-Eintrags (nur Nomen) -> acceptedVariants.de
  ov: IAST-Override, wenn die Heuristik in umschrift.py falsch liegt
  check: Text 'PRÜFEN: ...' -> Eintrag landet auf der Prüfliste (draft ist ohnehin gesetzt)
"""
VOCAB = []
def V(key, hi, de, pos, gender=None, art=None, d=1, tags=(), note=None, ov=None, check=None):
    VOCAB.append(dict(key=key, hi=hi, de=de if isinstance(de, list) else [de], pos=pos, gender=gender, art=art,
                      d=d, tags=list(tags), note=note, ov=ov, check=check))

# ---- Pronomen und Fragewörter
V('main', 'मैं', 'ich', 'pron', tags=['grammatik', 'core'])
V('tum', 'तुम', 'du, ihr (vertraut)', 'pron', d=2, tags=['grammatik', 'register-vertraut'], note='Vertraute Anrede; in den Dialogen des Pakets wird standardmäßig आप benutzt.')
V('aap', 'आप', ['Sie', 'ihr (höflich)'], 'pron', tags=['grammatik', 'core', 'register-hoeflich'])
V('vah', 'वह', ['er', 'sie', 'es', 'jener'], 'pron', d=1, tags=['grammatik', 'core'], note='Dritte Person fern; Formen im Obliquus: उस / उन.')
V('yah', 'यह', ['dies', 'er', 'sie', 'es'], 'pron', d=1, tags=['grammatik', 'core'], note='Dritte Person nah; Obliquus: इस / इन.')
V('hum', 'हम', 'wir', 'pron', tags=['grammatik', 'core'])
V('ve', 'वे', 'sie (Plural)', 'pron', d=2, tags=['grammatik'])
V('ye', 'ये', 'diese (Plural)', 'pron', d=1, tags=['grammatik'])
V('mera', 'मेरा', 'mein', 'pron', tags=['grammatik', 'core'], note='Veränderlich nach Genus/Zahl: मेरा, मेरी, मेरे.')
V('aapka', 'आपका', 'Ihr', 'pron', d=2, tags=['grammatik', 'register-hoeflich'], note='Veränderlich: आपका, आपकी, आपके.')
V('hamara', 'हमारा', 'unser', 'pron', d=2, tags=['grammatik'], note='Veränderlich: हमारा, हमारी, हमारे.')
V('uska', 'उसका', ['sein', 'ihr'], 'pron', d=2, tags=['grammatik'], note='Veränderlich: उसका, उसकी, उसके (nicht nach dem Geschlecht des Besitzers).')
V('kaun', 'कौन', 'wer', 'pron', d=1, tags=['grammatik', 'frage', 'core'])
V('kya', 'क्या', ['was', '(Fragepartikel)'], 'pron', d=1, tags=['grammatik', 'frage', 'core'], note='Steht auch am Satzanfang als Partikel einer Ja/Nein-Frage.')
V('kahan', 'कहाँ', 'wo', 'adv', d=1, tags=['grammatik', 'frage', 'core'])
V('kab', 'कब', 'wann', 'adv', d=1, tags=['grammatik', 'frage'])
V('kaisa', 'कैसा', ['wie beschaffen', 'wie'], 'adj', d=1, tags=['grammatik', 'frage'], note='Veränderlich: कैसा, कैसी, कैसे. कैसे (unverändert) heißt auch „wie (auf welche Art)“.')
V('kitna', 'कितना', 'wie viel', 'adj', d=2, tags=['grammatik', 'frage'], note='Veränderlich: कितना, कितनी, कितने (bei Zählbarem: wie viele).')
V('yahan', 'यहाँ', 'hier', 'adv', d=1, tags=['ort', 'core'])
V('vahan', 'वहाँ', 'dort', 'adv', d=1, tags=['ort'])

# ---- Postpositionen
V('mein', 'में', ['in', 'an (Zeitpunkt)'], 'postp', d=1, tags=['grammatik', 'core'])
V('par', 'पर', ['auf', 'an', 'bei'], 'postp', d=1, tags=['grammatik', 'core'], note='घर पर = zu Hause.')
V('ka', 'का', ['von', '(Besitz, Genitiv)'], 'postp', d=1, tags=['grammatik', 'core'], note='Veränderlich: का, की, के (richtet sich nach dem Besitztum).')
V('ko', 'को', ['(Dativ/Akkusativ)', 'zu', 'um (Tageszeit)'], 'postp', d=2, tags=['grammatik'])
V('se', 'से', ['von', 'aus', 'mit'], 'postp', d=2, tags=['grammatik'])
V('saath', 'साथ', ['zusammen', 'mit'], 'postp', d=2, tags=['grammatik'], note='Als Postposition: X के साथ = mit X; allein: साथ = zusammen.')
V('paas', 'पास', ['bei', 'nahe', 'in der Nähe von'], 'postp', d=2, tags=['grammatik'], note='X के पास = bei/nahe X; मेरे पास … है = ich habe … (Besitz).')
V('baje', 'बजे', 'Uhr (bei Uhrzeiten)', 'other', d=2, tags=['zeit'], note='Nach der Zahl: छह बजे = um sechs Uhr.')

# ---- Partikel, Adverbien, Höflichkeit
V('aur', 'और', ['und', 'mehr'], 'other', d=1, tags=['grammatik', 'core'])
V('lekin', 'लेकिन', 'aber', 'other', d=1, tags=['grammatik'])
V('ya', 'या', 'oder', 'other', d=1, tags=['grammatik'])
V('bhi', 'भी', 'auch', 'adv', d=1, tags=['grammatik', 'core'])
V('nahin', 'नहीं', ['nicht', 'nein'], 'adv', d=1, tags=['grammatik', 'core'])
V('haan', 'हाँ', 'ja', 'other', d=1, tags=['grammatik', 'core'])
V('ji', 'जी', ['(Höflichkeitspartikel)', 'ja (höflich)'], 'other', d=2, tags=['register-hoeflich'], note='Nach Namen/Verwandtschaftsbezeichnungen und allein als höfliches „ja“ (जी हाँ).')
V('namaste', 'नमस्ते', ['Guten Tag', 'Hallo', 'Auf Wiedersehen'], 'other', d=1, tags=['begruessung', 'core'])
V('dhanyavad', 'धन्यवाद', 'danke', 'other', d=1, tags=['hoeflichkeit', 'core'], note='Gebräuchlich ist auch शुक्रिया (nicht im Paket).')
V('kripaya', 'कृपया', 'bitte', 'adv', d=2, tags=['hoeflichkeit'], ov='kr̥payā', note='Bitte vor einer Aufforderung; „bitte“ als Antwort auf Dank wird anders ausgedrückt.')
V('theek', 'ठीक', ['in Ordnung', 'gut', 'richtig'], 'adj', d=1, tags=['alltag', 'core'], note='ठीक है = in Ordnung / okay.')
V('har', 'हर', 'jeder', 'adj', d=2, tags=['grammatik'], note='Unveränderlich, steht vor dem Singular: हर दिन = jeden Tag.')
V('sab', 'सब', ['alle', 'alles'], 'pron', d=2, tags=['grammatik'])
V('kuchh', 'कुछ', ['etwas', 'einige'], 'pron', d=2, tags=['grammatik'])
V('bahut', 'बहुत', ['sehr', 'viel'], 'adv', d=1, tags=['grammatik', 'core'])
V('thoda', 'थोड़ा', ['ein wenig', 'wenig'], 'adj', d=2, tags=['grammatik'], note='Veränderlich: थोड़ा, थोड़ी, थोड़े.')
V('ab', 'अब', 'jetzt', 'adv', d=1, tags=['zeit'])
V('abhi', 'अभी', ['jetzt gleich', 'gerade eben'], 'adv', d=2, tags=['zeit'])
V('phir', 'फिर', ['dann', 'wieder'], 'adv', d=1, tags=['zeit'])
V('aaj', 'आज', 'heute', 'adv', d=1, tags=['zeit', 'core'])
V('kal', 'कल', ['gestern', 'morgen'], 'adv', d=2, tags=['zeit'], note='Bedeutet gestern UND morgen; die Zeitform des Satzes klärt es.')
V('hamesha', 'हमेशा', 'immer', 'adv', d=2, tags=['zeit'])
V('jaldi', 'जल्दी', ['früh', 'schnell'], 'adv', d=2, tags=['zeit'])
V('dheere', 'धीरे', 'langsam', 'adv', d=2, tags=['alltag'])
V('upar', 'ऊपर', ['oben', 'hinauf'], 'adv', d=2, tags=['ort', 'zuhause'])
V('neeche', 'नीचे', ['unten', 'hinunter'], 'adv', d=2, tags=['ort', 'zuhause'])
V('andar', 'अंदर', ['drinnen', 'hinein'], 'adv', d=1, tags=['ort', 'zuhause'])
V('bahar', 'बाहर', ['draußen', 'hinaus'], 'adv', d=1, tags=['ort', 'zuhause'])

# ---- Zahlen
V('ek', 'एक', 'eins', 'num', d=1, tags=['zahl', 'core'], note='Auch unbestimmter Artikel „ein/eine“.')
V('do', 'दो', 'zwei', 'num', d=1, tags=['zahl', 'core'])
V('teen', 'तीन', 'drei', 'num', d=1, tags=['zahl', 'core'])
V('chaar', 'चार', 'vier', 'num', d=1, tags=['zahl', 'core'])
V('paanch', 'पाँच', 'fünf', 'num', d=1, tags=['zahl', 'core'])
V('chhah', 'छह', 'sechs', 'num', d=1, tags=['zahl', 'core'], ov='chah', note='Auch छः/छे geschrieben.')
V('saat', 'सात', 'sieben', 'num', d=1, tags=['zahl'])
V('aath', 'आठ', 'acht', 'num', d=1, tags=['zahl'])

# ---- Familie
V('parivar', 'परिवार', 'Familie', 'noun', 'm', 'die', 1, ['familie', 'core'])
V('maan', 'माँ', 'Mutter', 'noun', 'f', 'die', 1, ['familie', 'core'])
V('pita', 'पिता', 'Vater', 'noun', 'm', 'der', 1, ['familie', 'core'], note='Anrede/Erwähnung höflich oft पिताजी.')
V('pitaji', 'पिताजी', ['Vater', 'Papa (respektvoll)'], 'noun', 'm', 'der', 1, ['familie', 'core', 'register-hoeflich'], note='Respektvolle Form mit जी (hier als eigenes Wort geführt).')
V('bhai', 'भाई', 'Bruder', 'noun', 'm', 'der', 1, ['familie', 'core'])
V('behen', 'बहन', 'Schwester', 'noun', 'f', 'die', 1, ['familie', 'core'])
V('dada', 'दादा', ['Großvater (väterlicherseits)'], 'noun', 'm', 'der', 2, ['familie'])
V('dadi', 'दादी', ['Großmutter (väterlicherseits)'], 'noun', 'f', 'die', 1, ['familie'])
V('nana', 'नाना', ['Großvater (mütterlicherseits)'], 'noun', 'm', 'der', 2, ['familie'])
V('nani', 'नानी', ['Großmutter (mütterlicherseits)'], 'noun', 'f', 'die', 2, ['familie'])
V('beta', 'बेटा', ['Sohn'], 'noun', 'm', 'der', 1, ['familie'], note='Auch liebevolle Anrede für Jungen/Kinder.')
V('beti', 'बेटी', ['Tochter'], 'noun', 'f', 'die', 1, ['familie'])
V('pati', 'पति', ['Ehemann'], 'noun', 'm', 'der', 2, ['familie'])
V('patni', 'पत्नी', ['Ehefrau'], 'noun', 'f', 'die', 2, ['familie'])
V('bachcha', 'बच्चा', 'Kind', 'noun', 'm', 'das', 1, ['familie', 'core'], note='Grammatisch maskulin (बच्चे = Kinder).')
V('chacha', 'चाचा', ['Onkel (Bruder des Vaters)'], 'noun', 'm', 'der', 2, ['familie'])
V('chachi', 'चाची', ['Tante (Frau des Onkels väterlicherseits)'], 'noun', 'f', 'die', 2, ['familie'])
V('mama', 'मामा', ['Onkel (Bruder der Mutter)'], 'noun', 'm', 'der', 2, ['familie'])
V('mausi', 'मौसी', ['Tante (Schwester der Mutter)'], 'noun', 'f', 'die', 2, ['familie'])
V('mehmaan', 'मेहमान', 'Gast', 'noun', 'm', 'der', 2, ['familie', 'zuhause'])
V('ladka', 'लड़का', 'Junge', 'noun', 'm', 'der', 1, ['familie'])
V('ladki', 'लड़की', 'Mädchen', 'noun', 'f', 'das', 1, ['familie'])
V('log', 'लोग', 'Leute', 'noun', 'm', 'die', 1, ['familie', 'core'], note='Meist im Plural gebraucht (maskulin Plural); Singular ungebräuchlich.')
V('aadmi', 'आदमी', ['Mann', 'Mensch'], 'noun', 'm', 'der', 1, ['familie'])
V('aurat', 'औरत', 'Frau', 'noun', 'f', 'die', 1, ['familie'])
V('naam', 'नाम', 'Name', 'noun', 'm', 'der', 1, ['alltag', 'core'])
V('rahul', 'राहुल', ['Rahul (männlicher Vorname)'], 'noun', 'm', None, 1, ['eigenname', 'familie'], note='Eigenname; gehört nicht in den SRS-Lernwortschatz (Tag eigenname).')
V('seema', 'सीमा', ['Seema (weiblicher Vorname)'], 'noun', 'f', None, 1, ['eigenname', 'familie'], note='Eigenname; gehört nicht in den SRS-Lernwortschatz (Tag eigenname). Als Gattungswort heißt सीमा „Grenze“.')

# ---- Haus und Räume
V('ghar', 'घर', ['Haus', 'Zuhause'], 'noun', 'm', 'das', 1, ['zuhause', 'core'])
V('kamra', 'कमरा', 'Zimmer', 'noun', 'm', 'das', 1, ['zuhause', 'core'])
V('rasoi', 'रसोई', 'Küche', 'noun', 'f', 'die', 1, ['zuhause', 'core'])
V('bathroom', 'बाथरूम', 'Badezimmer', 'noun', 'm', 'das', 1, ['zuhause'], note='Lehnwort aus dem Englischen; Genus maskulin (für v1 festgelegt).')
V('bagicha', 'बगीचा', 'Garten', 'noun', 'm', 'der', 1, ['zuhause'])
V('chhat', 'छत', ['Dach', 'Decke', 'Dachterrasse'], 'noun', 'f', 'das', 2, ['zuhause'])
V('darvaza', 'दरवाज़ा', 'Tür', 'noun', 'm', 'die', 1, ['zuhause', 'core'])
V('khidki', 'खिड़की', 'Fenster', 'noun', 'f', 'das', 1, ['zuhause', 'core'])
V('aangan', 'आँगन', ['Hof', 'Innenhof'], 'noun', 'm', 'der', 2, ['zuhause'])
V('deevar', 'दीवार', 'Wand', 'noun', 'f', 'die', 2, ['zuhause'])

# ---- Gegenstände
V('mez', 'मेज़', 'Tisch', 'noun', 'f', 'der', 1, ['zuhause', 'gegenstand', 'core'])
V('kursi', 'कुर्सी', 'Stuhl', 'noun', 'f', 'der', 1, ['zuhause', 'gegenstand', 'core'])
V('bistar', 'बिस्तर', 'Bett', 'noun', 'm', 'das', 1, ['zuhause', 'gegenstand'])
V('pankha', 'पंखा', 'Ventilator', 'noun', 'm', 'der', 2, ['zuhause', 'gegenstand'])
V('almari', 'अलमारी', ['Schrank', 'Regal'], 'noun', 'f', 'der', 2, ['zuhause', 'gegenstand'])
V('batti', 'बत्ती', ['Licht', 'Lampe'], 'noun', 'f', 'das', 2, ['zuhause', 'gegenstand'])
V('kitaab', 'किताब', 'Buch', 'noun', 'f', 'das', 1, ['zuhause', 'gegenstand', 'core'])
V('kapda', 'कपड़ा', ['Stoff', 'Kleidungsstück'], 'noun', 'm', 'der', 2, ['zuhause', 'gegenstand'], note='Im Plural कपड़े = Kleider/Kleidung.')
V('bartan', 'बर्तन', ['Geschirr', 'Gefäß'], 'noun', 'm', 'das', 2, ['zuhause', 'gegenstand'], note='Meist im Plural als „Geschirr, Töpfe“ gebraucht.')
V('thaali', 'थाली', ['Teller', 'Metallteller'], 'noun', 'f', 'der', 2, ['zuhause', 'essen-trinken'])
V('gilaas', 'गिलास', 'Glas', 'noun', 'm', 'das', 1, ['zuhause', 'essen-trinken'])
V('tv', 'टीवी', 'Fernseher', 'noun', 'm', 'der', 1, ['zuhause', 'gegenstand'], note='Lehnwort (TV), auch „Fernsehen“; Genus maskulin (für v1 festgelegt).')
V('phone', 'फ़ोन', 'Telefon', 'noun', 'm', 'das', 1, ['zuhause', 'gegenstand'], note='Lehnwort aus dem Englischen; Genus maskulin (für v1 festgelegt).')
V('ghadi', 'घड़ी', ['Uhr', 'Armbanduhr'], 'noun', 'f', 'die', 1, ['zuhause', 'gegenstand'])
V('chaabi', 'चाबी', 'Schlüssel', 'noun', 'f', 'der', 1, ['zuhause', 'gegenstand'])
V('saabun', 'साबुन', 'Seife', 'noun', 'm', 'die', 2, ['zuhause', 'gegenstand'])
V('tauliya', 'तौलिया', 'Handtuch', 'noun', 'm', 'das', 2, ['zuhause', 'gegenstand'])

# ---- Essen und Trinken
V('chai', 'चाय', 'Tee', 'noun', 'f', 'der', 1, ['essen-trinken', 'core'])
V('doodh', 'दूध', 'Milch', 'noun', 'm', 'die', 1, ['essen-trinken'])
V('paani', 'पानी', 'Wasser', 'noun', 'm', 'das', 1, ['essen-trinken', 'core'])
V('khana_n', 'खाना', ['Essen', 'Mahlzeit'], 'noun', 'm', 'das', 1, ['essen-trinken', 'core'], note='Gleich geschrieben wie das Verb खाना (essen); hier das Nomen.')
V('roti', 'रोटी', ['Fladenbrot', 'Brot'], 'noun', 'f', 'das', 1, ['essen-trinken'])
V('chaaval', 'चावल', 'Reis', 'noun', 'm', 'der', 1, ['essen-trinken'])
V('daal', 'दाल', ['Linsengericht', 'Linsen'], 'noun', 'f', 'die', 1, ['essen-trinken'])
V('sabzi', 'सब्ज़ी', ['Gemüse', 'Gemüsegericht'], 'noun', 'f', 'das', 1, ['essen-trinken'])
V('phal', 'फल', 'Frucht', 'noun', 'm', 'die', 1, ['essen-trinken'])
V('nashta', 'नाश्ता', 'Frühstück', 'noun', 'm', 'das', 2, ['essen-trinken'])

# ---- Zeit
V('din', 'दिन', 'Tag', 'noun', 'm', 'der', 1, ['zeit', 'core'])
V('subah', 'सुबह', ['Morgen', 'morgens'], 'noun', 'f', 'der', 1, ['zeit', 'core'])
V('dopahar', 'दोपहर', ['Mittag', 'Nachmittag'], 'noun', 'f', 'der', 2, ['zeit'])
V('shaam', 'शाम', 'Abend', 'noun', 'f', 'der', 1, ['zeit', 'core'])
V('raat', 'रात', 'Nacht', 'noun', 'f', 'die', 1, ['zeit', 'core'])
V('samay', 'समय', ['Zeit', 'Uhrzeit'], 'noun', 'm', 'die', 2, ['zeit'])
V('kaam', 'काम', ['Arbeit', 'Aufgabe'], 'noun', 'm', 'die', 1, ['alltag', 'core'])
V('baat', 'बात', ['Gespräch', 'Sache', 'Wort'], 'noun', 'f', 'das', 2, ['alltag'], note='बात करना = sprechen, sich unterhalten.')
V('khel', 'खेल', 'Spiel', 'noun', 'm', 'das', 2, ['alltag'])

# ---- Adjektive
V('bada', 'बड़ा', ['groß', 'älter'], 'adj', d=1, tags=['adjektiv', 'core'], note='Veränderlich: बड़ा, बड़ी, बड़े. Bei Geschwistern: älter.')
V('chhota', 'छोटा', ['klein', 'jünger'], 'adj', d=1, tags=['adjektiv', 'core'], note='Veränderlich: छोटा, छोटी, छोटे. Bei Geschwistern: jünger.')
V('achha', 'अच्छा', ['gut', 'schön'], 'adj', d=1, tags=['adjektiv', 'core'], note='Veränderlich: अच्छा, अच्छी, अच्छे.')
V('naya', 'नया', 'neu', 'adj', d=1, tags=['adjektiv'], note='Veränderlich: नया, नई, नए.')
V('purana', 'पुराना', 'alt', 'adj', d=2, tags=['adjektiv'], note='Veränderlich: पुराना, पुरानी, पुराने (für Dinge; nicht für Personen höflich).')
V('saaf', 'साफ़', ['sauber', 'klar'], 'adj', d=1, tags=['adjektiv', 'haushalt'], note='Unveränderlich. साफ़ करना = sauber machen.')
V('garm', 'गर्म', ['warm', 'heiß'], 'adj', d=1, tags=['adjektiv'], note='Unveränderlich.')
V('thanda', 'ठंडा', ['kalt', 'kühl'], 'adj', d=1, tags=['adjektiv'], note='Veränderlich: ठंडा, ठंडी, ठंडे.')
V('khush', 'खुश', ['froh', 'glücklich'], 'adj', d=2, tags=['adjektiv'], note='Unveränderlich.')
V('bhookha', 'भूखा', 'hungrig', 'adj', d=1, tags=['adjektiv'], note='Veränderlich: भूखा, भूखी, भूखे.')
V('sundar', 'सुंदर', 'schön', 'adj', d=2, tags=['adjektiv'], note='Unveränderlich.')
V('band', 'बंद', ['geschlossen', 'zu'], 'adj', d=1, tags=['adjektiv', 'zuhause'], note='Unveränderlich. बंद करना = schließen.')
V('khula', 'खुला', ['offen', 'geöffnet'], 'adj', d=1, tags=['adjektiv', 'zuhause'], note='Veränderlich: खुला, खुली, खुले.')

# ---- Verben (Infinitiv)
V('hona', 'होना', ['sein', 'werden'], 'verb', d=1, tags=['verb', 'core'], note='Formen im Paket: हूँ, है, हैं, था.')
V('karna', 'करना', ['tun', 'machen'], 'verb', d=1, tags=['verb', 'core'])
V('jaana', 'जाना', 'gehen', 'verb', d=1, tags=['verb', 'core'])
V('aana', 'आना', 'kommen', 'verb', d=1, tags=['verb', 'core'])
V('khana_v', 'खाना', 'essen', 'verb', d=1, tags=['verb', 'essen-trinken', 'core'], note='Gleich geschrieben wie das Nomen खाना (Essen); hier das Verb.')
V('peena', 'पीना', 'trinken', 'verb', d=1, tags=['verb', 'essen-trinken', 'core'])
V('sona', 'सोना', 'schlafen', 'verb', d=1, tags=['verb', 'core'])
V('uthna', 'उठना', ['aufstehen', 'sich erheben'], 'verb', d=1, tags=['verb', 'core'])
V('baithna', 'बैठना', ['sitzen', 'sich setzen'], 'verb', d=1, tags=['verb', 'core'])
V('dekhna', 'देखना', ['sehen', 'ansehen', 'schauen'], 'verb', d=1, tags=['verb', 'core'])
V('bolna', 'बोलना', 'sprechen', 'verb', d=2, tags=['verb'])
V('sunna', 'सुनना', ['hören', 'zuhören'], 'verb', d=2, tags=['verb'])
V('padhna', 'पढ़ना', ['lesen', 'lernen', 'studieren'], 'verb', d=1, tags=['verb', 'core'])
V('likhna', 'लिखना', 'schreiben', 'verb', d=2, tags=['verb'])
V('banana', 'बनाना', ['machen', 'herstellen', 'kochen (bei „Essen“)'], 'verb', d=2, tags=['verb', 'haushalt', 'core'], note='खाना बनाना = Essen kochen; चाय बनाना = Tee machen.')
V('dhona', 'धोना', 'waschen', 'verb', d=2, tags=['verb', 'haushalt'])
V('kholna', 'खोलना', ['öffnen', 'aufmachen'], 'verb', d=2, tags=['verb', 'zuhause'])
V('rehna', 'रहना', ['wohnen', 'bleiben'], 'verb', d=1, tags=['verb', 'zuhause', 'core'], note='Auch Hilfsverb der Verlaufsform: कर रहा हूँ = ich bin gerade am Tun.')
V('milna', 'मिलना', ['treffen', 'bekommen'], 'verb', d=2, tags=['verb'])
V('dena', 'देना', 'geben', 'verb', d=2, tags=['verb', 'core'])
V('lena', 'लेना', 'nehmen', 'verb', d=2, tags=['verb', 'core'])
V('khelna', 'खेलना', 'spielen', 'verb', d=2, tags=['verb'])
V('nahana', 'नहाना', ['baden', 'duschen', 'sich waschen'], 'verb', d=2, tags=['verb', 'haushalt'])
V('chahiye', 'चाहिए', ['brauchen', 'wollen', 'sollen'], 'verb', d=2, tags=['verb', 'core'], note='Unveränderliche Form: मुझे X चाहिए = ich brauche/möchte X (Person mit को, Gewünschtes ist Subjekt).')


# Kuratierte Beispielsätze für Vokabeln, die in sentences.json nicht vorkommen: key -> (hi, de). Alle Wörter müssen auflösbar sein (prüft pruefe_inhalte.py).
EX = {
 'tum': ('तुम कहाँ हो?', 'Wo bist du?'),
 've': ('वे मेरे चाचा और चाची हैं।', 'Das sind mein Onkel und meine Tante.'),
 'vahan': ('वहाँ मेरा कमरा है।', 'Dort ist mein Zimmer.'),
 'se': ('माँ पानी से बर्तन धोती हैं।', 'Mutter wäscht das Geschirr mit Wasser.'),
 'lekin': ('घर छोटा है, लेकिन साफ़ है।', 'Das Haus ist klein, aber sauber.'),
 'bhi': ('मेरी बहन भी पढ़ती है।', 'Meine Schwester lernt auch.'),
 'kuchh': ('मेज़ पर कुछ किताबें हैं।', 'Auf dem Tisch sind einige Bücher.'),
 'thoda': ('मुझे थोड़ा पानी चाहिए।', 'Ich brauche ein wenig Wasser.'),
 'ab': ('अब मैं घर पर हूँ।', 'Jetzt bin ich zu Hause.'),
 'abhi': ('माँ अभी रसोई में हैं।', 'Mutter ist gerade in der Küche.'),
 'hamesha': ('दादी हमेशा रसोई में हैं।', 'Großmutter ist immer in der Küche.'),
 'dheere': ('धीरे बोलिए।', 'Sprechen Sie bitte langsam.'),
 'bahar': ('बच्चे घर के बाहर खेलते हैं।', 'Die Kinder spielen vor dem Haus.'),
 'chaar': ('मेज़ के पास चार कुर्सियाँ हैं।', 'Beim Tisch stehen vier Stühle.'),
 'saat': ('हम शाम को सात बजे खाना खाते हैं।', 'Wir essen abends um sieben Uhr.'),
 'aath': ('बच्चे आठ बजे सोते हैं।', 'Die Kinder schlafen um acht Uhr.'),
 'pita': ('मेरे पिता घर पर हैं।', 'Mein Vater ist zu Hause.'),
 'nana': ('नाना बगीचे में हैं।', 'Der Großvater (mütterlicherseits) ist im Garten.'),
 'nani': ('नानी रसोई में खाना बनाती हैं।', 'Die Großmutter (mütterlicherseits) kocht in der Küche.'),
 'beta': ('मेरा बेटा कमरे में है।', 'Mein Sohn ist im Zimmer.'),
 'pati': ('मेरे पति घर पर हैं।', 'Mein Mann ist zu Hause.'),
 'patni': ('मेरी पत्नी रसोई में है।', 'Meine Frau ist in der Küche.'),
 'chachi': ('चाची आँगन में बैठी हैं।', 'Die Tante sitzt im Hof.'),
 'mama': ('मेरे मामा आज घर आते हैं।', 'Mein Onkel kommt heute ins Haus.'),
 'mausi': ('मेरी मौसी बहुत अच्छी हैं।', 'Meine Tante ist sehr nett.'),
 'mehmaan': ('घर में मेहमान हैं।', 'Im Haus sind Gäste.'),
 'ladka': ('लड़का आँगन में खेलता है।', 'Der Junge spielt im Hof.'),
 'ladki': ('लड़की कमरे में पढ़ती है।', 'Das Mädchen lernt im Zimmer.'),
 'aadmi': ('वह आदमी मेरे पिताजी हैं।', 'Dieser Mann ist mein Vater.'),
 'aurat': ('वह औरत मेरी माँ हैं।', 'Diese Frau ist meine Mutter.'),
 'rahul': ('राहुल मेरा भाई है।', 'Rahul ist mein Bruder.'),
 'pankha': ('कमरे में पंखा है।', 'Im Zimmer ist ein Ventilator.'),
 'almari': ('कपड़े अलमारी में हैं।', 'Die Kleider sind im Schrank.'),
 'batti': ('कमरे की बत्ती बंद है।', 'Das Licht im Zimmer ist aus.'),
 'bartan': ('रसोई में बहुत बर्तन हैं।', 'In der Küche ist viel Geschirr.'),
 'thaali': ('थाली मेज़ पर है।', 'Der Teller steht auf dem Tisch.'),
 'gilaas': ('मुझे एक गिलास पानी चाहिए।', 'Ich brauche ein Glas Wasser.'),
 'roti': ('मैं रोटी खाता हूँ।', 'Ich esse Fladenbrot.'),
 'chaaval': ('हम चावल और दाल खाते हैं।', 'Wir essen Reis und Linsen.'),
 'daal': ('दाल गर्म है।', 'Die Linsen sind heiß.'),
 'sabzi': ('माँ सब्ज़ी बनाती हैं।', 'Mutter macht das Gemüse.'),
 'phal': ('बच्चे फल खाते हैं।', 'Die Kinder essen Obst.'),
 'nashta': ('हम सुबह नाश्ता करते हैं।', 'Wir frühstücken morgens.'),
 'samay': ('आपके पास समय है?', 'Haben Sie Zeit?'),
 'kaam': ('पिताजी काम पर हैं।', 'Vater ist bei der Arbeit.'),
 'khel': ('बच्चे खेल खेलते हैं।', 'Die Kinder spielen ein Spiel.'),
 'naya': ('यह नया घर है।', 'Das ist ein neues Haus.'),
 'purana': ('यह पुराना घर है।', 'Das ist ein altes Haus.'),
 'khush': ('बच्चे बहुत खुश हैं।', 'Die Kinder sind sehr froh.'),
 'sundar': ('आपका घर बहुत सुंदर है।', 'Ihr Haus ist sehr schön.'),
 'jaana': ('मैं कमरे में जाता हूँ।', 'Ich gehe ins Zimmer.'),
 'bolna': ('मेरी बहन धीरे बोलती है।', 'Meine Schwester spricht leise (langsam).'),
 'sunna': ('मैं माँ की बात सुनता हूँ।', 'Ich höre auf Mutter.'),
 'likhna': ('बेटी किताब में लिखती है।', 'Die Tochter schreibt ins Buch.'),
 'milna': ('मैं शाम को चाचा से मिलता हूँ।', 'Abends treffe ich den Onkel.'),
}
