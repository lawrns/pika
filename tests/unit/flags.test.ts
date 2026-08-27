import { describe, expect, it } from "vitest";
import { payablesEnabled, payoutActionAllowed, reminderAutomationAvailable } from "@/lib/viajaos/flags";

describe("fail-closed feature flags", () => {
  it("supplier payables and outbound payouts are off by default", () => {
    expect(payablesEnabled({})).toBe(false);
    expect(payoutActionAllowed({})).toBe(false);
    expect(payablesEnabled({ PIKA_SUPPLIER_PAYABLES: "on" })).toBe(true);
    expect(payoutActionAllowed({ PIKA_SUPPLIER_PAYABLES: "on" })).toBe(false);
  });

  it("WhatsApp automation is unavailable without a provider", () => {
    expect(reminderAutomationAvailable({})).toBe(false);
    expect(reminderAutomationAvailable({ PIKA_WHATSAPP_PROVIDER: "meta" })).toBe(false);
    expect(reminderAutomationAvailable({ PIKA_WHATSAPP_PROVIDER: "meta", PIKA_WHATSAPP_TOKEN: "x" })).toBe(true);
  });
});
