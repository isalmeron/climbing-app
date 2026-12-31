"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { logs, planAssignments, planBlocks, trainingSessions } from "@/db/schema";
import { isActiveWeek } from "@/lib/assignment";
import { requireRoleAction } from "@/lib/session";

const weekNumberSchema = z.number().int().min(1);

/**
 * Completion only (ADR 0002): the athlete marks a planned session done for one
 * week. The session must belong to the given block of their active plan, and
 * the week must be active in that block.
 */
export async function completeSession(sessionId: string, blockId: string, weekNumber: number): Promise<void> {
  const athlete = await requireRoleAction("athlete");
  const week = weekNumberSchema.safeParse(weekNumber);
  if (!week.success) throw new Error("La semana no es válida");

  const [active] = await db
    .select({ planId: planAssignments.planId })
    .from(planAssignments)
    .where(and(eq(planAssignments.athleteId, athlete.id), isNull(planAssignments.archivedAt)))
    .limit(1);

  if (!active) throw new Error("No tienes un plan asignado");

  const [row] = await db
    .select({
      repetitionCount: planBlocks.repetitionCount,
      blockArchivedAt: planBlocks.archivedAt,
      sessionArchivedAt: trainingSessions.archivedAt,
    })
    .from(trainingSessions)
    .innerJoin(planBlocks, eq(planBlocks.id, trainingSessions.blockId))
    .where(
      and(
        eq(trainingSessions.id, sessionId),
        eq(trainingSessions.blockId, blockId),
        eq(planBlocks.planId, active.planId),
      ),
    )
    .limit(1);

  if (!row) throw new Error("Esa sesión no pertenece a tu plan");
  if (row.sessionArchivedAt) throw new Error("Esa sesión está archivada");
  if (!isActiveWeek({ repetitionCount: row.repetitionCount, archivedAt: row.blockArchivedAt }, week.data)) {
    throw new Error("Esa semana no está activa en este bloque");
  }

  await db
    .insert(logs)
    .values({ sessionId, blockId, athleteId: athlete.id, weekNumber: week.data })
    .onConflictDoNothing({ target: [logs.sessionId, logs.athleteId, logs.blockId, logs.weekNumber] });

  revalidatePath("/athlete");
}
