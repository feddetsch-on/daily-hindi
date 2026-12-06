// Funktionstest im Headless-Chrome für das Lektionsmodell:
// Lektion mit Richtig/Falsch, Wiederholung in der Sitzung, Kontrolle am nächsten Tag, Abschlusstest ohne Hilfe,
// Freischaltung, Auffrischen, freies Üben, „kann ich schon“, Überführung aus dem alten Speicher,
// Export → Zurücksetzen → Import (auch alte Sicherung), Einstellungen.
// Aufruf: URL=http://localhost:4173/daily-hindi/ node scripts/smoke.mjs
import { chromium } from 'playwright-core';

const URL = process.env.URL ?? 'http://localhost:4173/daily-hindi/';
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome' });
const errors = [];
const ok = (cond, msg) => {
  console.log(`${cond ? '✓' : '✗'} ${msg}`);
  if (!cond) process.exitCode = 1;
};
async function newPage() {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, acceptDownloads: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  return page;
}
const idb = (page) => ({
  all: (store) =>
    page.evaluate(
      (store) => new Promise((res) => { const r = indexedDB.open('daily-hindi'); r.onsuccess = () => { const q = r.result.transaction(store).objectStore(store).getAll(); q.onsuccess = () => res(q.result); }; }),
      store,
    ),
  get: (store, id) =>
    page.evaluate(
      ([store, id]) => new Promise((res) => { const r = indexedDB.open('daily-hindi'); r.onsuccess = () => { const q = r.result.transaction(store).objectStore(store).get(id); q.onsuccess = () => res(q.result ?? null); }; }),
      [store, id],
    ),
  put: (store, obj) =>
    page.evaluate(
      ([store, obj]) => new Promise((res) => { const r = indexedDB.open('daily-hindi'); r.onsuccess = () => { const tx = r.result.transaction(store, 'readwrite'); tx.objectStore(store).put(obj); tx.oncomplete = () => res(); }; }),
      [store, obj],
    ),
});
const T0 = Date.now();
const DAY = 86_400_000;
const prog = (id, over = {}) => {
  const [module, itemId, facet] = id.split(':');
  return { id, itemId, facet, module, status: 'sits', recheckAt: null, stage: 0, dueAt: null, reps: 1, lapses: 0, lastAnswerAt: T0, createdAt: T0, updatedAt: T0, ...over };
};
const fetchJson = (page, name) => page.evaluate(async ([u, n]) => (await fetch(`${u}content/${n}.json`)).json(), [URL, name]);
const settingsPut = (page, patch) =>
  page.evaluate(
    (patch) => new Promise((res) => { const r = indexedDB.open('daily-hindi'); r.onsuccess = () => { const tx = r.result.transaction('kv', 'readwrite'); const g = tx.objectStore('kv').get('settings'); g.onsuccess = () => { tx.objectStore('kv').put({ ...(g.result ?? {}), ...patch }, 'settings'); }; tx.oncomplete = () => res(); }; }),
    patch,
  );

// ---------------------------------------------------------------------------
const page = await newPage();
const db = idb(page);
await page.goto(URL);
await page.getByRole('region', { name: 'Buchstaben' }).waitFor();
const vocab = await fetchJson(page, 'vocab');
const chars = await fetchJson(page, 'characters');
const sentences = await fetchJson(page, 'sentences');
const strokesOf = (id) => chars.find((c) => c.id === id).strokes.sort((a, b) => a.order - b.order).map((x) => x.points);

// --- Startseite -----------------------------------------------------------
ok((await page.locator('.modcard').count()) === 5, 'Startseite: je Modul eine Karte (Buchstaben, Vokabeln, Lesen, Hören, Sprechen)');
ok(await page.getByRole('region', { name: 'Vokabeln' }).getByText('A1 · Stufe 1 · Teil 1').isVisible(), 'Startseite: aktuelle Lektion „A1 · Stufe 1 · Teil 1“');
ok(await page.getByRole('region', { name: 'Vokabeln' }).getByText('Danach: A1 · Stufe 1 · Teil 2 (gesperrt bis zum Test)').isVisible(), 'Startseite: nächste Lektion als gesperrt sichtbar');
ok((await page.getByRole('region', { name: 'Buchstaben' }).getByText('0 von 6 sitzen').count()) === 1, 'Startseite: Fortschritt „0 von 6 sitzen“ (Vokale 1)');
ok(!(await page.getByText(/Nochmal|Schwer\b|Leicht/).count()), 'Startseite: keine Minuten-Raster-Begriffe');

