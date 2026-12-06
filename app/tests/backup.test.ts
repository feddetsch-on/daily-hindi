import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { backupFileName, createBackup, mergeState, parseBackup, replaceState, summarize, type LearningState } from '../src/db/backup';
import * as store from '../src/db/db';
import { DEFAULT_SETTINGS } from '../src/lib/settings';
import { knownCard, newCard, review } from '../src/srs/srs';

const T0 = new Date(2026, 11, 5, 10).getTime();

function sampleState(): LearningState {
  const a = review(newCard('vocab.0001', 'hi_deva2de', 'vocab', T0), 3, T0);
  const k = knownCard('vocab.0002', 'de2hi_latn', 'vocab', T0);
  return {
    settings: { ...DEFAULT_SETTINGS, theme: 'dark', dailyGoalMin: 20 },
    cards: [a, k],
    reviewLog: [
      { id: 'l1', cardId: a.id, itemId: a.itemId, module: 'vocab', facet: a.facet, grade: 3, ts: T0, durationMs: 2000, prevState: 'new', prevIntervalDays: 0, newIntervalDays: 3, newDue: a.due, wasNew: true },
    ],
    userVocab: [],
  };
}

describe('Export/Import (reine Funktionen)', () => {
  it('Dateiname daily-hindi-backup-YYYY-MM-DD.json', () => {
    expect(backupFileName(new Date(2026, 11, 5))).toBe('daily-hindi-backup-2026-12-05.json');
  });
  it('Round-Trip über JSON', () => {
    const b = createBackup(sampleState(), new Date(T0), '2026-12-05.2');
    const r = parseBackup(JSON.stringify(b));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(replaceState(r.backup)).toEqual(sampleState());
      expect(summarize(r.backup)).toMatchObject({ cards: 2, reviewed: 1, known: 1, reviews: 1 });
    }
  });
  it('importiert alte Sicherungen und setzt Hilfe „An“ einmalig auf „Nach Antwort“', () => {
    const b = createBackup(sampleState(), new Date(T0));
    const raw = JSON.parse(JSON.stringify(b));
    delete raw.settings.settingsRev;
    raw.settings.helpTranslit = 'on';
    raw.settings.helpTranslation = 'on';
    const r = parseBackup(JSON.stringify(raw));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.backup.settings.helpTranslit).toBe('after');
      expect(r.backup.settings.helpTranslation).toBe('after');
      expect(r.backup.settings.settingsRev).toBe(2);
      expect(r.backup.settings.theme).toBe('dark');
    }
  });
  it('lehnt ungültige Dateien ab', () => {
    expect(parseBackup('kein json').ok).toBe(false);
    expect(parseBackup('{"foo":1}').ok).toBe(false);
    const b = createBackup(sampleState(), new Date(T0));
    expect(parseBackup(JSON.stringify({ ...b, schemaVersion: 2 }))).toMatchObject({ ok: false, error: expect.stringMatching(/zu neu/) });
    const broken = JSON.parse(JSON.stringify(b));
    broken.cards[0].state = 'kaputt';
    expect(parseBackup(JSON.stringify(broken)).ok).toBe(false);
  });
  it('Zusammenführen: neuerer lastReviewedAt gewinnt, Log wird vereinigt, Einstellungen bleiben', () => {
    const cur = sampleState();
    const newer = { ...cur.cards[0], intervalDays: 9, lastReviewedAt: T0 + 1000 };
    const older = { ...cur.cards[0], intervalDays: 1, lastReviewedAt: T0 - 1000 };
    const extra = newCard('vocab.0003', 'hi_deva2de', 'vocab', T0);
    const mk = (cards: typeof cur.cards) =>
      createBackup({ ...cur, settings: DEFAULT_SETTINGS, cards, reviewLog: [...cur.reviewLog, { ...cur.reviewLog[0], id: 'l2' }] }, new Date());
    const m1 = mergeState(cur, mk([newer, extra]));
    expect(m1.cards.find((c) => c.id === newer.id)?.intervalDays).toBe(9);
    expect(m1.cards).toHaveLength(3);
    expect(m1.reviewLog.map((l) => l.id)).toEqual(['l1', 'l2']);
    expect(m1.settings.theme).toBe('dark');
    const m2 = mergeState(cur, mk([older]));
    expect(m2.cards.find((c) => c.id === older.id)?.intervalDays).toBe(cur.cards[0].intervalDays);
  });
});

describe('IndexedDB: Export → Reset → Import', () => {
  beforeEach(async () => {
    await store.resetAll();
  });
  it('Round-Trip mit echtem Speicher (fake-indexeddb)', async () => {
    const s = sampleState();
    await store.writeState(s);
    const exported = createBackup(await store.exportState(), new Date());
    await store.resetAll();
    expect(await store.allCards()).toHaveLength(0);
    expect((await store.loadSettings()).theme).toBe('system');
    const r = parseBackup(JSON.stringify(exported));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    await store.writeState(replaceState(r.backup));
    const after = await store.exportState();
    expect(after.cards.sort((a, b) => a.id.localeCompare(b.id))).toEqual(s.cards.sort((a, b) => a.id.localeCompare(b.id)));
    expect(after.settings).toEqual(s.settings);
    expect(after.reviewLog).toEqual(s.reviewLog);
  });
  it('ungültiger Import ändert nichts', async () => {
    await store.writeState(sampleState());
    const r = parseBackup('{"app":"daily-hindi","schemaVersion":1}');
    expect(r.ok).toBe(false);
    expect(await store.allCards()).toHaveLength(2);
  });
});
