#!/usr/bin/env python3
"""WCAG-Kontrast der Haupt-Textpaare aus tokens.css (Variante A)."""
from pathlib import Path

LIGHT = {
    "bg": "#F6F7F9", "surface": "#FFFFFF", "canvas": "#FFFFFF",
    "text": "#161A22", "muted": "#4F5766", "translit": "#3F4756",
    "accent": "#3347B8", "accent-ink": "#2A3A9E", "accent-soft": "#E8EBFA",
    "on-accent": "#FFFFFF", "track": "#E3E6EC",
    "success": "#1F7A4D", "success-bg": "#E3F3EA", "success-text": "#14633D",
    "error-bg": "#FBE9E7", "error-text": "#9C2A1B",
    "chip-bg": "#FFFFFF", "chip-text": "#161A22",
    "segment-on": "#FFFFFF", "segment-on-text": "#2A3A9E",
}
DARK = {
    "bg": "#1A1D26", "surface": "#252A36", "canvas": "#1E2230",
    "text": "#E8EAEE", "muted": "#A8B0C0", "translit": "#C5CAD6",
    "accent": "#4F68E2", "accent-ink": "#A8B4FF", "accent-soft": "#2A3152",
    "on-accent": "#FFFFFF", "track": "#3A4050",
    "success": "#1F7A4D", "success-bg": "#1A3328", "success-text": "#7ED9A8",
    "error-bg": "#3A2422", "error-text": "#F0A8A0",
    "chip-bg": "#2C3140", "chip-text": "#E8EAEE",
    "segment-on": "#4A5268", "segment-on-text": "#E8EAEE",
}

PAIRS = [
    ("Fließtext auf App-Hintergrund", "text", "bg", 4.5),
    ("Fließtext auf Karte", "text", "surface", 4.5),
    ("Hinweistext auf App-Hintergrund", "muted", "bg", 4.5),
    ("Hinweistext auf Karte", "muted", "surface", 4.5),
    ("Hinweistext auf Akzentfläche", "muted", "accent-soft", 4.5),
    ("Ungewähltes Segment auf Bahn", "muted", "track", 4.5),
    ("Lautschrift auf Karte", "translit", "surface", 4.5),
    ("Akzenttext auf App-Hintergrund", "accent-ink", "bg", 4.5),
    ("Akzenttext / Link auf Karte", "accent-ink", "surface", 4.5),
    ("Akzenttext auf Akzentfläche", "accent-ink", "accent-soft", 4.5),
    ("Schrift auf Primär-Button", "on-accent", "accent", 4.5),
    ("Schrift auf Erfolg-Badge", "on-accent", "success", 4.5),
    ("Treffer-Text auf Treffer-Hintergrund", "success-text", "success-bg", 4.5),
    ("Treffer-Text auf Karte", "success-text", "surface", 4.5),
    ("Fehler-Text auf Fehler-Hintergrund", "error-text", "error-bg", 4.5),
    ("Fehler-Text auf Karte", "error-text", "surface", 4.5),
    ("Chip-Text auf Chip", "chip-text", "chip-bg", 4.5),
    ("Aktives Segment", "segment-on-text", "segment-on", 4.5),
]

def lum(hex):
    hex = hex.lstrip("#")
    r, g, b = [int(hex[i:i+2], 16) / 255 for i in (0, 2, 4)]
    def f(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)

def contrast(a, b):
    L1, L2 = lum(a), lum(b)
    if L1 < L2:
        L1, L2 = L2, L1
    return (L1 + 0.05) / (L2 + 0.05)

def run(name, pal):
    print(f"\n=== {name} ===")
    print(f"{'Paar':<42} {'FG':<10} {'BG':<10} {'Ratio':>6}  AA  Large")
    fails = 0
    for label, fgk, bgk, aa in PAIRS:
        fg, bg = pal[fgk], pal[bgk]
        c = contrast(fg, bg)
        ok = "OK" if c >= aa else "FAIL"
        large = "OK" if c >= 3.0 else "FAIL"
        if c < aa:
            fails += 1
        print(f"{label:<42} {fg:<10} {bg:<10} {c:6.2f}  {ok:4} {large}")
    print(f"Gesamt: {len(PAIRS) - fails}/{len(PAIRS)} Paare erfüllen WCAG AA (4,5:1) für normalen Text.")
    return fails

if __name__ == "__main__":
    f = run("Hell", LIGHT) + run("Dunkel", DARK)
    raise SystemExit(f)
