import { describe, expect, it } from 'vitest';
import {
  CURRENT_SETTINGS_REV,
  DEFAULT_SETTINGS,
  migrateSettings,
  settingsSchema,
} from '../src/lib/settings';

describe('Hilfe-Standard und Settings-Migration', () => {
  it('neuer Default für Umschrift und Übersetzung ist „Nach Antwort“', () => {
    expect(DEFAULT_SETTINGS.helpTranslit).toBe('after');
    expect(DEFAULT_SETTINGS.helpTranslation).toBe('after');
    expect(DEFAULT_SETTINGS.settingsRev).toBe(CURRENT_SETTINGS_REV);
    expect(settingsSchema.parse({}).helpTranslit).toBe('after');
  });

  it('leerer Speicher: neue Defaults, nichts zu schreiben', () => {
    const r = migrateSettings(undefined);
    expect(r.changed).toBe(false);
    expect(r.settings.helpTranslit).toBe('after');
    expect(r.settings.helpTranslation).toBe('after');
  });

  it('einmalig: gespeichertes „An“ (Etappe-1-Standard) wird zu „Nach Antwort“', () => {
    const raw = {
      theme: 'dark',
      helpTranslit: 'on',
      helpTranslation: 'on',
      translitMode: 'de',
      drawAccuracy: 'medium',
      dailyGoalMin: 15,
      newPerDay: 6,
    };
    const r = migrateSettings(raw);
    expect(r.changed).toBe(true);
    expect(r.settings.helpTranslit).toBe('after');
    expect(r.settings.helpTranslation).toBe('after');
    expect(r.settings.theme).toBe('dark');
    expect(r.settings.settingsRev).toBe(CURRENT_SETTINGS_REV);
    const again = migrateSettings(r.settings);
    expect(again.changed).toBe(false);
    expect(again.settings.helpTranslit).toBe('after');
  });

  it('bewusstes „Aus“ bleibt bei der Migration erhalten', () => {
    const r = migrateSettings({ helpTranslit: 'off', helpTranslation: 'off' });
    expect(r.changed).toBe(true); // nur settingsRev
    expect(r.settings.helpTranslit).toBe('off');
    expect(r.settings.helpTranslation).toBe('off');
  });

  it('nach der Migration bleibt ein späteres „An“ erhalten', () => {
    const r = migrateSettings({
      helpTranslit: 'on',
      helpTranslation: 'on',
      settingsRev: CURRENT_SETTINGS_REV,
    });
    expect(r.changed).toBe(false);
    expect(r.settings.helpTranslit).toBe('on');
    expect(r.settings.helpTranslation).toBe('on');
  });
});

describe('Settings-Migration auf Lektionsmodell (Rev 3)', () => {
  it('Standard: Stufen gesperrt, unlockAll aus', () => {
    expect(DEFAULT_SETTINGS.unlockAll).toBe(false);
    expect(CURRENT_SETTINGS_REV).toBe(3);
  });
  it('Rev 2 → 3: bewusst gewähltes „An“ bleibt (Hilfe-Migration läuft nur einmal, bei Rev < 2)', () => {
    const r = migrateSettings({ helpTranslit: 'on', helpTranslation: 'on', settingsRev: 2, newPerDay: 6, newCharsPerDay: 2 });
    expect(r.changed).toBe(true);
    expect(r.settings.helpTranslit).toBe('on');
    expect(r.settings.helpTranslation).toBe('on');
    expect(r.settings.unlockAll).toBe(false);
    expect(r.settings.settingsRev).toBe(3);
    expect('newPerDay' in r.settings).toBe(false);
  });
});
