export type BootstrapResult = {
  agencyId: string;
  membershipId?: string;
  created: boolean;
};

export function replayBootstrap(args: {
  existing: { agencyId: string; membershipId: string; created: boolean } | null;
  nextAgencyId?: string;
}): BootstrapResult {
  if (args.existing) {
    return { agencyId: args.existing.agencyId, membershipId: args.existing.membershipId, created: false };
  }
  if (!args.nextAgencyId) throw new Error("missing next agency id");
  return { agencyId: args.nextAgencyId, created: true };
}

export const PILOT_DAYS = 14;
export const PILOT_HUB_CAP = 3;
