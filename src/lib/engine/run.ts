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

export async function runEngine(message: string): Promise<EngineResult> {
  const traces: Trace[] = [];
  const onTrace = (t: Trace) => traces.push(t);
  const db = supabaseAdmin();

  // 1. brief agent — parse the message
  const { result: brief } = await runAgent<Brief>(
    "brief", "parse_message",
    `Eres el agente de brief de TRAZA. Convierte un mensaje de WhatsApp en un brief estructurado de viaje.
Devuelve JSON: {"pax":int,"origin":"IATA o ciudad","destination":"IATA o ciudad","depart_date":"YYYY-MM-DD","return_date":"YYYY-MM-DD","trip_type":"leisure|family|business","constraints":["..."],"confidence":0-1}.
Año actual: 2026. Si falta el año usa el próximo año lógico. Si falta un campo, infiere el más razonable y agrégalo a constraints como "asumido: X".`,
    { message },
    onTrace
  );

  // 2. route agent — nearby airports + transit rules
  const { result: route } = await runAgent<Record<string, unknown>>(
    "route", "airports_and_transit",
    `Eres el agente de rutas de TRAZA para México. Dado origen y destino, evalúa aeropuertos candidatos (p.ej. CUU/CJS/ELP/MTY/MEX) y reglas de tránsito (ESTA para EUA, Schengen 90 días).
Devuelve JSON: {"candidates":[{"iata":"...","verdict":"prefer|reject","reason":"..."}],"chosen_origin":"...","chosen_dest":"...","visa_notes":["..."],"confidence":0-1}.
Rechaza rutas que requieran tránsito en EUA salvo que el usuario lo pida.`,
    { brief },
    onTrace
  );

  // 3. airfare agent — structure + honest band
  const { result: air } = await runAgent<Record<string, unknown>>(
    "airfare", "structure_and_band",
    `Eres el agente de tarifas de TRAZA. Con la ruta elegida propone 2-3 estructuras de vuelo (aerolínea, conexión, duración típica) y una banda de precio ida-y-vuelta por persona en USD realista para fechas con 1-13 meses de anticipación. Marca todo como "indicative".
Devuelve JSON: {"structures":[{"carrier":"...","via":"...","outbound":"...","return":"...","duration":"...","stops":int}],"band_usd_pp":[low,high],"fare_brand":"...","bags":"...","confidence":0-1}.`,
    { brief, route },
    onTrace
  );

  // 4. lodging agent — long-stay inversion
  const { result: stay } = await runAgent<Record<string, unknown>>(
    "lodging", "long_stay",
    `Eres el agente de alojamiento de TRAZA. Dado destino y noches, aplica la inversión de larga estancia: compara hotel 3-4★ por noche vs estudio amueblado/aparthotel por mes. Para estancias >21 noches el piso casi siempre gana.
Devuelve JSON: {"nights":int,"hotel":{"nightly_eur":[low,high]},"apartment":{"monthly_eur":[low,high],"providers":["..."],"districts":["..."]},"verdict":"...","confidence":0-1}.`,
    { destination: brief.destination, nights: nightsBetween(brief.depart_date, brief.return_date) },
    onTrace
  );

  // 5. landed cost agent — single comparable numbers
  const fx = { usd_mxn: 16.96, eur_mxn: 19.81, note: "bandera ago-2026, refrescar al emitir" };
  const { result: landed } = await runAgent<Record<string, unknown>>(
    "landed_cost", "package_math",
    `Eres el agente de costo total de TRAZA. Con tarifa banda por persona y estadía, calcula 3 paquetes (lowest/best_value/smoothest) con totales para TODOS los pasajeros en MXN, USD y EUR. Tipo de cambio: ${JSON.stringify(fx)}.
Devuelve JSON: {"packages":[{"label":"lowest|best_value|smoothest","headline":"...","total_mxn":int,"total_usd":int,"total_eur":int,"caveats":["..."]}],"confidence":0-1}.
Los totales deben ser aritmética consistente (2 pax por defecto). Caveats honestos: "no bloqueado", "depósito aparte", etc.`,
    { brief, air, stay, fx },
    onTrace
  );

  // 6. risk agent
  const { result: risks } = await runAgent<Record<string, unknown>>(
    "risk", "transfer_and_docs",
    `Eres el agente de riesgo de TRAZA. Evalúa riesgo de conexión (MCT, misma-escala, separado), documentos (pasaporte vigencia, visa, ESTA), temporada y eventos.
Devuelve JSON: {"transfer_risk":"low|medium|high","doc_checks":["..."],"season_notes":["..."],"confidence":0-1}.`,
    { brief, route, air },
    onTrace
  );

  // persist quote + options + traces
  const { data: client } = await db
    .from("clients")
    .upsert({ display_name: "Cliente WhatsApp (engine)", locale: "es" }, { onConflict: "id" })
    .select("id").single();

  const chosenOrigin = String((route as { chosen_origin?: string }).chosen_origin ?? brief.origin ?? "").slice(0, 3).toUpperCase();
  const chosenDest = String((route as { chosen_dest?: string }).chosen_dest ?? brief.destination ?? "").slice(0, 3).toUpperCase();
  const nights = nightsBetween(brief.depart_date, brief.return_date);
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

  // normalize stay into the shape the dossier renders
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

  // normalize first two flight structures into legs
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
      flight: { legs: isApartment ? legs : legs, band_usd_pp: bandUsd, bags: (air as { bags?: string }).bags },
      stay: isApartment ? stayNormalized : { ...stayNormalized, type: "hotel_4star", provider: "Hotel 3–4★ (tarifas publicadas)" },
      total_mxn: p.total_mxn ?? 0,
      total_usd: p.total_usd ?? 0,
      total_eur: p.total_eur ?? 0,
      confidence: "indicative",
      caveats: p.caveats ?? [],
      rank: label === "best_value" ? 1 : i + 2,
    }).select("id").single();

    // evidence rows so the ledger is never empty — honest about method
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

  for (const t of traces) {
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
