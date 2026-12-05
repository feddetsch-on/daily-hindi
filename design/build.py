from pathlib import Path
# Erzeugt variante-a.html und variante-b.html (statische Mockups)
ICON = {
 'back':'<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 'home':'<svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
 'gear':'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
 'spk':'<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
 'mic':'<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="12" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0014 0M12 18v3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
 'plus':'<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
 'check':'<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 'x':'<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
 'eye':'<svg viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>',
 'undo':'<svg viewBox="0 0 24 24"><path d="M9 7L4 12l5 5M4 12h10a6 6 0 010 8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 'ear':'<svg viewBox="0 0 24 24"><path d="M7 9a5 5 0 0110 0c0 3-3 4-3 7a3 3 0 01-6 0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M10 9a2 2 0 014 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
 'book':'<svg viewBox="0 0 24 24"><path d="M12 6C9.5 4.5 6.500 4.500 4 5.500V19c2.500-1 5.500-1 8 .5 2.500-1.500 5.500-1.500 8-.5V5.500C17.500 4.500 14.500 4.500 12 6zM12 6v13.500" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
}
def ic(n): return f'<span class="ic">{ICON[n]}</span>'

def status(): return '<div class="status"><span>14:16</span><span class="sr">▲ ▮▮▮ 82 %</span></div>'
def nav(active):
    h = 'on' if active=='home' else ''
    s = 'on' if active=='set' else ''
    return f'<nav class="bnav"><a class="{h}">{ic("home")}<b>Heute</b></a><a class="{s}">{ic("gear")}<b>Einstellungen</b></a></nav>'
def appbar(title, sub=''):
    return f'<header class="appbar"><button class="iconbtn" aria-label="Zurück">{ic("back")}</button><div><h2>{title}</h2><small>{sub}</small></div></header>'

S1 = f'''
{status()}
<div class="scr-body home">
 <header class="hero"><div><small>Samstag, 5. Dezember</small><h1>Daily Hindi</h1></div><div class="namaste hi">नमस्ते</div></header>
 <section class="card due">
  <div class="due-top"><div><small class="lbl">Heute fällig</small><div class="big">14 Wiederholungen</div></div></div>
  <div class="chips"><span class="chip">8 Vokabeln</span><span class="chip">3 Sätze</span><span class="chip">3 Zeichen</span></div>
  <button class="btn primary">Wiederholen starten</button>
 </section>
 <section class="card prog">
  <div class="row"><b>Tagesziel</b><span>9 von 15 Min</span></div>
  <div class="bar" role="progressbar" aria-valuenow="60" aria-valuemin="0" aria-valuemax="100"><i style="width:60%"></i></div>
  <small class="muted">Falsche Sätze kommen nach Abstand wieder: 3 morgen.</small>
 </section>
 <div class="filter"><span class="muted">Schwierigkeit</span><button class="chip sel">A1 · Stufe 1–2 ▾</button></div>
 <section class="tiles">
  <a class="tile t1"><span class="g hi">क</span><b>Buchstaben</b><small>3 fällig</small></a>
  <a class="tile t2"><span class="g hi">पानी</span><b>Vokabeln</b><small>8 fällig</small></a>
  <a class="tile t3"><span class="g hi">माँ</span><b>Lesen</b><small>Familie &amp; Alltag</small></a>
  <a class="tile t4"><span class="g">{ic("ear")}</span><b>Hören</b><small>2 neue Sätze</small></a>
  <a class="tile t5 wide"><span class="g">{ic("mic")}</span><div><b>Sprechen</b><small>Dialog 2 von 6 · Vorstellen</small></div></a>
 </section>
</div>
{nav("home")}'''

