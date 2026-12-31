import { describe, expect, it } from "vitest";
import {
  completedInLastDays,
  completionDateLabel,
  type LogRow,
  planWeekStreak,
  realWeekBuckets,
  WEEK_TZ,
} from "@/lib/progress";

const log = (sessionId: string, completedAt: string): LogRow => ({
  sessionId,
  blockId: "b1",
  weekNumber: 1,
  completedAt: new Date(completedAt),
});

describe("WEEK_TZ", () => {
  it("buckets weeks by Mexico City local time", () => {
    expect(WEEK_TZ).toBe("America/Mexico_City");
  });
});

describe("completedInLastDays", () => {
  const now = new Date("2026-01-15T12:00:00Z");

  it("counts completions inside the window", () => {
    const logs = [
      log("s1", "2026-01-15T12:00:00Z"), // exactly now: included
      log("s2", "2026-01-09T00:00:00Z"),
      log("s3", "2026-01-08T12:00:00Z"), // exactly the cutoff: excluded
      log("s4", "2026-01-08T11:59:59.999Z"), // one ms before the cutoff: excluded
      log("s5", "2026-01-01T00:00:00Z"),
    ];
    expect(completedInLastDays(logs, now, 7)).toBe(2);
  });

  it("ignores completions in the future beyond now", () => {
    expect(completedInLastDays([log("s1", "2026-01-15T12:00:01Z")], now, 7)).toBe(0);
  });

  it("counts everything up to now over 30 days", () => {
    // 30 days before now is 2025-12-16T12:00Z.
    const logs = [log("s1", "2025-12-17T00:00:00Z"), log("s2", "2025-12-16T11:59:59Z")];
    expect(completedInLastDays(logs, now, 30)).toBe(1);
  });
});

describe("realWeekBuckets", () => {
  it("buckets a completion near midnight by its LOCAL date", () => {
    // 05:59Z is 2026-01-14 23:59 in Mexico City; 06:01Z is 2026-01-15 00:01.
    const logs = [log("s1", "2026-01-15T05:59:00Z"), log("s2", "2026-01-15T06:01:00Z")];
    const buckets = realWeekBuckets(logs, new Date("2026-01-15T18:00:00Z"), 1);
    expect(buckets).toEqual([{ start: new Date("2026-01-12T00:00:00Z"), count: 2 }]);
  });

  it("splits completions that straddle midnight on a Sunday/Monday week edge", () => {
    // 2026-01-19T05:59Z is Sunday 2026-01-18 local; 06:01Z is Monday 2026-01-19 local.
    const logs = [log("s1", "2026-01-19T05:59:00Z"), log("s2", "2026-01-19T06:01:00Z")];
    const buckets = realWeekBuckets(logs, new Date("2026-01-21T18:00:00Z"), 2);
    expect(buckets.map((bucket) => [bucket.start.toISOString(), bucket.count])).toEqual([
      ["2026-01-12T00:00:00.000Z", 1],
      ["2026-01-19T00:00:00.000Z", 1],
    ]);
  });

  it("gives cells with no completions a count of 0", () => {
    const logs = [log("s1", "2026-01-19T15:00:00Z")];
    const buckets = realWeekBuckets(logs, new Date("2026-01-21T18:00:00Z"), 3);
    expect(buckets.map((bucket) => [bucket.start.toISOString(), bucket.count])).toEqual([
      ["2026-01-05T00:00:00.000Z", 0],
      ["2026-01-12T00:00:00.000Z", 0],
      ["2026-01-19T00:00:00.000Z", 1],
    ]);
  });

  it("ignores completions older than the window", () => {
    const logs = [log("s1", "2025-06-10T15:00:00Z")];
    expect(realWeekBuckets(logs, new Date("2026-01-21T18:00:00Z"), 4).every((b) => b.count === 0)).toBe(true);
  });

  it("returns no cells for a zero-week window", () => {
    expect(realWeekBuckets([log("s1", "2026-01-15T06:01:00Z")], new Date("2026-01-15T12:00:00Z"), 0)).toEqual([]);
  });
});

describe("planWeekStreak", () => {
  it("counts consecutive complete weeks backwards from the end", () => {
    expect(planWeekStreak([false, true, true, true], [2, 2, 2, 2])).toBe(3);
    expect(planWeekStreak([false, false, false], [1, 1, 1])).toBe(0);
  });

  it("breaks at a week with zero expected sessions instead of skipping it", () => {
    expect(planWeekStreak([true, true, true], [2, 0, 2])).toBe(1);
    expect(planWeekStreak([true, true], [0, 2])).toBe(1);
    expect(planWeekStreak([true], [0])).toBe(0);
  });

  it("returns 0 for a plan without weeks", () => {
    expect(planWeekStreak([], [])).toBe(0);
  });
});

describe("completionDateLabel", () => {
  it("formats the local date in Spanish", () => {
    expect(completionDateLabel(new Date("2026-01-15T06:01:00Z"))).toBe("15 ene");
  });

  it("uses the local date, not the UTC date, near midnight", () => {
    // 2026-01-15T05:59Z is already 2026-01-14 in Mexico City.
    expect(completionDateLabel(new Date("2026-01-15T05:59:00Z"))).toBe("14 ene");
  });
});
