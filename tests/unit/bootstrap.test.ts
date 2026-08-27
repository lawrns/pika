import { describe, expect, it } from "vitest";
import { replayBootstrap } from "@/lib/viajaos/bootstrap";

describe("signup bootstrap replay", () => {
  it("returns the existing owner membership instead of creating a second agency", () => {
    const existing = { agencyId: "ag-1", membershipId: "mem-1", created: false };
    const first = replayBootstrap({ existing });
    const second = replayBootstrap({ existing });
    expect(first).toEqual(second);
    expect(first.created).toBe(false);
    expect(first.agencyId).toBe("ag-1");
  });

  it("creates exactly once when no membership exists", () => {
    const created = replayBootstrap({ existing: null, nextAgencyId: "ag-new" });
    expect(created.created).toBe(true);
    expect(created.agencyId).toBe("ag-new");
  });
});
