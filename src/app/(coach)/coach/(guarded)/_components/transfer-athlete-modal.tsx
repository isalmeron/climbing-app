"use client";

import { Button, Group, Modal, Select, Stack, Text, Tooltip } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { transferAthlete } from "@/actions/athletes";

export function TransferAthleteModal({
  athleteId,
  athleteName,
  coaches,
}: {
  athleteId: string;
  athleteName: string;
  coaches: { id: string; label: string }[];
}) {
  const router = useRouter();
  const [opened, setOpened] = useState(false);
  const [newCoachId, setNewCoachId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const hasCoaches = coaches.length > 0;

  async function handleTransfer() {
    if (!newCoachId) return;
    setBusy(true);
    try {
      await transferAthlete(athleteId, newCoachId);
      notifications.show({
        color: "teal",
        title: "Deportista transferido",
        message: `${athleteName} ahora entrena con otro entrenador.`,
      });
      setOpened(false);
      router.refresh();
    } catch (e) {
      notifications.show({ color: "red", title: "Error", message: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Tooltip label="No hay otros entrenadores" disabled={hasCoaches}>
        <span>
          <Button variant="light" size="compact-sm" disabled={!hasCoaches || busy} onClick={() => setOpened(true)}>
            Transferir
          </Button>
        </span>
      </Tooltip>

      <Modal opened={opened} onClose={() => setOpened(false)} title={`Transferir a ${athleteName}`}>
        <Stack gap="sm">
          <Text size="sm" c="dimmed">
            El deportista conserva su plan y su historial.
          </Text>
          <Select
            label="Nuevo entrenador"
            placeholder="Elige un entrenador"
            data={coaches.map((coach) => ({ value: coach.id, label: coach.label }))}
            value={newCoachId}
            onChange={setNewCoachId}
            disabled={busy}
          />
          <Group justify="flex-end" gap="xs">
            <Button variant="subtle" color="gray" disabled={busy} onClick={() => setOpened(false)}>
              Cancelar
            </Button>
            <Button color="red" loading={busy} disabled={!newCoachId} onClick={() => void handleTransfer()}>
              Transferir
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
