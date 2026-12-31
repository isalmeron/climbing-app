import { Stack, Text, Title } from "@mantine/core";
import { and, asc, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { LinkButton } from "@/components/link-button";
import { PlanHistoryCard } from "@/components/plan-history-card";
import { db } from "@/db";
import { logs, planAssignments, planBlocks, trainingPlans, trainingSessions } from "@/db/schema";
import { logKey, planWeeks } from "@/lib/assignment";
import { requireRole } from "@/lib/session";

type SessionRow = {
  id: string;
  blockId: string;
  position: number;
  name: string | null;
  archivedAt: Date | null;
};

export default async function AthleteHistoryPage() {
  const athlete = await requireRole("athlete");

  const assignments = await db
    .select({
      planId: trainingPlans.id,
      planName: trainingPlans.name,
      startedAt: planAssignments.startedAt,
      archivedAt: planAssignments.archivedAt,
    })
    .from(planAssignments)
    .innerJoin(trainingPlans, eq(trainingPlans.id, planAssignments.planId))
    .where(and(eq(planAssignments.athleteId, athlete.id), isNotNull(planAssignments.archivedAt)))
    .orderBy(desc(planAssignments.archivedAt));

  if (assignments.length === 0) {
    return (
      <Stack gap="lg">
        <Title order={1} size="h2">
          Mi historial
        </Title>
        <Stack gap="sm">
          <Text c="dimmed">Todavía no tienes historial.</Text>
          <Text size="sm" c="dimmed">
            Aquí aparecerán tus planes anteriores cuando tu entrenador los reemplace por uno nuevo.
          </Text>
          <LinkButton href="/athlete" variant="light" size="compact-sm">
            Volver a mi plan
          </LinkButton>
        </Stack>
      </Stack>
    );
  }

  const planIds = assignments.map((assignment) => assignment.planId);
  const blocks = await db
    .select()
    .from(planBlocks)
    .where(inArray(planBlocks.planId, planIds))
    .orderBy(asc(planBlocks.position));

  const blockIds = blocks.map((block) => block.id);
  const sessions: SessionRow[] = blockIds.length
    ? await db
        .select({
          id: trainingSessions.id,
          blockId: trainingSessions.blockId,
          position: trainingSessions.position,
          name: trainingSessions.name,
          archivedAt: trainingSessions.archivedAt,
        })
        .from(trainingSessions)
        .where(inArray(trainingSessions.blockId, blockIds))
        .orderBy(asc(trainingSessions.position))
    : [];

  const completed = blockIds.length
    ? await db
        .select({
          sessionId: logs.sessionId,
          blockId: logs.blockId,
          weekNumber: logs.weekNumber,
          completedAt: logs.completedAt,
        })
        .from(logs)
        .where(and(eq(logs.athleteId, athlete.id), inArray(logs.blockId, blockIds)))
    : [];
  const doneAt = new Map(completed.map((log) => [logKey(log.sessionId, log.blockId, log.weekNumber), log.completedAt]));
  const loggedWeeks: Record<string, number[]> = {};
  for (const log of completed) (loggedWeeks[log.blockId] ??= []).push(log.weekNumber);

  return (
    <Stack gap="lg">
      <Stack gap={2}>
        <Title order={1} size="h2">
          Mi historial
        </Title>
        <Text size="sm" c="dimmed">
          Planes anteriores y las sesiones que registraste.
        </Text>
      </Stack>

      {assignments.map((assignment) => (
        <PlanHistoryCard
          key={assignment.planId}
          planId={assignment.planId}
          planName={assignment.planName}
          startedAt={assignment.startedAt}
          archivedAt={assignment.archivedAt}
          blocks={blocks}
          sessions={sessions}
          loggedWeeks={loggedWeeks}
          doneAt={doneAt}
        />
      ))}
    </Stack>
  );
}
