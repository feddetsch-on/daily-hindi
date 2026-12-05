// Screenshots Etappe 2 (Buchstaben, Lesen, Start) in Hell und Dunkel, Handygröße.
// Aufruf: URL=http://localhost:4173/daily-hindi/ OUT=../screenshots-etappe2 node scripts/screenshots-etappe2.mjs
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

const URL = process.env.URL ?? 'http://localhost:4173/daily-hindi/';
const OUT = resolve(process.env.OUT ?? '../screenshots-etappe2');
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--lang=de-DE'] });
const report = [];
const errors = [];
const M = 0.1; // FRAME_MARGIN

/** Zeichnet Striche (Rahmen-Koordinaten) mit leichtem Zittern per Maus/Pointer auf die Fläche */
export async function drawStrokes(page, strokes, { jitter = 0.01, scale = 1, dx = 0, dy = 0 } = {}) {
  const box = await page.locator('canvas.drawpad').boundingBox();
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648 - 0.5) * 2 * jitter;
  for (const s of strokes) {
    const pts = s.map(([x, y]) => {
      const fx = 0.5 + (x - 0.5) * scale + dx + rnd();
      const fy = 0.5 + (y - 0.5) * scale + dy + rnd();
      return [box.x + (M + fx * (1 - 2 * M)) * box.width, box.y + (M + fy * (1 - 2 * M)) * box.height];
    });
    await page.mouse.move(pts[0][0], pts[0][1]);
    await page.mouse.down();
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      for (let k = 1; k <= 3; k++) await page.mouse.move(ax + ((bx - ax) * k) / 3, ay + ((by - ay) * k) / 3);
    }
    await page.mouse.up();
  }
}

for (const scheme of ['light', 'dark']) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, colorScheme: scheme, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  const page = await ctx.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`[${scheme}] console: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`[${scheme}] pageerror: ${e.message}`));
  const shot = async (name, wait = 400) => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(wait);
    const p = `${OUT}/${name}-${scheme === 'light' ? 'hell' : 'dunkel'}.png`;
    await page.screenshot({ path: p });
    report.push(p);
  };
  await page.goto(URL);
  await page.getByText('Heute fällig').waitFor();
  const chars = await page.evaluate(async (u) => (await fetch(`${u}content/characters.json`)).json(), URL);
  const strokesOf = (id) => chars.find((c) => c.id === id).strokes.sort((a, b) => a.order - b.order).map((s) => s.points);

  // Buchstaben
  await page.goto(`${URL}#/buchstaben`);
  await page.getByText('Alle Zeichen').waitFor();
  await shot('02-buchstaben-uebersicht');

  await page.goto(`${URL}#/buchstaben/ueben?gruppe=vowel&id=char.a`);
  await page.getByText('Zeichne die Lautschrift').waitFor();
  await page.waitForTimeout(300);
  await drawStrokes(page, strokesOf('char.a'), { jitter: 0.012, scale: 0.85, dx: 0.03 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('03-buchstaben-zeichnen');
  await page.getByRole('button', { name: 'Prüfen' }).click();
  await page.getByText(/Genauigkeit \d+ %/).waitFor();
  await page.evaluate(() => window.scrollTo(0, 120));
  await shot('04-buchstaben-loesung', 3500);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await shot('05-buchstaben-bewertung');
  await page.locator('.rate .r2').click();

  await page.goto(`${URL}#/buchstaben/ueben?gruppe=matra&id=char.matra.i`);
  await page.getByText('Zeichne die Lautschrift').waitFor();
  await page.waitForTimeout(500);
  await drawStrokes(page, strokesOf('char.matra.i'), { jitter: 0.008 });
  await shot('06-matra-zeichnen');
  await page.getByRole('button', { name: 'Prüfen' }).click();
  await page.getByText(/Genauigkeit \d+ %/).waitFor();
  await page.evaluate(() => window.scrollTo(0, 120));
  await shot('07-matra-loesung', 3000);
  await page.locator('.rate .r2').click();

  // Lesen
  await page.goto(`${URL}#/lesen`);
  await page.getByText('Jetzt lesen').waitFor();
  await shot('08-lesen-uebersicht');

  await page.goto(`${URL}#/lesen/text?id=dlg.a1.001`);
  await page.locator('.tok').first().waitFor();
  await shot('09-lesen-dialog');
  await page.locator('.tok', { hasText: 'धन्यवाद' }).first().click();
  await page.locator('.word-sheet').waitFor();
  await shot('10-lesen-wortkarte');
  await page.getByRole('button', { name: /Zu Vokabeln hinzufügen/ }).click();
  await page.getByText(/Übernommen/).waitFor();
  await shot('11-lesen-wort-uebernommen');
  await page.getByRole('button', { name: 'Schließen' }).click();

  await page.goto(`${URL}#/lesen/text?id=sent.a1.001`);
  await page.locator('.qcard').first().waitFor();
  await page.locator('.qcard .opt-btn').nth(1).click(); // absichtlich falsch
  await page.getByText(/von 1 richtig/).waitFor();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await shot('12-lesen-fragen-bewertung', 800);
  await page.locator('.rate .r0').click();

  await page.goto(`${URL}#/lesen/text?id=story.a1.001`);
  await page.locator('.para').first().waitFor();
  await shot('13-lesen-geschichte');

  await page.goto(URL);
  await page.getByText('Heute fällig').waitFor();
  await shot('01-start');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await shot('01b-start-unten');
  if (scheme === 'light') {
    // Offline: Service Worker liefert App und Inhalte für Lesen und Zeichnen
    await page.evaluate(() => navigator.serviceWorker.ready);
    await ctx.setOffline(true);
    await page.goto(`${URL}#/lesen/text?id=story.a1.001`);
    await page.locator('.para').first().waitFor({ timeout: 8000 });
    await page.goto(`${URL}#/buchstaben/ueben?gruppe=vowel&id=char.aa`);
    await page.locator('canvas.drawpad').waitFor({ timeout: 8000 });
    const fontOk = await page.evaluate(() => document.fonts.check('400 20px "Noto Sans Devanagari"', 'आ'));
    console.log(`Offline: Lesen und Zeichnen laden (Devanagari-Schrift ${fontOk ? 'da' : 'FEHLT'})`);
    await ctx.setOffline(false);
  }
  await ctx.close();
}
await browser.close();
console.log(report.join('\n'));
if (errors.length) {
  console.log('FEHLER:\n' + errors.join('\n'));
  process.exit(1);
}
