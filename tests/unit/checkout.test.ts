import { describe, expect, it } from "vitest";
import { chooseCheckoutProvider, entitlementFromSuccessPage, stripeConfigured } from "@/lib/viajaos/checkout";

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
});
