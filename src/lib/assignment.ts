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

/** Key of one completion: a session, in one week of its block. */
export function logKey(sessionId: string, blockId: string, weekNumber: number): string {
  return `${sessionId}:${blockId}:${weekNumber}`;
}

/** `hidden` weeks lie beyond a block's repetition count but still have logs. */
export type PlanWeek<B> = { block: B; weekNumber: number; globalWeek: number | null; hidden: boolean };

/**
 * Every week of a plan, one per repetition, in display order: active blocks
 * first and archived ones after. An archived block frees its position, so it
 * can share one with an active block and must not be interleaved by position.
 * Weeks a shrink took out of a block are appended when the athlete logged
 * them, so the record stays visible.
 */
export function planWeeks<B extends BlockLike & { id: string; position: number }>(
  blocks: B[],
  loggedWeeks: Record<string, number[]> = {},
): PlanWeek<B>[] {
  const ordered = [...blocks].sort(
    (a, b) => Number(a.archivedAt !== null) - Number(b.archivedAt !== null) || a.position - b.position,
  );

  return ordered.flatMap((block, index) => {
    const [start] = blockWeekRange(ordered, index);
    return [
      ...Array.from({ length: block.repetitionCount }, (_, i) => ({
        block,
        weekNumber: i + 1,
        globalWeek: start + i,
        hidden: false,
      })),
      ...(loggedWeeks[block.id] ?? [])
        .filter((weekNumber) => weekNumber > block.repetitionCount)
        .sort((a, b) => a - b)
        .map((weekNumber) => ({ block, weekNumber, globalWeek: null, hidden: true })),
    ];
  });
}

export type SessionLike = { blockId: string; archivedAt: Date | null };

/**
 * Sessions an athlete is expected to log in a week. Archived sessions no
 * longer count, unless their whole block is archived: the week is then a
 * frozen record of what was prescribed at the time.
 */
export function expectedSessions<S extends SessionLike>(
  week: PlanWeek<BlockLike & { id: string }>,
  sessions: S[],
): S[] {
  const inBlock = sessions.filter((session) => session.blockId === week.block.id);
  return week.block.archivedAt ? inBlock : inBlock.filter((session) => session.archivedAt === null);
}

/** 1-based global week range of the block at `index`, for labels such as "Semanas 1–4". */
export function blockWeekRange(blocksUpTo: { repetitionCount: number }[], index: number): [number, number] {
  const start = planDurationWeeks(blocksUpTo.slice(0, index)) + 1;
  return [start, start + (blocksUpTo[index]?.repetitionCount ?? 0) - 1];
}
