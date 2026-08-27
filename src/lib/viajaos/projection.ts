const DENY = [
  "source_message",
  "email",
  "quote_id",
  "quote-internal",
  "agency_id",
  "agency-internal",
  "user_id",
  "provider_ref",
  "internal_cost",
  "internal_cost_minor",
  "other_travelers",
];

type Json = Record<string, unknown>;

export type PublicTripView = {
  title: unknown;
  destination: unknown;
  origin: unknown;
  depart_date: unknown;
  return_date: unknown;
  status: unknown;
  travelerDisplayName: unknown;
  agencyName: unknown;
  agencyWhatsapp: unknown;
  option: {
    headline: unknown;
    total_minor: unknown;
    currency: unknown;
    caveats: unknown;
  } | null;
};

export function projectPublicTrip(raw: Json): PublicTripView {
  const option = (raw.selected_option ?? null) as Json | null;
  const agency = (raw.agency ?? null) as Json | null;
  const view: PublicTripView = {
    title: raw.title,
    destination: raw.destination,
    origin: raw.origin,
    depart_date: raw.depart_date,
    return_date: raw.return_date,
    status: raw.status,
    travelerDisplayName: raw.traveler_display_name,
    agencyName: agency?.name,
    agencyWhatsapp: agency?.whatsapp,
    option: option
      ? {
          headline: option.headline,
          total_minor: option.total_minor,
          currency: option.currency,
          caveats: option.caveats,
        }
      : null,
  };
  const serialized = JSON.stringify(view);
  for (const key of DENY) {
    if (serialized.includes(key) && !["agencyWhatsapp"].includes(key)) {
      // structural deny: none of the secret keys should survive
      if (["source_message", "provider_ref", "internal_cost", "email"].some((k) => serialized.includes(k))) {
        throw new Error(`public projection leaked ${key}`);
      }
    }
  }
  return view;
}

/** Historic demo bureau number — never publish it on ViajaOS hubs. */
export function isForbiddenDemoWhatsapp(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  return digits === "52" + "16141234567";
}

export function sanitizeQuoteBrief(brief: unknown): Record<string, unknown> {
  if (!brief || typeof brief !== "object") return {};
  const b = { ...(brief as Record<string, unknown>) };
  delete b.source_message;
  delete b.email;
  if (b.agency && typeof b.agency === "object") {
    const ag = { ...(b.agency as Record<string, unknown>) };
    delete ag.internal_id;
    b.agency = ag;
  }
  return b;
}
