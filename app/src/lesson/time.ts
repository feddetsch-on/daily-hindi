/** Lerntag mit Tagesgrenze 04:00 Uhr lokaler Zeit. */
export const DAY_START_HOUR = 4;
const DAY = 86_400_000;

/** Tagesindex mit Tagesbeginn 04:00 Uhr lokaler Zeit. */
export function dayIndex(ts: number, dayStartHour = DAY_START_HOUR): number {
  const d = new Date(ts - dayStartHour * 3_600_000);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
}

/** Beginn (04:00 lokal) des Lerntags mit dem gegebenen Index. */
export function dayStartTs(index: number, dayStartHour = DAY_START_HOUR): number {
  const utc = new Date(index * DAY);
  return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate(), dayStartHour, 0, 0, 0).getTime();
}

/** Beginn des nächsten Lerntags nach ts (= Ende von „heute“). */
export function endOfLearningDay(ts: number): number {
  return dayStartTs(dayIndex(ts) + 1);
}

/** 04:00 Uhr am Morgen, `days` Lerntage nach ts. */
export function inDays(ts: number, days: number): number {
  return dayStartTs(dayIndex(ts) + days);
}
