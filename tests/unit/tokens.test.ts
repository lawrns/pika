import { describe, expect, it } from "vitest";
import { hashToken, issueToken, tokenBits } from "@/lib/viajaos/tokens";

describe("trip access tokens", () => {
  it("issues a token of at least 128 bits and stores only the hash", () => {
    const issued = issueToken();
    expect(tokenBits(issued.token)).toBeGreaterThanOrEqual(128);
    expect(issued.hash).not.toBe(issued.token);
    expect(issued.hash).toBe(hashToken(issued.token));
    expect(issued.hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("rotation produces a new hash; old token no longer matches", () => {
    const first = issueToken();
    const second = issueToken();
    expect(second.hash).not.toBe(first.hash);
    expect(hashToken(first.token)).not.toBe(second.hash);
  });
});
