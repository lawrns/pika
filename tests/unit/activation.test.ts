import { describe, expect, it } from "vitest";
import { canActivateSubscription } from "@/lib/viajaos/activation";

describe("operator-only activation", () => {
  it("rejects an owner JWT even if the caller is the agency owner", () => {
    const r = canActivateSubscription({
      callerId: "owner-1",
      isPlatformOperator: false,
      agencyOwnerId: "owner-1",
    });
    expect(r.ok).toBe(false);
  });

  it("rejects a platform operator activating their own agency", () => {
    const r = canActivateSubscription({
      callerId: "op-1",
      isPlatformOperator: true,
      agencyOwnerId: "op-1",
    });
    expect(r.ok).toBe(false);
  });

  it("allows a different platform operator", () => {
    const r = canActivateSubscription({
      callerId: "op-1",
      isPlatformOperator: true,
      agencyOwnerId: "owner-9",
    });
    expect(r.ok).toBe(true);
  });
});
