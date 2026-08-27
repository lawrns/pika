import { describe, expect, it } from "vitest";
import { mutationAllowed } from "@/lib/viajaos/origin";

function req(method: string, headers: Record<string, string>) {
  return new Request("https://pika.mx/api/checkout", { method, headers });
}

describe("Origin/Host mutation gate", () => {
  it("allows same-origin POST", () => {
    const r = mutationAllowed(req("POST", { origin: "https://pika.mx", host: "pika.mx" }));
    expect(r.ok).toBe(true);
  });

  it("rejects an evil Origin", () => {
    const r = mutationAllowed(req("POST", { origin: "https://evil.example", host: "pika.mx" }));
    expect(r.ok).toBe(false);
    expect(r.status).toBe(403);
  });

  it("rejects an evil Origin with evil Host", () => {
    const r = mutationAllowed(req("POST", { origin: "https://evil.example", host: "evil.example" }));
    expect(r.ok).toBe(false);
    expect(r.status).toBe(403);
  });

  it("rejects an evil X-Forwarded-Host", () => {
    const r = mutationAllowed(req("POST", { origin: "https://evil.example", "x-forwarded-host": "evil.example", host: "pika.mx" }));
    expect(r.ok).toBe(false);
    expect(r.status).toBe(403);
  });

  it("allows GET without Origin", () => {
    expect(mutationAllowed(req("GET", { host: "pika.mx" })).ok).toBe(true);
  });

  it("rejects mutating requests with neither Origin nor matching Host", () => {
    const r = mutationAllowed(req("POST", {}));
    expect(r.ok).toBe(false);
  });
});
