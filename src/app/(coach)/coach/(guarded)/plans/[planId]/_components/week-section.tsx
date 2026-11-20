"use client";

import { Button, Group, Paper, Stack, Text, TextInput, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useState } from "react";
import { addSession } from "@/actions/plans";
import { SessionSection } from "./session-section";
import type { ExerciseOption, WeekItem } from "./types";

export function WeekSection({
  week,
  archived,
  exerciseOptions,
  onRefresh,
}: {
  week: WeekItem;
  archived: boolean;
  exerciseOptions: ExerciseOption[];
  onRefresh: () => void;
}) {
  const [sessionName, setSessionName] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleAddSession() {
    setBusy(true);
    try {
      await addSession(week.id, sessionName.trim() || undefined);
      setSessionName("");
      onRefresh();
    } catch (e) {
      notifications.show({ color: "red", title: "Error", message: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="md">
        <Title order={2} size="h3">
          {week.name ?? `Semana ${week.position}`}
        </Title>

        {week.sessions.length === 0 ? (
          <Text c="dimmed">Todavía no hay sesiones en esta semana.</Text>
        ) : (
          <Stack gap="sm">
            {week.sessions.map((session) => (
              <SessionSection
                key={session.id}
                session={session}
                archived={archived}
                exerciseOptions={exerciseOptions}
                onRefresh={onRefresh}
              />
            ))}
          </Stack>
        )}

        {!archived ? (
          <Group gap="sm" align="flex-end">
            <TextInput
              label="Nueva sesión"
              placeholder="Nombre de la sesión (opcional)"
              value={sessionName}
              onChange={(e) => setSessionName(e.currentTarget.value)}
              disabled={busy}
            />
            <Button variant="light" size="md" loading={busy} disabled={busy} onClick={() => void handleAddSession()}>
              Añadir sesión
            </Button>
          </Group>
        ) : null}
      </Stack>
    </Paper>
  );
}
