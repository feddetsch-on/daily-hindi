// Screenshots des Lektionsmodells (Handygröße, Hell und Dunkel) mit vorbereitetem Lernstand.
// Aufruf: URL=http://localhost:4173/daily-hindi/ OUT=../screenshots-lektionen node scripts/screenshots-lektionen.mjs
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

const URL = process.env.URL ?? 'http://localhost:4173/daily-hindi/';
const OUT = resolve(process.env.OUT ?? '../screenshots-lektionen');
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--lang=de-DE'] });
const DAY = 86_400_000;
const errors = [];
const FACETS = ['hi_deva2de', 'hi_latn2de', 'de2hi_deva', 'de2hi_latn'];
const START = (m, lid, modus) => `${URL}#/${m}/ueben?modus=${modus}${lid ? `&lektion=${encodeURIComponent(lid)}` : ''}`;

async function putAll(page, store, rows) {
  await page.evaluate(
    ([store, rows]) => new Promise((res) => { const r = indexedDB.open('daily-hindi'); r.onsuccess = () => { const tx = r.result.transaction(store, 'readwrite'); for (const o of rows) tx.objectStore(store).put(o); tx.oncomplete = () => res(); }; }),
    [store, rows],
  );
}
async function settingsPut(page, patch) {
  await page.evaluate(
    (patch) => new Promise((res) => { const r = indexedDB.open('daily-hindi'); r.onsuccess = () => { const tx = r.result.transaction('kv', 'readwrite'); const g = tx.objectStore('kv').get('settings'); g.onsuccess = () => { tx.objectStore('kv').put({ ...(g.result ?? {}), ...patch }, 'settings'); }; tx.oncomplete = () => res(); }; }),
    patch,
  );
}

for (const theme of ['light', 'dark']) {
  const label = theme === 'light' ? 'hell' : 'dunkel';
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, colorScheme: theme, locale: 'de-DE' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (name) => { await page.waitForTimeout(350); await page.screenshot({ path: `${OUT}/${name}-${label}.png` }); console.log('📸', `${name}-${label}.png`); };

  await page.goto(URL);
  await page.getByRole('region', { name: 'Buchstaben' }).waitFor();
  const now = Date.now();
  const vocab = await page.evaluate(async (u) => (await fetch(`${u}content/vocab.json`)).json(), URL);
  const words = vocab.filter((v) => v.difficulty === 1 && !v.tags.includes('eigenname')).sort((a, b) => a.id.localeCompare(b.id));
  const prog = (module, itemId, facet, over = {}) => ({ id: `${module}:${itemId}:${facet}`, itemId, facet, module, status: 'sits', recheckAt: null, stage: 0, dueAt: null, reps: 2, lapses: 0, lastAnswerAt: now, createdAt: now, updatedAt: now, ...over });
  const rows = [];
  // Vokabeln: Teil 1 bestanden (Auffrischung teils fällig), Teil 2 zu ~40 % sitzend, ein offenes
  words.slice(0, 14).forEach((w, i) => FACETS.forEach((f) => rows.push(prog('vocab', w.id, f, { status: 'mastered', dueAt: i < 3 ? now - 3600_000 : now + 6 * DAY, createdAt: now - 8 * DAY }))));
  words.slice(14, 28).forEach((w, i) => FACETS.forEach((f, j) => { if (i < 6) rows.push(prog('vocab', w.id, f, i === 5 && j > 0 ? { status: 'open', recheckAt: now + DAY } : {})); }));
  // Buchstaben: Vokale 1 bestanden, Vokale 2 fast alles sitzt
  const chars = await page.evaluate(async (u) => (await fetch(`${u}content/characters.json`)).json(), URL);
  const vowels = chars.filter((c) => c.type === 'vowel');
  vowels.slice(0, 6).forEach((c) => rows.push(prog('char', c.id, 'write', { status: 'mastered', dueAt: now + 5 * DAY })));
  vowels.slice(6, 10).forEach((c) => rows.push(prog('char', c.id, 'write')));
  await putAll(page, 'progress', rows);
  await putAll(page, 'lessons', [
    { id: 'vocab:A1:s1:p1', passedAt: now - 8 * DAY, attempts: 2, lastScore: 92, bestScore: 92, lastTestAt: now - 8 * DAY, updatedAt: now },
    { id: 'char:vowel:1', passedAt: now - 5 * DAY, attempts: 1, lastScore: 100, bestScore: 100, lastTestAt: now - 5 * DAY, updatedAt: now },
  ]);
  await settingsPut(page, { theme, helpTranslit: 'after', helpTranslation: 'after' });
  await page.reload();
  await page.getByRole('region', { name: 'Buchstaben' }).waitFor();

  await shot('01-start');
  await page.goto(`${URL}#/vokabeln`); await page.getByText('Lektionen').first().waitFor(); await shot('02-vokabeln-lektionen');
  await page.goto(`${URL}#/buchstaben`); await page.getByText('Lektionen').first().waitFor(); await shot('03-buchstaben-lektionen');
  await page.goto(`${URL}#/lektion?id=${encodeURIComponent('vocab:A1:s1:p2')}`); await page.waitForTimeout(500); await shot('04-lektion-teil2');
  await page.goto(START('vokabeln', 'vocab:A1:s1:p2', 'lektion')); await page.locator('.flash').first().waitFor();
  await page.getByRole('button', { name: /Weiß ich nicht|Lösung zeigen/ }).first().click().catch(() => {});
  await page.locator('.judge').waitFor({ timeout: 4000 }).catch(() => {}); await shot('05-ueben-richtig-falsch');
  await page.goto(START('vokabeln', 'vocab:A1:s1:p1', 'test')); await page.locator('.flash').first().waitFor(); await shot('06-abschlusstest-frage');
  for (let i = 0; i < 14 && !(await page.getByText('Noch nicht bestanden').isVisible().catch(() => false)); i++) {
    await page.getByRole('button', { name: /Weiß ich nicht/ }).first().click().catch(() => {});
    await page.locator('.btn.next').click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(120);
  }
  await page.getByText('Noch nicht bestanden').waitFor({ timeout: 4000 }).catch(() => console.log('kein Ergebnis sichtbar'));
  await shot('06b-abschlusstest-ergebnis');
  await page.goto(START('vokabeln', null, 'auffrischen')); await page.locator('.flash').first().waitFor(); await shot('07-auffrischen');
  await page.goto(START('buchstaben', 'char:vowel:2', 'lektion')); await page.locator('canvas.drawpad').waitFor();
  await page.getByRole('button', { name: 'Weiß ich nicht – Lösung zeigen' }).click(); await page.locator('.judge').waitFor(); await shot('08-buchstabe-loesung-aussprache');
  await page.goto(`${URL}#/lesen`); await page.getByText('Lektionen').first().waitFor(); await shot('09-lesen-lektionen');
  await page.goto(`${URL}#/einstellungen`); await page.getByText('Alle Stufen freischalten').waitFor(); await shot('10-einstellungen');
  await ctx.close();
}
console.log(errors.length ? `JS-Fehler: ${errors.join('; ')}` : 'keine JS-Fehler');
await browser.close();
