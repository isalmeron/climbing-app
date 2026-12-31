"use client";

import { Alert, Badge, Button, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { Notifications, notifications } from "@mantine/notifications";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { addBlock } from "@/actions/plans";
import type { ExerciseOption, WeekItem } from "./types";
import { WeekSection } from "./week-section";

export function PlanEditor({
  planId,
  archived,
  weeks,
  exerciseOptions,
}: {
  planId: string;
  archived: boolean;
  weeks: WeekItem[];
  exerciseOptions: ExerciseOption[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleAddWeek() {
    setBusy(true);
    try {
      await addBlock(planId);
    } catch (e) {
      notifications.show({ color: "red", title: "Error", message: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Stack gap="lg">
      <Notifications />
      {archived ? (
        <Alert color="yellow" title="Plan archivado">
          Este plan está archivado: se muestra en modo lectura.
        </Alert>
      ) : null}
      <Group justify="space-between" align="center">
        <Title order={1} size="h2">
          Semanas
        </Title>
        {archived ? (
          <Badge variant="light" color="gray">
            Archivado
          </Badge>
        ) : (
          <Button size="md" loading={busy} disabled={busy} onClick={() => void handleAddWeek()}>
            Añadir semana
          </Button>
        )}
      </Group>

      {weeks.length === 0 ? (
        <Text c="dimmed">Añade la primera semana para empezar a estructurar el plan.</Text>
      ) : (
        weeks.map((week) => (
          <WeekSection
            key={week.id}
            week={week}
            archived={archived}
            exerciseOptions={exerciseOptions}
            onRefresh={() => router.refresh()}
          />
        ))
      )}

      {weeks.length === 0 && !archived ? (
        <Paper withBorder p="md" radius="md">
          <Text size="sm" c="dimmed">
            Cada semana agrupa sesiones, y cada sesión agrupa ejercicios con series y repeticiones.
          </Text>
        </Paper>
      ) : null}
    </Stack>
  );
}
