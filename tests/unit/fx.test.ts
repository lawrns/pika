import { describe, expect, it } from "vitest";
import { convertMinor, snapshotFx } from "@/lib/viajaos/fx";

describe("FX snapshot", () => {
  it("stores integer scale and never silently uses 1.0", () => {
    const snap = snapshotFx({
      source: "banxico-fix-reference",
      sourceTimestamp: "2026-08-26T18:00:00Z",
      fetchedAt: "2026-08-27T00:00:00Z",
      base: "USD",
      quote: "MXN",
      rateInteger: 17850000n,
      scale: 6,
      stale: false,
    });
    expect(snap.rateInteger).toBe(17850000n);
    expect(snap.scale).toBe(6);
    expect(convertMinor(100n, snap)).toBe(1785n);
  });

  it("fails closed on missing rate or stale lock", () => {
    expect(() =>
      snapshotFx({
        source: "banxico-fix-reference",
        sourceTimestamp: "2026-08-26T18:00:00Z",
        fetchedAt: "2026-08-27T00:00:00Z",
        base: "USD",
        quote: "MXN",
        rateInteger: 0n,
        scale: 6,
        stale: false,
      }),
    ).toThrow(/rate/i);
    expect(() =>
      convertMinor(
        100n,
        snapshotFx({
          source: "banxico-fix-reference",
          sourceTimestamp: "2026-08-26T18:00:00Z",
          fetchedAt: "2026-08-27T00:00:00Z",
          base: "USD",
          quote: "MXN",
          rateInteger: 17850000n,
          scale: 6,
          stale: true,
        }),
        { lock: true },
      ),
    ).toThrow(/stale|vencido/i);
  });
});
