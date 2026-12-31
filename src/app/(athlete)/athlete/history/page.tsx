import { Badge, Card, Divider, Group, Progress, Stack, Text, Title } from "@mantine/core";
import { and, asc, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { LinkButton } from "@/components/link-button";
import { db } from "@/db";
import { logs, planAssignments, planBlocks, trainingPlans, trainingSessions } from "@/db/schema";
import { adherenceRate, isWeekComplete } from "@/lib/assignment";
import { requireRole } from "@/lib/session";

const dateFormat = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric" });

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
  const weeks = await db
    .select()
    .from(planBlocks)
    .where(inArray(planBlocks.planId, planIds))
    .orderBy(asc(planBlocks.position));

  const blockIds = weeks.map((week) => week.id);
  const sessions = blockIds.length
    ? await db
        .select({
          id: trainingSessions.id,
          blockId: trainingSessions.blockId,
          position: trainingSessions.position,
          name: trainingSessions.name,
        })
        .from(trainingSessions)
        .where(inArray(trainingSessions.blockId, blockIds))
        .orderBy(asc(trainingSessions.position))
    : [];

  const sessionIds = sessions.map((session) => session.id);
  const completedSessionIds = new Set(
    sessionIds.length
      ? (
          await db
            .select({ sessionId: logs.sessionId })
            .from(logs)
            .where(and(eq(logs.athleteId, athlete.id), inArray(logs.sessionId, sessionIds)))
        ).map((log) => log.sessionId)
      : [],
  );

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

      {assignments.map((assignment) => {
        const planBlocksOfPlan = weeks.filter((week) => week.planId === assignment.planId);
        const planSessions = sessions.filter((session) => planBlocksOfPlan.some((week) => week.id === session.blockId));
        const totalSessions = planSessions.length;
        const completedSessions = planSessions.filter((session) => completedSessionIds.has(session.id)).length;
        const overallRate = adherenceRate(totalSessions, completedSessions);

        return (
          <Card key={assignment.planId} withBorder radius="md" padding="md">
            <Stack gap="sm">
              <Group justify="space-between">
                <Text fw={600}>{assignment.planName}</Text>
                <Badge variant="light" color={isWeekComplete(totalSessions, completedSessions) ? "green" : "orange"}>
                  {overallRate}% de adherencia
                </Badge>
              </Group>
              <Text size="sm" c="dimmed">
                del {dateFormat.format(assignment.startedAt)} al{" "}
                {dateFormat.format(assignment.archivedAt ?? assignment.startedAt)}
              </Text>
              <Progress value={overallRate} size="sm" />

              {planBlocksOfPlan.length === 0 ? (
                <Text size="sm" c="dimmed">
                  Sin semanas.
                </Text>
              ) : (
                planBlocksOfPlan.map((week, index) => {
                  const weekSessions = sessions.filter((session) => session.blockId === week.id);
                  const completed = weekSessions.filter((session) => completedSessionIds.has(session.id)).length;
                  const rate = adherenceRate(weekSessions.length, completed);
                  const complete = isWeekComplete(weekSessions.length, completed);

                  return (
                    <Stack key={week.id} gap="xs">
                      {index > 0 ? <Divider /> : null}
                      <Group justify="space-between">
                        <Text fw={500} size="sm">
                          {week.name ?? `Semana ${week.position}`}
                        </Text>
                        <Group gap="xs">
                          {complete ? (
                            <Badge variant="light" color="green">
                              Semana completa
                            </Badge>
                          ) : null}
                          <Badge variant="light" color={complete ? "green" : "orange"}>
                            {rate}% de adherencia
                          </Badge>
                        </Group>
                      </Group>
                      {weekSessions.length === 0 ? (
                        <Text size="sm" c="dimmed">
                          Sin sesiones
                        </Text>
                      ) : (
                        <Stack gap="xs">
                          {weekSessions.map((session) => {
                            const sessionCompleted = completedSessionIds.has(session.id);
                            return (
                              <Group key={session.id} justify="space-between">
                                <Text size="sm">{session.name ?? `Sesión ${session.position}`}</Text>
                                <Badge variant="light" color={sessionCompleted ? "teal" : "gray"}>
                                  {sessionCompleted ? "Completada" : "Pendiente"}
                                </Badge>
                              </Group>
                            );
                          })}
                        </Stack>
                      )}
                    </Stack>
                  );
                })
              )}
            </Stack>
          </Card>
        );
      })}
    </Stack>
  );
}
