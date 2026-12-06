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

const getCard = (id) =>
  page.evaluate(
    (id) =>
      new Promise((res) => {
        const r = indexedDB.open('daily-hindi');
        r.onsuccess = () => {
          const q = r.result.transaction('cards').objectStore('cards').get(id);
          q.onsuccess = () => res(q.result ?? null);
        };
      }),
    id,
  );
const M = 0.1;
async function drawStrokes(strokes, { jitter = 0.01, dx = 0, scale = 1 } = {}) {
  const box = await page.locator('canvas.drawpad').boundingBox();
  let seed = 11;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648 - 0.5) * 2 * jitter;
  for (const st of strokes) {
    const pts = st.map(([x, y]) => [box.x + (M + (0.5 + (x - 0.5) * scale + dx + rnd()) * (1 - 2 * M)) * box.width, box.y + (M + (0.5 + (y - 0.5) * scale + rnd()) * (1 - 2 * M)) * box.height]);
    await page.mouse.move(...pts[0]);
    await page.mouse.down();
    for (const p of pts.slice(1)) await page.mouse.move(p[0], p[1], { steps: 3 });
    await page.mouse.up();
  }
}
const scoreShown = async () => Number((await page.getByText(/Genauigkeit \d+ %/).textContent()).match(/(\d+) %/)[1]);

await page.goto(URL);
await page.getByText('Heute fällig').waitFor();
ok(!(await page.locator('.tile.soon', { hasText: 'Buchstaben' }).count()) && !(await page.locator('.tile.soon', { hasText: 'Lesen' }).count()), 'Startseite: Kacheln Buchstaben und Lesen aktiv');
const chars = await page.evaluate(async (u) => (await fetch(`${u}content/characters.json`)).json(), URL);
const strokesOf = (id) => chars.find((c) => c.id === id).strokes.sort((a, b) => a.order - b.order).map((x) => x.points);

// Buchstaben: gut gezeichnet
await page.goto(`${URL}#/buchstaben/ueben?gruppe=consonant&id=char.ka`);
await page.getByText('Zeichne die Lautschrift').waitFor();
ok((await page.locator('.prompt .q').textContent()) === 'ka', 'Buchstaben: Vorgabe ist die Lautschrift „ka“');
await drawStrokes(strokesOf('char.ka'), { jitter: 0.012, scale: 0.8, dx: 0.04 });
await page.getByRole('button', { name: 'Rückgängig' }).click();
await drawStrokes(strokesOf('char.ka').slice(-1), { jitter: 0.012, scale: 0.8, dx: 0.04 });
await page.getByRole('button', { name: 'Prüfen' }).click();
await page.getByText(/Genauigkeit \d+ %/).waitFor();
const good = await scoreShown();
ok(good >= 70 && (await page.locator('.rate .sug').textContent()).match(/Gut|Leicht/), `Buchstaben: sauber gezeichnetes क → ${good} %, Vorschlag Gut/Leicht`);
await page.locator('.rate .r2').click();
await page.waitForTimeout(300);
const ka = await getCard('char:char.ka:write');
ok(ka && ka.state === 'learning', 'Buchstaben: Bewertung landet als Karte char:…:write im SRS');
// falsches Zeichen
await page.goto(`${URL}#/buchstaben/ueben?gruppe=consonant&id=char.ma`);
await page.getByText('Zeichne die Lautschrift').waitFor();
await drawStrokes(strokesOf('char.ka'), { jitter: 0.01 });
await page.getByRole('button', { name: 'Prüfen' }).click();
await page.getByText(/Genauigkeit \d+ %/).waitFor();
const wrong = await scoreShown();
ok(wrong < 70 && (await page.locator('.rate .sug').textContent()).includes('Nochmal'), `Buchstaben: क statt म gezeichnet → ${wrong} %, Vorschlag Nochmal`);
// Matra an falscher Stelle
await page.goto(`${URL}#/buchstaben/ueben?gruppe=matra&id=char.matra.i`);
await page.getByText('Zeichne die Lautschrift').waitFor();
ok((await page.locator('.prompt .q').textContent()) === 'ki', 'Matra: Vorgabe „ki“ (Träger क)');
await drawStrokes(strokesOf('char.matra.i'), { dx: 0.55, jitter: 0.005 });
await page.getByRole('button', { name: 'Prüfen' }).click();
await page.getByText(/Genauigkeit \d+ %/).waitFor();
const misplaced = await scoreShown();
ok(misplaced < 55, `Matra: ि rechts vom Träger gezeichnet → ${misplaced} % (Lage zählt)`);
await page.locator('.rate .r0').click();

