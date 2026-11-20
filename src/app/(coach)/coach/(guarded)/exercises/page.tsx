import { Badge, Card, Group, Stack, Text, Title } from "@mantine/core";
import { asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { exercises, tags } from "@/db/schema";
import { requireRole } from "@/lib/session";
import { labelForTag } from "@/lib/tag-vocabulary";
import { ProposalExerciseForm } from "./_components/proposal-form";

export default async function CoachExercises() {
  const coach = await requireRole("coach");

  const [mine, catalog, tagRows] = await Promise.all([
    db
      .select()
      .from(exercises)
      .where(eq(exercises.authorCoachId, coach.id))
      // Proposals in review first, newest first.
      .orderBy(sql`case when ${exercises.status} = 'draft' then 0 else 1 end`, desc(exercises.createdAt)),
    db.select().from(exercises).where(eq(exercises.status, "accepted")).orderBy(asc(exercises.name)),
    db.select().from(tags).orderBy(asc(tags.sort)),
  ]);

  const tagOptions = tagRows.map((tag) => ({ value: tag.id, label: labelForTag(tag) }));
  const draftCount = mine.filter((exercise) => exercise.status === "draft").length;

  return (
    <Stack gap="lg">
      <Title order={1} size="h2">
        Ejercicios
      </Title>

      <ProposalExerciseForm tagOptions={tagOptions} />

      <Stack gap="xs">
        <Group justify="space-between">
          <Text fw={600}>Mis propuestas</Text>
          <Badge variant="light" color={draftCount > 0 ? "orange" : "gray"}>
            {draftCount} en revisión
          </Badge>
        </Group>
        {mine.length === 0 ? (
          <Text size="sm" c="dimmed">
            Aún no has propuesto ningún ejercicio.
          </Text>
        ) : (
          mine.map((exercise) => (
            <Card key={exercise.id} withBorder radius="md" padding="md">
              <Stack gap={2}>
                <Group>
                  <Text fw={500}>{exercise.name}</Text>
                  {exercise.status === "draft" ? (
                    <Badge color="orange" variant="light">
                      En revisión
                    </Badge>
                  ) : (
                    <Badge color="green" variant="light">
                      Aceptada
                    </Badge>
                  )}
                </Group>
                <Text size="sm" c="dimmed">
                  {exercise.description}
                </Text>
              </Stack>
            </Card>
          ))
        )}
      </Stack>

      <Stack gap="xs">
        <Text fw={600}>Catálogo ({catalog.length})</Text>
        {catalog.length === 0 ? (
          <Text size="sm" c="dimmed">
            Todavía no hay ejercicios aceptados en el catálogo.
          </Text>
        ) : (
          catalog.slice(0, 20).map((exercise) => (
            <Card key={exercise.id} withBorder radius="md" padding="md">
              <Stack gap={2}>
                <Text fw={500}>{exercise.name}</Text>
                <Text size="sm" c="dimmed">
                  {exercise.description}
                </Text>
              </Stack>
            </Card>
          ))
        )}
      </Stack>
    </Stack>
  );
}
