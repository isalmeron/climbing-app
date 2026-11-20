"use client";

import { Badge, Button, Card, Group, Modal, Stack, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { archivePlan, deletePlan } from "@/actions/plans";
import { LinkButton } from "@/components/link-button";

export type PlanCardProps = {
  plan: {
    id: string;
    name: string;
    description: string | null;
    createdAtLabel: string;
  };
  archived?: boolean;
};

export function PlanCard({ plan, archived = false }: PlanCardProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  function handleArchive() {
    startTransition(async () => {
      try {
        await archivePlan(plan.id);
        notifications.show({ message: "Plan archivado", color: "teal" });
        router.refresh();
      } catch (cause) {
        notifications.show({
          color: "red",
          title: "Error",
          message: cause instanceof Error ? cause.message : "No se pudo archivar el plan",
        });
      }
    });
  }

  function handleDelete() {
    startTransition(async () => {
      try {
        await deletePlan(plan.id);
        notifications.show({ message: "Plan eliminado", color: "teal" });
        setConfirmingDelete(false);
        router.refresh();
      } catch (cause) {
        notifications.show({
          color: "red",
          title: "No se pudo eliminar el plan",
          message: cause instanceof Error ? cause.message : "Inténtalo de nuevo más tarde.",
        });
        setConfirmingDelete(false);
      }
    });
  }

  return (
    <Card withBorder radius="md" padding="md" opacity={archived ? 0.6 : 1}>
      <Stack gap={4}>
        <Group gap="xs">
          <Text fw={600}>{plan.name}</Text>
          {archived ? (
            <Badge variant="light" color="gray">
              Archivado
            </Badge>
          ) : null}
        </Group>
        {plan.description ? (
          <Text size="sm" c="dimmed">
            {plan.description}
          </Text>
        ) : null}
        <Text size="xs" c="dimmed">
          Creado el {plan.createdAtLabel}
        </Text>
        <Group gap="xs" mt="xs">
          <LinkButton href={`/coach/plans/${plan.id}`} variant="light" size="compact-sm">
            Abrir
          </LinkButton>
          {archived ? null : (
            <>
              <Button variant="subtle" size="compact-sm" color="gray" loading={pending} onClick={handleArchive}>
                Archivar
              </Button>
              <Button
                variant="subtle"
                size="compact-sm"
                color="red"
                loading={pending}
                onClick={() => setConfirmingDelete(true)}
              >
                Eliminar
              </Button>
            </>
          )}
        </Group>
      </Stack>

      <Modal opened={confirmingDelete} onClose={() => setConfirmingDelete(false)} title="Eliminar plan" centered>
        <Stack gap="sm">
          <Text size="sm">¿Seguro que quieres eliminar «{plan.name}»? Esta acción no se puede deshacer.</Text>
          <Group justify="flex-end" gap="xs">
            <Button variant="subtle" size="compact-sm" color="gray" onClick={() => setConfirmingDelete(false)}>
              Cancelar
            </Button>
            <Button color="red" size="compact-sm" loading={pending} onClick={handleDelete}>
              Eliminar
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Card>
  );
}
