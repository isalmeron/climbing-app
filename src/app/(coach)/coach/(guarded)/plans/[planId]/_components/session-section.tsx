"use client";

import { useSortable } from "@dnd-kit/sortable";
import { ActionIcon, Button, Group, Paper, Stack, Text } from "@mantine/core";
import { useState } from "react";
import { archiveSession, removeSessionExercise, reorderSessions } from "@/actions/plans";
import { AddExerciseDrawer } from "./add-exercise-drawer";
import { ArchiveConfirmModal } from "./archive-confirm-modal";
import { sortableStyle } from "./dnd-list";
import { moveItem } from "./reorder";
import type { ExerciseOption, SessionItem } from "./types";
import { usePlanAction } from "./use-plan-action";

export function SessionSection({
  session,
  blockId,
  sessionIds,
  archived,
  exerciseOptions,
}: {
  session: SessionItem;
  blockId: string;
  /** Active sessions of the block, in order. */
  sessionIds: string[];
  archived: boolean;
  exerciseOptions: ExerciseOption[];
}) {
  const { busy, run } = usePlanAction();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: session.id,
    disabled: archived,
  });
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [addingExercise, setAddingExercise] = useState(false);
  const [confirmingArchive, setConfirmingArchive] = useState(false);

  const index = sessionIds.indexOf(session.id);

  async function handleMove(offset: -1 | 1) {
    await run(() => reorderSessions(blockId, moveItem(sessionIds, index, offset)));
  }

  async function handleRemove(id: string) {
    setRemovingId(id);
    await run(
      () => removeSessionExercise(id),
      () => setRemovingId(null),
    );
    setRemovingId(null);
  }

  async function handleArchive() {
    await run(
      () => archiveSession(session.id),
      () => setConfirmingArchive(false),
    );
  }

  return (
    <Paper ref={setNodeRef} withBorder p="sm" radius="md" style={sortableStyle({ transform, transition, isDragging })}>
      <Stack gap="xs">
        <Group justify="space-between" gap="xs" wrap="nowrap">
          <Group gap="xs" wrap="nowrap">
            {archived ? null : (
              <ActionIcon
                variant="subtle"
                color="gray"
                size="compact-sm"
                aria-label="Reordenar sesión"
                style={{ cursor: isDragging ? "grabbing" : "grab", touchAction: "none" }}
                {...attributes}
                {...listeners}
              >
                ⋮⋮
              </ActionIcon>
            )}
            <Text fw={500}>{session.name ?? `Sesión ${session.position}`}</Text>
          </Group>
          {archived ? null : (
            <Group gap={4} wrap="nowrap">
              <ActionIcon
                variant="subtle"
                color="gray"
                size="compact-sm"
                aria-label="Subir sesión"
                disabled={busy || index <= 0}
                onClick={() => void handleMove(-1)}
              >
                ↑
              </ActionIcon>
              <ActionIcon
                variant="subtle"
                color="gray"
                size="compact-sm"
                aria-label="Bajar sesión"
                disabled={busy || index < 0 || index >= sessionIds.length - 1}
                onClick={() => void handleMove(1)}
              >
                ↓
              </ActionIcon>
              <Button
                variant="subtle"
                color="red"
                size="compact-sm"
                disabled={busy}
                onClick={() => setConfirmingArchive(true)}
              >
                Archivar
              </Button>
            </Group>
          )}
        </Group>

        {session.exercises.length === 0 ? (
          <Text size="sm" c="dimmed">
            Todavía no hay ejercicios en esta sesión.
          </Text>
        ) : (
          <Stack gap={4}>
            {session.exercises.map((item) => (
              <Group key={item.id} justify="space-between" gap="sm" wrap="nowrap">
                <Group gap="xs" wrap="nowrap">
                  <Text size="sm" fw={500}>
                    {item.exerciseName}
                  </Text>
                  <Text size="sm" c="dimmed">
                    {item.sets ?? "—"} series × {item.reps ?? "—"} reps
                    {item.notes ? ` · ${item.notes}` : ""}
                  </Text>
                </Group>
                {archived ? null : (
                  <Button
                    variant="light"
                    color="red"
                    size="compact-xs"
                    loading={removingId === item.id}
                    disabled={removingId !== null || busy}
                    onClick={() => void handleRemove(item.id)}
                  >
                    Quitar
                  </Button>
                )}
              </Group>
            ))}
          </Stack>
        )}

        {archived ? null : (
          <Group>
            <Button variant="light" size="compact-sm" disabled={busy} onClick={() => setAddingExercise(true)}>
              Añadir ejercicio
            </Button>
          </Group>
        )}
      </Stack>

      <AddExerciseDrawer
        sessionId={session.id}
        exerciseOptions={exerciseOptions}
        opened={addingExercise}
        onClose={() => setAddingExercise(false)}
      />
      <ArchiveConfirmModal
        title={`Archivar ${session.name ?? `sesión ${session.position}`}`}
        opened={confirmingArchive}
        loading={busy}
        onClose={() => setConfirmingArchive(false)}
        onConfirm={() => void handleArchive()}
      />
    </Paper>
  );
}
