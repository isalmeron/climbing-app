"use server";

import { and, asc, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import {
  exercises,
  logs,
  type PlanBlock,
  planAssignments,
  planBlocks,
  sessionExercises,
  type TrainingPlan,
  trainingPlans,
  trainingSessions,
} from "@/db/schema";
import { weeksHiddenByShrink } from "@/lib/assignment";
import { canDeletePlan, canManagePlan } from "@/lib/permissions";
import { requireRoleAction } from "@/lib/session";

const planSchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().max(2000).optional(),
});

const repetitionCountSchema = z.number().int().min(1);
const orderedIdsSchema = z.array(z.string().uuid()).min(1);

export async function createPlan(input: z.infer<typeof planSchema>): Promise<{ id: string }> {
  const coach = await requireRoleAction("coach");
  const data = planSchema.parse(input);
  const [plan] = await db
    .insert(trainingPlans)
    .values({ coachId: coach.id, name: data.name, description: data.description })
    .returning();
  if (!plan) throw new Error("No se pudo crear el plan");
  revalidatePath("/coach/plans");
  return { id: plan.id };
}

export async function archivePlan(planId: string): Promise<void> {
  const coach = await requireRoleAction("coach");
  const [plan] = await db.select().from(trainingPlans).where(eq(trainingPlans.id, planId));
  if (!plan || !canManagePlan(plan, coach)) throw new Error("No autorizado");
  await db.update(trainingPlans).set({ archivedAt: new Date() }).where(eq(trainingPlans.id, planId));
  revalidatePath("/coach/plans");
}

/** Deletion is allowed only while no athlete has it as an active assignment. */
export async function deletePlan(planId: string): Promise<void> {
  const coach = await requireRoleAction("coach");
  const [plan] = await db.select().from(trainingPlans).where(eq(trainingPlans.id, planId));
  if (!plan) throw new Error("El plan no existe");

  const active = await db
    .select({ id: planAssignments.id })
    .from(planAssignments)
    .where(and(eq(planAssignments.planId, planId), isNull(planAssignments.archivedAt)));

  if (!canDeletePlan(plan, active.length, coach)) {
    throw new Error("El plan está asignado a un deportista: archívalo en lugar de borrarlo.");
  }
  await db.delete(trainingPlans).where(eq(trainingPlans.id, planId));
  revalidatePath("/coach/plans");
}

export async function addBlock(planId: string, repetitionCount = 4, name?: string | null): Promise<void> {
  const plan = await requireManagedPlan(planId);
  const count = parseRepetitionCount(repetitionCount);
  const blockName = z
    .string()
    .trim()
    .min(1)
    .max(80)
    .nullable()
    .parse(name ?? null);
  const blocks = await db
    .select()
    .from(planBlocks)
    .where(and(eq(planBlocks.planId, plan.id), isNull(planBlocks.archivedAt)));
  await db
    .insert(planBlocks)
    .values({ planId: plan.id, position: blocks.length + 1, repetitionCount: count, name: blockName });
  revalidatePlan(plan.id);
}

export async function updateBlockRepetitionCount(
  blockId: string,
  repetitionCount: number,
  confirmedHiddenWeeks = false,
): Promise<void> {
  const block = await requireActiveBlock(blockId);
  const count = parseRepetitionCount(repetitionCount);

  const logged = await db.selectDistinct({ weekNumber: logs.weekNumber }).from(logs).where(eq(logs.blockId, blockId));
  const hidden = weeksHiddenByShrink(
    block.repetitionCount,
    count,
    logged.map((row) => row.weekNumber),
  );
  if (hidden.length > 0 && !confirmedHiddenWeeks) {
    throw new Error("Hay sesiones registradas en esas semanas");
  }

  await db.update(planBlocks).set({ repetitionCount: count }).where(eq(planBlocks.id, blockId));
  revalidatePlan(block.planId);
}

/** Archived blocks keep their logs; they cannot be restored (ADR 0006). */
/** The name is optional; trimmed and limited so list headers stay readable. */
export async function updateBlockName(blockId: string, name: string | null): Promise<void> {
  const block = await requireActiveBlock(blockId);
  const parsed = z
    .string()
    .trim()
    .min(1)
    .max(80)
    .nullable()
    .parse(name ?? null);
  await db.update(planBlocks).set({ name: parsed }).where(eq(planBlocks.id, block.id));
  revalidatePlan(block.planId);
}

export async function archiveBlock(blockId: string): Promise<void> {
  const block = await requireActiveBlock(blockId);
  await db.transaction(async (tx) => {
    await tx.update(planBlocks).set({ archivedAt: new Date() }).where(eq(planBlocks.id, blockId));
    const remaining = await tx
      .select({ id: planBlocks.id })
      .from(planBlocks)
      .where(and(eq(planBlocks.planId, block.planId), isNull(planBlocks.archivedAt)))
      .orderBy(asc(planBlocks.position));
    await applyOrder(
      (position, id) => tx.update(planBlocks).set({ position }).where(eq(planBlocks.id, id)),
      remaining.map((row) => row.id),
    );
  });
  revalidatePlan(block.planId);
}

