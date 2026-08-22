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
  pax: number;
  origin: string;
  destination: string;
  depart_date: string;
  return_date: string;
  trip_type: string;
  constraints: string[];
  confidence: number;
  [k: string]: unknown;
};

export type EngineResult = {
  quoteId: string;
  brief: Brief;
  route: Record<string, unknown>;
  air: Record<string, unknown>;
  stay: Record<string, unknown>;
  landed: Record<string, unknown>;
  risks: Record<string, unknown>;
  traces: Trace[];
};

/** Run a single agent with tracing + a per-agent timeout so one slow LLM call
 *  can't blow the whole function's wall-clock budget. */
async function step<T>(
  name: string, action: string, system: string, payload: Record<string, unknown>,
  traces: Trace[], timeoutMs: number, onTrace?: (t: Trace) => void
): Promise<{ ok: true; result: T } | { ok: false; fallback: T }> {
  const pushTrace = (t: Trace) => { traces.push(t); onTrace?.(t); };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, rej) => { timer = setTimeout(() => rej(new Error(`${name} timed out`)), timeoutMs); });
  try {
    const { result, trace } = await Promise.race([
      runAgent<T>(name, action, system, payload, pushTrace),
      timeout,
    ]);
    return { ok: true, result };
  } catch (e) {
    return { ok: false, fallback: {} as T };
  } finally {
    clearTimeout(timer);
  }
}


function val<T>(r: { ok: true; result: T } | { ok: false; fallback: T }): T {
  return r.ok ? r.result : r.fallback;
}


