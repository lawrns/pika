/* Real per-agent streaming via SSE. Server side: runEngineStream yields events as each agent completes.
   Client: EngineConsole consumes ReadableStream and updates step states live (replaces optimistic ticker). */

import { runAgent, Trace } from "./llm";
import { supabaseAdmin } from "@/lib/supabase";

const CANON = ["lowest", "best_value", "smoothest"] as const;
function normalizeLabel(raw: string, i: number): (typeof CANON)[number] {
  const l = raw.toLowerCase();
  if (CANON.includes(l as (typeof CANON)[number])) return l as (typeof CANON)[number];
  if (/menor|barat|low|economi/i.test(l)) return "lowest";
  if (/valor|value|recomend/i.test(l) || /mejor valor/i.test(l)) return "best_value";
  if (/fluido|confort|premium|smooth/i.test(l)) return "smoothest";
  return CANON[Math.min(i, 2)];
}


type Brief = {
  pax: number; origin: string; destination: string;
  depart_date: string; return_date: string; trip_type: string;
  constraints: string[]; confidence: number;
};

export type StreamEvent =
  | { type: "agent_start"; agent: string; doing: string }
  | { type: "agent_done"; trace: Trace }
  | { type: "done"; quoteId: string };

const AGENT_DOING: Record<string, string> = {
  brief: "leyendo el mensaje",
  route: "evaluando aeropuertos y tránsito",
  airfare: "estructurando vuelos y bandas",
  lodging: "resolviendo la estadía larga",
  landed_cost: "armando costo total",
  risk: "revisando conexiones y documentos",
};

