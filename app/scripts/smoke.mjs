// Funktionstest im Headless-Chrome: „kann ich schon“, Darstellung, Lautschrift-Eingabe,
// Baukasten, Export → Zurücksetzen → Import.
// Aufruf: URL=http://localhost:4173/daily-hindi/ node scripts/smoke.mjs
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const URL = process.env.URL ?? 'http://localhost:4173/daily-hindi/';
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome' });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, acceptDownloads: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const ok = (cond, msg) => {
  console.log(`${cond ? '✓' : '✗'} ${msg}`);
  if (!cond) process.exitCode = 1;
};
const countCards = () =>
  page.evaluate(
    () =>
      new Promise((res) => {
        const r = indexedDB.open('daily-hindi');
        r.onsuccess = () => {
          const q = r.result.transaction('cards').objectStore('cards').count();
          q.onsuccess = () => res(q.result);
        };
      }),
  );

await page.goto(URL);
await page.getByText('Heute fällig').waitFor();

// kann ich schon
await page.goto(`${URL}#/kann-ich-schon`);
await page.locator('.known-list li').first().waitFor();
await page.locator('.known-list label').first().click();
await page.waitForTimeout(300);
ok((await countCards()) === 4, '„kann ich schon“ legt 4 Review-Karten (alle Richtungen) an');
await page.goto(`${URL}#/vokabeln`);
ok(await page.getByText('1 Wort „kann ich schon“').isVisible(), 'Vokabel-Übersicht zählt das abgehakte Wort');

// Lautschrift-Eingabe: richtige Antwort aus dem Inhalt nachschlagen
await page.goto(`${URL}#/vokabeln/ueben?r=de2hi_latn`);
await page.getByText('Wie heißt das auf Hindi?').waitFor();
const prompt = await page.locator('.flash .q').innerText();
const vocab = await page.evaluate(async () => (await fetch('content/vocab.json')).json());
const target = vocab.find((v) => v.de.join(', ') === prompt);
await page.locator('input.field').fill(target.translit.de);
await page.getByRole('button', { name: 'Prüfen' }).click();
ok(await page.getByText('Richtig!').isVisible(), `Lautschrift „${target.translit.de}“ wird als richtig erkannt`);
await page.locator('.rate .r2').click();

// Baukasten
await page.goto(`${URL}#/vokabeln/ueben?r=de2hi_deva`);
await page.getByText('Wie heißt das auf Hindi?').waitFor();
const p2 = await page.locator('.flash .q').innerText();
const t2 = vocab.find((v) => v.de.join(', ') === p2);
// Zeichen einzeln über die Tasten eingeben
for (const ch of [...t2.hi.normalize('NFD')]) {
  let key = page.locator(`.key[aria-label="${ch}"], .key[aria-label="Matra ${ch}"]`);
  if (!(await key.count())) {
    const names = { 'ं': 'Anusvara', 'ँ': 'Chandrabindu', 'ः': 'Visarga', '्': 'Virama', '़': 'Nukta' };
    key = page.locator(`.key[aria-label="${names[ch] ?? ch}"]`);
  }
  if (!(await key.count())) {
    await page.locator('.kb-tabs button').nth(1).click();
  }
  if (!(await key.count())) await page.locator('.kb-tabs button').nth(0).click();
  await key.first().click();
}
await page.getByRole('button', { name: 'Prüfen' }).click();
ok(await page.getByText('Richtig!').isVisible(), `Baukasten-Eingabe „${t2.hi}“ wird als richtig erkannt`);
await page.locator('.rate .r3').click();

// Darstellung
await page.goto(`${URL}#/einstellungen`);
await page.getByRole('radio', { name: 'Dunkel' }).click();
await page.waitForTimeout(300);
ok((await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark', 'Darstellung „Dunkel“ setzt data-theme=dark');
await page.reload();
await page.getByText('Zeichengenauigkeit').waitFor();
ok((await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark', 'Darstellung bleibt nach Neuladen gespeichert');
await page.locator('input[type=range]').fill('2');
ok(await page.getByText('Streng: Schwelle 85 %').isVisible(), 'Zeichengenauigkeit wird gespeichert/angezeigt');

// Export → Reset → Import
const before = await countCards();
const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportieren' }).click()]);
const file = await dl.path();
const backup = JSON.parse(readFileSync(file, 'utf8'));
ok(/^daily-hindi-backup-\d{4}-\d{2}-\d{2}\.json$/.test(dl.suggestedFilename()), `Dateiname ${dl.suggestedFilename()}`);
ok(backup.schemaVersion === 1 && backup.cards.length === before && backup.reviewLog.length >= 2, `Export enthält ${backup.cards.length} Karten, ${backup.reviewLog.length} Bewertungen`);
await page.getByRole('button', { name: 'Lernstand zurücksetzen …' }).click();
await page.getByRole('button', { name: 'Löschen' }).click();
await page.waitForTimeout(300);
ok((await countCards()) === 0, 'Zurücksetzen löscht alle Karten');
// ungültige Datei
await page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"daily-hindi","schemaVersion":7}') });
ok(await page.getByText(/Import abgelehnt: Die Sicherung ist zu neu/).isVisible(), 'zu neue Sicherung wird abgelehnt');
await page.locator('input[type=file]').setInputFiles(file);
await page.getByText('Sicherung importieren?').waitFor();
await page.getByRole('button', { name: 'Ersetzen' }).click();
await page.waitForTimeout(400);
ok((await countCards()) === before, `Import stellt ${before} Karten wieder her`);
ok((await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark', 'Import stellt Einstellungen wieder her');

ok(errors.length === 0, `keine JS-Fehler${errors.length ? ': ' + errors.join('; ') : ''}`);
await browser.close();
