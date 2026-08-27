export type ConfirmActor =
  | { kind: "traveler"; id: string }
  | { kind: "agency"; id: string; role: "owner" | "ops" | "advisor" }
  | { kind: "operator"; id: string }
  | { kind: "provider"; id: string };

export type ConfirmResult =
  | { ok: true; status: "confirmed"; duplicate?: boolean }
  | { ok: false; reason: string };

export function applyConfirmation(args: {
  actor: ConfirmActor;
  providerConfigured: boolean;
  currentStatus: string;
  eventId: string;
  seenEventIds: string[];
}): ConfirmResult {
  if (args.actor.kind === "traveler") return { ok: false, reason: "traveler cannot confirm" };
  if (args.actor.kind === "provider" && !args.providerConfigured) {
    return { ok: false, reason: "provider unconfigured" };
  }
  if (args.actor.kind === "agency" && args.actor.role === "advisor") {
    return { ok: false, reason: "advisor cannot confirm" };
  }
  if (args.seenEventIds.includes(args.eventId)) {
    return { ok: true, status: "confirmed", duplicate: true };
  }
  return { ok: true, status: "confirmed" };
}

export function collectionProviderConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.PIKA_COLLECTION_PROVIDER && env.PIKA_COLLECTION_PROVIDER !== "off");
}