S2 = f'''
{status()}
{appbar("Buchstaben","Aufgabe 3 von 10")}
<div class="scr-body draw">
 <div class="seg"><button>Konsonanten</button><button class="on">Matras</button></div>
 <section class="prompt">
  <small class="lbl">Zeichne die Lautschrift</small>
  <div class="ph">ki</div>
  <div class="muted">kurzes „i“ an क · wie in „Kiwi“ <button class="mini">{ic("spk")}<span>Hören</span></button></div>
 </section>
 <div class="canvas" aria-label="Zeichenfläche">
  <div class="gl h1"></div><div class="gl h2"></div><div class="gl v1"></div>
  <div class="ghost hi">कि</div>
  <div class="ink hi">कि</div>
  <span class="tag">Lösung (grau) · deine Zeichnung (farbig)</span>
 </div>
 <section class="result ok">
  <div class="rr"><span class="badge">{ic("check")}</span><div><b>Genauigkeit 82 %</b><small>Schwelle 70 % (mittel) · Vorschlag: Gut</small></div></div>
  <div class="bar"><i style="width:82%"></i><u style="left:70%"></u></div>
 </section>
 <div class="actions">
  <button class="btn ghost">{ic("undo")}Nochmal</button>
  <button class="btn ghost">{ic("eye")}Lösung</button>
  <button class="btn primary">Weiter</button>
 </div>
</div>'''

S3 = f'''
{status()}
{appbar("Vokabeln","Karte 4 von 14")}
<div class="scr-body vocab">
 <div class="chips"><span class="chip sel">Deutsch → Hindi</span><span class="chip">Devanagari</span><span class="chip">A1</span></div>
 <section class="card flash">
  <small class="lbl">Wie heißt das auf Hindi?</small>
  <div class="q">Wasser</div>
  <hr>
  <div class="ans hi">पानी</div>
  <div class="ph">pani</div>
  <button class="mini">{ic("spk")}<span>Anhören</span></button>
  <small class="muted">Nomen · Familie &amp; Alltag</small>
 </section>
 <p class="q-help">Wie gut wusstest du es?</p>
 <div class="rate">
  <button class="r r0"><b>Nochmal</b><small>&lt; 1 Min</small></button>
  <button class="r r1"><b>Schwer</b><small>1 Tag</small></button>
  <button class="r r2"><b>Gut</b><small>3 Tage</small></button>
  <button class="r r3"><b>Leicht</b><small>7 Tage</small></button>
 </div>
 <small class="muted center">Bei „Gut“: nächster Termin Di, 8. Dez.</small>
</div>'''

S4 = f'''
{status()}
{appbar("Lesen","Vorstellen · A1")}
<div class="scr-body read">
 <div class="chips"><span class="chip sel">Umschrift an</span><span class="chip sel">Übersetzung an</span></div>
 <section class="card text">
  <div class="sent"><div class="hi big hl"><span>मेरा</span> <span class="tap">नाम</span> <span>राहुल</span> <span>है।</span></div>
   <div class="ph">mera naam rahul hai</div><div class="tr">Mein Name ist Rahul.</div></div>
  <div class="sent"><div class="hi big"><span>मेरी</span> <span>माँ</span> <span>घर</span> <span>पर</span> <span>है।</span></div>
   <div class="ph">meri maa ghar par hai</div><div class="tr">Meine Mutter ist zu Hause.</div></div>
  <small class="muted">Tippe ein Wort, um es nachzuschlagen.</small>
 </section>
 <div class="scrim"></div>
 <section class="sheet" role="dialog" aria-label="Wortdetails">
  <div class="grab"></div>
  <div class="wd"><div><div class="hi wbig">नाम</div><div class="ph">naam</div></div><button class="mini round" aria-label="Anhören">{ic("spk")}</button></div>
  <div class="mean"><b>Name</b><small class="muted">Nomen · A1</small></div>
  <button class="btn primary">{ic("plus")}Zu Vokabeln hinzufügen</button>
  <button class="btn ghost">Kenne ich schon</button>
 </section>
</div>'''

S5 = f'''
{status()}
{appbar("Sprechen","Dialog 2 von 6 · Vorstellen")}
<div class="scr-body speak">
 <section class="situation">
  <small class="lbl">Situation</small>
  <p>Du triffst Rahul zum ersten Mal. Stell dich vor: Sag, dass dein Name Anna ist.</p>
  <small class="muted">Hilfe: Satzanfang <span class="hi">मेरा नाम …</span></small>
 </section>
 <div class="micwrap"><button class="mic" aria-label="Aufnahme starten">{ic("mic")}</button><small class="muted">Tippe zum Sprechen</small></div>
 <section class="card recog">
  <small class="lbl">Erkannt</small>
  <div class="hi big words"><span class="w ok">मेरा</span><span class="w ok">नाम</span><span class="w ok">अन्ना</span><span class="w bad">हैं</span></div>
  <div class="ph">mera naam anna hain</div>
  <div class="exp"><small class="lbl">Erwartet</small><div class="hi">मेरा नाम अन्ना है।</div></div>
  <div class="score"><b>3 von 4 Wörtern passen</b><small>Vorschlag: Schwer · Wiederholung in 1 Tag</small></div>
 </section>
 <div class="actions two">
  <button class="btn ghost">{ic("undo")}Nochmal sprechen</button>
  <button class="btn primary">Weiter</button>
 </div>
 <a class="link">Erkennung klappt nicht? Selbst bewerten</a>
</div>'''

