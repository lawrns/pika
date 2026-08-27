import { createHash, randomBytes } from "node:crypto";

export function issueToken(bytes = 16): { token: string; hash: string } {
  const token = randomBytes(bytes).toString("base64url");
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function tokenBits(token: string): number {
  // base64url: 6 bits per char, ignore padding (none in base64url randomBytes)
  return Math.floor((token.length * 6));
}
