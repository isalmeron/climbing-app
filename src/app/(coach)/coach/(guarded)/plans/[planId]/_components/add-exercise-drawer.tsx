"use client";

import {
  Button,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerHeader,
  DrawerTitle,
  Group,
  NumberInput,
  Select,
  Stack,
  TextInput,
} from "@mantine/core";
import { useEffect, useState } from "react";
import { addExerciseToSession } from "@/actions/plans";
import type { ExerciseOption } from "./types";
import { usePlanAction } from "./use-plan-action";

const DEFAULT_REPS = 10;
const DEFAULT_SETS = 3;

export function AddExerciseDrawer({
  sessionId,
  exerciseOptions,
  opened,
  onClose,
}: {
  sessionId: string;
  exerciseOptions: ExerciseOption[];
  opened: boolean;
  onClose: () => void;
}) {
  const { busy, run } = usePlanAction();
  const [exerciseId, setExerciseId] = useState<string | null>(null);
  const [reps, setReps] = useState<string | number>(DEFAULT_REPS);
  const [sets, setSets] = useState<string | number>(DEFAULT_SETS);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!opened) return;
    setExerciseId(null);
    setNotes("");
    setReps(DEFAULT_REPS);
    setSets(DEFAULT_SETS);
  }, [opened]);

  const canAdd = exerciseId !== null && typeof reps === "number" && reps >= 1 && typeof sets === "number" && sets >= 1;

  async function handleSubmit() {
    if (!canAdd || typeof reps !== "number" || typeof sets !== "number") return;
    await run(
      () =>
        addExerciseToSession({
          sessionId,
          exerciseId,
          reps,
          sets,
          notes: notes.trim() || undefined,
        }),
      onClose,
    );
  }

  return (
    <Drawer opened={opened} onClose={onClose} position="bottom">
      <DrawerBody>
        <DrawerHeader>
          <DrawerTitle>Añadir ejercicio</DrawerTitle>
          <DrawerCloseButton />
        </DrawerHeader>
        <Stack gap="sm" maw={520}>
          <Select
            label="Ejercicio"
            placeholder="Selecciona un ejercicio del catálogo"
            data={exerciseOptions.map((option) => ({ value: option.id, label: option.name }))}
            value={exerciseId}
            onChange={setExerciseId}
            searchable
            disabled={busy}
          />
          <Group gap="sm" align="flex-end" grow>
            <NumberInput
              label="Series"
              min={1}
              max={50}
              value={sets}
              onChange={(value) => setSets(value as string | number)}
              disabled={busy}
            />
            <NumberInput
              label="Repeticiones"
              min={1}
              max={100}
              value={reps}
              onChange={(value) => setReps(value as string | number)}
              disabled={busy}
            />
          </Group>
          <TextInput
            label="Notas"
            placeholder="Opcional"
            value={notes}
            onChange={(e) => setNotes(e.currentTarget.value)}
            disabled={busy}
          />
          <Group>
            <Button loading={busy} disabled={busy || !canAdd} onClick={() => void handleSubmit()}>
              Añadir ejercicio
            </Button>
          </Group>
        </Stack>
      </DrawerBody>
    </Drawer>
  );
}