export async function* runEngineStream(
  message: string,
  onEvent: (e: StreamEvent) => void
): AsyncGenerator<StreamEvent> {
  const traces: Trace[] = [];
  const db = supabaseAdmin();

  // wrap each agent with start/done events by reusing run.runEngine internals:
  // simplest robust path — call the agents in run.ts order here, emitting events.
  async function step<T>(agent: string, system: string, payload: Record<string, unknown>): Promise<T> {
    onEvent({ type: "agent_start", agent, doing: AGENT_DOING[agent] ?? "" });
    const { result: r, trace } = await runAgent<T>(agent, AGENT_DOING[agent] ?? agent, system, payload);
    traces.push(trace);
    onEvent({ type: "agent_done", trace });
    return r;
  }

  const brief = await step<Brief>(
    "brief",
    `Eres el agente de brief de TRAZA. Convierte un mensaje en JSON {"pax":int,"origin":"","destination":"","depart_date":"YYYY-MM-DD","return_date":"YYYY-MM-DD","trip_type":"leisure|family|business","constraints":[],"confidence":0-1}. Año actual 2026.`,
    { message }
  );
  const route = await step<Record<string, unknown>>(
    "route",
    `Agente de rutas TRAZA. Evalúa aeropuertos candidatos y tránsito. Devuelve {"candidates":[{"iata":"","verdict":"prefer|reject","reason":""}],"chosen_origin":"","chosen_dest":"","visa_notes":[],"confidence":0-1}. Rechaza tránsito EUA salvo pedido explícito.`,
    { brief }
  );
  const air = await step<Record<string, unknown>>(
    "airfare",
    `Agente de tarifas TRAZA. Devuelve {"structures":[{"carrier":"","via":"","outbound":"","return":"","duration":"","stops":int}],"band_usd_pp":[low,high],"fare_brand":"","bags":"","confidence":0-1}.`,
    { brief, route }
  );
  const nights = Math.max(0, Math.round((new Date(brief.return_date).getTime() - new Date(brief.depart_date).getTime()) / 86400000));
  const stay = await step<Record<string, unknown>>(
    "lodging",
    `Agente de alojamiento TRAZA. Larga estancia: hotel vs piso amueblado. Devuelve {"nights":int,"hotel":{"nightly_eur":[l,h]},"apartment":{"monthly_eur":[l,h],"providers":[""],"districts":[""]},"verdict":"","confidence":0-1}.`,
    { destination: brief.destination, nights }
  );
  const fx = { usd_mxn: 16.96, eur_mxn: 19.81 };
  const landed = await step<Record<string, unknown>>(
    "landed_cost",
    `Agente de costo total TRAZA. 3 paquetes (lowest/best_value/smoothest) totales para todos los pax en MXN/USD/EUR con FX ${JSON.stringify(fx)}. Devuelve {"packages":[{"label":"","headline":"","total_mxn":int,"total_usd":int,"total_eur":int,"caveats":[]}],"confidence":0-1}.`,
    { brief, air, stay, fx }
  );
  const risks = await step<Record<string, unknown>>(
    "risk",
    `Agente de riesgo TRAZA. Devuelve {"transfer_risk":"low|medium|high","doc_checks":[""],"season_notes":[""],"confidence":0-1}.`,
    { brief, route, air }
  );

  // persist (same normalization as run.ts)
  const chosenOrigin = String((route as { chosen_origin?: string }).chosen_origin ?? brief.origin).slice(0, 3).toUpperCase();
  const chosenDest = String((route as { chosen_dest?: string }).chosen_dest ?? brief.destination).slice(0, 3).toUpperCase();
  const { data: client } = await db.from("clients").upsert({ display_name: "Cliente WhatsApp (engine)", locale: "es" }).select("id").single();
  const { data: quote, error } = await db.from("quotes").insert({
    client_id: client?.id ?? null,
    brief: { ...brief, source_message: message },
    status: "ready", origin: chosenOrigin, destination: chosenDest,
    depart_date: brief.depart_date, return_date: brief.return_date,
    title: `${chosenOrigin} → ${chosenDest} · ${brief.trip_type === "family" ? "familia" : "viaje"}`,
  }).select("id").single();
  if (error || !quote) throw new Error(`quote insert: ${error?.message}`);

  // persist options + evidence + traces
  const structures = ((air as { structures?: Record<string, unknown>[] }).structures ?? []).slice(0, 2);
  const legs = structures.map((st: Record<string, unknown>, i: number) => ({
    from: i === 0 ? chosenOrigin : chosenDest,
    to: i === 0 ? chosenDest : chosenOrigin,
    date: i === 0 ? brief.depart_date : brief.return_date,
    dep: String(st.outbound ?? st.departure ?? "—").slice(0, 24),
    arr: String(st.return ?? st.arrival ?? "—").slice(0, 24),
    stops: st.via ? [{ airport: String(st.via), layover: "conexión" }] : [],
    duration: String(st.duration ?? "—"),
    carrier: String(st.carrier ?? "—"),
    fare_brand: String((air as { fare_brand?: string }).fare_brand ?? "Economy"),
    bags: String((air as { bags?: string }).bags ?? "1x23kg"),
  }));
  const stayRaw = stay as { hotel?: { nightly_eur?: number[] }; apartment?: { monthly_eur?: number[]; providers?: string[]; districts?: string[] } };
  const stayNormalized = {
    type: "furnished_studio",
    provider: (stayRaw.apartment?.providers ?? ["Agencia de pisos local"]).slice(0, 2).join(" / "),
    districts: stayRaw.apartment?.districts?.slice(0, 5),
    monthly_eur: stayRaw.apartment?.monthly_eur,
    nightly_eur: stayRaw.hotel?.nightly_eur,
    total_nights: nights,
  };
  const bandUsd = (air as { band_usd_pp?: number[] }).band_usd_pp;
  const packages = ((landed as { packages?: Record<string, unknown>[] }).packages ?? []);
  for (let i = 0; i < packages.length; i++) {
    const pk = packages[i];
    const label = normalizeLabel(String(pk.label ?? ["lowest", "best_value", "smoothest"][i]), i);
    const isApt = label !== "smoothest";
    await db.from("quote_options").insert({
      quote_id: quote.id, label, headline: String(pk.headline ?? `Opción ${i + 1}`),
      flight: { legs, band_usd_pp: bandUsd },
      stay: isApt ? stayNormalized : { ...stayNormalized, type: "hotel_4star", provider: "Hotel 3–4★ (tarifas publicadas)" },
      total_mxn: Number(pk.total_mxn ?? 0), total_usd: Number(pk.total_usd ?? 0), total_eur: Number(pk.total_eur ?? 0),
      confidence: "indicative", caveats: (pk.caveats as string[]) ?? [],
      rank: label === "best_value" ? 1 : i + 2,
    });
  }
  for (const t of traces) {
    await db.from("decision_traces").insert({
      quote_id: quote.id, agent: t.agent, action: t.action,
      output: t.detail, confidence: t.confidence, duration_ms: t.ms,
    });
  }

  onEvent({ type: "done", quoteId: quote.id });
}

/** SSE Response for /api/engine/stream */
export function engineSSEResponse(message: string): Response {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream({
      async start(controller) {
        const send = (obj: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
        try {
          for await (const ev of runEngineStream(message, send)) {
            if (ev.type === "done") send(ev);
          }
        } catch (e) {
          send({ type: "error", error: String(e instanceof Error ? e.message : e) });
        } finally {
          controller.close();
        }
      },
    }),
    {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    }
  );
}
