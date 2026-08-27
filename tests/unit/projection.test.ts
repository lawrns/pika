import { describe, expect, it } from "vitest";
import { projectPublicTrip } from "@/lib/viajaos/projection";

const raw = {
  id: "trip-internal",
  agency_id: "agency-internal",
  quote_id: "quote-internal",
  title: "CUU → CDG",
  destination: "CDG",
  origin: "CUU",
  depart_date: "2026-09-20",
  return_date: "2026-12-01",
  status: "published",
  quote_snapshot: {
    source_message: "Pareja de Chihuahua a París, WhatsApp de María +52...",
    brief: { pax: 2, email: "maria@example.com" },
  },
  selected_option: {
    headline: "Mejor valor",
    total_minor: 12000000,
    currency: "MXN",
    caveats: ["Indicativo"],
    provider_ref: "stripe_ch_secret",
    internal_cost_minor: 8000000,
  },
  traveler_display_name: "María",
  other_travelers: [{ name: "Juan", email: "juan@example.com", amount: 60000 }],
  agency: { name: "Agencia Sol", whatsapp: "5215550000000" },
};

describe("public trip projection", () => {
  it("allowlists traveler-safe fields and strips secrets", () => {
    const view = projectPublicTrip(raw);
    expect(view.title).toBe("CUU → CDG");
    expect(view.agencyName).toBe("Agencia Sol");
    expect(JSON.stringify(view)).not.toMatch(/source_message/);
    expect(JSON.stringify(view)).not.toMatch(/maria@example\.com/i);
    expect(JSON.stringify(view)).not.toMatch(/quote-internal/);
    expect(JSON.stringify(view)).not.toMatch(/agency-internal/);
    expect(JSON.stringify(view)).not.toMatch(/stripe_ch_secret/);
    expect(JSON.stringify(view)).not.toMatch(/internal_cost/);
    expect(JSON.stringify(view)).not.toMatch(/Juan/);
  });
});
