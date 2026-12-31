"use client";

import { ActionIcon, Badge, Button, Card, Group, Stack, Text } from "@mantine/core";
import { useState } from "react";
import { archiveBlock, reorderBlocks } from "@/actions/plans";
import { AddSessionDrawer } from "./add-session-drawer";
import { ArchiveConfirmModal } from "./archive-confirm-modal";
import { ChangeWeeksDrawer } from "./change-weeks-drawer";
import { moveItem } from "./reorder";
import { SessionSection } from "./session-section";
import type { BlockItem, ExerciseOption } from "./types";
import { usePlanAction } from "./use-plan-action";

const BLOCK_COLORS = ["blue", "teal", "violet", "orange", "pink", "cyan"];

export function BlockSection({
  block,
  planId,
  blockIds,
  archived,
  exerciseOptions,
}: {
  block: BlockItem;
  planId: string;
  /** Active blocks of the plan, in order. */
  blockIds: string[];
  archived: boolean;
  exerciseOptions: ExerciseOption[];
}) {
  const { busy, run } = usePlanAction();
  const [addingSession, setAddingSession] = useState(false);
  const [changingWeeks, setChangingWeeks] = useState(false);
  const [confirmingArchive, setConfirmingArchive] = useState(false);

  const index = blockIds.indexOf(block.id);
  const sessionIds = block.sessions.map((session) => session.id);

  async function handleMove(offset: -1 | 1) {
    await run(() => reorderBlocks(planId, moveItem(blockIds, index, offset)));
  }

  async function handleArchive() {
    await run(
      () => archiveBlock(block.id),
      () => setConfirmingArchive(false),
    );
  }

  return (
    <Card
      withBorder
      padding="md"
      radius="md"
      style={{
        borderLeft: `4px solid var(--mantine-color-${BLOCK_COLORS[block.position % BLOCK_COLORS.length]}-filled)`,
      }}
    >
      <Stack gap="sm">
        <Group justify="space-between" gap="sm" wrap="nowrap">
          <Group gap="xs">
            <Text fw={600} size="lg">
              {block.name ?? `Bloque ${block.position}`}
            </Text>
            <Text size="sm" c="dimmed">
              {block.repetitionCount} semanas
            </Text>
            <Badge variant="light" color="blue">
              Semanas {block.weekStart}–{block.weekEnd}
            </Badge>
          </Group>
          {archived ? null : (
            <Group gap={4} wrap="nowrap">
              <Button variant="light" size="compact-sm" disabled={busy} onClick={() => setChangingWeeks(true)}>
                Editar bloque
              </Button>
              <ActionIcon
                variant="subtle"
                color="gray"
                size="compact-sm"
                aria-label="Subir bloque"
                disabled={busy || index <= 0}
                onClick={() => void handleMove(-1)}
              >
                ↑
              </ActionIcon>
              <ActionIcon
                variant="subtle"
                color="gray"
                size="compact-sm"
                aria-label="Bajar bloque"
                disabled={busy || index < 0 || index >= blockIds.length - 1}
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

        {block.sessions.length === 0 ? (
          <Text size="sm" c="dimmed">
            Todavía no hay sesiones en este bloque.
          </Text>
        ) : (
          <Stack gap="sm">
            {block.sessions.map((session) => (
              <SessionSection
                key={session.id}
                session={session}
                blockId={block.id}
                sessionIds={sessionIds}
                archived={archived}
                exerciseOptions={exerciseOptions}
              />
            ))}
          </Stack>
        )}

        {archived ? null : (
          <Group>
            <Button variant="light" size="compact-sm" disabled={busy} onClick={() => setAddingSession(true)}>
              Añadir sesión
            </Button>
          </Group>
        )}
      </Stack>

      <AddSessionDrawer blockId={block.id} opened={addingSession} onClose={() => setAddingSession(false)} />
      <ChangeWeeksDrawer
        blockId={block.id}
        currentCount={block.repetitionCount}
        currentName={block.name}
        opened={changingWeeks}
        onClose={() => setChangingWeeks(false)}
      />
      <ArchiveConfirmModal
        title={`Archivar ${block.name ?? `bloque ${block.position}`}`}
        opened={confirmingArchive}
        loading={busy}
        onClose={() => setConfirmingArchive(false)}
        onConfirm={() => void handleArchive()}
      />
    </Card>
  );
}
