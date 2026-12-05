// Screenshots von Start, Vokabel-Abfrage und Einstellungen in Hell und Dunkel
// (Headless-Chrome über playwright-core). Außerdem: Offline-Test über den Service Worker.
// Aufruf: URL=http://localhost:4173/daily-hindi/ OUT=../screenshots-etappe1 node scripts/screenshots.mjs
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

const URL = process.env.URL ?? 'http://localhost:4173/daily-hindi/';
const OUT = resolve(process.env.OUT ?? '../screenshots-etappe1');
const CHROME = process.env.CHROME ?? '/usr/bin/google-chrome';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, args: ['--lang=de-DE'] });
const report = [];
const errors = [];

async function settle(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
}

for (const scheme of ['light', 'dark']) {
  const ctx = await browser.newContext({
    viewport: { width: 412, height: 915 },
    deviceScaleFactor: 2,
    colorScheme: scheme,
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    isMobile: true,
    hasTouch: true,
  });
  const page = await ctx.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`[${scheme}] console: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`[${scheme}] pageerror: ${e.message}`));
  const shot = async (name, full = false) => {
    await settle(page);
    const p = `${OUT}/${name}-${scheme === 'light' ? 'hell' : 'dunkel'}.png`;
    await page.screenshot({ path: p, fullPage: full });
    report.push(p);
  };

  await page.goto(URL);
  await page.getByText('Heute fällig').waitFor();
  await page.getByText(/neue Karten?/).first().waitFor();

  // Ein paar Karten üben, damit Start realistische Zahlen zeigt
  await page.goto(`${URL}#/vokabeln/ueben`);
  await page.getByText('Was bedeutet das?').waitFor();
  await shot('02-vokabel-frage');
  // richtige Antwort finden: erst falsch tippen geht auch – wir wählen die erste Option
  await page.locator('.options .opt-btn').first().click();
  await page.getByText('Wie gut wusstest du es?').waitFor();
  await page.waitForTimeout(900); // Hinweis „keine Hindi-Stimme“ + Scrollen
  await shot('03-vokabel-loesung');
  for (let i = 0; i < 5; i++) {
    await page.locator('.rate .r2').click();
    // seit Etappe 2 teilen sich Lesen und Vokabeln das Tageslimit – ggf. weniger neue Karten
    const more = await page.locator('.options .opt-btn').first().waitFor({ timeout: 3000 }).then(() => true, () => false);
    if (!more) break;
    await page.locator('.options .opt-btn').first().click();
    await page.getByText('Wie gut wusstest du es?').waitFor();
  }
  if (await page.locator('.rate .r2').count()) await page.locator('.rate .r2').click();

  // Devanagari-Baukasten (Richtung Deutsch → Hindi · Devanagari)
  await page.goto(`${URL}#/vokabeln/ueben?r=de2hi_deva`);
  await page.getByText('Wie heißt das auf Hindi?').waitFor();
  await page.locator('.key', { hasText: /^प$/ }).click();
  await page.locator('.kb-tabs button', { hasText: 'Vokale' }).click();
  await page.locator('.key[aria-label="Matra ा"]').click();
  await shot('04-vokabel-baukasten');

  await page.goto(URL);
  await page.getByText('Heute fällig').waitFor();
  await shot('01-start');

  await page.goto(`${URL}#/einstellungen`);
  await page.getByText('Zeichengenauigkeit').waitFor();
  await shot('05-einstellungen');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await shot('06-einstellungen-unten');

  // Schriften prüfen
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    const faces = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight}`);
    return { faces, deva: document.fonts.check('600 20px "Noto Sans Devanagari"', 'पानी') };
  });
  report.push(`[${scheme}] geladene Schriften: ${[...new Set(fonts.faces)].join(', ')}`);

  if (scheme === 'light') {
    // Service Worker + Offline
    const sw = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      return reg.active?.scriptURL ?? null;
    });
    report.push(`SW aktiv: ${sw}`);
    await page.reload();
    await page.waitForTimeout(800);
    await ctx.setOffline(true);
    await page.goto(`${URL}#/vokabeln`);
    await page.reload();
    const ok = await page
      .locator('.due .btn')
      .waitFor({ timeout: 8000 })
      .then(() => true)
      .catch(() => false);
    const content = await page.evaluate(() => document.body.innerText.includes('Wörter'));
    report.push(`Offline-Neuladen: ${ok && content ? 'OK' : 'FEHLER'}`);
    await ctx.setOffline(false);
  }
  await ctx.close();
}
await browser.close();
console.log(report.join('\n'));
if (errors.length) {
  console.log('FEHLER:\n' + errors.join('\n'));
  process.exitCode = 1;
}