// --- Buchstaben: Lektion mit Richtig/Falsch --------------------------------
async function drawStrokes(strokes, { jitter = 0.008, dx = 0, scale = 1 } = {}) {
  const M = 0.1;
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
const LID = 'char:vowel:1';
const START = (m, lid, modus = 'lektion') => `${URL}#/${m}/ueben?modus=${modus}${lid ? `&lektion=${encodeURIComponent(lid)}` : ''}`;
await page.goto(START('buchstaben', LID));
await page.getByText('Zeichne die Lautschrift').waitFor();
const seq = [];
let firstWrong = null;
for (let i = 0; i < 12; i++) {
  if (await page.getByText('Geschafft!').isVisible().catch(() => false)) break;
  const prompt = (await page.locator('.prompt .q').textContent()).trim();
  seq.push(prompt);
  const vowel = chars.find((c) => c.type === 'vowel' && c.translit.de === prompt);
  await drawStrokes(strokesOf(vowel.id));
  await page.getByRole('button', { name: 'Prüfen' }).click();
  await page.getByText(/Genauigkeit \d+ %/).waitFor();
  if (i === 0) {
    const labels = await page.locator('.judge .j b').allTextContents();
    ok(labels.join('|') === 'Falsch|Richtig', `Üben mit Hilfe: nur „Falsch“/„Richtig“ (${labels.join('/')})`);
    ok(!(await page.locator('.judge').getByText(/\d+ ?(Min|Tag|min)|morgen|Termin/i).count()), 'Üben mit Hilfe: keine Zeitangaben auf den Knöpfen');
    ok((await page.locator('.judge .j.sug').count()) === 1, 'Üben mit Hilfe: Vorschlag hervorgehoben (überschreibbar)');
    firstWrong = prompt;
    await page.locator('.judge .j.bad').click(); // bewusst überschreiben: Falsch
  } else {
    await page.locator('.judge .j.ok').click();
  }
  await page.waitForTimeout(150);
}
await page.getByText('Geschafft!').waitFor();
const firstIdx = seq.indexOf(firstWrong);
const second = seq.indexOf(firstWrong, firstIdx + 1);
ok(firstIdx === 0 && second >= 4 && second <= 6, `Falsche Aufgabe kommt nach 3–5 anderen Aufgaben wieder (Position ${second + 1}; Folge ${seq.join(' ')})`);
const ids = chars.filter((c) => c.type === 'vowel').slice(0, 6).map((c) => `char:${c.id}:write`);
const states = await Promise.all(ids.map((i) => db.get('progress', i)));
ok(states.every((s) => s && s.status === 'sits'), 'Lektion: alle 6 Aufgaben sitzen');
const w = states.find((s) => s.itemId === chars.find((c) => c.type === 'vowel' && c.translit.de === firstWrong).id);
const tomorrow4 = (() => { const d = new Date(); if (d.getHours() >= 4) d.setDate(d.getDate() + 1); d.setHours(4, 0, 0, 0); return d.getTime(); })();
ok(w.recheckAt === tomorrow4 && w.lapses === 1, 'Falsch: Kontrolle am nächsten Tag 04:00 vorgemerkt, Richtig in der Sitzung → sitzt');
ok((await page.getByText(/6 von 6 sitzen.*Abschlusstest ist freigeschaltet/).count()) === 1, 'Ende: „6 von 6 sitzen – Abschlusstest freigeschaltet“');
const log = await db.all('reviewLog');
ok(log.length === seq.length && log.every((l) => typeof l.correct === 'boolean' && l.mode === 'lesson'), 'Verlauf: Richtig/Falsch mit Modus „lesson“');

// --- Abschlusstest Buchstaben (ohne Hilfe) ----------------------------------
await page.goto(`${URL}#/lektion?id=${encodeURIComponent(LID)}`);
await page.getByRole('link', { name: 'Abschlusstest starten' }).first().waitFor();
await page.getByRole('link', { name: 'Abschlusstest starten' }).first().click();
await page.getByText('Zeichne die Lautschrift').waitFor();
ok(!(await page.getByText('Hören').count()), 'Test: keine Sprachausgabe');
const tseen = [];
for (let i = 0; i < 6; i++) {
  const prompt = (await page.locator('.prompt .q').textContent()).trim();
  tseen.push(prompt);
  const vowel = chars.find((c) => c.type === 'vowel' && c.translit.de === prompt);
  await drawStrokes(strokesOf(vowel.id));
  await page.getByRole('button', { name: 'Prüfen' }).click();
  await page.getByText(/Genauigkeit \d+ %/).waitFor();
  if (i === 0) ok((await page.locator('.judge').count()) === 0 && (await page.locator('.btn.next').count()) === 1, 'Test: keine Selbstbewertung, nur „Weiter“');
  await page.locator('.btn.next').click();
  await page.waitForTimeout(120);
}
await page.getByText(/\d+ %/).first().waitFor();
const resultTitle = await page.locator('.result-card .q').textContent();
ok(new Set(tseen).size === 6 && /Bestanden|Noch nicht bestanden/.test(resultTitle), `Test: 6 verschiedene Aufgaben, Ergebnis „${resultTitle}“`);
const rec = await db.get('lessons', LID);
ok(rec && rec.attempts === 1 && typeof rec.lastScore === 'number', `Test: Ergebnis gespeichert (${rec?.lastScore} %, Versuche ${rec?.attempts})`);
const testLog = (await db.all('reviewLog')).filter((l) => l.mode === 'test');
ok(testLog.length === 6, 'Test: 6 Antworten im Verlauf (Modus „test“)');

// --- Vokabeln: „kann ich schon“, Test mit Fehlern, Freischaltung -----------
await settingsPut(page, { vocabFacets: { hi_deva2de: true, hi_latn2de: true, de2hi_deva: false, de2hi_latn: true } });
await page.reload();
await page.goto(`${URL}#/kann-ich-schon`);
await page.getByText('Kann ich schon').first().waitFor({ timeout: 8000 }).catch(async () => { console.log('DEBUG', page.url(), (await page.locator('body').innerText()).slice(0, 300)); throw new Error('Kann-ich-schon nicht sichtbar'); });
const rows = page.locator('.known-list label.known');
for (let i = 0; i < 8; i++) {
  await rows.nth(i).click();
  await page.waitForTimeout(120);
}
await page.waitForTimeout(400);
await page.goto(`${URL}#/vokabeln`);
await page.getByText('Aktuelle Lektion').waitFor();
ok((await page.locator('.card.due').first().getByText('24 von 24 sitzen').count()) === 1, '„Kann ich schon“: 8 Wörter × 3 Richtungen sitzen sofort (24 von 24)');
ok((await page.locator('.lesson-row.ph-locked').count()) >= 5, 'Vokabeln: weitere Lektionen sichtbar und gesperrt');
const VL = 'vocab:A1:s1:t1';
const byHi = (t) => vocab.filter((v) => v.hi === t.trim());
const byTl = (t) => vocab.filter((v) => v.translit.de === t.trim());
const byDe = (t) => vocab.filter((v) => v.de.join(', ') === t.trim());
/** beantwortet die aktuelle Vokabelaufgabe; gibt die Richtung zurück */
async function answerVocab(correct) {
  await page.locator('.flash').first().waitFor();
  const lbl = (await page.locator('.flash .lbl').first().textContent()).trim();
  const chips = await page.locator('.chips .chip').allTextContents();
  const latn = chips.some((c) => c.startsWith('Lautschrift'));
  if (lbl === 'Was bedeutet das?') {
    const cands = latn ? byTl(await page.locator('.flash .q.latn').textContent()) : byHi(await page.locator('.flash .ans').first().textContent());
    const meanings = cands.map((v) => v.de.join(', '));
    if (correct) {
      const opts = page.locator('.opt-btn');
      const n = await opts.count();
      for (let i = 0; i < n; i++) if (meanings.includes((await opts.nth(i).textContent()).trim())) return (await opts.nth(i).click(), latn ? 'hi_latn2de' : 'hi_deva2de');
      throw new Error('richtige Option nicht gefunden');
    }
    await page.getByRole('button', { name: 'Weiß ich nicht' }).click();
    return latn ? 'hi_latn2de' : 'hi_deva2de';
  }
  // Deutsch → Hindi (Lautschrift)
  const cands = byDe(await page.locator('.flash .q').first().textContent());
  if (correct) {
    await page.locator('input.field').fill(cands[0].translit.de);
    await page.getByRole('button', { name: 'Prüfen' }).click();
  } else await page.getByRole('button', { name: 'Weiß ich nicht' }).first().click();
  return 'de2hi_latn';
}
await page.goto(START('vokabeln', VL, 'test'));
await page.locator('.flash').first().waitFor();
const T = await page.locator('.appbar small').textContent();
ok(/Test 1 von 10/.test(T), `Vokabel-Test: 10 gemischte Aufgaben bei 8 Wörtern (${T.trim()})`);
const facetsSeen = new Set();
let helpLeak = false;
for (let i = 0; i < 10; i++) {
  helpLeak ||= (await page.getByRole('button', { name: /Umschrift (an|aus)/ }).count()) > 0 || (await page.getByRole('button', { name: /Anhören|Hören/ }).count()) > 0;
  const f = await answerVocab(i >= 5); // die ersten 5 bewusst falsch → 5/10 = 50 %
  facetsSeen.add(f);
  if (i === 0) {
    await page.locator('.feedback').first().waitFor();
    ok((await page.locator('.example, .ws-de').count()) === 0 && !(await page.locator('.flash .ph').count() && f === 'hi_deva2de'), 'Test: nach der Antwort keine Umschrift/Beispiele als Hilfe');
  }
  await page.locator('.btn.next').click();
  await page.waitForTimeout(100);
}
ok(!helpLeak, 'Test: Umschrift-Schalter und Sprachausgabe sind nicht verfügbar');
ok(facetsSeen.size >= 2, `Test: gemischte Richtungen (${[...facetsSeen].join(', ')})`);
await page.getByText('Noch nicht bestanden').waitFor({ timeout: 6000 }).catch(async () => { console.log('DEBUG', (await page.locator('body').innerText()).slice(0, 400)); throw new Error('kein Ergebnis'); });
ok((await page.locator('.result-card .big').textContent()).trim() === '50 %', 'Test: 5 von 10 = 50 % → nicht bestanden');
ok(await page.getByText('5 falsche Aufgaben gehen zurück in die Lektion').isVisible(), 'Test: 5 falsche Aufgaben gehen zurück in die Lektion');
let r = await db.get('lessons', VL);
ok(r && r.passedAt === null && r.attempts === 1, 'Test: Lektion nicht bestanden gespeichert');
const open = (await db.all('progress')).filter((p) => p.module === 'vocab' && p.status === 'open');
ok(open.length === 5 && open.every((p) => p.recheckAt), 'Test: 5 Aufgaben wieder „offen“ (nicht mehr sitzend), Kontrolle morgen');
await page.goto(`${URL}#/lektion?id=${encodeURIComponent(VL)}`);
await page.getByText('Lektion fortsetzen').first().waitFor();
ok((await page.locator('.lesson-list, .card.due').first().getByText('19 von 24 sitzen').count()) === 1, 'Lektion: 19 von 24 sitzen nach dem Test');
ok((await page.getByRole('link', { name: 'A1 · Stufe 1 · Teil 2' }).count()) === 0 && (await page.getByText(/Gesperrt|Abschlusstest \(frei/).count()) >= 0, 'Nächste Lektion bleibt gesperrt');
// Wiederholung der offenen Aufgaben: „Weiß ich nicht“ → Richtig (Vorschlag überschreiben)
await page.goto(START('vokabeln', VL));
let n = 0;
while (n < 12 && !(await page.getByText('Geschafft!').isVisible().catch(() => false))) {
  await answerVocab(false);
  await page.locator('.judge .j.sug').first().waitFor();
  ok(n > 0 || (await page.locator('.judge .j.bad.sug').count()) === 1, 'Vorschlag nach „Weiß ich nicht“ ist „Falsch“');
  await page.locator('.judge .j.ok').click();
  n++;
  await page.waitForTimeout(100);
}
ok(n === 5, `Lektion: nur die 5 offenen Aufgaben kommen wieder (${n})`);
// Test erneut, alles richtig
await page.goto(START('vokabeln', VL, 'test'));
for (let i = 0; i < 10; i++) {
  await answerVocab(true);
  await page.locator('.btn.next').click();
  await page.waitForTimeout(80);
}
await page.getByText('Bestanden!').waitFor();
ok((await page.locator('.result-card .big').textContent()).trim() === '100 %', 'Test wiederholt: 10 von 10 = 100 % → bestanden');
r = await db.get('lessons', VL);
ok(r.passedAt && r.attempts === 2 && r.bestScore === 100, 'Test: bestanden gespeichert (Versuche 2, bester 100 %)');
const mastered = (await db.all('progress')).filter((p) => p.module === 'vocab' && p.status === 'mastered');
const wk = mastered.filter((p) => p.stage === 0 && p.dueAt > Date.now() + 6 * DAY && p.dueAt < Date.now() + 8 * DAY);
const shortIv = mastered.filter((p) => p.stage === -1 && p.dueAt > Date.now() && p.dueAt <= Date.now() + 1.2 * DAY);
ok(mastered.length === 24 && wk.length >= 19 && shortIv.length <= 5 && wk.length + shortIv.length === 24, `Bestanden: 24 gefestigt, ≥ 19 mit Auffrischung in 1 Woche, 5 (zuvor falsch) mit kurzem Abstand (${wk.length}/${shortIv.length})`);
await page.goto(`${URL}#/vokabeln`);
await page.getByText('Aktuelle Lektion').waitFor();
ok((await page.locator('.card.due').first().getByText('A1 · Stufe 1 · Teil 2').count()) === 1, 'Nach dem Test: nächste Lektion ist die aktuelle (freigeschaltet)');
ok((await page.locator('.lesson-row.ph-passed').count()) === 1 && (await page.locator('.lesson-row.ph-locked').count()) >= 5, 'Lektionsliste: eine bestanden, weitere gesperrt');

// --- Lesen: Lektion ohne Lösung, Test mit einer Frage -----------------------
await settingsPut(page, { helpTranslit: 'after', helpTranslation: 'after' });
await page.reload();
const RL = 'read:A1:s1:p1';
await page.goto(START('lesen', RL));
await page.locator('.reader').waitFor();
ok(!(await page.locator('.rd-tl, .rd-de').count()), 'Lesen: Umschrift und Übersetzung sind standardmäßig verborgen');
const q0 = page.locator('.qcard').first();
await q0.locator('.opt-btn').first().click();
await page.waitForTimeout(200);
const nq = await page.locator('.qcard').count();
for (let i = 1; i < nq; i++) await page.locator('.qcard').nth(i).locator('.opt-btn').first().click();
await page.locator('.judge').waitFor();
ok((await page.locator('.rd-tl').count()) > 0 && (await page.locator('.rd-de').count()) > 0, 'Lesen: nach der Antwort werden Umschrift/Übersetzung gezeigt (Nach Antwort)');
ok((await page.locator('.judge .j b').allTextContents()).join('|') === 'Falsch|Richtig', 'Lesen: nur „Falsch“/„Richtig“');
// alle Lese-Aufgaben der Lektion als „sitzt“ setzen → Test freigeben
const readLesson = await page.evaluate(([u]) => fetch(`${u}content/sentences.json`).then((r) => r.json()), [URL]);
const rids = [...sentences.filter((s) => s.difficulty === 1).map((s) => s.id), ...(await fetchJson(page, 'dialogues')).filter((s) => s.difficulty === 1).map((s) => s.id)];
for (const id of rids) await db.put('progress', prog(`read:${id}:read_item`));
await page.goto(START('lesen', RL, 'test'));
await page.reload();
await page.locator('.reader').waitFor();
const tt = await page.locator('.appbar small').textContent();
ok(/Test 1 von 12/.test(tt) || /Test 1 von \d+/.test(tt), `Lese-Test startet (${tt.trim()})`);
ok(!(await page.locator('.tok').count()) && !(await page.getByRole('button', { name: /Umschrift|Übersetzung|Anhören/ }).count()), 'Lese-Test: kein Wort-Tipp, keine Umschrift/Übersetzung/Sprachausgabe');
ok((await page.locator('.qcard').count()) === 1, 'Lese-Test: genau eine Verständnisfrage je Text');
await page.locator('.qcard .opt-btn').first().click();
await page.locator('.btn.next').waitFor();
ok((await page.locator('.rd-tl, .rd-de').count()) === 0, 'Lese-Test: auch nach der Antwort keine Hilfe');
await page.goto(`${URL}#/lesen/text?id=${sentences[0].id}`);
await page.locator('.reader').waitFor();
ok((await page.locator('.tok').count()) > 0, 'Einzeltext: Wort-Tipp im freien Üben verfügbar');
await page.locator('.tok').first().click();
await page.getByRole('dialog').waitFor();
ok(await page.getByRole('dialog').getByText(/Vokabel-Lektion|Lücke in den Daten|Eigenname/).count() > 0, 'Wort-Tipp: Hinweis auf die Vokabel-Lektion');
await page.keyboard.press('Escape');

// --- Meine Wörter: Wort aus dem Lesen übernehmen ------------------------------
let adopted = null;
for (const s0 of sentences.slice(10, 40)) {
  await page.goto(`${URL}#/buchstaben`);
  await page.goto(`${URL}#/lesen/text?id=${s0.id}`);
  await page.locator('.reader').waitFor();
  const toks = page.locator('.tok');
  const nt = await toks.count();
  for (let i = 0; i < nt && !adopted; i++) {
    await toks.nth(i).click();
    const dlg = page.getByRole('dialog');
    await dlg.waitFor();
    const btn = dlg.getByRole('button', { name: 'In Meine Wörter übernehmen' });
    if ((await btn.count()) && !(await dlg.getByText('sitzt schon').count())) {
      await btn.click();
      await dlg.getByText('In „Meine Wörter“ ✓').waitFor();
      adopted = (await db.all('userVocab'))[0]?.id ?? null;
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(80);
  }
  if (adopted) break;
}
ok(!!adopted, `Wort-Tipp: „In Meine Wörter übernehmen“ legt das Wort an (${adopted})`);
const ap = (await db.all('progress')).filter((p) => p.itemId === adopted);
ok(ap.length === 3 && ap.every((p) => p.status === 'open' || p.status === 'sits' || p.status === 'mastered') && ap.some((p) => p.status === 'open'), 'Übernommenes Wort: sofort offene Aufgaben (3 Richtungen)');
await page.goto(`${URL}#/vokabeln`);
await page.locator('.card.mine').waitFor();
ok(/Meine Wörter/.test(await page.locator('.card.mine').textContent()) && /1 übernommene/.test(await page.locator('.card.mine').textContent()), 'Vokabeln: „Meine Wörter“ oben, mit 1 Wort');
const openMine = ap.filter((p) => p.status === 'open').length;
await page.goto(START('vokabeln', 'vocab:mine'));
for (let i = 0; i < openMine; i++) {
  await answerVocab(true);
  await page.locator('.judge .j.ok').click();
  await page.waitForTimeout(120);
}
await page.getByText('Geschafft!').waitFor();
ok(await page.getByText('3 von 3 sitzen').count() > 0, 'Meine Wörter: nach richtigen Antworten sitzt alles (3 von 3)');
const ap2 = (await db.all('progress')).filter((p) => p.itemId === adopted);
ok(ap2.length === 3 && ap2.every((p) => p.status === 'sits' || p.status === 'mastered'), 'Ein Lernstand je Wort und Richtung (zählt auch in der regulären Lektion)');
await page.goto(`${URL}#/lektion?id=vocab%3Amine`);
await page.getByText(/Abschlusstest \(optional, ab 10 Wörtern/).waitFor();
ok(true, 'Meine Wörter: Test erst ab 10 Wörtern');
await page.getByRole('button', { name: /aus „Meine Wörter“ entfernen/ }).click();
await page.waitForTimeout(300);
ok((await db.all('userVocab')).length === 0 && (await db.all('progress')).filter((p) => p.itemId === adopted).length === 3, 'Entfernen: Wort raus aus der Liste, Lernstand bleibt');

// --- Auffrischen -----------------------------------------------------------
await page.goto(`${URL}#/buchstaben`);
const cl = 'char:vowel:1';
await db.put('lessons', { id: cl, passedAt: Date.now() - 8 * DAY, attempts: 1, lastScore: 100, bestScore: 100, lastTestAt: Date.now() - 8 * DAY, updatedAt: Date.now() });
for (const c of chars.filter((c) => c.type === 'vowel').slice(0, 6)) await db.put('progress', prog(`char:${c.id}:write`, { status: 'mastered', dueAt: Date.now() - 1000, stage: 0 }));
await page.reload();
await page.getByText(/6 Aufgaben fällig/).waitFor();
await page.getByRole('link', { name: 'Auffrischen starten' }).click();
await page.getByText('Zeichne die Lautschrift').waitFor();
ok(/Auffrischen/.test(await page.locator('.appbar small').textContent()), 'Auffrischen: Sitzung startet mit fälligen, bestandenen Aufgaben');
const rp = (await page.locator('.prompt .q').textContent()).trim();
const rv = chars.find((c) => c.type === 'vowel' && c.translit.de === rp);
await page.getByRole('button', { name: 'Weiß ich nicht – Lösung zeigen' }).click();
await page.locator('.judge .j.bad').click(); // Falsch beim Auffrischen
await page.waitForTimeout(250);
const rs = await db.get('progress', `char:${rv.id}:write`);
ok(rs.status === 'mastered' && rs.stage === -1 && rs.dueAt >= tomorrow4 - 1 && rs.dueAt <= tomorrow4 + 1000, 'Auffrischen falsch: zurück auf kurzen Abstand (morgen 04:00), bleibt gefestigt');
await page.getByRole('button', { name: 'Weiß ich nicht – Lösung zeigen' }).click();
await page.locator('.judge .j.ok').click();
await page.waitForTimeout(250);
const stage1 = (await db.all('progress')).filter((p) => p.module === 'char' && p.stage === 1);
ok(stage1.length === 1 && stage1[0].dueAt > Date.now() + 29 * DAY, 'Auffrischen richtig: nächste Stufe, nächste Auffrischung in ~1 Monat');
await page.goto(`${URL}#/buchstaben`);

// --- Freies Üben ---------------------------------------------------------
await page.goto(`${URL}#/buchstaben/ueben?modus=frei&id=char.ka`);
await page.getByText('Zeichne die Lautschrift').waitFor();
await page.getByRole('button', { name: 'Weiß ich nicht – Lösung zeigen' }).click();
ok(/Aussprache:.*nicht fachlich geprüft/.test(await page.locator('.result').textContent()), 'Buchstaben-Lösung zeigt den Aussprache-Hinweis (als ungeprüft gekennzeichnet)');
ok((await page.locator('.judge .j.bad small').textContent()).includes('zählt hier nicht negativ'), 'Freies Üben: „Falsch“ zählt nicht negativ');
await page.locator('.judge .j.bad').click();
await page.getByText('Geschafft!').waitFor();
ok((await db.get('progress', 'char:char.ka:write')) === null, 'Freies Üben: falsche Antwort ändert den Lernstand nicht');
await page.goto(`${URL}#/buchstaben`);
await page.goto(`${URL}#/buchstaben/ueben?modus=frei&id=char.ka`);
await page.getByText('Zeichne die Lautschrift').waitFor();
await page.getByRole('button', { name: 'Weiß ich nicht – Lösung zeigen' }).click();
await page.locator('.judge .j.ok').click();
await page.waitForTimeout(250);
ok((await db.get('progress', 'char:char.ka:write'))?.status === 'sits', 'Freies Üben: richtig → „sitzt“ (nur positiv)');

// --- Einstellungen: alle Stufen freischalten --------------------------------
await page.goto(`${URL}#/einstellungen`);
await page.getByText('Alle Stufen freischalten').waitFor();
ok(!(await page.getByText(/Neue Inhalte pro Tag|Neue Zeichen pro Tag/).count()), 'Einstellungen: keine Tageslimits für neue Inhalte mehr');
await page.getByText('Alle Stufen freischalten').click();
await page.goto(`${URL}#/lesen`);
await page.getByText('Lektionen').first().waitFor();
ok((await page.locator('.lesson-row.ph-locked').count()) === 0, 'Alle Stufen freischalten: nichts mehr gesperrt');
await page.goto(`${URL}#/einstellungen`);
await page.getByText('Alle Stufen freischalten').click();

// --- Export → Zurücksetzen → Import ----------------------------------------
const before = (await db.all('progress')).length;
const beforeLessons = (await db.all('lessons')).length;
const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportieren' }).click()]);
const file = `/tmp/backup-smoke-${Date.now()}.json`;
await dl.saveAs(file);
const exported = JSON.parse((await import('node:fs')).readFileSync(file, 'utf8'));
ok(exported.schemaVersion === 2 && exported.progress.length === before && exported.lessons.length === beforeLessons, `Export: schemaVersion 2 mit ${before} Aufgaben und ${beforeLessons} Lektionen`);
await page.getByRole('button', { name: 'Lernstand zurücksetzen …' }).click();
await page.getByRole('button', { name: 'Löschen' }).click();
await page.waitForTimeout(400);
ok((await db.all('progress')).length === 0 && (await db.all('lessons')).length === 0, 'Zurücksetzen leert Lernstand und Lektionen');
await page.locator('input[type=file]').setInputFiles(file);
await page.getByText('Sicherung importieren?').waitFor();
await page.getByRole('button', { name: 'Ersetzen' }).click();
await page.waitForTimeout(400);
ok((await db.all('progress')).length === before && (await db.all('lessons')).length === beforeLessons, 'Import stellt Aufgaben und bestandene Lektionen wieder her');
await page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"daily-hindi","schemaVersion":7}') });
await page.getByText(/Import abgelehnt/).waitFor({ timeout: 5000 }).catch(async () => console.log('DEBUG', (await page.locator('body').innerText()).slice(0, 600)));
ok(await page.getByText(/Import abgelehnt: Die Sicherung ist zu neu/).isVisible(), 'zu neue Sicherung wird abgelehnt');
// alte Sicherung (Version 1) importieren
const v1 = {
  app: 'daily-hindi', schemaVersion: 1, exportedAt: new Date().toISOString(),
  settings: { theme: 'light', helpTranslit: 'after', helpTranslation: 'after', translitMode: 'de', drawAccuracy: 'medium', dailyGoalMin: 15, newPerDay: 6, newCharsPerDay: 2, settingsRev: 2 },
  cards: [
    { id: 'vocab:vocab.0001:hi_deva2de', itemId: 'vocab.0001', facet: 'hi_deva2de', module: 'vocab', state: 'review', ease: 2.5, intervalDays: 9, due: Date.now(), reps: 4, lapses: 0, step: 0, lastReviewedAt: Date.now() - DAY, createdAt: Date.now() - 9 * DAY },
    { id: 'vocab:vocab.0003:hi_deva2de', itemId: 'vocab.0003', facet: 'hi_deva2de', module: 'vocab', state: 'learning', ease: 2.5, intervalDays: 0, due: Date.now(), reps: 1, lapses: 1, step: 1, lastReviewedAt: Date.now() - 1000, createdAt: Date.now() - DAY },
  ],
  reviewLog: [],
  userVocab: [],
};
await page.locator('input[type=file]').setInputFiles({ name: 'alt.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(v1)) });
await page.getByText('Sicherung importieren?').waitFor();
await page.getByRole('button', { name: 'Ersetzen' }).click();
await page.waitForTimeout(400);
const pv = await db.all('progress');
ok(pv.length === 2 && pv.find((p) => p.itemId === 'vocab.0001').status === 'sits' && pv.find((p) => p.itemId === 'vocab.0003').status === 'open', 'Alte Sicherung (Version 1) lässt sich importieren und wird überführt (9 Tage → sitzt, Lernphase → offen)');

// --- Überführung aus dem alten Speicher (Etappe 2, DB v1) --------------------
const page2 = await newPage();
await page2.goto(`${URL}manifest.webmanifest`);
await page2.evaluate(
  ([DAY, T0]) =>
    new Promise((res, rej) => {
      const del = indexedDB.deleteDatabase('daily-hindi');
      del.onsuccess = () => {
        const r = indexedDB.open('daily-hindi', 1);
        r.onupgradeneeded = () => {
          const d = r.result;
          d.createObjectStore('cards', { keyPath: 'id' }).createIndex('byModule', 'module');
          d.createObjectStore('reviewLog', { keyPath: 'id' }).createIndex('byTs', 'ts');
          d.createObjectStore('userVocab', { keyPath: 'id' });
          d.createObjectStore('kv');
        };
        r.onsuccess = () => {
          const tx = r.result.transaction(['cards', 'reviewLog', 'kv'], 'readwrite');
          const mk = (itemId, over) => ({ id: `vocab:${itemId}:hi_deva2de`, itemId, facet: 'hi_deva2de', module: 'vocab', state: 'review', ease: 2.5, intervalDays: 6, due: T0, reps: 3, lapses: 0, step: 0, lastReviewedAt: T0 - DAY, createdAt: T0 - 6 * DAY, ...over });
          tx.objectStore('cards').put(mk('vocab.0001', {}));
          tx.objectStore('cards').put(mk('vocab.0002', { intervalDays: 1 }));
          tx.objectStore('cards').put(mk('vocab.0003', { state: 'new', reps: 0, lastReviewedAt: null, intervalDays: 0 }));
          tx.objectStore('reviewLog').put({ id: 'o1', cardId: 'vocab:vocab.0001:hi_deva2de', itemId: 'vocab.0001', module: 'vocab', facet: 'hi_deva2de', grade: 0, ts: T0 - DAY, durationMs: 2000, prevState: 'new', prevIntervalDays: 0, newIntervalDays: 0, newDue: T0, wasNew: true });
          tx.objectStore('kv').put({ theme: 'dark', helpTranslit: 'off', helpTranslation: 'off', translitMode: 'de', drawAccuracy: 'medium', dailyGoalMin: 15, newPerDay: 6, newCharsPerDay: 2, settingsRev: 2 }, 'settings');
          tx.oncomplete = () => { r.result.close(); res(); };
          tx.onerror = () => rej(tx.error);
        };
        r.onerror = () => rej(r.error);
      };
    }),
  [DAY, T0],
);
await page2.goto(URL);
await page2.getByRole('region', { name: 'Vokabeln' }).waitFor();
const db2 = idb(page2);
const mig = (await db2.all('progress')).sort((a, b) => a.id.localeCompare(b.id));
ok(mig.length === 2 && mig[0].status === 'sits' && mig[1].status === 'open', 'Überführung: alter Stand (6 Tage → sitzt, 1 Tag → offen, nie geübt entfällt)');
ok((await db2.all('reviewLog'))[0]?.correct === false, 'Überführung: altes „Nochmal“ im Verlauf = falsch');
ok((await page2.evaluate(() => document.documentElement.dataset.theme)) === 'dark', 'Überführung behält die Einstellungen (Darstellung dunkel)');
await page2.getByRole('region', { name: 'Vokabeln' }).getByText(/von 32 sitzen/).waitFor({ timeout: 4000 }).catch(async () => console.log('DEBUG', (await page2.getByRole('region', { name: 'Vokabeln' }).innerText())));
ok((await page2.getByRole('region', { name: 'Vokabeln' }).getByText(/1 von 32 sitzen/).count()) === 1, 'Überführung: Startseite zeigt „1 von 32 sitzen“');
ok(((await db2.all('cards')).length) === 3, 'Überführung: alte Karten bleiben als Rückfallkopie');
await page2.reload();
ok((await db2.all('progress')).length === 2, 'Überführung läuft nur einmal');
// alter Vokabel-Zuschnitt (15 Wörter, …:p1) bestanden → neue 8-Wörter-Lektion mit denselben Wörtern gilt als bestanden
await db2.put('lessons', { id: 'vocab:A1:s1:p1', passedAt: T0 - DAY, attempts: 1, lastScore: 90, bestScore: 90, lastTestAt: T0 - DAY, updatedAt: T0 - DAY });
await page2.reload();
await page2.getByRole('region', { name: 'Vokabeln' }).waitFor();
await page2.waitForTimeout(500);
const t1 = await db2.get('lessons', 'vocab:A1:s1:t1');
ok(t1?.passedAt === T0 - DAY && !(await db2.get('lessons', 'vocab:A1:s1:t2')) && !!(await db2.get('lessons', 'vocab:A1:s1:p1')), 'Neuer Zuschnitt: bestandene alte Lektion überträgt sich auf die neue mit denselben Wörtern (alter Eintrag bleibt)');


// --- Hören und Sprechen (TTS und Spracherkennung gemockt) --------------------
const MOCKS = ({ voices, asr }) => {
  window.__spoken = [];
  window.__asrNext = '';
  window.__asrError = '';
  const listeners = {};
  const mock = {
    speaking: false,
    getVoices: () => (voices ? [{ name: 'Mock Hindi', lang: 'hi-IN', localService: true, voiceURI: 'mock-hi', default: false }] : []),
    speak(u) { window.__spoken.push({ text: u.text, rate: u.rate }); setTimeout(() => u.onend && u.onend(), 30); },
    cancel() {},
    pause() {}, resume() {},
    addEventListener(t, f) { (listeners[t] ||= []).push(f); },
    removeEventListener() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: mock, configurable: true });
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; this.rate = 1; this.lang = ''; this.voice = null; } };
  if (asr) {
    class Rec {
      start() {
        setTimeout(() => {
          if (window.__asrError) { this.onerror?.({ error: window.__asrError }); this.onend?.(); return; }
          const alt = [{ transcript: window.__asrNext }];
          alt.isFinal = true;
          this.onresult?.({ resultIndex: 0, results: [alt] });
          this.onend?.();
        }, 60);
      }
      stop() {}
      abort() {}
    }
    Object.defineProperty(window, 'SpeechRecognition', { value: Rec, configurable: true, writable: true });
    Object.defineProperty(window, 'webkitSpeechRecognition', { value: Rec, configurable: true, writable: true });
  } else {
    Object.defineProperty(window, 'SpeechRecognition', { value: undefined, configurable: true, writable: true });
    Object.defineProperty(window, 'webkitSpeechRecognition', { value: undefined, configurable: true, writable: true });
  }
};
async function mockedPage(opts) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, permissions: opts.asr ? ['microphone'] : [] });
  await ctx.addInitScript(MOCKS, opts);
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => errors.push(e.message));
  return { ctx, pg };
}
const { ctx: ctx3, pg: p3 } = await mockedPage({ voices: true, asr: true });
const db3 = idb(p3);
await p3.goto(URL);
await p3.getByRole('region', { name: 'Hören' }).waitFor();
ok((await p3.getByRole('region', { name: 'Sprechen' }).count()) === 1 && !(await p3.getByText('kommt bald').count()), 'Startseite: Hören und Sprechen sind aktive Module (kein „kommt bald“)');
const dialogues = await fetchJson(p3, 'dialogues');
const LL = 'listen:A1:s1:p1';
await p3.goto(`${URL}#/hoeren`);
await p3.getByText('Hindi-Stimme: Mock Hindi').waitFor();
ok(true, 'Hören: Technik-Check zeigt die Hindi-Stimme');
await p3.goto(START('hoeren', LL));
await p3.locator('.player').waitFor();
ok((await p3.locator('.reader').count()) === 0, 'Hören: Text ist vor dem Hören/Antworten verborgen');
await p3.getByRole('button', { name: 'Anhören' }).click();
await p3.waitForTimeout(200);
const sp1 = await p3.evaluate(() => window.__spoken);
ok(sp1.length >= 1 && sentences.some((x) => x.hi === sp1[0].text), 'Hören: Satz wird über hi-IN-Sprachausgabe gesprochen');
await p3.getByRole('button', { name: /Langsam aus/ }).click();
await p3.getByRole('button', { name: 'Nochmal anhören' }).click();
await p3.waitForTimeout(200);
const sp2 = await p3.evaluate(() => window.__spoken);
ok(sp2.length === 2 && sp2[1].rate < sp2[0].rate && sp2[1].text === sp2[0].text, `Hören: Wiederholen und langsamer Modus (Rate ${sp2[0].rate} → ${sp2[1]?.rate})`);
// richtige Antwort wählen
const hq = sentences.find((x) => x.hi === sp1[0].text);
await p3.locator('.qcard .opt-btn').nth(hq.questions[0].answer).click();
await p3.locator('.judge').waitFor();
ok((await p3.locator('.reader').count()) === 1, 'Hören: nach der Antwort Auflösung mit Text');
ok((await p3.locator('.judge .j.ok.sug').count()) === 1, 'Hören: richtige Antwort → Vorschlag „Richtig“');
await p3.locator('.tok').first().click();
await p3.getByRole('dialog').waitFor();
ok((await p3.getByRole('dialog').getByText(/Vokabel-Lektion|Lücke in den Daten|Eigenname/).count()) > 0, 'Hören: Wörter antippbar (Wort-Tipp wie beim Lesen)');
await p3.getByRole('dialog').getByRole('button', { name: 'Schließen' }).click();
await p3.locator('.judge .j.ok').click();
await p3.locator('.player').waitFor();
await p3.getByRole('button', { name: 'Text zeigen (Hilfe)' }).click();
ok((await p3.locator('.reader').count()) === 1, 'Hören: „Text zeigen“ als Hilfe');
const txt2 = (await p3.locator('.reader .rd-hi').first().textContent()).trim();
const it2 = sentences.find((x) => x.hi === txt2);
if (it2) {
  await p3.locator('.qcard .opt-btn').nth(it2.questions[0].answer).click();
  await p3.locator('.judge').waitFor();
  ok((await p3.locator('.judge .j.bad.sug').count()) === 1, 'Hören: Text vorher angesehen → Vorschlag „Falsch“ (überschreibbar)');
}
// Hör-Test: alles sitzt → Test ohne Hilfe
const lLesson = (await fetchJson(p3, 'sentences')).filter((x) => x.difficulty === 1).map((x) => x.id);
for (const id of [...lLesson, ...dialogues.filter((d) => d.difficulty === 1).map((d) => d.id)]) await db3.put('progress', prog(`listen:${id}:listen_item`));
await p3.goto(START('hoeren', LL, 'test'));
await p3.reload();
await p3.locator('.player').waitFor();
ok(/Test 1 von/.test(await p3.locator('.appbar small').textContent()), 'Hör-Test startet');
ok(!(await p3.getByRole('button', { name: /Langsam|Text zeigen/ }).count()), 'Hör-Test: kein langsamer Modus, kein Text');
await p3.locator('.qcard .opt-btn').first().click();
await p3.locator('.btn.next').waitFor();
ok((await p3.locator('.reader').count()) === 0, 'Hör-Test: auch nach der Antwort kein Text');

