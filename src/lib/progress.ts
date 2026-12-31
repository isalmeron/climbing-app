/**
 * Progress metrics over completion logs, kept pure so they are testable
 * without a database. Log rows are plain objects mirroring the `logs` table.
 *
 * Calendar bucketing is a product decision: weeks run Monday–Sunday in
 * America/Mexico_City local time, not UTC and not the viewer's timezone.
 */

/** Timezone all calendar bucketing is done in (product decision for now). */
export const WEEK_TZ = "America/Mexico_City";

export type LogRow = { sessionId: string; blockId: string; weekNumber: number; completedAt: Date };

/** Completions with completedAt in (now - days*24h, now]. */
export function completedInLastDays(logs: LogRow[], now: Date, days: number): number {
  const cutoff = now.getTime() - days * 24 * 60 * 60 * 1000;
  const end = now.getTime();
  return logs.filter((log) => {
    const at = log.completedAt.getTime();
    return at > cutoff && at <= end;
  }).length;
}

export type WeekBucket = { start: Date; count: number };

/** "YYYY-MM-DD" of an instant in WEEK_TZ; a completion near midnight buckets by its local date. */
function localDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: WEEK_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Monday of the local week containing a "YYYY-MM-DD". */
function mondayOf(dateKey: string): string {
  const day = new Date(`${dateKey}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day.toISOString().slice(0, 10);
}

function shiftDays(dateKey: string, days: number): string {
  const day = new Date(`${dateKey}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

/**
 * One cell per calendar week (Mon–Sun in WEEK_TZ), oldest of the last `weeks`
 * cells first; the last cell is the week containing `now`. `start` is that
 * Monday expressed at 00:00 UTC — a label for the local week, not an instant
 * in WEEK_TZ. Weeks with no completions count 0; completions older than the
 * window are ignored.
 */
export function realWeekBuckets(logs: LogRow[], now: Date, weeks: number): WeekBucket[] {
  const counts = new Map<string, number>();
  for (const log of logs) {
    const monday = mondayOf(localDateKey(log.completedAt));
    counts.set(monday, (counts.get(monday) ?? 0) + 1);
  }

  const currentMonday = mondayOf(localDateKey(now));
  return Array.from({ length: weeks }, (_, index) => {
    const startKey = shiftDays(currentMonday, -7 * (weeks - 1 - index));
    return { start: new Date(`${startKey}T00:00:00Z`), count: counts.get(startKey) ?? 0 };
  });
}

/**
 * Consecutive fully-completed plan-weeks counting backwards from the end of
 * the plan. `completedIsLogged[i]` is whether every session expected in
 * plan-week i was logged (vacuously true for empty weeks). A week with zero
 * expected sessions breaks the streak — it is not skipped: an empty week is
 * not evidence of consistency.
 */
export function planWeekStreak(completedIsLogged: boolean[], expectedPerWeek: number[]): number {
  let streak = 0;
  for (let i = completedIsLogged.length - 1; i >= 0; i--) {
    if (!completedIsLogged[i] || (expectedPerWeek[i] ?? 0) === 0) break;
    streak += 1;
  }
  return streak;
}

/** "12 nov" for a completion badge, in WEEK_TZ. */
export function completionDateLabel(completedAt: Date): string {
  return new Intl.DateTimeFormat("es", { day: "numeric", month: "short", timeZone: WEEK_TZ }).format(completedAt);
}
