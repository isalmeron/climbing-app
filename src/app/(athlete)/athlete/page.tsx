import { Badge, Button, Card, Group, Progress, Stack, Text, Title } from "@mantine/core";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { completeSession } from "@/actions/logs";
import { db } from "@/db";
import { logs, planAssignments, planBlocks, trainingPlans, trainingSessions } from "@/db/schema";
import { logKey, planWeeks } from "@/lib/assignment";
import { requireRole } from "@/lib/session";

export default async function AthleteHome() {
  const athlete = await requireRole("athlete");

  const [assignment] = await db
    .select({ planId: trainingPlans.id, planName: trainingPlans.name })
    .from(planAssignments)
    .innerJoin(trainingPlans, eq(trainingPlans.id, planAssignments.planId))
    .where(and(eq(planAssignments.athleteId, athlete.id), isNull(planAssignments.archivedAt)))
    .limit(1);

  if (!assignment) {
    return (
      <Stack gap="sm" py="xl">
        <Title order={1} size="h2">
          Aún no tienes plan
        </Title>
        <Text c="dimmed">Tu entrenador todavía no te ha asignado un plan de entrenamiento.</Text>
      </Stack>
    );
  }

  // Archived blocks and sessions are not loggable, so the athlete never sees them here.
  const blocks = await db
    .select()
    .from(planBlocks)
    .where(and(eq(planBlocks.planId, assignment.planId), isNull(planBlocks.archivedAt)))
    .orderBy(asc(planBlocks.position));

  const blockIds = blocks.map((block) => block.id);
  const sessions = blockIds.length
    ? await db
        .select({
          id: trainingSessions.id,
          blockId: trainingSessions.blockId,
          position: trainingSessions.position,
          name: trainingSessions.name,
        })
        .from(trainingSessions)
        .where(and(inArray(trainingSessions.blockId, blockIds), isNull(trainingSessions.archivedAt)))
        .orderBy(asc(trainingSessions.position))
    : [];

  const completed = blockIds.length
    ? await db
        .select({ sessionId: logs.sessionId, blockId: logs.blockId, weekNumber: logs.weekNumber })
        .from(logs)
        .where(and(eq(logs.athleteId, athlete.id), inArray(logs.blockId, blockIds)))
    : [];
  const done = new Set(completed.map((c) => logKey(c.sessionId, c.blockId, c.weekNumber)));

  return (
    <Stack gap="lg">
      <Stack gap={2}>
        <Text size="sm" c="dimmed">
          Plan activo
        </Text>
        <Title order={1} size="h2">
          {assignment.planName}
        </Title>
      </Stack>

      {blocks.length === 0 ? (
        <Text c="dimmed">Sin semanas.</Text>
      ) : (
        planWeeks(blocks).map((week) => {
          const weekSessions = sessions.filter((session) => session.blockId === week.block.id);
          const weekDone = weekSessions.filter((session) =>
            done.has(logKey(session.id, week.block.id, week.weekNumber)),
          ).length;
          const pct = weekSessions.length ? (weekDone / weekSessions.length) * 100 : 0;

          return (
            <Stack key={`${week.block.id}:${week.weekNumber}`} gap="xs">
              <Group justify="space-between">
                <Stack gap={0}>
                  <Text fw={600}>Semana {week.globalWeek}</Text>
                  {week.block.name ? (
                    <Text size="sm" c="dimmed">
                      {week.block.name}
                    </Text>
                  ) : null}
                </Stack>
                <Badge variant="light">
                  {weekDone}/{weekSessions.length}
                </Badge>
              </Group>
              <Progress value={pct} size="sm" />

              {weekSessions.map((session) => {
                const isDone = done.has(logKey(session.id, week.block.id, week.weekNumber));
                return (
                  <Card key={session.id} withBorder radius="md" padding="md">
                    <Group justify="space-between" wrap="nowrap">
                      <Stack gap={0}>
                        <Text fw={500}>{session.name ?? `Sesión ${session.position}`}</Text>
                        <Text size="xs" c="dimmed">
                          {isDone ? "Completada" : "Pendiente"}
                        </Text>
                      </Stack>
                      {isDone ? (
                        <Badge color="teal">Hecha</Badge>
                      ) : (
                        <form action={completeSession.bind(null, session.id, week.block.id, week.weekNumber)}>
                          <Button type="submit" size="compact-md">
                            Marcar completada
                          </Button>
                        </form>
                      )}
                    </Group>
                  </Card>
                );
              })}
              {weekSessions.length === 0 ? (
                <Text size="sm" c="dimmed">
                  Sin sesiones.
                </Text>
              ) : null}
            </Stack>
          );
        })
      )}
    </Stack>
  );
}
