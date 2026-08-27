import { describe, expect, it } from "vitest";
import { addMoney, assertCurrency, formatMinor, money, parseIsoCurrency } from "@/lib/viajaos/money";

describe("money minor units", () => {
  it("stores integer minor units and ISO currency", () => {
    const m = money(14900n, "USD");
    expect(m.amountMinor).toBe(14900n);
    expect(m.currency).toBe("USD");
  });

  it("rejects float totals and unknown currencies", () => {
    expect(() => money(149.5 as unknown as bigint, "USD")).toThrow(/bigint|minor/i);
    expect(() => parseIsoCurrency("mx")).toThrow(/ISO/);
    expect(() => parseIsoCurrency("USDT")).toThrow(/ISO/);
  });

  it("adds only matching currencies", () => {
    const sum = addMoney(money(100n, "MXN"), money(50n, "MXN"));
    expect(sum.amountMinor).toBe(150n);
    expect(() => addMoney(money(1n, "MXN"), money(1n, "USD"))).toThrow(/currency/);
  });

  it("never uses JS float for display rounding of known cents", () => {
    expect(formatMinor(money(14900n, "USD"))).toBe("$149.00");
    expect(formatMinor(money(1n, "MXN"))).toBe("$0.01");
    expect(assertCurrency("mxn")).toBe("MXN");
  });
});
