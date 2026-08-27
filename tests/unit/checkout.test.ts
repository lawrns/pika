import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { chooseCheckoutProvider, entitlementFromSuccessPage, stripeConfigured } from "@/lib/viajaos/checkout";
import { verifyStripeSignature } from "@/app/api/checkout/webhook/route";

describe("checkout activation authority", () => {
  it("uses manual intent when Stripe credentials/price IDs are missing", () => {
    const env = {};
    expect(stripeConfigured(env)).toBe(false);
    expect(chooseCheckoutProvider(env)).toBe("manual");
  });

  it("uses Stripe only when every named credential is present", () => {
    const env = {
      STRIPE_SECRET_KEY: "sk_test_x",
      STRIPE_WEBHOOK_SECRET: "whsec_x",
      STRIPE_PRICE_DESPEGUE_MONTH: "price_1",
      STRIPE_PRICE_DESPEGUE_YEAR: "price_2",
      STRIPE_PRICE_CORREDOR_MONTH: "price_3",
      STRIPE_PRICE_CORREDOR_YEAR: "price_4",
      STRIPE_PRICE_FLOTA_MONTH: "price_5",
      STRIPE_PRICE_FLOTA_YEAR: "price_6",
    };
    expect(stripeConfigured(env)).toBe(true);
    expect(chooseCheckoutProvider(env)).toBe("stripe");
  });

  it("success page never grants entitlement", () => {
    expect(entitlementFromSuccessPage({ status: "succeeded" })).toBe(false);
    expect(entitlementFromSuccessPage({ status: "pending" })).toBe(false);
  });

  it("verifies Stripe signatures with timestamp tolerance and multi-v1 headers", () => {
    const secret = "whsec_test_secret_123";
    const raw = JSON.stringify({ id: "evt_123", type: "checkout.session.completed" });
    const now = Math.floor(Date.now() / 1000);
    const validSig = createHmac("sha256", secret).update(`${now}.${raw}`).digest("hex");

    // Single v1
    expect(verifyStripeSignature(raw, `t=${now},v1=${validSig}`, secret)).toBe(true);

    // Multi v1 (key rotation)
    const oldSig = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    expect(verifyStripeSignature(raw, `t=${now},v1=${oldSig},v1=${validSig}`, secret)).toBe(true);

    // Expired timestamp (> 300s)
    const oldTime = now - 400;
    const oldTimeSig = createHmac("sha256", secret).update(`${oldTime}.${raw}`).digest("hex");
    expect(verifyStripeSignature(raw, `t=${oldTime},v1=${oldTimeSig}`, secret)).toBe(false);

    // Tampered payload
    expect(verifyStripeSignature(raw + "evil", `t=${now},v1=${validSig}`, secret)).toBe(false);
  });
});
