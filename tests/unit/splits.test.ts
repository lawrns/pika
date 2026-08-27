import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { customSplit, equalSplit } from "@/lib/viajaos/splits";

describe("group split invariant", () => {
  it("100/3 remainder lands on the owner and still sums to total", () => {
    const shares = equalSplit(100n, 3, 0);
    expect(shares.reduce((a, b) => a + b, 0n)).toBe(100n);
    expect(shares[0]).toBe(34n);
    expect(shares.slice(1)).toEqual([33n, 33n]);
  });

  it("equal split always sums to total including remainder owner", () => {
    fc.assert(
      fc.property(
        fc.bigInt({ min: 1n, max: 10_000_000_000n }),
        fc.integer({ min: 2, max: 17 }),
        (total, n) => {
          const owner = 0;
          const shares = equalSplit(total, n, owner);
          expect(shares.length).toBe(n);
          expect(shares.reduce((a, b) => a + b, 0n)).toBe(total);
        },
      ),
      { numRuns: 40 },
    );
  });

  it("custom split rejects allocations that do not sum", () => {
    expect(() => customSplit(100n, [40n, 50n])).toThrow(/sum/i);
    expect(customSplit(100n, [40n, 60n]).reduce((a, b) => a + b, 0n)).toBe(100n);
  });
});