// Lesen: Wort übernehmen, Eigenname, Fragen → SRS
await page.goto(`${URL}#/lesen/text?id=sent.a1.001`);
await page.locator('.tok').first().waitFor();
await page.locator('.tok', { hasText: 'घर' }).click();
await page.locator('.word-sheet').getByText('Zu Vokabeln hinzufügen').click();
await page.getByText(/Übernommen/).waitFor();
const ghar = await getCard('vocab:vocab.0093:hi_deva2de');
ok(ghar && ghar.state === 'new' && ghar.origin === 'word-tap', 'Lesen: Wort-Tipp → „Zu Vokabeln hinzufügen“ legt Vokabelkarten an');
await page.getByRole('button', { name: 'Schließen' }).click();
await page.locator('.qcard .opt-btn').nth(1).click();
await page.getByText(/0 von 1 richtig/).waitFor();
ok((await page.locator('.rate .sug').textContent()).includes('Nochmal'), 'Lesen: falsche Antwort → Vorschlag Nochmal');
await page.locator('.rate .r0').click();
await page.waitForTimeout(300);
const sent = await getCard('read:sent.a1.001:read_item');
ok(sent && sent.state === 'learning', 'Lesen: falsch gelöster Satz kommt als SRS-Karte wieder');
await page.goto(`${URL}#/vokabeln/ueben?r=hi_deva2de`);
await page.getByText('Was bedeutet das?').waitFor();
ok(await page.locator('.flash .ans', { hasText: 'घर' }).count() === 1, 'übernommenes Wort kommt als erste neue Vokabelkarte');
await page.goto(`${URL}#/lesen/text?id=story.a1.001`);
await page.locator('.tok').first().waitFor();
await page.locator('.tok', { hasText: 'राहुल' }).first().click();
ok((await page.getByText('Eigenname – wird nicht als Vokabel geübt.').isVisible()) && !(await page.getByText('Zu Vokabeln hinzufügen').count()), 'Lesen: Eigennamen lassen sich nicht ins SRS übernehmen');
await page.getByRole('button', { name: 'Schließen' }).click();
// Hilfe „Übersetzung: nach Antwort“
await page.goto(`${URL}#/einstellungen`);
await page.getByRole('radiogroup', { name: 'Übersetzung anzeigen' }).getByRole('radio', { name: /Nach/ }).click();
await page.waitForTimeout(300);
await page.goto(`${URL}#/lesen/text?id=sent.a1.002`);
await page.locator('.qcard').first().waitFor();
const hiddenBefore = (await page.locator('.rd-de').count()) === 0;
for (const q of await page.locator('.qcard').all()) await q.locator('.opt-btn').first().click();
await page.locator('.rate').waitFor();
await page.locator('.rd-de').first().waitFor({ timeout: 2000 }).catch(() => undefined);
ok(hiddenBefore && (await page.locator('.rd-de').count()) > 0, `[vorher ${hiddenBefore}, nachher ${await page.locator('.rd-de').count()}] ` + 'Hilfe „Übersetzung nach Antwort“: erst nach den Fragen sichtbar');
await page.goto(`${URL}#/lesen/text?id=sent.a1.003`);
await page.locator('.tok').first().waitFor();
ok((await page.locator('.rd-tl, .rd-de').count()) === 0, 'neuer Text startet ohne Umschrift und Übersetzung');
await page.getByRole('button', { name: /Umschrift/ }).click();
ok((await page.locator('.rd-tl').count()) > 0, 'Umschrift lässt sich in der Übung einblenden');
await page.goto(`${URL}#/lesen/text?id=sent.a1.004`);
await page.locator('.tok').first().waitFor();
ok((await page.locator('.rd-tl, .rd-de').count()) === 0, 'nächster Text startet wieder mit der Einstellung (ohne Umschrift/Übersetzung)');
await page.goto(`${URL}#/einstellungen`);
await page.getByRole('radiogroup', { name: 'Übersetzung anzeigen' }).getByRole('radio', { name: 'An', exact: true }).click();
await page.waitForTimeout(300);

// kann ich schon
await page.goto(`${URL}#/kann-ich-schon`);
await page.locator('.known-list li').first().waitFor();
const c0 = await countCards();
await page.locator('.known-list label').first().click();
await page.waitForTimeout(300);
ok((await countCards()) === c0 + 4, '„kann ich schon“ legt 4 Review-Karten (alle Richtungen) an');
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
await page.goto(`${URL}#/einstellungen`);
await page.getByText('Hilfe-Anzeige').waitFor();
ok((await page.getByRole('radiogroup', { name: 'Umschrift anzeigen' }).getByRole('radio', { name: 'Nach Antwort' }).getAttribute('aria-checked')) === 'true', 'Nach Reset: Umschrift-Standard ist „Nach Antwort“');
ok((await page.getByRole('radiogroup', { name: 'Übersetzung anzeigen' }).getByRole('radio', { name: 'Nach Antwort' }).getAttribute('aria-checked')) === 'true', 'Nach Reset: Übersetzungs-Standard ist „Nach Antwort“');
// Migration: alte gespeicherte Werte „An“ ohne settingsRev
await page.evaluate(() => new Promise((res, rej) => {
  const r = indexedDB.open('daily-hindi');
  r.onerror = () => rej(r.error);
  r.onsuccess = () => {
    const tx = r.result.transaction('kv', 'readwrite');
    tx.objectStore('kv').put({
      theme: 'dark',
      helpTranslit: 'on',
      helpTranslation: 'on',
      translitMode: 'de',
      drawAccuracy: 'medium',
      dailyGoalMin: 15,
      newPerDay: 6,
      newCharsPerDay: 2,
      vocabFacets: { hi_deva2de: true, hi_latn2de: true, de2hi_deva: true, de2hi_latn: true },
      maxLevel: 'A1',
      maxDifficulty: 2,
      ttsRate: 0.9,
    }, 'settings');
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  };
}));
await page.reload();
await page.getByText('Hilfe-Anzeige').waitFor();
ok((await page.getByRole('radiogroup', { name: 'Umschrift anzeigen' }).getByRole('radio', { name: 'Nach Antwort' }).getAttribute('aria-checked')) === 'true', 'Migration: gespeichertes „An“ wird zu „Nach Antwort“');
ok((await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark', 'Migration behält die übrigen Einstellungen (Darstellung)');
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
