/**
 * Assignment transition rules, kept pure so the "one active plan" invariant is
 * testable without a database (the partial index guards it at rest).
 */

export type AssignmentRow = { id: string; archivedAt: Date | null };

/** Which existing assignments to archive when a new plan is linked. */
export function assignmentsToArchive(existing: AssignmentRow[]): string[] {
  return existing.filter((a) => a.archivedAt === null).map((a) => a.id);
}

/** A week counts as complete when all of its sessions were logged. */
export function isWeekComplete(totalSessions: number, completedSessions: number): boolean {
  return totalSessions > 0 && completedSessions === totalSessions;
}

export function adherenceRate(totalSessions: number, completedSessions: number): number {
  if (totalSessions === 0) return 0;
  return Math.round((completedSessions / totalSessions) * 100);
}

/* ------------------------------------------------------------------ */
/* Blocks and weeks                                                    */
/* ------------------------------------------------------------------ */

export type BlockLike = { repetitionCount: number; archivedAt: Date | null };

/** A week can be logged only while its block is active and inside its repetitions. */
export function isActiveWeek(block: BlockLike, weekNumber: number): boolean {
  return block.archivedAt === null && weekNumber >= 1 && weekNumber <= block.repetitionCount;
}

/** Logged weeks that would fall outside the new count when a block is shortened. */
export function weeksHiddenByShrink(
  repetitionCount: number,
  proposedCount: number,
  loggedWeekNumbers: number[],
): number[] {
  return [...new Set(loggedWeekNumbers.filter((week) => week > proposedCount))].sort((a, b) => a - b);
}

export function planDurationWeeks(blocks: { repetitionCount: number }[]): number {
  return blocks.reduce((total, block) => total + block.repetitionCount, 0);
}

/** 1-based global week range of the block at `index`, for labels such as "Semanas 1–4". */
export function blockWeekRange(blocksUpTo: { repetitionCount: number }[], index: number): [number, number] {
  const start = planDurationWeeks(blocksUpTo.slice(0, index)) + 1;
  return [start, start + (blocksUpTo[index]?.repetitionCount ?? 0) - 1];
}
