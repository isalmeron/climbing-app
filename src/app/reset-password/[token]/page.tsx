import { Alert, Container, Paper, Stack, Title } from "@mantine/core";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { passwordResetTokens } from "@/db/schema";
import { isResetTokenUsable } from "@/lib/reset-tokens";
import { ResetPasswordForm } from "./_components/reset-form";

export default async function ResetPasswordPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  const [row] = await db.select().from(passwordResetTokens).where(eq(passwordResetTokens.token, token)).limit(1);
  const valid = row ? isResetTokenUsable(row, new Date()) : false;

  return (
    <Container size={420} py="xl">
      <Stack gap="lg">
        <Title order={1} size="h2">
          Restablecer contraseña
        </Title>

        {valid ? (
          <Paper withBorder p="md" radius="md">
            <ResetPasswordForm token={token} />
          </Paper>
        ) : (
          <Alert color="red" title="Enlace no válido">
            Este enlace ha caducado o ya se ha usado. Pide uno nuevo desde el inicio de sesión.
          </Alert>
        )}
      </Stack>
    </Container>
  );
}
