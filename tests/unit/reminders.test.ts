import { describe, expect, it } from "vitest";
import { waMeUrl } from "@/lib/viajaos/reminders";

describe("manual WhatsApp reminders", () => {
  it("builds a wa.me template without claiming an API send", () => {
    const url = waMeUrl({
      whatsapp: "5215551112222",
      agencyName: "Agencia Sol",
      amountLabel: "$12,000.00",
      due: "2026-09-01",
      hubUrl: "https://pika.mx/t/abc",
    });
    expect(url.startsWith("https://wa.me/5215551112222")).toBe(true);
    expect(decodeURIComponent(url)).toMatch(/Agencia Sol/);
    expect(decodeURIComponent(url)).toMatch(/pika\.mx\/t\/abc/);
    expect(url).not.toMatch(/api\.whatsapp/);
  });
});
