/**
 * SM-2-light (Spezifikation Kap. 3.3). Reine Funktionen, deterministisch
 * (Zufall für Fuzz wird injiziert), damit alles testbar ist.
 */

export type Grade = 0 | 1 | 2 | 3; // Nochmal, Schwer, Gut, Leicht
export const GRADE_LABELS: Record<Grade, string> = { 0: 'Nochmal', 1: 'Schwer', 2: 'Gut', 3: 'Leicht' };

export type CardState = 'new' | 'learning' | 'review' | 'relearning';

export interface Card {
  /** z. B. "vocab:vocab.0001:hi_deva2de" */
  id: string;
  /** Item-ID im Inhaltspaket, z. B. "vocab.0001" */
  itemId: string;
  /** Facette, z. B. "hi_deva2de" */
  facet: string;
  /** Modul, z. B. "vocab" */
  module: string;
  state: CardState;
  ease: number;
  intervalDays: number;
  /** Fälligkeit, Unix-ms */
  due: number;
  reps: number;
  lapses: number;
  /** Index im Lern-/Wiederlernschritt */
  step: number;
  /** Letzte Bewertung, Unix-ms */
  lastReviewedAt: number | null;
  createdAt: number;
  /** 8 Lapses → Problemfall */
  leech?: boolean;
  /** Letzte (max. 3) Bewertungen, für „gefestigt“ */
  lastGrades?: Grade[];
  /** Über die Liste „kann ich schon“ angelegt (Unix-ms) */
  knownMarkedAt?: number | null;
  /** Herkunft: per Wort-Tipp im Lesen übernommen (zählt nicht zum Tageslimit) */
  origin?: 'word-tap';
}

export const SRS_CONFIG = {
  learningStepsMin: [1, 10],
  relearningStepsMin: [10],
  graduatingIntervalDays: 1,
  easyIntervalDays: 3,
  hardFactor: 1.2,
  easyBonus: 1.3,
  startEase: 2.5,
  minEase: 1.3,
  maxEase: 3.0,
  easeDelta: { 0: -0.2, 1: -0.15, 2: 0, 3: 0.15 } as Record<Grade, number>,
  lapseFactor: 0.3,
  maxIntervalDays: 365,
  fuzzFromDays: 7,
  fuzzRatio: 0.05,
  dayStartHour: 4,
  leechLapses: 8,
  knownIntervalDays: 14,
};

const MIN = 60_000;
const DAY = 86_400_000;

/** Tagesindex mit Tagesbeginn 04:00 Uhr lokaler Zeit. */
export function dayIndex(ts: number, dayStartHour = SRS_CONFIG.dayStartHour): number {
  const d = new Date(ts - dayStartHour * 3_600_000);
  // lokales Kalenderdatum → stabiler Index (UTC-Mitternacht dieses Datums / DAY)
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
}

/** Beginn (04:00 lokal) des Lerntags mit dem gegebenen Index. */
export function dayStartTs(index: number, dayStartHour = SRS_CONFIG.dayStartHour): number {
  const utc = new Date(index * DAY);
  return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate(), dayStartHour, 0, 0, 0).getTime();
}

/** Beginn des nächsten Lerntags nach ts (Ende von „heute“). */
export function endOfLearningDay(ts: number): number {
  return dayStartTs(dayIndex(ts) + 1);
}

export function newCard(itemId: string, facet: string, module: string, now: number): Card {
  return {
    id: `${module}:${itemId}:${facet}`,
    itemId,
    facet,
    module,
    state: 'new',
    ease: SRS_CONFIG.startEase,
    intervalDays: 0,
    due: now,
    reps: 0,
    lapses: 0,
    step: 0,
    lastReviewedAt: null,
    createdAt: now,
    knownMarkedAt: null,
  };
}

/** Karte aus der Liste „kann ich schon“: Review mit Anfangsintervall 14 Tage. */
export function knownCard(itemId: string, facet: string, module: string, now: number): Card {
  const c = newCard(itemId, facet, module, now);
  return {
    ...c,
    state: 'review',
    intervalDays: SRS_CONFIG.knownIntervalDays,
    due: dayStartTs(dayIndex(now) + SRS_CONFIG.knownIntervalDays),
    knownMarkedAt: now,
  };
}

const clampEase = (e: number) =>
  Math.round(Math.min(SRS_CONFIG.maxEase, Math.max(SRS_CONFIG.minEase, e)) * 100) / 100;

/** Fuzz ±5 % ab Intervall ≥ 7 Tage. rand ∈ [0,1). */
export function applyFuzz(days: number, rand: number): number {
  if (days < SRS_CONFIG.fuzzFromDays) return days;
  const delta = Math.max(1, Math.round(days * SRS_CONFIG.fuzzRatio));
  return Math.max(1, days + Math.round((rand * 2 - 1) * delta));
}

export interface ReviewOptions {
  /** Zufallsquelle für Fuzz; ohne Angabe kein Fuzz (deterministisch) */
  rand?: () => number;
}

