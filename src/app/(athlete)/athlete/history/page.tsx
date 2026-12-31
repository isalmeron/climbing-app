import { Badge, Card, Divider, Group, Progress, Stack, Text, Title } from "@mantine/core";
import { and, asc, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { LinkButton } from "@/components/link-button";
import { db } from "@/db";
import { logs, type PlanBlock, planAssignments, planBlocks, trainingPlans, trainingSessions } from "@/db/schema";
import { adherenceRate, expectedSessions, isWeekComplete, logKey, type PlanWeek, planWeeks } from "@/lib/assignment";
import { completionDateLabel } from "@/lib/progress";
import { requireRole } from "@/lib/session";

const dateFormat = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric" });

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
  const isLogged = (session: SessionRow, week: PlanWeek<PlanBlock>) =>
    doneAt.has(logKey(session.id, week.block.id, week.weekNumber));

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
        const planBlocksOfPlan = blocks.filter((block) => block.planId === assignment.planId);
        const blockIdsOfPlan = new Set(planBlocksOfPlan.map((block) => block.id));
        const planSessions = sessions.filter((session) => blockIdsOfPlan.has(session.blockId));
        const weeks = planWeeks(planBlocksOfPlan, loggedWeeks);
        const totals = weeks.reduce(
          (acc, week) => {
            const expected = expectedSessions(week, planSessions);
            acc.total += expected.length;
            acc.completed += expected.filter((session) => isLogged(session, week)).length;
            return acc;
          },
          { total: 0, completed: 0 },
        );
        const overallRate = adherenceRate(totals.total, totals.completed);

        return (
          <Card key={assignment.planId} withBorder radius="md" padding="md">
            <Stack gap="sm">
              <Group justify="space-between">
                <Text fw={600}>{assignment.planName}</Text>
                <Badge variant="light" color={isWeekComplete(totals.total, totals.completed) ? "green" : "orange"}>
                  {overallRate}% de adherencia
                </Badge>
              </Group>
              <Text size="sm" c="dimmed">
                del {dateFormat.format(assignment.startedAt)} al{" "}
                {dateFormat.format(assignment.archivedAt ?? assignment.startedAt)}
              </Text>
              <Progress value={overallRate} size="sm" />

              {weeks.length === 0 ? (
                <Text size="sm" c="dimmed">
                  Sin semanas.
                </Text>
              ) : (
                weeks.map((week, index) => {
                  const weekSessions = planSessions.filter((session) => session.blockId === week.block.id);
                  const expected = expectedSessions(week, weekSessions);
                  const completedInWeek = expected.filter((session) => isLogged(session, week)).length;
                  const rate = adherenceRate(expected.length, completedInWeek);
                  const complete = isWeekComplete(expected.length, completedInWeek);

                  return (
                    <Stack
                      key={`${week.block.id}:${week.weekNumber}`}
                      gap="xs"
                      opacity={week.block.archivedAt || week.hidden ? 0.6 : 1}
                    >
                      {index > 0 ? <Divider /> : null}
                      <Group justify="space-between">
                        <Stack gap={0}>
                          <Text fw={500} size="sm">
                            Semana {week.globalWeek ?? week.weekNumber}
                          </Text>
                          {week.block.name ? (
                            <Text size="xs" c="dimmed">
                              {week.block.name}
                            </Text>
                          ) : null}
                        </Stack>
                        <Group gap="xs">
                          {week.block.archivedAt || week.hidden ? (
                            <Badge variant="light" color="gray">
                              Archivado
                            </Badge>
                          ) : null}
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
                          Sin sesiones.
                        </Text>
                      ) : (
                        <Stack gap="xs">
                          {weekSessions.map((session) => {
                            const completedAt = doneAt.get(logKey(session.id, week.block.id, week.weekNumber));
                            return (
                              <Group key={session.id} justify="space-between">
                                <Text size="sm" c={session.archivedAt ? "dimmed" : undefined}>
                                  {session.name ?? `Sesión ${session.position}`}
                                </Text>
                                <Badge variant="light" color={completedAt ? "teal" : "gray"}>
                                  {completedAt
                                    ? `Completada · ${completionDateLabel(completedAt)}`
                                    : session.archivedAt
                                      ? "Archivada"
                                      : "Pendiente"}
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
