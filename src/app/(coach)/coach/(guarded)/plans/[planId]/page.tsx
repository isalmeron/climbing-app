import { Paper, Stack, Text, Title } from "@mantine/core";
import { asc, eq, inArray } from "drizzle-orm";
import { notFound } from "next/navigation";
import { LinkButton } from "@/components/link-button";
import { db } from "@/db";
import { exercises, planWeeks, sessionExercises, trainingPlans, trainingSessions } from "@/db/schema";
import { requireRole } from "@/lib/session";
import { PlanEditor } from "./_components/plan-editor";
import type { SessionItem, WeekItem } from "./_components/types";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function PlanEditorPage({ params }: { params: Promise<{ planId: string }> }) {
  const coach = await requireRole("coach");
  const { planId } = await params;
  if (!UUID_RE.test(planId)) notFound();

  const [plan] = await db.select().from(trainingPlans).where(eq(trainingPlans.id, planId));
  if (!plan || plan.coachId !== coach.id) notFound();

  const weeks = await db.select().from(planWeeks).where(eq(planWeeks.planId, planId)).orderBy(asc(planWeeks.position));

  const weekIds = weeks.map((week) => week.id);
  const sessions = weekIds.length
    ? await db
        .select({
          id: trainingSessions.id,
          weekId: trainingSessions.weekId,
          position: trainingSessions.position,
          name: trainingSessions.name,
        })
        .from(trainingSessions)
        .where(inArray(trainingSessions.weekId, weekIds))
        .orderBy(asc(trainingSessions.position))
    : [];

  const sessionIds = sessions.map((session) => session.id);
  const sessionExercisesRows = sessionIds.length
    ? await db
        .select({
          id: sessionExercises.id,
          sessionId: sessionExercises.sessionId,
          position: sessionExercises.position,
          reps: sessionExercises.reps,
          sets: sessionExercises.sets,
          notes: sessionExercises.notes,
          exerciseName: exercises.name,
        })
        .from(sessionExercises)
        .innerJoin(exercises, eq(exercises.id, sessionExercises.exerciseId))
        .where(inArray(sessionExercises.sessionId, sessionIds))
        .orderBy(asc(sessionExercises.position))
    : [];

  const catalog = await db
    .select({ id: exercises.id, name: exercises.name })
    .from(exercises)
    .where(eq(exercises.status, "accepted"))
    .orderBy(asc(exercises.name));

  const weekItems: WeekItem[] = weeks.map((week) => {
    const weekSessions: SessionItem[] = sessions
      .filter((session) => session.weekId === week.id)
      .map((session) => ({
        id: session.id,
        position: session.position,
        name: session.name,
        exercises: sessionExercisesRows
          .filter((item) => item.sessionId === session.id)
          .map((item) => ({
            id: item.id,
            exerciseName: item.exerciseName,
            reps: item.reps,
            sets: item.sets,
            notes: item.notes,
          })),
      }));
    return { id: week.id, position: week.position, name: week.name, sessions: weekSessions };
  });

  return (
    <Stack gap="lg">
      <LinkButton href="/coach/plans" variant="subtle" size="sm" style={{ alignSelf: "flex-start" }}>
        Volver a mis planes
      </LinkButton>

      <Paper withBorder p="md" radius="md">
        <Stack gap={4}>
          <Title order={1} size="h2">
            {plan.name}
          </Title>
          {plan.description ? (
            <Text size="sm" c="dimmed">
              {plan.description}
            </Text>
          ) : null}
        </Stack>
      </Paper>

      <PlanEditor planId={plan.id} archived={plan.archivedAt !== null} weeks={weekItems} exerciseOptions={catalog} />
    </Stack>
  );
}
