import { describe, expect, it } from "vitest";
import { assertReceiptUpload } from "@/lib/viajaos/receipts";

describe("receipt upload allowlist", () => {
  it("accepts allowlisted MIME and size", () => {
    expect(() => assertReceiptUpload({ mime: "image/jpeg", bytes: 120_000 })).not.toThrow();
    expect(() => assertReceiptUpload({ mime: "application/pdf", bytes: 1_000_000 })).not.toThrow();
  });

  it("rejects SVG/HTML and oversized files", () => {
    expect(() => assertReceiptUpload({ mime: "image/svg+xml", bytes: 100 })).toThrow(/mime/i);
    expect(() => assertReceiptUpload({ mime: "text/html", bytes: 100 })).toThrow(/mime/i);
    expect(() => assertReceiptUpload({ mime: "image/png", bytes: 6_000_000 })).toThrow(/size/i);
  });
});