function scheduleReview(card: Card, days: number, now: number, opts: ReviewOptions): Card {
  let d = Math.min(SRS_CONFIG.maxIntervalDays, Math.max(1, Math.round(days)));
  if (opts.rand) d = Math.min(SRS_CONFIG.maxIntervalDays, applyFuzz(d, opts.rand()));
  return { ...card, state: 'review', step: 0, intervalDays: d, due: dayStartTs(dayIndex(now) + d) };
}

/** Bewertung anwenden. Gibt eine neue Karte zurück (unveränderlich). */
export function review(card: Card, grade: Grade, now: number, opts: ReviewOptions = {}): Card {
  const base: Card = {
    ...card,
    reps: card.reps + 1,
    lastReviewedAt: now,
    lastGrades: [...(card.lastGrades ?? []), grade].slice(-3),
  };
  const cfg = SRS_CONFIG;

  if (card.state === 'new' || card.state === 'learning') {
    const steps = cfg.learningStepsMin;
    const step = card.state === 'new' ? 0 : card.step;
    switch (grade) {
      case 0:
        return { ...base, state: 'learning', step: 0, due: now + steps[0] * MIN };
      case 1:
        return { ...base, state: 'learning', step, due: now + steps[Math.min(step, steps.length - 1)] * MIN };
      case 2: {
        const next = card.state === 'new' ? 1 : step + 1;
        if (next >= steps.length) return scheduleReview(base, cfg.graduatingIntervalDays, now, {});
        return { ...base, state: 'learning', step: next, due: now + steps[next] * MIN };
      }
      case 3:
        return scheduleReview(base, cfg.easyIntervalDays, now, {});
    }
  }

  if (card.state === 'relearning') {
    const steps = cfg.relearningStepsMin;
    switch (grade) {
      case 0:
        return { ...base, step: 0, due: now + steps[0] * MIN };
      case 1:
        return { ...base, due: now + steps[Math.min(card.step, steps.length - 1)] * MIN };
      case 2: {
        const next = card.step + 1;
        if (next >= steps.length) return scheduleReview(base, card.intervalDays, now, {});
        return { ...base, step: next, due: now + steps[next] * MIN };
      }
      case 3:
        return scheduleReview(base, card.intervalDays + 1, now, {});
    }
  }

  // state === 'review'
  const late = Math.max(0, dayIndex(now) - dayIndex(card.due));
  const ivl = Math.max(1, card.intervalDays);
  switch (grade) {
    case 0: {
      const lapses = card.lapses + 1;
      return {
        ...base,
        state: 'relearning',
        step: 0,
        lapses,
        leech: card.leech || lapses >= cfg.leechLapses,
        ease: clampEase(card.ease + cfg.easeDelta[0]),
        intervalDays: Math.max(1, Math.round(ivl * cfg.lapseFactor)),
        due: now + cfg.relearningStepsMin[0] * MIN,
      };
    }
    case 1: {
      const ease = clampEase(card.ease + cfg.easeDelta[1]);
      return scheduleReview({ ...base, ease }, Math.max(ivl + 1, Math.round(ivl * cfg.hardFactor)), now, opts);
    }
    case 2: {
      const b = ivl + late / 2;
      return scheduleReview(base, Math.max(ivl + 1, Math.round(b * card.ease)), now, opts);
    }
    case 3: {
      const ease = clampEase(card.ease + cfg.easeDelta[3]);
      const b = ivl + late;
      return scheduleReview({ ...base, ease }, Math.max(ivl + 2, Math.round(b * ease * cfg.easyBonus)), now, opts);
    }
  }
}

/** Vorschau für die Bewertungsknöpfe (ohne Fuzz). */
export function previewAll(card: Card, now: number): Record<Grade, Card> {
  return {
    0: review(card, 0, now),
    1: review(card, 1, now),
    2: review(card, 2, now),
    3: review(card, 3, now),
  };
}

/** Kurzlabel für den nächsten Termin: „< 1 Min“, „10 Min“, „1 Tag“, „3 Tage“, „2 Mon.“ */
export function intervalLabel(card: Card, now: number): string {
  if (card.state === 'learning' || card.state === 'relearning') {
    const m = Math.round((card.due - now) / MIN);
    return m <= 1 ? '< 1 Min' : `${m} Min`;
  }
  const d = card.intervalDays;
  if (d < 30) return d === 1 ? '1 Tag' : `${d} Tage`;
  if (d < 365) {
    const mo = Math.round(d / 30);
    return mo === 1 ? '1 Monat' : `${mo} Monate`;
  }
  return '1 Jahr';
}

/** sicher: Intervall ≥ 7 Tage (Kap. 3.5) */
export const isSafe = (c: Card) => c.state === 'review' && c.intervalDays >= 7;
/** gefestigt: Intervall ≥ 21 Tage und keine Lapses in den letzten 3 Reviews */
export function isConsolidated(c: Card): boolean {
  return c.state === 'review' && c.intervalDays >= 21 && !(c.lastGrades ?? []).includes(0);
}
