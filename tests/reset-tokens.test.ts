import { describe, expect, it } from "vitest";
import {
  canSendResetRequest,
  isResetTokenUsable,
  MAX_RESET_REQUESTS_PER_HOUR,
  RESET_TOKEN_TTL_MS,
} from "@/lib/reset-tokens";

describe("reset token usability", () => {
  const now = new Date("2024-06-01T12:00:00Z");

  it("accepts an unused token inside the 60-minute window", () => {
    const row = { createdAt: new Date(now.getTime() - RESET_TOKEN_TTL_MS + 60_000), usedAt: null };
    expect(isResetTokenUsable(row, now)).toBe(true);
  });

  it("rejects a used token even when fresh", () => {
    const row = { createdAt: now, usedAt: new Date("2024-06-01T12:01:00Z") };
    expect(isResetTokenUsable(row, now)).toBe(false);
  });

  it("rejects an unused token older than 60 minutes", () => {
    const row = { createdAt: new Date(now.getTime() - RESET_TOKEN_TTL_MS - 60_000), usedAt: null };
    expect(isResetTokenUsable(row, now)).toBe(false);
  });
});

describe("reset request rate limit", () => {
  it("allows requests below the hourly limit", () => {
    expect(canSendResetRequest(0)).toBe(true);
    expect(canSendResetRequest(MAX_RESET_REQUESTS_PER_HOUR - 1)).toBe(true);
  });

  it("blocks a request when the limit is already reached", () => {
    expect(canSendResetRequest(MAX_RESET_REQUESTS_PER_HOUR)).toBe(false);
    expect(canSendResetRequest(MAX_RESET_REQUESTS_PER_HOUR + 5)).toBe(false);
  });
});
