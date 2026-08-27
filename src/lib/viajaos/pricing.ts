export const PLAN_CODES = ["despegue", "corredor", "flota"] as const;
export type PlanCode = (typeof PLAN_CODES)[number];
export type Period = "month" | "year";

export const PLAN_TABLE: Record<PlanCode, { monthMinor: bigint; seats: number; quotes: number; label: string }> = {
  despegue: { monthMinor: BigInt(14900), seats: 3, quotes: 45, label: "Despegue" },
  corredor: { monthMinor: BigInt(44900), seats: 15, quotes: 600, label: "Corredor" },
  flota: { monthMinor: BigInt(119900), seats: 0, quotes: 0, label: "Flota" },
};

export function parsePlanPeriod(plan: string | null | undefined, period: string | null | undefined): { plan: PlanCode; period: Period } {
  const p = (plan ?? "despegue").toLowerCase();
  const per = (period ?? "month").toLowerCase();
  if (!PLAN_CODES.includes(p as PlanCode)) throw new Error("unknown plan");
  if (per !== "month" && per !== "year") throw new Error("unknown period");
  return { plan: p as PlanCode, period: per };
}

export function annualTotalMinor(plan: PlanCode): bigint {
  return PLAN_TABLE[plan].monthMinor * BigInt(10);
}

export function chargeMinor(plan: PlanCode, period: Period): bigint {
  return period === "year" ? annualTotalMinor(plan) : PLAN_TABLE[plan].monthMinor;
}

export function monthlyDisplayMinor(plan: PlanCode, period: Period): bigint {
  if (period === "month") return PLAN_TABLE[plan].monthMinor;
  return annualTotalMinor(plan) / BigInt(12);
}

export function signupHref(plan: PlanCode, period: Period): string {
  return `/signup?plan=${plan}&period=${period}`;
}
