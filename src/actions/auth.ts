"use server";

import bcrypt from "bcryptjs";
import { and, eq, gte, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { athleteCoach, athleteProfiles, inviteLinks, passwordResetTokens, users } from "@/db/schema";
import { signIn } from "@/lib/auth";
import { mailer, passwordResetEmail } from "@/lib/mailer";
import { canSendResetRequest, isResetTokenUsable } from "@/lib/reset-tokens";
import { newToken } from "@/lib/token";

const signupSchema = z.object({
  token: z.string().min(10),
  firstName: z.string().min(1).max(80),
  lastName: z.string().min(1).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(200),
});

export type SignupState = { error?: string } | undefined;

/** The only way an athlete joins: through a coach's single-use invite link. */
export async function signUpWithInvite(_prev: SignupState, formData: FormData): Promise<SignupState> {
  const parsed = signupSchema.safeParse({
    token: formData.get("token"),
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: "Revisa los datos del formulario." };

  const { token } = parsed.data;
  const email = parsed.data.email.toLowerCase();

  const [invite] = await db
    .select()
    .from(inviteLinks)
    .where(and(eq(inviteLinks.token, token), isNull(inviteLinks.usedAt)))
    .limit(1);
  if (!invite) return { error: "Esta invitación no es válida o ya se ha usado." };

  const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing) return { error: "Ya existe una cuenta con ese email." };

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);

  const [created] = await db
    .insert(users)
    .values({
      firstName: parsed.data.firstName.trim(),
      lastName: parsed.data.lastName.trim(),
      email,
      role: "athlete",
      passwordHash,
    })
    .returning();

  if (!created) return { error: "No se pudo crear la cuenta." };

  await db.transaction(async (tx) => {
    await tx.insert(athleteProfiles).values({ userId: created.id });
    await tx.insert(athleteCoach).values({ athleteId: created.id, coachId: invite.coachId });
    await tx
      .update(inviteLinks)
      .set({ usedAt: new Date(), usedByAthleteId: created.id })
      .where(eq(inviteLinks.id, invite.id));
  });

  await signIn("credentials", {
    email,
    password: parsed.data.password,
    redirectTo: "/athlete",
  });
  return undefined;
}

export async function loginWithCredentials(_prev: SignupState, formData: FormData): Promise<SignupState> {
  const email = String(formData.get("email") ?? "").toLowerCase();
  const password = String(formData.get("password") ?? "");
  try {
    await signIn("credentials", { email, password, redirectTo: "/" });
  } catch (error) {
    // Auth.js signals success by throwing a redirect; only real failures land here.
    if ((error as { digest?: string }).digest?.includes("NEXT_REDIRECT")) throw error;
    return { error: "Email o contraseña incorrectos." };
  }
  return undefined;
}

export type PasswordResetRequestState = { error?: string; message?: string } | undefined;

const requestResetSchema = z.object({
  email: z.string().email(),
});

/**
 * Self-service reset request: single-use link by email. The response is
 * identical for known and unknown emails — no account enumeration — and
 * OAuth-only accounts (no password) cannot reset.
 */
export async function requestPasswordReset(
  _prev: PasswordResetRequestState,
  formData: FormData,
): Promise<PasswordResetRequestState> {
  const parsed = requestResetSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { error: "Introduce un email válido." };

  const email = parsed.data.email.toLowerCase();
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

  let recent: { id: string }[] = [];
  if (user) {
    const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
    recent = await db
      .select({ id: passwordResetTokens.id })
      .from(passwordResetTokens)
      .where(and(eq(passwordResetTokens.userId, user.id), gte(passwordResetTokens.createdAt, hourAgo)));
  }

  if (user && user.passwordHash && canSendResetRequest(recent.length)) {
    const token = newToken();
    await db.insert(passwordResetTokens).values({ token, userId: user.id });
    await mailer().send({
      to: user.email,
      subject: "Restablece tu contraseña",
      text: passwordResetEmail(`${process.env.APP_URL ?? ""}/reset-password/${token}`),
    });
  }

  return { message: "Si ese email tiene cuenta, te hemos enviado un enlace." };
}

export type PasswordResetState = { error?: string } | undefined;

const resetSchema = z.object({
  token: z.string().min(10),
  password: z.string().min(8).max(200),
});

/** Consumes the single-use token and sets the new password. */
export async function resetPassword(_prev: PasswordResetState, formData: FormData): Promise<PasswordResetState> {
  const parsed = resetSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: "La contraseña debe tener al menos 8 caracteres." };

  const [token] = await db
    .select()
    .from(passwordResetTokens)
    .where(eq(passwordResetTokens.token, parsed.data.token))
    .limit(1);
  if (!token || !isResetTokenUsable(token, new Date())) {
    return { error: "Este enlace ha caducado o ya se ha usado." };
  }

  await db
    .update(users)
    .set({ passwordHash: await bcrypt.hash(parsed.data.password, 10) })
    .where(eq(users.id, token.userId));
  await db.update(passwordResetTokens).set({ usedAt: new Date() }).where(eq(passwordResetTokens.id, token.id));

  redirect("/login");
}

export async function loginWithGoogle(): Promise<void> {
  await signIn("google", { redirectTo: "/" });
}

export async function loginWithFacebook(): Promise<void> {
  await signIn("facebook", { redirectTo: "/" });
}

export async function logout(): Promise<void> {
  const { signOut } = await import("@/lib/auth");
  await signOut({ redirectTo: "/login" });
}
