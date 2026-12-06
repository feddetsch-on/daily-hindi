// Screenshots Etappe 3 (Hören, Sprechen, Meine Wörter) in Hell und Dunkel, Handygröße.
// TTS und Spracherkennung sind gemockt (Headless-Chrome hat keine Hindi-Stimme und kein Mikrofon).
// Aufruf: URL=http://localhost:4173/daily-hindi/ OUT=../screenshots-etappe3 node scripts/screenshots-etappe3.mjs
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

const URL = process.env.URL ?? 'http://localhost:4173/daily-hindi/';
const OUT = resolve(process.env.OUT ?? '../screenshots-etappe3');
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--lang=de-DE'] });
const errors = [];
const START = (m, lid, modus = 'lektion') => `${URL}#/${m}/ueben?modus=${modus}${lid ? `&lektion=${encodeURIComponent(lid)}` : ''}`;

const MOCKS = ({ voices, asr }) => {
  window.__asrNext = '';
  const mock = {
    getVoices: () => (voices ? [{ name: 'Google हिन्दी', lang: 'hi-IN', localService: true, voiceURI: 'mock-hi', default: false }] : []),
    speak(u) { setTimeout(() => u.onend && u.onend(), 30); },
    cancel() {}, pause() {}, resume() {},
    addEventListener() {}, removeEventListener() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: mock, configurable: true });
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  class Rec {
    start() {
      setTimeout(() => {
        const alt = [{ transcript: window.__asrNext }];
        alt.isFinal = true;
        this.onresult?.({ resultIndex: 0, results: [alt] });
        this.onend?.();
      }, 60);
    }
    stop() {}
  }
  Object.defineProperty(window, 'SpeechRecognition', { value: asr ? Rec : undefined, configurable: true, writable: true });
  Object.defineProperty(window, 'webkitSpeechRecognition', { value: asr ? Rec : undefined, configurable: true, writable: true });
};

for (const theme of ['light', 'dark']) {
  const label = theme === 'light' ? 'hell' : 'dunkel';
  for (const variant of ['ok', 'ohne']) {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, colorScheme: theme, locale: 'de-DE', permissions: variant === 'ok' ? ['microphone'] : [] });
    await ctx.addInitScript(MOCKS, { voices: variant === 'ok', asr: variant === 'ok' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    const shot = async (name) => { await page.waitForTimeout(350); await page.screenshot({ path: `${OUT}/${name}-${label}.png` }); console.log('📸', `${name}-${label}.png`); };
    await page.goto(URL);
    await page.getByRole('region', { name: 'Hören' }).waitFor();
    await page.evaluate((theme) => new Promise((res) => { const r = indexedDB.open('daily-hindi'); r.onsuccess = () => { const tx = r.result.transaction('kv', 'readwrite'); const g = tx.objectStore('kv').get('settings'); g.onsuccess = () => tx.objectStore('kv').put({ ...(g.result ?? {}), theme }, 'settings'); tx.oncomplete = () => res(); }; }), theme);
    await page.reload();
    await page.getByRole('region', { name: 'Hören' }).waitFor();
    const sentences = await page.evaluate(async (u) => (await fetch(`${u}content/sentences.json`)).json(), URL);
    const dialogues = await page.evaluate(async (u) => (await fetch(`${u}content/dialogues.json`)).json(), URL);
    if (variant === 'ok') {
      await page.evaluate(() => window.scrollTo(0, 900));
      await shot('01-start-hoeren-sprechen');
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.goto(`${URL}#/hoeren`); await page.getByText('Technik-Check').waitFor(); await shot('02-hoeren-modul');
      await page.goto(START('hoeren', 'listen:A1:s1:p1')); await page.locator('.player').waitFor();
      await page.getByRole('button', { name: 'Anhören' }).click(); await page.waitForTimeout(200); await shot('03-hoeren-aufgabe');
      const hi = null;
      await page.locator('.qcard .opt-btn').first().click(); await page.locator('.judge').waitFor(); await shot('04-hoeren-aufloesung');
      // Wort-Tipp mit Übernahme
      await page.locator('.tok').first().click(); await page.getByRole('dialog').waitFor(); await shot('05-wort-uebernehmen');
      const add = page.getByRole('button', { name: 'In Meine Wörter übernehmen' });
      if (await add.count()) await add.click();
      await page.getByRole('dialog').getByRole('button', { name: 'Schließen' }).click();
      await page.goto(`${URL}#/vokabeln`); await page.locator('.card.mine').waitFor(); await shot('06-vokabeln-meine-woerter');
      await page.goto(`${URL}#/sprechen`); await page.getByText('Technik-Check').waitFor(); await shot('07-sprechen-modul');
      // Dialogzeile mit Kontext (Stufe 1)
      const d = dialogues.find((x) => x.difficulty === 1);
      const t = d.turns.find((x, i) => i > 0 && x.speaker === d.learnerRole);
      await page.goto(`${URL}#/sprechen/ueben?modus=frei&id=${encodeURIComponent(`${d.id}~${t.id}`)}`);
      await page.getByText('Sag auf Hindi').waitFor(); await shot('08-sprechen-dialogzeile');
      await page.evaluate((x) => (window.__asrNext = x), t.hi.replace(/[।?!,]/g, ''));
      await page.getByRole('button', { name: /Verstanden – jetzt sprechen|^Sprechen/ }).click();
      await page.getByText(/Erkannt:/).waitFor(); await shot('09-sprechen-erkannt');
      const s0 = sentences.find((x) => x.difficulty === 1);
      await page.goto(`${URL}#/sprechen/ueben?modus=frei&id=${encodeURIComponent(s0.id)}`);
      await page.getByText('Sag auf Hindi').waitFor();
      await page.evaluate(() => (window.__asrNext = 'यह मेरा कमरा'));
      await page.getByRole('button', { name: /^Sprechen/ }).click();
      await page.getByText(/Erkannt:/).waitFor(); await shot('10-sprechen-abweichung');
    } else {
      await page.goto(START('hoeren', 'listen:A1:s1:p1')); await page.getByText('Keine Hindi-Stimme auf diesem Gerät').waitFor(); await shot('11-hoeren-ohne-stimme');
      await page.goto(START('sprechen', 'speak:A1:s1:p1')); await page.getByText('Sag auf Hindi').waitFor(); await shot('12-sprechen-ohne-erkennung');
      await page.getByRole('button', { name: 'Lösung zeigen und selbst bewerten' }).click(); await page.locator('.judge').waitFor(); await shot('13-sprechen-selbst-bewerten');
    }
    await ctx.close();
  }
}
console.log(errors.length ? `JS-Fehler: ${errors.join('; ')}` : 'keine JS-Fehler');
await browser.close();
