import { Badge, Button, Card, Group, Progress, Stack, Text, Title } from "@mantine/core";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { completeSession } from "@/actions/logs";
import { ProgressPanel } from "@/app/(athlete)/athlete/_components/progress-panel";
import { db } from "@/db";
import { logs, planAssignments, planBlocks, trainingPlans, trainingSessions } from "@/db/schema";
import { logKey, planWeeks } from "@/lib/assignment";
import { completedInLastDays, completionDateLabel, planWeekStreak, realWeekBuckets } from "@/lib/progress";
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
        .select({
          sessionId: logs.sessionId,
          blockId: logs.blockId,
          weekNumber: logs.weekNumber,
          completedAt: logs.completedAt,
        })
        .from(logs)
        .where(and(eq(logs.athleteId, athlete.id), inArray(logs.blockId, blockIds)))
    : [];
  const doneAt = new Map(completed.map((c) => [logKey(c.sessionId, c.blockId, c.weekNumber), c.completedAt]));
  const isDone = (sessionId: string, blockId: string, weekNumber: number) =>
    doneAt.has(logKey(sessionId, blockId, weekNumber));

  // planWeeks over active blocks only: hidden weeks and archived blocks are not
  // part of the active plan's current expectation, so they stay out of the totals.
  const weeks = planWeeks(blocks).map((week) => {
    const weekSessions = sessions.filter((session) => session.blockId === week.block.id);
    const weekDone = weekSessions.filter((session) => isDone(session.id, week.block.id, week.weekNumber));
    return { week, weekSessions, weekDone };
  });
  const totalSessions = weeks.reduce((sum, w) => sum + w.weekSessions.length, 0);
  const completedSessions = weeks.reduce((sum, w) => sum + w.weekDone.length, 0);
  const streak = planWeekStreak(
    weeks.map((w) => w.weekDone.length === w.weekSessions.length),
    weeks.map((w) => w.weekSessions.length),
  );
  const now = new Date();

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

      <ProgressPanel
        hasLogs={completed.length > 0}
        totalSessions={totalSessions}
        completedSessions={completedSessions}
        last7={completedInLastDays(completed, now, 7)}
        last30={completedInLastDays(completed, now, 30)}
        streak={streak}
        buckets={realWeekBuckets(completed, now, 4)}
      />

      {blocks.length === 0 ? (
        <Text c="dimmed">Sin semanas.</Text>
      ) : (
        weeks.map(({ week, weekSessions, weekDone }) => {
          const pct = weekSessions.length ? (weekDone.length / weekSessions.length) * 100 : 0;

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
                  {weekDone.length}/{weekSessions.length}
                </Badge>
              </Group>
              <Progress value={pct} size="sm" />

              {weekSessions.map((session) => {
                const completedAt = doneAt.get(logKey(session.id, week.block.id, week.weekNumber));
                return (
                  <Card key={session.id} withBorder radius="md" padding="md">
                    <Group justify="space-between" wrap="nowrap">
                      <Stack gap={0}>
                        <Text fw={500}>{session.name ?? `Sesión ${session.position}`}</Text>
                        <Text size="xs" c="dimmed">
                          {completedAt ? `Completada · ${completionDateLabel(completedAt)}` : "Pendiente"}
                        </Text>
                      </Stack>
                      {completedAt ? (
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