export async function reorderBlocks(planId: string, orderedIds: string[]): Promise<void> {
  const plan = await requireManagedPlan(planId);
  const ids = orderedIdsSchema.parse(orderedIds);
  await db.transaction(async (tx) => {
    const blocks = await tx
      .select({ id: planBlocks.id })
      .from(planBlocks)
      .where(and(eq(planBlocks.planId, plan.id), isNull(planBlocks.archivedAt)));
    if (
      !sameIds(
        ids,
        blocks.map((row) => row.id),
      )
    )
      throw new Error("El orden no coincide con los bloques del plan");
    await applyOrder((position, id) => tx.update(planBlocks).set({ position }).where(eq(planBlocks.id, id)), ids);
  });
  revalidatePlan(plan.id);
}

export async function addSession(blockId: string, name?: string): Promise<void> {
  const block = await requireActiveBlock(blockId);
  const sessions = await db
    .select()
    .from(trainingSessions)
    .where(and(eq(trainingSessions.blockId, blockId), isNull(trainingSessions.archivedAt)));
  await db.insert(trainingSessions).values({ blockId, position: sessions.length + 1, name: name ?? null });
}

export async function archiveSession(sessionId: string): Promise<void> {
  const [session] = await db
    .select({ blockId: trainingSessions.blockId })
    .from(trainingSessions)
    .where(eq(trainingSessions.id, sessionId));
  if (!session) throw new Error("La sesión no existe");
  const block = await requireActiveBlock(session.blockId);

  await db.transaction(async (tx) => {
    await tx
      .update(trainingSessions)
      .set({ archivedAt: new Date() })
      .where(and(eq(trainingSessions.id, sessionId), isNull(trainingSessions.archivedAt)));
    const remaining = await tx
      .select({ id: trainingSessions.id })
      .from(trainingSessions)
      .where(and(eq(trainingSessions.blockId, session.blockId), isNull(trainingSessions.archivedAt)))
      .orderBy(asc(trainingSessions.position));
    await applyOrder(
      (position, id) => tx.update(trainingSessions).set({ position }).where(eq(trainingSessions.id, id)),
      remaining.map((row) => row.id),
    );
  });
  revalidatePlan(block.planId);
}

export async function reorderSessions(blockId: string, orderedIds: string[]): Promise<void> {
  const block = await requireActiveBlock(blockId);
  const ids = orderedIdsSchema.parse(orderedIds);
  await db.transaction(async (tx) => {
    const sessions = await tx
      .select({ id: trainingSessions.id })
      .from(trainingSessions)
      .where(and(eq(trainingSessions.blockId, blockId), isNull(trainingSessions.archivedAt)));
    if (
      !sameIds(
        ids,
        sessions.map((row) => row.id),
      )
    )
      throw new Error("El orden no coincide con las sesiones del bloque");
    await applyOrder(
      (position, id) => tx.update(trainingSessions).set({ position }).where(eq(trainingSessions.id, id)),
      ids,
    );
  });
  revalidatePlan(block.planId);
}

export async function addExerciseToSession(input: {
  sessionId: string;
  exerciseId: string;
  reps: number;
  sets: number;
  notes?: string;
}): Promise<void> {
  await requireRoleAction("coach");
  const [exercise] = await db.select().from(exercises).where(eq(exercises.id, input.exerciseId));
  if (!exercise) throw new Error("El ejercicio no existe");
  if (exercise.status !== "accepted") throw new Error("Solo se pueden usar ejercicios aceptados");

  const existing = await db.select().from(sessionExercises).where(eq(sessionExercises.sessionId, input.sessionId));

  await db.insert(sessionExercises).values({
    sessionId: input.sessionId,
    exerciseId: input.exerciseId,
    position: existing.length + 1,
    reps: input.reps,
    sets: input.sets,
    notes: input.notes,
  });
}

export async function removeSessionExercise(id: string): Promise<void> {
  await requireRoleAction("coach");
  await db.delete(sessionExercises).where(eq(sessionExercises.id, id));
}

function parseRepetitionCount(value: number): number {
  const parsed = repetitionCountSchema.safeParse(value);
  if (!parsed.success) throw new Error("El número de semanas debe ser 1 o más");
  return parsed.data;
}

/** The plan's coach or an admin; rejects otherwise. */
async function requireManagedPlan(planId: string): Promise<TrainingPlan> {
  const coach = await requireRoleAction("coach");
  const [plan] = await db.select().from(trainingPlans).where(eq(trainingPlans.id, planId));
  if (!plan || !canManagePlan(plan, coach)) throw new Error("No autorizado");
  return plan;
}

async function requireActiveBlock(blockId: string): Promise<PlanBlock> {
  const [block] = await db.select().from(planBlocks).where(eq(planBlocks.id, blockId));
  if (!block) throw new Error("El bloque no existe");
  await requireManagedPlan(block.planId);
  if (block.archivedAt) throw new Error("El bloque está archivado");
  return block;
}

function sameIds(a: string[], b: string[]): boolean {
  return [...a].sort().join() === [...b].sort().join();
}

/**
 * Writes positions 1..n in the given order. Positions go negative first so
 * the unique index is never hit mid-way.
 */
async function applyOrder(
  update: (position: number, id: string) => Promise<unknown>,
  orderedIds: string[],
): Promise<void> {
  for (const [index, id] of orderedIds.entries()) await update(-(index + 1), id);
  for (const [index, id] of orderedIds.entries()) await update(index + 1, id);
}

function revalidatePlan(planId: string): void {
  revalidatePath(`/coach/plans/${planId}`);
  revalidatePath("/coach");
  revalidatePath("/coach/athletes");
}
