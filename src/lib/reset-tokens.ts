/**
 * Password reset rules, kept pure so the single-use/60-minute/rate-limit
 * invariants are testable without a database.
 */

/** How long a reset link stays valid once issued. */
export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

/** At most this many reset requests per hour window per account. */
export const MAX_RESET_REQUESTS_PER_HOUR = 3;

export type ResetTokenRow = { createdAt: Date; usedAt: Date | null };

/** A token is usable while unused and younger than its 60-minute TTL. */
export function isResetTokenUsable(row: ResetTokenRow, now: Date): boolean {
  return row.usedAt === null && now.getTime() - row.createdAt.getTime() <= RESET_TOKEN_TTL_MS;
}

/** Caller counts the account's reset requests created in the last hour. */
export function canSendResetRequest(recentRequests: number): boolean {
  return recentRequests < MAX_RESET_REQUESTS_PER_HOUR;
}
