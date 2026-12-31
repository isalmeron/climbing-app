import { Badge, Card, Group, Stack, Text, Title } from "@mantine/core";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ProgressPanel } from "@/app/(athlete)/athlete/_components/progress-panel";
import { LinkButton } from "@/components/link-button";
import { db } from "@/db";
import {
  athleteCoach,
  logs,
  type PlanBlock,
  planAssignments,
  planBlocks,
  trainingPlans,
  trainingSessions,
  users,
} from "@/db/schema";
import { adherenceRate, expectedSessions, isWeekComplete, logKey, type PlanWeek, planWeeks } from "@/lib/assignment";
import { displayName } from "@/lib/name";
import { completedInLastDays, completionDateLabel, planWeekStreak, realWeekBuckets } from "@/lib/progress";
import { requireRole } from "@/lib/session";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type SessionRow = {
  id: string;
  blockId: string;
  position: number;
  name: string | null;
  archivedAt: Date | null;
};

export default async function AthleteDetailPage({ params }: { params: Promise<{ athleteId: string }> }) {
  const coach = await requireRole("coach");
  const { athleteId } = await params;
  if (!UUID_RE.test(athleteId)) notFound();

  const [link] = await db
    .select({ coachId: athleteCoach.coachId })
    .from(athleteCoach)
    .where(eq(athleteCoach.athleteId, athleteId));
  if (!link || link.coachId !== coach.id) notFound();

  const [athlete] = await db
    .select({
      id: users.id,
      name: users.name,
      firstName: users.firstName,
      lastName: users.lastName,
      email: users.email,
    })
    .from(users)
    .where(eq(users.id, athleteId));
  if (!athlete) notFound();

  const [assignment] = await db
    .select({ planId: planAssignments.planId, planName: trainingPlans.name })
    .from(planAssignments)
    .innerJoin(trainingPlans, eq(trainingPlans.id, planAssignments.planId))
    .where(and(eq(planAssignments.athleteId, athleteId), isNull(planAssignments.archivedAt)));

  if (!assignment) {
    return (
      <Stack gap="lg">
        <Title order={1} size="h2">
          {displayName(athlete)}
        </Title>
        <Stack gap="sm">
          <Text c="dimmed">Sin plan activo</Text>
          <Text size="sm" c="dimmed">
            Asigna un plan desde el panel para seguir su adherencia.
          </Text>
          <LinkButton href="/coach" variant="light" size="compact-sm">
            Volver al panel
          </LinkButton>
        </Stack>
      </Stack>
    );
  }

  // Archived blocks stay visible to the coach with their logs (ADR 0006).
  const blocks = await db
    .select()
    .from(planBlocks)
    .where(eq(planBlocks.planId, assignment.planId))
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
        .where(and(eq(logs.athleteId, athleteId), inArray(logs.blockId, blockIds)))
    : [];
  const doneAt = new Map(completed.map((log) => [logKey(log.sessionId, log.blockId, log.weekNumber), log.completedAt]));
  const loggedWeeks: Record<string, number[]> = {};
  for (const log of completed) (loggedWeeks[log.blockId] ??= []).push(log.weekNumber);
  const isLogged = (session: SessionRow, week: PlanWeek<PlanBlock>) =>
    doneAt.has(logKey(session.id, week.block.id, week.weekNumber));

  // Hidden weeks and archived blocks are not part of the active plan's current
  // expectation, so they stay out of the panel's totals and streak.
  const activeWeeks = planWeeks(blocks, loggedWeeks).filter((week) => !week.hidden && !week.block.archivedAt);
  const totalSessions = activeWeeks.reduce((sum, week) => sum + expectedSessions(week, sessions).length, 0);
  const completedSessions = activeWeeks.reduce(
    (sum, week) => sum + expectedSessions(week, sessions).filter((session) => isLogged(session, week)).length,
    0,
  );
  const streak = planWeekStreak(
    activeWeeks.map((week) => expectedSessions(week, sessions).every((session) => isLogged(session, week))),
    activeWeeks.map((week) => expectedSessions(week, sessions).length),
  );
  const now = new Date();

  return (
    <Stack gap="lg">
      <Title order={1} size="h2">
        {displayName(athlete)}
      </Title>
      <Text size="sm" c="dimmed">
        Plan activo: {assignment.planName}
      </Text>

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
        planWeeks(blocks, loggedWeeks).map((week) => {
          const weekSessions = sessions.filter((session) => session.blockId === week.block.id);
          const expected = expectedSessions(week, weekSessions);
          const completedCount = expected.filter((session) => isLogged(session, week)).length;
          const rate = adherenceRate(expected.length, completedCount);
          const complete = isWeekComplete(expected.length, completedCount);

          return (
            <Card
              key={`${week.block.id}:${week.weekNumber}`}
              withBorder
              radius="md"
              padding="md"
              opacity={week.block.archivedAt || week.hidden ? 0.6 : 1}
            >
              <Stack gap="sm">
                <Group justify="space-between">
                  <Stack gap={0}>
                    <Text fw={600}>Semana {week.globalWeek ?? week.weekNumber}</Text>
                    {week.block.name ? (
                      <Text size="sm" c="dimmed">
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
                    <Badge variant="light" color={complete ? "green" : "orange"}>
                      {complete ? "Semana completa" : `${rate}% de adherencia`}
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
                          <Badge variant="light" color={completedAt ? "green" : "gray"}>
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
            </Card>
          );
        })
      )}
    </Stack>
  );
}
