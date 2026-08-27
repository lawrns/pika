import { describe, expect, it } from "vitest";
import { applyConfirmation } from "@/lib/viajaos/confirm";

describe("milestone confirmation", () => {
  it("traveler cannot confirm", () => {
    const r = applyConfirmation({
      actor: { kind: "traveler", id: "tok-1" },
      providerConfigured: false,
      currentStatus: "under_review",
      eventId: "evt-1",
      seenEventIds: [],
    });
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/traveler/i);
  });

  it("unconfigured provider never auto-confirms", () => {
    const r = applyConfirmation({
      actor: { kind: "provider", id: "stripe" },
      providerConfigured: false,
      currentStatus: "under_review",
      eventId: "evt-2",
      seenEventIds: [],
    });
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/unconfigured|provider/i);
  });

  it("agency confirmation is idempotent on replay", () => {
    const args = {
      actor: { kind: "agency", id: "owner-1", role: "owner" as const },
      providerConfigured: false,
      currentStatus: "under_review" as const,
      eventId: "evt-3",
      seenEventIds: ["evt-3"],
    };
    const first = applyConfirmation({ ...args, seenEventIds: [] });
    const replay = applyConfirmation(args);
    expect(first.ok).toBe(true);
    expect(replay.ok).toBe(true);
    expect(replay.duplicate).toBe(true);
    expect(replay.status).toBe("confirmed");
  });
});
