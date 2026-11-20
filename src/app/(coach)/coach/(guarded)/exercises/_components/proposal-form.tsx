"use client";

import { Button, Card, Group, MultiSelect, Stack, Text, Textarea, TextInput, Title } from "@mantine/core";
import { Notifications, notifications } from "@mantine/notifications";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createExerciseDraft } from "@/actions/exercises";

export function ProposalExerciseForm({ tagOptions }: { tagOptions: { value: string; label: string }[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const trimmedName = name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 120) {
      notifications.show({
        color: "red",
        title: "Error",
        message: "El nombre debe tener entre 2 y 120 caracteres.",
      });
      return;
    }
    const trimmedDescription = description.trim();
    if (trimmedDescription.length < 5 || trimmedDescription.length > 4000) {
      notifications.show({
        color: "red",
        title: "Error",
        message: "La descripción debe tener entre 5 y 4000 caracteres.",
      });
      return;
    }

    setBusy(true);
    try {
      await createExerciseDraft({ name: trimmedName, description: trimmedDescription, tagIds });
      notifications.show({
        color: "green",
        title: "Propuesta enviada",
        message: "Tu ejercicio se ha enviado a revisión.",
      });
      setName("");
      setDescription("");
      setTagIds([]);
      router.refresh();
    } catch (e) {
      notifications.show({ color: "red", title: "Error", message: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Notifications />
      <Card withBorder radius="md" padding="md">
        <Stack gap="sm">
          <Title order={2} size="h3">
            Proponer ejercicio
          </Title>
          <Text size="sm" c="dimmed">
            Un administrador revisará tu propuesta antes de que aparezca en el catálogo global.
          </Text>
          <form onSubmit={(event) => void handleSubmit(event)}>
            <Stack gap="sm">
              <TextInput
                label="Nombre"
                placeholder="Ej. Escalada en placa con pies en caja"
                required
                maxLength={120}
                value={name}
                onChange={(event) => setName(event.currentTarget.value)}
              />
              <Textarea
                label="Descripción"
                placeholder="Describe cómo se ejecuta el ejercicio, material necesario y progresiones."
                required
                maxLength={4000}
                minRows={4}
                autosize
                value={description}
                onChange={(event) => setDescription(event.currentTarget.value)}
              />
              <MultiSelect
                label="Etiquetas"
                placeholder="Selecciona las etiquetas aplicables"
                data={tagOptions}
                value={tagIds}
                onChange={setTagIds}
                clearable
              />
              <Group justify="flex-end">
                <Button type="submit" loading={busy} disabled={busy}>
                  Enviar propuesta
                </Button>
              </Group>
            </Stack>
          </form>
        </Stack>
      </Card>
    </>
  );
}
