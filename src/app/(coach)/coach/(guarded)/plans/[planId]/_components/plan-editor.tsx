"use client";

import { Alert, Badge, Button, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { Notifications } from "@mantine/notifications";
import { useState } from "react";
import { reorderBlocks } from "@/actions/plans";
import { AddBlockDrawer } from "./add-block-drawer";
import { BlockSection } from "./block-section";
import { DndList } from "./dnd-list";
import type { BlockItem, ExerciseOption } from "./types";
import { usePlanAction } from "./use-plan-action";

export function PlanEditor({
  planId,
  archived,
  blocks,
  exerciseOptions,
}: {
  planId: string;
  archived: boolean;
  blocks: BlockItem[];
  exerciseOptions: ExerciseOption[];
}) {
  const [addingBlock, setAddingBlock] = useState(false);
  const { busy, run } = usePlanAction();
  const blockIds = blocks.map((block) => block.id);
  const totalWeeks = blocks.reduce((total, block) => total + block.repetitionCount, 0);

  return (
    <Stack gap="lg">
      <Notifications />
      {archived ? (
        <Alert color="yellow" title="Plan archivado">
          Este plan está archivado: se muestra en modo lectura.
        </Alert>
      ) : null}
      <Group justify="space-between" align="center">
        <Title order={2} size="h3">
          Bloques
        </Title>
        <Badge variant="light" color="gray">
          {totalWeeks} semanas en total
        </Badge>
      </Group>

      {blocks.length === 0 ? (
        <Paper withBorder p="md" radius="md">
          <Text size="sm" c="dimmed">
            Añade el primer bloque para empezar a estructurar el plan. Cada bloque agrupa sesiones que se repiten
            durante varias semanas, y cada sesión agrupa ejercicios con series y repeticiones.
          </Text>
        </Paper>
      ) : (
        <DndList
          ids={blockIds}
          itemLabel={(id) => blocks.find((block) => block.id === id)?.name ?? "Bloque"}
          onReorder={(orderedIds) => void run(() => reorderBlocks(planId, orderedIds))}
        >
          {blocks.map((block) => (
            <BlockSection
              key={block.id}
              block={block}
              planId={planId}
              blockIds={blockIds}
              archived={archived}
              reordering={busy}
              exerciseOptions={exerciseOptions}
            />
          ))}
        </DndList>
      )}

      {archived ? null : (
        <Group justify="center">
          <Button size="md" variant="light" onClick={() => setAddingBlock(true)}>
            Añadir bloque
          </Button>
        </Group>
      )}

      <AddBlockDrawer planId={planId} opened={addingBlock} onClose={() => setAddingBlock(false)} />
    </Stack>
  );
}
