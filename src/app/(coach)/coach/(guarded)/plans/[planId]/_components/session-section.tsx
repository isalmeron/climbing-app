"use client";

import { Button, Group, NumberInput, Paper, Select, Stack, Text, TextInput, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useState } from "react";
import { addExerciseToSession, removeSessionExercise } from "@/actions/plans";
import type { ExerciseOption, SessionItem } from "./types";

const DEFAULT_REPS = 10;
const DEFAULT_SETS = 3;

export function SessionSection({
  session,
  archived,
  exerciseOptions,
  onRefresh,
}: {
  session: SessionItem;
  archived: boolean;
  exerciseOptions: ExerciseOption[];
  onRefresh: () => void;
}) {
  const [exerciseId, setExerciseId] = useState<string | null>(null);
  const [reps, setReps] = useState<string | number>(DEFAULT_REPS);
  const [sets, setSets] = useState<string | number>(DEFAULT_SETS);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const canAdd = exerciseId !== null && typeof reps === "number" && reps >= 1 && typeof sets === "number" && sets >= 1;

  async function handleAddExercise() {
    if (!canAdd || typeof reps !== "number" || typeof sets !== "number") return;
    setBusy(true);
    try {
      await addExerciseToSession({
        sessionId: session.id,
        exerciseId,
        reps,
        sets,
        notes: notes.trim() || undefined,
      });
      setExerciseId(null);
      setNotes("");
      setReps(DEFAULT_REPS);
      setSets(DEFAULT_SETS);
      onRefresh();
    } catch (e) {
      notifications.show({ color: "red", title: "Error", message: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(id: string) {
    setRemovingId(id);
    try {
      await removeSessionExercise(id);
      onRefresh();
    } catch (e) {
      notifications.show({ color: "red", title: "Error", message: (e as Error).message });
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="sm">
        <Title order={3} size="h4">
          {session.name ?? `Sesión ${session.position}`}
        </Title>

        {session.exercises.length === 0 ? (
          <Text c="dimmed">Todavía no hay ejercicios en esta sesión.</Text>
        ) : (
          <Stack gap="xs">
            {session.exercises.map((item) => (
              <Group key={item.id} justify="space-between" gap="sm" wrap="nowrap">
                <Stack gap={2}>
                  <Text fw={500}>{item.exerciseName}</Text>
                  <Text size="sm" c="dimmed">
                    {item.reps ?? "—"} reps × {item.sets ?? "—"} series
                    {item.notes ? ` · ${item.notes}` : ""}
                  </Text>
                </Stack>
                {!archived ? (
                  <Button
                    variant="light"
                    color="red"
                    size="xs"
                    loading={removingId === item.id}
                    disabled={removingId !== null}
                    onClick={() => void handleRemove(item.id)}
                  >
                    Quitar
                  </Button>
                ) : null}
              </Group>
            ))}
          </Stack>
        )}

        {!archived ? (
          <Stack gap="sm">
            <Select
              label="Ejercicio"
              placeholder="Selecciona un ejercicio del catálogo"
              data={exerciseOptions.map((option) => ({ value: option.id, label: option.name }))}
              value={exerciseId}
              onChange={setExerciseId}
              searchable
              disabled={busy}
            />
            <Group gap="sm" align="flex-end">
              <NumberInput
                label="Series"
                min={1}
                max={50}
                value={sets}
                onChange={(value) => setSets(value as string | number)}
                w={110}
                disabled={busy}
              />
              <NumberInput
                label="Repeticiones"
                min={1}
                max={100}
                value={reps}
                onChange={(value) => setReps(value as string | number)}
                w={130}
                disabled={busy}
              />
              <TextInput
                label="Notas"
                placeholder="Opcional"
                value={notes}
                onChange={(e) => setNotes(e.currentTarget.value)}
                style={{ flex: 1 }}
                disabled={busy}
              />
            </Group>
            <Group>
              <Button size="sm" loading={busy} disabled={busy || !canAdd} onClick={() => void handleAddExercise()}>
                Añadir ejercicio
              </Button>
            </Group>
          </Stack>
        ) : null}
      </Stack>
    </Paper>
  );
}