export async function runEngine(message: string, onTrace?: (t: Trace) => void): Promise<EngineResult> {

  const traces: Trace[] = [];
  const db = supabaseAdmin();
  const AGENT_TIMEOUT = 30000; // 30s per agent; total stays under the sync window

  // 1. brief — must succeed; it defines everything
  const briefRes = await step<Brief>(
    "brief", "parse_message",
    `Eres el agente de brief de TRAZA. Convierte un mensaje de WhatsApp en un brief estructurado de viaje.
Devuelve JSON: {"pax":int,"origin":"IATA o ciudad","destination":"IATA o ciudad","depart_date":"YYYY-MM-DD","return_date":"YYYY-MM-DD","trip_type":"leisure|family|business","constraints":["..."],"confidence":0-1}.
Año actual: 2026. Si falta el año usa el próximo año lógico. Si falta un campo, infiere el más razonable y agrégalo a constraints como "asumido: X".`,
    { message }, traces, AGENT_TIMEOUT
  ).then(async (r) => {
    if (r.ok) return r;
    throw new Error("brief_failed");
  });
  const brief = briefRes.result;
  const nights = nightsBetween(brief.depart_date, brief.return_date);

  // 2 + 4 PARALLEL: route (needs brief) and lodging (needs brief only)
  const [routeRes, stayRes] = await Promise.all([
    step<Record<string, unknown>>("route", "airports_and_transit",
      `Eres el agente de rutas de TRAZA para México. Dado origen y destino, evalúa aeropuertos candidatos (p.ej. CUU/CJS/ELP/MTY/MEX) y reglas de tránsito (ESTA para EUA, Schengen 90 días).
Devuelve JSON: {"candidates":[{"iata":"...","verdict":"prefer|reject","reason":"..."}],"chosen_origin":"...","chosen_dest":"...","visa_notes":["..."],"confidence":0-1}.
Rechaza rutas que requieran tránsito en EUA salvo que el usuario lo pida.`,
      { brief }, traces, AGENT_TIMEOUT, onTrace),
    step<Record<string, unknown>>("lodging", "long_stay",
      `Eres el agente de alojamiento de TRAZA. Dado destino y noches, aplica la inversión de larga estancia: compara hotel 3-4★ por noche vs estudio amueblado/aparthotel por mes. Para estancias >21 noches el piso casi siempre gana.
Devuelve JSON: {"nights":int,"hotel":{"nightly_eur":[low,high]},"apartment":{"monthly_eur":[low,high],"providers":["..."],"districts":["..."]},"verdict":"...","confidence":0-1}.`,
      { destination: brief.destination, nights }, traces, AGENT_TIMEOUT, onTrace),
  ]);
  const route = val(routeRes) ?? {};
  const stay = val(stayRes) ?? {};

  // 3. airfare — needs brief + route
  const airRes = await step<Record<string, unknown>>("airfare", "structure_and_band",
    `Eres el agente de tarifas de TRAZA. Con la ruta elegida propone 2-3 estructuras de vuelo (aerolínea, conexión, duración típica) y una banda de precio ida-y-vuelta por persona en USD realista para fechas con 1-13 meses de anticipación. Marca todo como "indicative".
Devuelve JSON: {"structures":[{"carrier":"...","via":"...","outbound":"...","return":"...","duration":"...","stops":int}],"band_usd_pp":[low,high],"fare_brand":"...","bags":"...","confidence":0-1}.`,
    { brief, route }, traces, AGENT_TIMEOUT, onTrace);
  const air = val(airRes) ?? {};

  // 5 + 6 PARALLEL: landed (needs brief+air+stay) and risk (needs brief+route+air)
  const fx = { usd_mxn: 16.96, eur_mxn: 19.81, note: "bandera ago-2026, refrescar al emitir" };
  const [landedRes, risksRes] = await Promise.all([
    step<Record<string, unknown>>("landed_cost", "package_math",
      `Eres el agente de costo total de TRAZA. Con tarifa banda por persona y estadía, calcula 3 paquetes (lowest/best_value/smoothest) con totales para TODOS los pasajeros en MXN, USD y EUR. Tipo de cambio: ${JSON.stringify(fx)}.
Devuelve JSON: {"packages":[{"label":"lowest|best_value|smoothest","headline":"...","total_mxn":int,"total_usd":int,"total_eur":int,"caveats":["..."]}],"confidence":0-1}.
Los totales deben ser aritmética consistente (2 pax por defecto). Caveats honestos: "no bloqueado", "depósito aparte", etc.`,
      { brief, air, stay, fx }, traces, AGENT_TIMEOUT, onTrace),
    step<Record<string, unknown>>("risk", "transfer_and_docs",
      `Eres el agente de riesgo de TRAZA. Evalúa riesgo de conexión (MCT, misma-escala, separado), documentos (pasaporte vigencia, visa, ESTA), temporada y eventos.
Devuelve JSON: {"transfer_risk":"low|medium|high","doc_checks":["..."],"season_notes":["..."],"confidence":0-1}.`,
      { brief, route, air }, traces, AGENT_TIMEOUT, onTrace),
  ]);
  const landed = val(landedRes) ?? {};
  const risks = val(risksRes) ?? {};

  // persist quote + options + traces
  const { data: client } = await db
    .from("clients")
    .upsert({ display_name: "Cliente WhatsApp (engine)", locale: "es" }, { onConflict: "id" })
    .select("id").single();

  const chosenOrigin = String((route as { chosen_origin?: string }).chosen_origin ?? brief.origin ?? "").slice(0, 3).toUpperCase();
  const chosenDest = String((route as { chosen_dest?: string }).chosen_dest ?? brief.destination ?? "").slice(0, 3).toUpperCase();
  const quoteRow = {
    client_id: client?.id ?? null,
    brief: { ...brief, source_message: message },
    status: "ready",
    origin: chosenOrigin,
    destination: chosenDest,
    depart_date: brief.depart_date,
    return_date: brief.return_date,
    title: `${chosenOrigin} → ${chosenDest} · ${brief.trip_type === "family" ? "familia" : "viaje"}`,
  };
  const { data: quote, error: qerr } = await db.from("quotes").insert(quoteRow).select("id").single();
  if (qerr || !quote) throw new Error(`quote insert: ${qerr?.message}`);

  const stayRaw = stay as {
    hotel?: { nightly_eur?: number[] };
    apartment?: { monthly_eur?: number[]; providers?: string[]; districts?: string[] };
    verdict?: string;
  };
  const stayNormalized = {
    type: "furnished_studio",
    provider: (stayRaw.apartment?.providers ?? ["Agencia de pisos local"]).slice(0, 2).join(" / "),
    districts: stayRaw.apartment?.districts?.slice(0, 5),
    monthly_eur: stayRaw.apartment?.monthly_eur,
    nightly_eur: stayRaw.hotel?.nightly_eur,
    total_nights: nights,
    verdict: stayRaw.verdict,
  };

  const structures = ((air as { structures?: Record<string, unknown>[] }).structures ?? []).slice(0, 2);
  const legs = structures.map((s, i) => ({
    from: i === 0 ? chosenOrigin : chosenDest,
    to: i === 0 ? chosenDest : chosenOrigin,
    date: i === 0 ? brief.depart_date : brief.return_date,
    dep: String(s.outbound ?? s.departure ?? "—").slice(0, 24),
    arr: String(s.return ?? s.arrival ?? "—").slice(0, 24),
    stops: s.via ? [{ airport: String(s.via), layover: "conexión" }] : [],
    duration: String(s.duration ?? "—"),
    carrier: String(s.carrier ?? "—"),
    fare_brand: String((air as { fare_brand?: string }).fare_brand ?? "Economy"),
    bags: String((air as { bags?: string }).bags ?? "1x23kg"),
  }));

  const bandUsd = (air as { band_usd_pp?: number[] }).band_usd_pp;

  const packages = (landed as { packages?: Record<string, unknown>[] }).packages ?? [];
  for (const [i, p] of packages.entries()) {
    const label = normalizeLabel(String(p.label ?? ["lowest", "best_value", "smoothest"][i]), i);
    const isApartment = label !== "smoothest";
    const { data: opt } = await db.from("quote_options").insert({
      quote_id: quote.id,
      label,
      headline: p.headline ?? `Opción ${i + 1}`,
      flight: { legs, band_usd_pp: bandUsd, bags: (air as { bags?: string }).bags },
      stay: isApartment ? stayNormalized : { ...stayNormalized, type: "hotel_4star", provider: "Hotel 3–4★ (tarifas publicadas)" },
      total_mxn: p.total_mxn ?? 0,
      total_usd: p.total_usd ?? 0,
      total_eur: p.total_eur ?? 0,
      confidence: "indicative",
      caveats: p.caveats ?? [],
      rank: label === "best_value" ? 1 : i + 2,
    }).select("id").single();

    if (opt) {
      await db.from("evidence").insert([
        {
          option_id: opt.id,
          claim: `Banda tarifaria indicativa USD ${bandUsd?.[0] ?? "—"}–${bandUsd?.[1] ?? "—"} por persona, ida y vuelta`,
          source_url: "https://openrouter.ai/deepseek/deepseek-v4-flash",
          captured_at: new Date().toISOString(),
          method: "estimate",
        },
        {
          option_id: opt.id,
          claim: `Estructura de ruta y conexiones evaluada por agente de rutas (${chosenOrigin}–${chosenDest})`,
          source_url: "https://openrouter.ai/deepseek/deepseek-v4-flash",
          captured_at: new Date().toISOString(),
          method: "estimate",
        },
      ]);
    }
  }

  for (const t of traces.slice(0, 40)) {
    await db.from("decision_traces").insert({
      quote_id: quote.id, agent: t.agent, action: t.action,
      output: t.detail, confidence: t.confidence, duration_ms: t.ms,
    });
  }

  await db.from("monitoring_jobs").insert({
    quote_id: quote.id, kind: "price_watch",
    target: { route: `${quoteRow.origin}-${quoteRow.destination}`, band: (air as { band_usd_pp?: number[] }).band_usd_pp },
  });

  return { quoteId: quote.id, brief, route, air, stay, landed, risks, traces };
}

function nightsBetween(a: string, b: string): number {
  const d1 = new Date(a).getTime(), d2 = new Date(b).getTime();
  if (isNaN(d1) || isNaN(d2)) return 0;
  return Math.max(0, Math.round((d2 - d1) / 86400000));
}
