import { Anchor, Container, Paper, Stack, Text, Title } from "@mantine/core";
import { RequestResetForm } from "./_components/request-form";

export default function ForgotPasswordPage() {
  return (
    <Container size={420} py="xl">
      <Stack gap="lg">
        <Stack gap={4}>
          <Title order={1} size="h2">
            ¿Olvidaste tu contraseña?
          </Title>
          <Text c="dimmed" size="sm">
            Te enviaremos un enlace para crear una nueva.
          </Text>
        </Stack>

        <Paper withBorder p="md" radius="md">
          <RequestResetForm />
        </Paper>

        <Anchor size="sm" c="dimmed" ta="center" href="/login">
          Volver a iniciar sesión
        </Anchor>
      </Stack>
    </Container>
  );
}