def settings(appearance):
    def on(name):
        return "on" if appearance == name else ""
    return f'''
{status()}
{appbar("Einstellungen","")}
<div class="scr-body set">
 <section class="grp"><h3>Darstellung</h3>
  <div class="seg three">
   <button class="{on("system")}">System</button>
   <button class="{on("light")}">Hell</button>
   <button class="{on("dark")}">Dunkel</button>
  </div>
 </section>
 <section class="grp"><h3>Hilfe-Anzeige</h3>
  <p class="set-label">Umschrift</p>
  <div class="seg three"><button class="on">An</button><button>Aus</button><button>Nach Antwort</button></div>
  <p class="set-label">Übersetzung</p>
  <div class="seg three"><button class="on">An</button><button>Aus</button><button>Nach Antwort</button></div>
  <small class="muted">Für Lesen, Hören und Sprechen; in der Übung änderbar. Wort-Tipp immer per Antippen.</small>
 </section>
 <section class="grp"><h3>Umschrift</h3>
  <div class="seg three scheme">
   <button class="on">Deutschfreundlich</button>
   <button>IAST</button>
   <button>Aus</button>
  </div>
  <small class="muted">Deutschfreundlich z. B. „pani“ · IAST z. B. „pānī“</small>
 </section>
 <section class="grp"><h3>Zeichengenauigkeit</h3>
  <div class="slider"><div class="trk"><i style="width:50%"></i><b style="left:50%"></b></div><div class="ticks"><span>Locker</span><span>Mittel</span><span>Streng</span></div></div>
  <small class="muted">Mittel: Schwelle 70 %. Die Lösung siehst du immer.</small>
 </section>
 <section class="grp"><h3>Tagesziel</h3>
  <div class="step"><button aria-label="Weniger">–</button><div><b>15</b> Min pro Tag</div><button aria-label="Mehr">+</button></div>
 </section>
</div>
{nav("set")}'''

def screens(appearance):
    return [
        ("1 · Start / Heute","home",S1),
        ("2 · Buchstaben zeichnen","draw",S2),
        ("3 · Vokabel-Abfrage","vocab",S3),
        ("4 · Lesen","read",S4),
        ("5 · Sprechen","speak",S5),
        ("6 · Einstellungen","set",settings(appearance)),
    ]

def write_variant_a(path, theme, title, appearance):
    shots = "".join(
        f'<div class="cell"><div class="cap">{t}</div><div class="phone {cls}" id="s{i+1}">{html}</div></div>'
        for i,(t,cls,html) in enumerate(screens(appearance))
    )
    out = f'''<!doctype html>
<html lang="de" data-theme="{theme}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Daily Hindi – {title}</title>
<link rel="stylesheet" href="tokens.css">
<link rel="stylesheet" href="base.css">
<link rel="stylesheet" href="a.css">
</head>
<body class="va">
<h1 class="doc">Daily Hindi – {title}</h1>
<div class="grid">{shots}</div>
</body>
</html>'''
    Path(path).write_text(out, encoding="utf-8")

write_variant_a("variante-a.html", "light", "Variante A · ruhig, hell, minimal", "light")
write_variant_a("variante-a-dark.html", "dark", "Variante A · Dark Mode", "dark")

BASE = open("base.css").read()
css = open("b.css").read()
title = "Variante B · warm, farbig, indisch inspiriert"
shots = "".join(f'<div class="cell"><div class="cap">{t}</div><div class="phone {cls}" id="s{i+1}">{html}</div></div>' for i,(t,cls,html) in enumerate(screens("light")))
out = f'''<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Daily Hindi – {title}</title><style>{BASE}{css}</style></head>
<body class="vb"><h1 class="doc">Daily Hindi – {title}</h1><div class="grid">{shots}</div></body></html>'''
open("variante-b.html","w").write(out)