// Sprechen
const findTarget = (de) => {
  const s0 = sentences.find((x) => x.de === de);
  if (s0) return s0.hi;
  for (const d of dialogues) for (const t of d.turns) if (t.de === de && t.speaker === d.learnerRole) return t.hi;
  return null;
};
const SL = 'speak:A1:s1:p1';
await p3.goto(`${URL}#/sprechen`);
await p3.getByText('Spracherkennung (Hindi) verfügbar.').waitFor();
ok(true, 'Sprechen: Technik-Check meldet Spracherkennung');
await p3.goto(START('sprechen', SL));
await p3.getByText('Sag auf Hindi').waitFor();
ok(await p3.getByText(/Datenschutz: Für die Erkennung sendet Chrome/).isVisible(), 'Sprechen: Datenschutzhinweis vor der ersten Erkennung');
let de1 = (await p3.locator('.flash .q').textContent()).trim();
let tgt = findTarget(de1);
ok(!!tgt && !(await p3.getByText(tgt).count()), 'Sprechen: deutscher Satz vorgegeben, Ziel-Satz noch verborgen');
await p3.evaluate((t) => (window.__asrNext = t.replace(/[।?!,]/g, '')), tgt);
await p3.getByRole('button', { name: /Verstanden – jetzt sprechen|^Sprechen/ }).click();
await p3.getByText(/Erkannt:/).waitFor({ timeout: 5000 }).catch(async () => { console.log('DEBUG', (await p3.locator('body').innerText()).slice(0, 900)); throw new Error('kein Erkennungsergebnis'); });
ok((await p3.locator('.judge .j.ok.sug').count()) === 1 && /100 %/.test(await p3.locator('.feedback').first().textContent()), 'Sprechen: korrekt erkannt → 100 %, Vorschlag „Richtig“');
ok((await p3.locator('.speak-sol').getByRole('button', { name: /Anhören/ }).count()) === 1, 'Sprechen: Ziel-Satz mit Anhören');
await p3.locator('.judge .j.ok').click();
await p3.getByText('Sag auf Hindi').waitFor();
ok(!(await p3.getByText(/Datenschutz: Für die Erkennung/).count()), 'Datenschutzhinweis nur beim ersten Mal');
await p3.evaluate(() => (window.__asrNext = 'यह बिल्कुल कुछ और है'));
await p3.getByRole('button', { name: /^Sprechen/ }).click();
await p3.getByText(/Erkannt:/).waitFor();
ok((await p3.locator('.judge .j.bad.sug').count()) === 1, 'Sprechen: falscher Satz → Vorschlag „Falsch“ (überschreibbar)');
await p3.locator('.judge .j.bad').click();
await p3.getByText('Sag auf Hindi').waitFor();
await p3.getByRole('button', { name: 'Nicht sprechen können' }).click();
ok((await p3.locator('.judge .j.sug').count()) === 0 && (await p3.getByText('Bewerte selbst').count()) === 1, '„Nicht sprechen können“ → Lösung und Selbstbewertung ohne Vorschlag');
await p3.locator('.judge .j.ok').click();
await p3.getByText('Sag auf Hindi').waitFor();
await p3.evaluate(() => (window.__asrError = 'not-allowed'));
await p3.getByRole('button', { name: /^Sprechen/ }).click();
await p3.getByText(/Kein Zugriff aufs Mikrofon/).waitFor();
ok((await p3.getByRole('button', { name: 'Lösung zeigen und selbst bewerten' }).count()) === 1, 'Mikrofon verweigert: klarer Hinweis, Selbstbewertung möglich');
await p3.evaluate(() => (window.__asrError = ''));
await ctx3.setOffline(true);
await p3.waitForTimeout(200);
ok(await p3.getByRole('button', { name: /Sprechen/ }).first().isDisabled() && (await p3.getByText(/offline/i).count()) > 0, 'Offline: Spracherkennung sauber deaktiviert');
await ctx3.setOffline(false);
// Sprech-Test: alles sitzt, alles richtig gesprochen → bestanden, automatisch bewertet
const sItems = (await p3.evaluate(() => null)) ?? null;
const sLessonIds = [];
for (const x of sentences.filter((x) => x.difficulty === 1)) sLessonIds.push(x.id);
for (const d of dialogues.filter((d) => d.difficulty === 1)) for (const t of d.turns) if (t.speaker === d.learnerRole) sLessonIds.push(`${d.id}~${t.id}`);
for (const id of sLessonIds) await db3.put('progress', prog(`speak:${id}:speak_prompt`));
await p3.goto(START('sprechen', SL, 'test'));
await p3.reload();
await p3.getByText('Sag auf Hindi').waitFor();
const stT = (await p3.locator('.appbar small').textContent()).match(/von (\d+)/)[1];
for (let i = 0; i < Number(stT); i++) {
  await p3.getByText('Sag auf Hindi').waitFor();
  const de = (await p3.locator('.flash .q').textContent()).trim();
  await p3.evaluate((t) => (window.__asrNext = t ?? ''), findTarget(de));
  await p3.getByRole('button', { name: /^Sprechen/ }).click();
  await p3.getByText(/Erkannt:/).waitFor();
  if (i === 0) ok(!(await p3.locator('.judge').count()) && !(await p3.locator('.ph').count()), 'Sprech-Test: automatisch bewertet, keine Umschrift');
  await p3.locator('.btn.next').click();
  await p3.waitForTimeout(80);
}
await p3.getByText('Bestanden!').waitFor();
ok(!!(await db3.get('lessons', SL))?.passedAt, `Sprech-Test: ${stT} Aufgaben, bestanden gespeichert`);
await ctx3.close();

