"use client";

import { Alert, Button, Paper, Stack, Text, Textarea, TextInput } from "@mantine/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createPlan } from "@/actions/plans";

export function CreatePlanForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();

    setPending(true);
    setError(null);
    try {
      const { id } = await createPlan(name && description ? { name, description } : { name });
      router.push(`/coach/plans/${id}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo crear el plan");
      setPending(false);
    }
  }

  return (
    <Paper withBorder p="md" radius="md">
      <form onSubmit={handleSubmit}>
        <Stack gap="sm">
          <Stack gap={4}>
            <Text fw={600}>Nuevo plan</Text>
            <Text size="sm" c="dimmed">
              Crea un plan vacío y añade semanas y sesiones después.
            </Text>
          </Stack>
          {error ? <Alert color="red">{error}</Alert> : null}
          <TextInput name="name" label="Nombre" required minLength={2} maxLength={120} size="md" />
          <Textarea
            name="description"
            label="Descripción"
            placeholder="Opcional"
            maxLength={2000}
            autosize
            minRows={2}
          />
          <Button type="submit" size="md" loading={pending}>
            Crear plan
          </Button>
        </Stack>
      </form>
    </Paper>
  );
}
