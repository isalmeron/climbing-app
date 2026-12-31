import { describe, expect, it } from "vitest";
import {
  adherenceRate,
  assignmentsToArchive,
  blockWeekRange,
  isActiveWeek,
  isWeekComplete,
  planDurationWeeks,
  weeksHiddenByShrink,
} from "@/lib/assignment";

describe("one active plan per athlete", () => {
  it("archives every active assignment when a new plan is linked", () => {
    const rows = [
      { id: "a1", archivedAt: null },
      { id: "a2", archivedAt: null },
      { id: "a3", archivedAt: new Date("2024-01-01") },
    ];
    expect(assignmentsToArchive(rows)).toEqual(["a1", "a2"]);
  });

  it("archives nothing when there is no active assignment", () => {
    expect(assignmentsToArchive([{ id: "a3", archivedAt: new Date() }])).toEqual([]);
  });
});

describe("weekly adherence", () => {
  it("counts a week complete only when every session is logged", () => {
    expect(isWeekComplete(3, 3)).toBe(true);
    expect(isWeekComplete(3, 2)).toBe(false);
  });

  it("never calls an empty week complete", () => {
    expect(isWeekComplete(0, 0)).toBe(false);
  });

  it("reports adherence as a percentage", () => {
    expect(adherenceRate(4, 1)).toBe(25);
    expect(adherenceRate(0, 0)).toBe(0);
  });
});

describe("blocks and weeks", () => {
  const active = { repetitionCount: 4, archivedAt: null };

  it("allows every week from 1 to the repetition count", () => {
    expect(isActiveWeek(active, 1)).toBe(true);
    expect(isActiveWeek(active, 4)).toBe(true);
  });

  it("rejects weeks outside the repetition count", () => {
    expect(isActiveWeek(active, 0)).toBe(false);
    expect(isActiveWeek(active, 5)).toBe(false);
  });

  it("rejects every week of an archived block", () => {
    expect(isActiveWeek({ repetitionCount: 4, archivedAt: new Date() }, 1)).toBe(false);
    expect(isActiveWeek({ repetitionCount: 4, archivedAt: new Date() }, 4)).toBe(false);
  });

  it("lists only logged weeks beyond the new count, once and in order", () => {
    expect(weeksHiddenByShrink(4, 2, [1, 3, 4, 3])).toEqual([3, 4]);
    expect(weeksHiddenByShrink(4, 2, [1, 2])).toEqual([]);
    expect(weeksHiddenByShrink(4, 4, [1, 2, 3, 4])).toEqual([]);
    expect(weeksHiddenByShrink(4, 1, [])).toEqual([]);
  });

  it("sums the repetitions of every block", () => {
    expect(planDurationWeeks([{ repetitionCount: 4 }, { repetitionCount: 2 }, { repetitionCount: 1 }])).toBe(7);
    expect(planDurationWeeks([])).toBe(0);
  });

  it("gives each block its global week range after the blocks before it", () => {
    const blocks = [{ repetitionCount: 4 }, { repetitionCount: 2 }, { repetitionCount: 1 }];
    expect(blockWeekRange(blocks, 0)).toEqual([1, 4]);
    expect(blockWeekRange(blocks, 1)).toEqual([5, 6]);
    expect(blockWeekRange(blocks, 2)).toEqual([7, 7]);
  });

  it("gives an empty range for a missing block", () => {
    expect(blockWeekRange([{ repetitionCount: 4 }], 1)).toEqual([5, 4]);
  });
});
