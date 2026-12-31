import { Badge, Card, Group, Stack, Text, Title } from "@mantine/core";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { LinkButton } from "@/components/link-button";
import { db } from "@/db";
import { athleteCoach, logs, planAssignments, planBlocks, trainingPlans, trainingSessions, users } from "@/db/schema";
import { adherenceRate, isWeekComplete } from "@/lib/assignment";
import { displayName } from "@/lib/name";
import { requireRole } from "@/lib/session";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

  const weeks = await db
    .select()
    .from(planBlocks)
    .where(eq(planBlocks.planId, assignment.planId))
    .orderBy(asc(planBlocks.position));

  const blockIds = weeks.map((week) => week.id);
  const sessions = blockIds.length
    ? await db
        .select({ id: trainingSessions.id, blockId: trainingSessions.blockId, name: trainingSessions.name })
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
            .where(and(eq(logs.athleteId, athleteId), inArray(logs.sessionId, sessionIds)))
        ).map((log) => log.sessionId)
      : [],
  );

  return (
    <Stack gap="lg">
      <Title order={1} size="h2">
        {displayName(athlete)}
      </Title>
      <Text size="sm" c="dimmed">
        Plan activo: {assignment.planName}
      </Text>

      {weeks.map((week, index) => {
        const weekSessions = sessions.filter((session) => session.blockId === week.id);
        const completed = weekSessions.filter((session) => completedSessionIds.has(session.id)).length;
        const rate = adherenceRate(weekSessions.length, completed);
        const complete = isWeekComplete(weekSessions.length, completed);

        return (
          <Card key={week.id} withBorder radius="md" padding="md">
            <Stack gap="sm">
              <Group justify="space-between">
                <Text fw={600}>{week.name ?? `Semana ${index + 1}`}</Text>
                <Group gap="xs">
                  <Badge variant="light" color={complete ? "green" : "orange"}>
                    {complete ? "Semana completa" : `${rate}% de adherencia`}
                  </Badge>
                </Group>
              </Group>
              {weekSessions.length === 0 ? (
                <Text size="sm" c="dimmed">
                  Sin sesiones esta semana.
                </Text>
              ) : (
                <Stack gap="xs">
                  {weekSessions.map((session, sessionIndex) => {
                    const sessionCompleted = completedSessionIds.has(session.id);
                    return (
                      <Group key={session.id} justify="space-between">
                        <Text size="sm">{session.name ?? `Sesión ${sessionIndex + 1}`}</Text>
                        <Badge variant="light" color={sessionCompleted ? "green" : "gray"}>
                          {sessionCompleted ? "Completada" : "Pendiente"}
                        </Badge>
                      </Group>
                    );
                  })}
                </Stack>
              )}
            </Stack>
          </Card>
        );
      })}
    </Stack>
  );
}