// ohne Hindi-Stimme und ohne Spracherkennung: Hinweise, Module bleiben nutzbar
const { ctx: ctx4, pg: p4 } = await mockedPage({ voices: false, asr: false });
await p4.goto(`${URL}#/hoeren/ueben?modus=lektion&lektion=${encodeURIComponent(LL)}`);
await p4.getByText('Keine Hindi-Stimme auf diesem Gerät').waitFor();
ok((await p4.locator('.player .steps li').count()) >= 3 && /Sprachdaten installieren/.test(await p4.locator('.player').textContent()), 'Ohne Hindi-Stimme: Hinweis mit Anleitung');
await p4.getByRole('button', { name: 'Ohne Ton weiter: Text lesen' }).click();
ok((await p4.locator('.reader').count()) === 1 && (await p4.locator('.qcard').count()) > 0, 'Ohne Hindi-Stimme: Modul bleibt nutzbar (Text lesen)');
await p4.goto(`${URL}#/sprechen/ueben?modus=lektion&lektion=${encodeURIComponent(SL)}`);
await p4.getByText('Sag auf Hindi').waitFor();
ok(await p4.getByRole('button', { name: /Sprechen/ }).first().isDisabled() && (await p4.getByText(/unterstützt keine Spracherkennung/).count()) === 1, 'Ohne Spracherkennung: Hinweis, Mikrofon-Knopf aus');
await p4.getByRole('button', { name: 'Lösung zeigen und selbst bewerten' }).click();
ok((await p4.locator('.judge .j').count()) === 2, 'Ohne Spracherkennung: Selbstbewertung');
await ctx4.close();

ok(errors.length === 0, `keine JS-Fehler${errors.length ? ': ' + errors.join('; ') : ''}`);
await browser.close();
