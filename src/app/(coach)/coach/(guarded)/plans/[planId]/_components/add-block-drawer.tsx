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
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { useEffect, useState } from "react";
import { addBlock } from "@/actions/plans";
import { usePlanAction } from "./use-plan-action";

const DEFAULT_WEEKS = 4;

export function AddBlockDrawer({ planId, opened, onClose }: { planId: string; opened: boolean; onClose: () => void }) {
  const { busy, run } = usePlanAction();
  const [weeks, setWeeks] = useState<string | number>(DEFAULT_WEEKS);
  const [name, setName] = useState("");

  useEffect(() => {
    if (opened) {
      setWeeks(DEFAULT_WEEKS);
      setName("");
    }
  }, [opened]);

  const count = typeof weeks === "number" && Number.isInteger(weeks) && weeks >= 1 ? weeks : null;

  async function handleSubmit() {
    if (count === null) return;
    await run(() => addBlock(planId, count, name), onClose);
  }

  return (
    <Drawer opened={opened} onClose={onClose} position="bottom">
      <DrawerBody>
        <DrawerHeader>
          <DrawerTitle>Añadir bloque</DrawerTitle>
          <DrawerCloseButton />
        </DrawerHeader>
        <Stack gap="sm" maw={480}>
          <Text size="sm" c="dimmed">
            Las mismas sesiones se repiten cada semana durante N semanas.
          </Text>
          <TextInput
            label="Nombre del bloque"
            placeholder="Fuerza, Suave..."
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
            disabled={busy}
          />
          <NumberInput label="¿Cuántas semanas se repite?" min={1} value={weeks} onChange={setWeeks} disabled={busy} />
          <Group>
            <Button loading={busy} disabled={busy || count === null} onClick={() => void handleSubmit()}>
              Añadir bloque
            </Button>
          </Group>
        </Stack>
      </DrawerBody>
    </Drawer>
  );
}
