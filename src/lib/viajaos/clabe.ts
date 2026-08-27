import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const WEIGHTS = [3, 7, 1];

export function clabeCheckDigit(first17: string): number {
  if (!/^\d{17}$/.test(first17)) throw new Error("CLABE body must be 17 digits");
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    sum += (Number(first17[i]) * WEIGHTS[i % 3]) % 10;
  }
  return (10 - (sum % 10)) % 10;
}

export function validateClabe(raw: string): { ok: true; clabe: string } | { ok: false; reason: string } {
  const clabe = raw.replace(/\s+/g, "");
  if (!/^\d{18}$/.test(clabe)) return { ok: false, reason: "invalid_format" };
  const expected = clabeCheckDigit(clabe.slice(0, 17));
  if (Number(clabe[17]) !== expected) return { ok: false, reason: "checksum" };
  return { ok: true, clabe };
}

export type EncryptedClabe = {
  ciphertext: string;
  keyVersion: string;
  last4: string;
};

function loadKey(): { version: string; key: Buffer } {
  const version = process.env.PIKA_CLABE_KEY_VERSION;
  if (!version) throw new Error("PIKA_CLABE_KEY_VERSION unconfigured");
  const envName = `PIKA_CLABE_KEY_${version.toUpperCase()}`;
  const raw = process.env[envName];
  if (!raw) throw new Error(`${envName} unconfigured`);
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("PIKA_CLABE_KEY must decode to 32 bytes");
  return { version, key };
}

export function encryptClabe(raw: string): EncryptedClabe {
  const v = validateClabe(raw);
  if (!v.ok) throw new Error("invalid CLABE");
  const { version, key } = loadKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(v.clabe, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    ciphertext: `${version}:${iv.toString("base64url")}:${enc.toString("base64url")}:${tag.toString("base64url")}`,
    keyVersion: version,
    last4: v.clabe.slice(-4),
  };
}

export function decryptClabe(enc: EncryptedClabe): string {
  const { version, key } = loadKey();
  const parts = enc.ciphertext.split(":");
  if (parts.length !== 4) throw new Error("malformed ciphertext");
  const [ver, ivB64, dataB64, tagB64] = parts;
  if (ver !== version || ver !== enc.keyVersion) throw new Error("key version mismatch");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64url"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64url")), decipher.final()]).toString("utf8");
}

export function maskClabe(clabe: string): string {
  const digits = clabe.replace(/\s+/g, "");
  return `${"*".repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`;
}
