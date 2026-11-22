import { Badge, Button, Card, Divider, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { and, asc, eq, isNull, ne } from "drizzle-orm";
import { createInviteLinkForm } from "@/actions/invite";
import { TransferAthleteModal } from "@/app/(coach)/coach/(guarded)/_components/transfer-athlete-modal";
import { AthleteAssignForm } from "@/app/(coach)/coach/(guarded)/plans/_components/athlete-assign-form";
import { LinkButton } from "@/components/link-button";
import { db } from "@/db";
import { athleteCoach, planAssignments, trainingPlans, users } from "@/db/schema";
import { displayName } from "@/lib/name";
import { requireRole } from "@/lib/session";

export default async function CoachHome() {
  const coach = await requireRole("coach");

  const athletes = await db
    .select({
      id: users.id,
      name: users.name,
      firstName: users.firstName,
      lastName: users.lastName,
      email: users.email,
      planId: trainingPlans.id,
      planName: trainingPlans.name,
    })
    .from(athleteCoach)
    .innerJoin(users, eq(users.id, athleteCoach.athleteId))
    .leftJoin(
      planAssignments,
      and(eq(planAssignments.athleteId, athleteCoach.athleteId), isNull(planAssignments.archivedAt)),
    )
    .leftJoin(trainingPlans, eq(trainingPlans.id, planAssignments.planId))
    .where(eq(athleteCoach.coachId, coach.id));

  const plans = await db
    .select()
    .from(trainingPlans)
    .where(and(eq(trainingPlans.coachId, coach.id), isNull(trainingPlans.archivedAt)));

  const planOptions = plans.map((plan) => ({ id: plan.id, name: plan.name }));

  const otherCoaches = await db
    .select({
      id: users.id,
      email: users.email,
      firstName: users.firstName,
      lastName: users.lastName,
      name: users.name,
    })
    .from(users)
    .where(and(eq(users.role, "coach"), isNull(users.deactivatedAt), ne(users.id, coach.id)))
    .orderBy(asc(users.createdAt));

  const coachOptions = otherCoaches.map((other) => ({ id: other.id, label: displayName(other) }));

  return (
    <Stack gap="lg">
      <Title order={1} size="h2">
        Tus deportistas
      </Title>

      <Paper withBorder p="md" radius="md">
        <Stack gap="xs">
          <Text fw={600}>Invitar a un deportista</Text>
          <Text size="sm" c="dimmed">
            Genera un enlace de un solo uso y compártelo. Al registrarse quedará vinculado a ti.
          </Text>
          <form action={createInviteLinkForm}>
            <Button type="submit" size="md" fullWidth>
              Generar enlace de invitación
            </Button>
          </form>
        </Stack>
      </Paper>

      {athletes.length === 0 ? (
        <Text c="dimmed">Todavía no tienes deportistas.</Text>
      ) : (
        <Stack gap="sm">
          {athletes.map((athlete, index) => (
            <Card key={athlete.id} withBorder radius="md" padding="md">
              <Stack gap={4}>
                <Text
                  fw={600}
                  component="a"
                  href={`/coach/athletes/${athlete.id}`}
                  style={{ color: "inherit", textDecoration: "none" }}
                >
                  {displayName(athlete)}
                </Text>
                <Text size="sm" c="dimmed">
                  {athlete.email}
                </Text>
                {athlete.planName ? (
                  <Badge variant="light">{athlete.planName}</Badge>
                ) : (
                  <Badge variant="light" color="orange">
                    Sin plan asignado
                  </Badge>
                )}
                <AthleteAssignForm
                  athleteId={athlete.id}
                  plans={planOptions}
                  currentPlanId={athlete.planId}
                  mountNotifications={index === 0}
                />
                <TransferAthleteModal
                  athleteId={athlete.id}
                  athleteName={displayName(athlete)}
                  coaches={coachOptions}
                />
              </Stack>
            </Card>
          ))}
        </Stack>
      )}

      <Divider />

      <Group justify="space-between">
        <Title order={2} size="h3">
          Tus planes
        </Title>
        <Text size="sm" c="dimmed">
          {plans.length} activos
        </Text>
        <LinkButton href="/coach/plans" variant="light" size="compact-sm">
          Gestionar planes
        </LinkButton>
      </Group>

      {plans.length === 0 ? (
        <Text c="dimmed">Crea tu primer plan para empezar.</Text>
      ) : (
        <Stack gap="xs">
          {plans.map((plan) => (
            <Card key={plan.id} withBorder radius="md" padding="md">
              <Text fw={600}>{plan.name}</Text>
              {plan.description ? (
                <Text size="sm" c="dimmed">
                  {plan.description}
                </Text>
              ) : null}
            </Card>
          ))}
        </Stack>
      )}

      <LinkButton href="/coach/exercises" variant="light" size="md">
        Mis ejercicios y borradores
      </LinkButton>
    </Stack>
  );
}
