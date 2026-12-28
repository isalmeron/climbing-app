"use client";

import { Alert, Button, Stack, TextInput } from "@mantine/core";
import { useActionState } from "react";
import { requestPasswordReset } from "@/actions/auth";

export function RequestResetForm() {
  const [state, formAction, pending] = useActionState(requestPasswordReset, undefined);

  return (
    <form action={formAction}>
      <Stack gap="sm">
        {state?.message ? <Alert color="green">{state.message}</Alert> : null}
        {state?.error ? <Alert color="red">{state.error}</Alert> : null}
        <TextInput name="email" label="Email" type="email" autoComplete="email" required size="md" />
        <Button type="submit" loading={pending} fullWidth size="md">
          Enviar enlace
        </Button>
      </Stack>
    </form>
  );
}
