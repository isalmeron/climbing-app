"use client";

import {
  Alert,
  Button,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerHeader,
  DrawerTitle,
  Group,
  NumberInput,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { updateBlockName, updateBlockRepetitionCount } from "@/actions/plans";

/** Thrown by the action when shortening would hide weeks that already have logs. */
const HIDDEN_WEEKS_ERROR = "Hay sesiones registradas en esas semanas";

export function ChangeWeeksDrawer({
  blockId,
  currentCount,
  currentName,
  opened,
  onClose,
}: {
  blockId: string;
  currentCount: number;
  currentName: string | null;
  opened: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [count, setCount] = useState<string | number>(currentCount);
  const [name, setName] = useState(currentName ?? "");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (opened) {
      setCount(currentCount);
      setName(currentName ?? "");
      setConfirming(false);
    }
  }, [opened, currentCount, currentName]);

  const nextCount = typeof count === "number" && Number.isInteger(count) && count >= 1 ? count : null;
  const nextName = name.trim();
  const nameChanged = nextName !== (currentName ?? "");
  const unchanged = nextCount === currentCount && !nameChanged;

  async function save(confirmedHiddenWeeks: boolean) {
    if (nextCount === null) return;
    setBusy(true);
    try {
      if (nameChanged) await updateBlockName(blockId, nextName);
      await updateBlockRepetitionCount(blockId, nextCount, confirmedHiddenWeeks);
      onClose();
      router.refresh();
    } catch (cause) {
      if (cause instanceof Error && cause.message === HIDDEN_WEEKS_ERROR) {
        setConfirming(true);
        return;
      }
      notifications.show({
        color: "red",
        title: "Error",
        message: cause instanceof Error ? cause.message : "No se pudo guardar",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Drawer opened={opened} onClose={onClose} position="bottom">
      <DrawerBody>
        <DrawerHeader>
          <DrawerTitle>Editar bloque</DrawerTitle>
          <DrawerCloseButton />
        </DrawerHeader>
        <Stack gap="sm" maw={480}>
          <TextInput
            label="Nombre del bloque"
            placeholder="Fuerza, Suave..."
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
            disabled={busy}
          />
          <NumberInput label="¿Cuántas semanas se repite?" min={1} value={count} onChange={setCount} disabled={busy} />
          {confirming ? (
            <>
              <Alert color="yellow" title="Hay sesiones registradas en esas semanas">
                <Text size="sm">
                  Al reducir el bloque, las semanas que sobran dejan de formar parte del plan. Las sesiones que los
                  deportistas ya han registrado en esas semanas se conservan en su historial.
                </Text>
              </Alert>
              <Group>
                <Button variant="subtle" color="gray" disabled={busy} onClick={() => setConfirming(false)}>
                  Cancelar
                </Button>
                <Button color="orange" loading={busy} onClick={() => void save(true)}>
                  Confirmar y guardar
                </Button>
              </Group>
            </>
          ) : (
            <Group>
              <Button
                loading={busy}
                disabled={busy || nextCount === null || unchanged}
                onClick={() => void save(false)}
              >
                Guardar
              </Button>
            </Group>
          )}
        </Stack>
      </DrawerBody>
    </Drawer>
  );
}
