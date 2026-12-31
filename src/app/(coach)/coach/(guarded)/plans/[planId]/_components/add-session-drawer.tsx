"use client";

import {
  Button,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerHeader,
  DrawerTitle,
  Group,
  Stack,
  TextInput,
} from "@mantine/core";
import { useEffect, useState } from "react";
import { addSession } from "@/actions/plans";
import { usePlanAction } from "./use-plan-action";

export function AddSessionDrawer({
  blockId,
  opened,
  onClose,
}: {
  blockId: string;
  opened: boolean;
  onClose: () => void;
}) {
  const { busy, run } = usePlanAction();
  const [name, setName] = useState("");

  useEffect(() => {
    if (opened) setName("");
  }, [opened]);

  async function handleSubmit() {
    await run(() => addSession(blockId, name.trim() || undefined), onClose);
  }

  return (
    <Drawer opened={opened} onClose={onClose} position="bottom">
      <DrawerBody>
        <DrawerHeader>
          <DrawerTitle>Añadir sesión</DrawerTitle>
          <DrawerCloseButton />
        </DrawerHeader>
        <Stack gap="sm" maw={480}>
          <TextInput
            label="Nombre de la sesión"
            placeholder="Opcional"
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
            disabled={busy}
          />
          <Group>
            <Button loading={busy} disabled={busy} onClick={() => void handleSubmit()}>
              Añadir sesión
            </Button>
          </Group>
        </Stack>
      </DrawerBody>
    </Drawer>
  );
}
