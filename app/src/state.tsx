import { createContext, type ComponentChildren } from 'preact';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { loadContent } from './content/load';
import type { ContentPackage, Vocab } from './content/schema';
import * as store from './db/db';
import type { ReviewLogEntry } from './db/types';
import { DEFAULT_SETTINGS, type Settings } from './lib/settings';
import { dayIndex, dayStartTs, type Card } from './srs/srs';

export interface AppState {
  content: ContentPackage | null;
  contentError: string | null;
  vocabById: Map<string, Vocab>;
  settings: Settings;
  cards: Map<string, Card>;
  /** Review-Log der letzten 2 Tage (für Tageszahlen) */
  recentLog: ReviewLogEntry[];
  ready: boolean;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  saveReview: (card: Card, entry: ReviewLogEntry) => Promise<void>;
  putCards: (cards: Card[]) => Promise<void>;
  deleteCards: (ids: string[]) => Promise<void>;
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
  const [cards, setCards] = useState<Map<string, Card>>(new Map());
  const [recentLog, setRecentLog] = useState<ReviewLogEntry[]>([]);
  const [ready, setReady] = useState(false);
  const settingsRef = useRef<Settings>(DEFAULT_SETTINGS);

  const reload = useCallback(async () => {
    const [s, c, log] = await Promise.all([
      store.loadSettings(),
      store.allCards(),
      store.reviewLogSince(dayStartTs(dayIndex(Date.now()) - 1)),
    ]);
    settingsRef.current = s;
    setSettings(s);
    applyTheme(s.theme);
    setCards(new Map(c.map((x) => [x.id, x])));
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
    return () => mq?.removeEventListener?.('change', onChange);
  }, [reload]);

  const updateSettings = useCallback(async (patch: Partial<Settings>) => {
    const next: Settings = { ...settingsRef.current, ...patch };
    settingsRef.current = next;
    setSettings(next);
    if (patch.theme) applyTheme(patch.theme);
    await store.saveSettings(next);
  }, []);

  const saveReview = useCallback(async (card: Card, entry: ReviewLogEntry) => {
    await store.recordReview(card, entry);
    setCards((prev) => new Map(prev).set(card.id, card));
    setRecentLog((prev) => [...prev, entry]);
    const n = await store.getMeta('reviewsSinceExport', 0);
    await store.setMeta('reviewsSinceExport', n + 1);
  }, []);

  const putCards = useCallback(async (list: Card[]) => {
    await store.putCards(list);
    setCards((prev) => {
      const m = new Map(prev);
      for (const c of list) m.set(c.id, c);
      return m;
    });
  }, []);

  const deleteCards = useCallback(async (ids: string[]) => {
    await store.deleteCards(ids);
    setCards((prev) => {
      const m = new Map(prev);
      for (const id of ids) m.delete(id);
      return m;
    });
  }, []);

  const vocabById = useMemo(() => new Map((content?.vocab ?? []).map((v) => [v.id, v])), [content]);

  const value: AppState = {
    content,
    contentError,
    vocabById,
    settings,
    cards,
    recentLog,
    ready,
    updateSettings,
    saveReview,
    putCards,
    deleteCards,
    reload,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
