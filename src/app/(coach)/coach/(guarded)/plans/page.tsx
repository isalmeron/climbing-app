import { Divider, Group, Stack, Text, Title } from "@mantine/core";
import { desc, eq } from "drizzle-orm";
import { LinkButton } from "@/components/link-button";
import { db } from "@/db";
import { trainingPlans } from "@/db/schema";
import { requireRole } from "@/lib/session";
import { CreatePlanForm } from "./_components/create-plan-form";
import { PlanCard } from "./_components/plan-card";

const dateFormat = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric" });

export default async function CoachPlansPage() {
  const coach = await requireRole("coach");

  const plans = await db
    .select()
    .from(trainingPlans)
    .where(eq(trainingPlans.coachId, coach.id))
    .orderBy(desc(trainingPlans.createdAt));

  const active = plans.filter((plan) => plan.archivedAt === null);
  const archived = plans.filter((plan) => plan.archivedAt !== null);

  return (
    <Stack gap="lg">
      <Title order={1} size="h2">
        Tus planes
      </Title>

      <CreatePlanForm />

      <Group justify="space-between">
        <Title order={2} size="h3">
          Planes activos
        </Title>
        <Text size="sm" c="dimmed">
          {active.length} activos
        </Text>
      </Group>

      {active.length === 0 ? (
        <Text c="dimmed">Todavía no tienes planes. Crea el primero con el formulario de arriba.</Text>
      ) : (
        <Stack gap="sm">
          {active.map((plan) => (
            <PlanCard
              key={plan.id}
              plan={{
                id: plan.id,
                name: plan.name,
                description: plan.description,
                createdAtLabel: dateFormat.format(plan.createdAt),
              }}
            />
          ))}
        </Stack>
      )}

      {archived.length > 0 ? (
        <>
          <Divider />
          <Group justify="space-between">
            <Title order={2} size="h3">
              Archivados
            </Title>
            <Text size="sm" c="dimmed">
              {archived.length} archivados
            </Text>
          </Group>
          <Stack gap="sm">
            {archived.map((plan) => (
              <PlanCard
                key={plan.id}
                archived
                plan={{
                  id: plan.id,
                  name: plan.name,
                  description: plan.description,
                  createdAtLabel: dateFormat.format(plan.createdAt),
                }}
              />
            ))}
          </Stack>
        </>
      ) : null}

      <LinkButton href="/coach" variant="light" size="md">
        Volver al inicio
      </LinkButton>
    </Stack>
  );
}
