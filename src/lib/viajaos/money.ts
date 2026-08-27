export type Money = { amountMinor: bigint; currency: string };

const ISO = /^[A-Z]{3}$/;

export function parseIsoCurrency(raw: string): string {
  const c = raw.trim().toUpperCase();
  if (!ISO.test(c)) throw new Error("ISO currency must be exactly 3 letters");
  return c;
}

export function assertCurrency(raw: string): string {
  return parseIsoCurrency(raw);
}

export function money(amountMinor: bigint, currency: string): Money {
  if (typeof amountMinor !== "bigint") throw new Error("minor units must be bigint");
  return { amountMinor, currency: parseIsoCurrency(currency) };
}

export function addMoney(a: Money, b: Money): Money {
  if (a.currency !== b.currency) throw new Error("currency mismatch");
  return { amountMinor: a.amountMinor + b.amountMinor, currency: a.currency };
}

export function formatMinor(m: Money): string {
  const neg = m.amountMinor < BigInt(0);
  const abs = neg ? -m.amountMinor : m.amountMinor;
  const whole = abs / BigInt(100);
  const frac = (abs % BigInt(100)).toString().padStart(2, "0");
  return `${neg ? "-" : ""}$${whole.toString()}.${frac}`;
}

export function minorToNumberForJson(amount: bigint): string {
  return amount.toString();
}
