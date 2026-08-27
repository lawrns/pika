import { afterEach, describe, expect, it } from "vitest";
import { clabeCheckDigit, decryptClabe, encryptClabe, maskClabe, validateClabe } from "@/lib/viajaos/clabe";

const BODY = "00201007777777777";

describe("CLABE validation and encryption", () => {
  afterEach(() => {
    delete process.env.PIKA_CLABE_KEY_V1;
    delete process.env.PIKA_CLABE_KEY_VERSION;
  });

  it("accepts a checksum-valid 18-digit CLABE and rejects invalid ones", () => {
    const valid = BODY + String(clabeCheckDigit(BODY));
    expect(validateClabe(valid).ok).toBe(true);
    expect(validateClabe("002010077777777770").ok).toBe(false);
    expect(validateClabe("123").ok).toBe(false);
    expect(validateClabe("00201007777777777a").ok).toBe(false);
  });

  it("fails closed when the named AES-GCM key is missing", () => {
    const valid = BODY + String(clabeCheckDigit(BODY));
    expect(() => encryptClabe(valid)).toThrow(/PIKA_CLABE_KEY/);
  });

  it("encrypts with named key/version and round-trips", () => {
    process.env.PIKA_CLABE_KEY_VERSION = "v1";
    process.env.PIKA_CLABE_KEY_V1 = Buffer.alloc(32, 7).toString("base64");
    const valid = BODY + String(clabeCheckDigit(BODY));
    const enc = encryptClabe(valid);
    expect(enc.ciphertext).not.toContain(valid);
    expect(enc.keyVersion).toBe("v1");
    expect(enc.last4).toBe(valid.slice(-4));
    expect(decryptClabe(enc)).toBe(valid);
    expect(maskClabe(valid)).toMatch(/\*+[0-9]{4}$/);
  });
});
