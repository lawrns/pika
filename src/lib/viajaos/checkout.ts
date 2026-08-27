const STRIPE_KEYS = [
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "STRIPE_PRICE_DESPEGUE_MONTH",
  "STRIPE_PRICE_DESPEGUE_YEAR",
  "STRIPE_PRICE_CORREDOR_MONTH",
  "STRIPE_PRICE_CORREDOR_YEAR",
  "STRIPE_PRICE_FLOTA_MONTH",
  "STRIPE_PRICE_FLOTA_YEAR",
] as const;

export function stripeConfigured(env: Record<string, string | undefined>): boolean {
  return STRIPE_KEYS.every((k) => Boolean(env[k]));
}

export function chooseCheckoutProvider(env: Record<string, string | undefined>): "stripe" | "manual" {
  return stripeConfigured(env) ? "stripe" : "manual";
}

export function entitlementFromSuccessPage(payload: { status?: string }): boolean {
  void payload;
  return false;
}

export function stripePriceId(env: Record<string, string | undefined>, plan: string, period: string): string | null {
  const key = `STRIPE_PRICE_${plan.toUpperCase()}_${period.toUpperCase()}`;
  return env[key] ?? null;
}
