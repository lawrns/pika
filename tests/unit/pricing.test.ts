import { describe, expect, it } from "vitest";
import { PLAN_TABLE, annualTotalMinor, monthlyDisplayMinor, parsePlanPeriod, signupHref } from "@/lib/viajaos/pricing";

describe("pricing integer constants", () => {
  it("uses integer minor units for displayed plan totals", () => {
    expect(PLAN_TABLE.despegue.monthMinor).toBe(14900n);
    expect(PLAN_TABLE.corredor.monthMinor).toBe(44900n);
    expect(PLAN_TABLE.flota.monthMinor).toBe(119900n);
    expect(annualTotalMinor("despegue")).toBe(14900n * 10n);
    expect(monthlyDisplayMinor("despegue", "year")).toBe(12416n); // 149000 / 12
  });

  it("pricing CTA preserves plan and period", () => {
    expect(signupHref("corredor", "year")).toBe("/signup?plan=corredor&period=year");
    expect(parsePlanPeriod("despegue", "month")).toEqual({ plan: "despegue", period: "month" });
  });
});
