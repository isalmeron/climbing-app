import { describe, expect, it } from "vitest";
import {
  adherenceRate,
  assignmentsToArchive,
  blockWeekRange,
  expectedSessions,
  isActiveWeek,
  isWeekComplete,
  logKey,
  planDurationWeeks,
  planWeeks,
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

  it("lists one week per repetition, numbered across the plan", () => {
    const blocks = [
      { id: "b1", position: 1, repetitionCount: 2, archivedAt: null },
      { id: "b2", position: 2, repetitionCount: 1, archivedAt: null },
    ];
    expect(planWeeks(blocks).map((w) => [w.block.id, w.weekNumber, w.globalWeek])).toEqual([
      ["b1", 1, 1],
      ["b1", 2, 2],
      ["b2", 1, 3],
    ]);
  });

  it("places archived blocks after the active ones even when they share a position", () => {
    const blocks = [
      { id: "old", position: 1, repetitionCount: 4, archivedAt: new Date("2024-01-01") },
      { id: "new", position: 1, repetitionCount: 2, archivedAt: null },
    ];
    const weeks = planWeeks(blocks);
    expect(weeks.slice(0, 2).map((w) => w.block.id)).toEqual(["new", "new"]);
    expect(weeks.slice(2).map((w) => [w.block.id, w.weekNumber, w.globalWeek])).toEqual([
      ["old", 1, 3],
      ["old", 2, 4],
      ["old", 3, 5],
      ["old", 4, 6],
    ]);
  });

  it("appends logged weeks that a shrink took out of a block", () => {
    const blocks = [{ id: "b1", position: 1, repetitionCount: 2, archivedAt: null }];
    const weeks = planWeeks(blocks, { b1: [1, 3, 4] });
    expect(weeks.map((w) => [w.weekNumber, w.globalWeek, w.hidden])).toEqual([
      [1, 1, false],
      [2, 2, false],
      [3, null, true],
      [4, null, true],
    ]);
  });

  it("returns no weeks for a plan without blocks", () => {
    expect(planWeeks([])).toEqual([]);
  });

  it("keys a completion by session, block and week", () => {
    expect(logKey("s1", "b1", 2)).toBe("s1:b1:2");
    expect(logKey("s1", "b1", 2)).not.toBe(logKey("s1", "b1", 3));
  });

  it("expects only active sessions of an active block", () => {
    const week = {
      block: { id: "b1", repetitionCount: 4, archivedAt: null },
      weekNumber: 1,
      globalWeek: 1,
      hidden: false,
    };
    const sessions = [
      { id: "s1", blockId: "b1", archivedAt: null },
      { id: "s2", blockId: "b1", archivedAt: new Date() },
      { id: "s3", blockId: "b2", archivedAt: null },
    ];
    expect(expectedSessions(week, sessions).map((s) => s.id)).toEqual(["s1"]);
  });

  it("expects every session of an archived block", () => {
    const week = {
      block: { id: "b1", repetitionCount: 4, archivedAt: new Date() },
      weekNumber: 1,
      globalWeek: 1,
      hidden: false,
    };
    const sessions = [
      { id: "s1", blockId: "b1", archivedAt: null },
      { id: "s2", blockId: "b1", archivedAt: new Date() },
    ];
    expect(expectedSessions(week, sessions).map((s) => s.id)).toEqual(["s1", "s2"]);
  });
});
