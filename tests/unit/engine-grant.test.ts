import { describe, expect, it } from "vitest";
import { engineSubscriptionAllowed, MAX_ENGINE_MESSAGE_CHARS, shouldCommitGrant, tooLongMessage } from "@/lib/viajaos/request-limits";

describe("engine grant consumption", () => {
  it("does not commit a free grant when the engine reports no-match", () => {
    expect(shouldCommitGrant({ noMatch: { reason: "empty" } })).toBe(false);
  });

  it("commits only when a quote was actually produced", () => {
    expect(shouldCommitGrant({ quoteId: "abc" })).toBe(true);
    expect(shouldCommitGrant({ quoteId: "none", noMatch: { reason: "x" } })).toBe(false);
  });

  it("rejects oversized prompts", () => {
    expect(MAX_ENGINE_MESSAGE_CHARS).toBe(2000);
    expect(tooLongMessage("x".repeat(2001))).toBe(true);
    expect(tooLongMessage("x".repeat(2000))).toBe(false);
  });

  it("lets active and unexpired pilot subscriptions use the engine", () => {
    const now = Date.parse("2026-08-27T00:00:00Z");
    expect(engineSubscriptionAllowed("active", null, now)).toBe(true);
    expect(engineSubscriptionAllowed("pilot", "2026-08-28T00:00:00Z", now)).toBe(true);
    expect(engineSubscriptionAllowed("pilot", "2026-08-26T00:00:00Z", now)).toBe(false);
    expect(engineSubscriptionAllowed("pending", null, now)).toBe(false);
  });
});
