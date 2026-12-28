import { randomBytes } from "node:crypto";

/** Opaque, unguessable token for single-use links. */
export function newToken(): string {
  return randomBytes(24).toString("base64url");
}

/** Opaque, single-use token for invite links (never guessable). */
export function newInviteToken(): string {
  return newToken();
}
