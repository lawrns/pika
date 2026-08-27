export function canActivateSubscription(args: {
  callerId: string;
  isPlatformOperator: boolean;
  agencyOwnerId: string;
}): { ok: true } | { ok: false; reason: string } {
  if (!args.isPlatformOperator) return { ok: false, reason: "operator_only" };
  if (args.callerId === args.agencyOwnerId) return { ok: false, reason: "owner_cannot_self_activate" };
  return { ok: true };
}
