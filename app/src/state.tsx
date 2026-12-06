import { createContext, type ComponentChildren } from 'preact';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { loadContent } from './content/load';
import type { ContentPackage, Vocab } from './content/schema';
import * as store from './db/db';
import { buildLessons, moduleStatuses, type Lesson, type LessonStatus } from './lesson/lessons';
import { dayIndex, dayStartTs } from './lesson/time';
import type { LessonRecord, ModuleId, Progress, ReviewLogEntry } from './lesson/types';
import { DEFAULT_SETTINGS, type Settings } from './lib/settings';

export interface AppState {
  content: ContentPackage | null;
  contentError: string | null;
  vocabById: Map<string, Vocab>;
  settings: Settings;
  /** Lernstand je Aufgabe (nur begonnene; neue gibt es hier nicht) */
  progress: Map<string, Progress>;
  /** Teststand je Lektion */
  records: Map<string, LessonRecord>;
  /** Lektionen je Modul (aus Inhalten und Einstellungen abgeleitet) */
  lessons: Record<ModuleId, Lesson[]>;
  /** Stand der Lektionen je Modul inkl. Freischaltung */
  statuses: Record<ModuleId, LessonStatus[]>;
  /** Lektion, in der ein Vokabelwort vorkommt */
  vocabLessonOf: (vocabId: string) => Lesson | undefined;
  /** Review-Log der letzten 2 Tage (für Tageszahlen) */
  recentLog: ReviewLogEntry[];
  ready: boolean;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  saveAnswer: (p: Progress | null, entry: ReviewLogEntry) => Promise<void>;
  saveTest: (progress: Progress[], record: LessonRecord, entries: ReviewLogEntry[]) => Promise<void>;
  putProgress: (list: Progress[]) => Promise<void>;
  deleteProgress: (ids: string[]) => Promise<void>;
  reload: () => Promise<void>;
}

const Ctx = createContext<AppState | null>(null);

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('AppProvider fehlt');
  return v;
}

export function applyTheme(theme: Settings['theme']): void {
  const root = document.documentElement;
  if (theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
  const dark =
    theme === 'dark' || (theme === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#1A1D26' : '#F6F7F9');
}

export function AppProvider({ children }: { children: ComponentChildren }) {
  const [content, setContent] = useState<ContentPackage | null>(null);
  const [contentError, setContentError] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [progress, setProgress] = useState<Map<string, Progress>>(new Map());
  const [records, setRecords] = useState<Map<string, LessonRecord>>(new Map());
  const [recentLog, setRecentLog] = useState<ReviewLogEntry[]>([]);
  const [ready, setReady] = useState(false);
  const [tick, setTick] = useState(0);
  const settingsRef = useRef<Settings>(DEFAULT_SETTINGS);

  const reload = useCallback(async () => {
    await store.migrateLegacyIfNeeded();
    const [s, c, l, log] = await Promise.all([
      store.loadSettings(),
      store.allProgress(),
      store.allLessons(),
      store.reviewLogSince(dayStartTs(dayIndex(Date.now()) - 1)),
    ]);
    settingsRef.current = s;
    setSettings(s);
    applyTheme(s.theme);
    setProgress(new Map(c.map((x) => [x.id, x])));
    setRecords(new Map(l.map((x) => [x.id, x])));
    setRecentLog(log);
  }, []);

  useEffect(() => {
    loadContent()
      .then(setContent)
      .catch((e: Error) => setContentError(e.message));
    reload()
      .catch((e) => console.error(e))
      .finally(() => setReady(true));
    // Persistenten Speicher anfragen (Chrome entscheidet ohne Dialog)
    navigator.storage?.persist?.().catch(() => undefined);
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onChange = () => store.loadSettings().then((s) => applyTheme(s.theme));
    mq?.addEventListener?.('change', onChange);
    // Nach längerer Pause (Tageswechsel 04:00) Fälligkeiten neu berechnen
    const onVis = () => document.visibilityState === 'visible' && setTick((n) => n + 1);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      mq?.removeEventListener?.('change', onChange);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [reload]);

  const updateSettings = useCallback(async (patch: Partial<Settings>) => {
    const next: Settings = { ...settingsRef.current, ...patch };
    settingsRef.current = next;
    setSettings(next);
    if (patch.theme) applyTheme(patch.theme);
    await store.saveSettings(next);
  }, []);

  const bumpExportCounter = useCallback(async (n: number) => {
    const c = await store.getMeta('reviewsSinceExport', 0);
    await store.setMeta('reviewsSinceExport', c + n);
  }, []);

  const saveAnswer = useCallback(async (p: Progress | null, entry: ReviewLogEntry) => {
    await store.recordAnswer(p, entry);
    if (p) setProgress((prev) => new Map(prev).set(p.id, p));
    setRecentLog((prev) => [...prev, entry]);
    await bumpExportCounter(1);
  }, [bumpExportCounter]);

  const saveTest = useCallback(async (list: Progress[], record: LessonRecord, entries: ReviewLogEntry[]) => {
    await store.recordTest(list, record, entries);
    setProgress((prev) => {
      const m = new Map(prev);
      for (const p of list) m.set(p.id, p);
      return m;
    });
    setRecords((prev) => new Map(prev).set(record.id, record));
    setRecentLog((prev) => [...prev, ...entries]);
    await bumpExportCounter(entries.length);
  }, [bumpExportCounter]);

  const putProgress = useCallback(async (list: Progress[]) => {
    await store.putProgress(list);
    setProgress((prev) => {
      const m = new Map(prev);
      for (const c of list) m.set(c.id, c);
      return m;
    });
  }, []);

  const deleteProgress = useCallback(async (ids: string[]) => {
    await store.deleteProgress(ids);
    setProgress((prev) => {
      const m = new Map(prev);
      for (const id of ids) m.delete(id);
      return m;
    });
  }, []);

  const vocabById = useMemo(() => new Map((content?.vocab ?? []).map((v) => [v.id, v])), [content]);

  const lessons = useMemo<Record<ModuleId, Lesson[]>>(
    () => (content ? buildLessons(content, settings) : { vocab: [], read: [], char: [] }),
    [content, settings.vocabFacets],
  );

  const statuses = useMemo<Record<ModuleId, LessonStatus[]>>(() => {
    const now = Date.now();
    const f = (m: ModuleId) => moduleStatuses(lessons[m], progress, records, settings.unlockAll, now);
    return { vocab: f('vocab'), read: f('read'), char: f('char') };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessons, progress, records, settings.unlockAll, tick]);

  const vocabLessonOf = useCallback(
    (vocabId: string) => lessons.vocab.find((l) => l.items.includes(vocabId)),
    [lessons],
  );

  const value: AppState = {
    content,
    contentError,
    vocabById,
    settings,
    progress,
    records,
    lessons,
    statuses,
    vocabLessonOf,
    recentLog,
    ready,
    updateSettings,
    saveAnswer,
    saveTest,
    putProgress,
    deleteProgress,
    reload,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
