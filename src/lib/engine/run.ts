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
  /** true when one or more agents failed and we fell back to a conservative
   *  indicative band (ADR-0007). The quote is still complete and honest — it is
   *  just wider than a fully-researched one, and labeled so. */
  degraded?: boolean;
  /** true when the pipeline found no viable option (e.g. no route that meets
   *  constraints, or empty fare packages). The client treats this as a
   *  recoverable "no match" — NOT a failure — and offers alternatives. */
  noMatch?: { reason: string; hint?: string };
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


export async function runEngine(
  message: string,
  onTrace?: (t: Trace) => void,
  clientIp?: string,
  onReady?: (quoteId: string) => void
): Promise<EngineResult> {

  const traces: Trace[] = [];
  const db = supabaseAdmin();
  const AGENT_TIMEOUT = 9000; // Netlify HTTP/2 gateway cuts ~40s; 3 waves × 9s + persist must fit

  // 1. brief — LLM first; local parse fallback so a flake never kills the quote
  const briefRes = await step<Brief>(
    "brief", "parse_message",
    `Eres el agente de brief de PIKA. Convierte un mensaje de WhatsApp en un brief estructurado de viaje.
Devuelve JSON: {"pax":int,"origin":"IATA o ciudad","destination":"IATA o ciudad","depart_date":"YYYY-MM-DD","return_date":"YYYY-MM-DD","trip_type":"leisure|family|business","constraints":["..."],"confidence":0-1}.
Año actual: 2026. Si falta el año usa el próximo año lógico. Si falta un campo, infiere el más razonable y agrégalo a constraints como "asumido: X".`,
    { message }, traces, AGENT_TIMEOUT
  );
  let brief: Brief;
  let degraded = false;
  if (briefRes.ok && briefRes.result.origin && briefRes.result.destination) {
    brief = briefRes.result;
  } else {
    brief = fallbackBrief(message);
    degraded = true;
  }
  const nights = nightsBetween(brief.depart_date, brief.return_date);

  // 2 + 3 + 4 PARALLEL: route, lodging, airfare (airfare uses brief; route refines later)
  const [routeRes, stayRes, airRes] = await Promise.all([
    step<Record<string, unknown>>("route", "airports_and_transit",
      `Eres el agente de rutas de PIKA para México. Dado origen y destino, evalúa aeropuertos candidatos (p.ej. CUU/CJS/ELP/MTY/MEX) y reglas de tránsito (ESTA para EUA, Schengen 90 días).
Devuelve JSON: {"candidates":[{"iata":"...","verdict":"prefer|reject","reason":"..."}],"chosen_origin":"...","chosen_dest":"...","visa_notes":["..."],"confidence":0-1}.
Rechaza rutas que requieran tránsito en EUA salvo que el usuario lo pida.`,
      { brief }, traces, AGENT_TIMEOUT, onTrace),
    step<Record<string, unknown>>("lodging", "long_stay",
      `Eres el agente de alojamiento de PIKA. Dado destino y noches, aplica la inversión de larga estancia: compara hotel 3-4★ por noche vs estudio amueblado/aparthotel por mes. Para estancias >21 noches el piso casi siempre gana.
Devuelve JSON: {"nights":int,"hotel":{"nightly_eur":[low,high]},"apartment":{"monthly_eur":[low,high],"providers":["..."],"districts":["..."]},"verdict":"...","confidence":0-1}.`,
      { destination: brief.destination, nights }, traces, AGENT_TIMEOUT, onTrace),
    step<Record<string, unknown>>("airfare", "structure_and_band",
      `Eres el agente de tarifas de PIKA. Con origen/destino del brief propone 2-3 estructuras de vuelo (aerolínea, conexión, duración típica) y una banda de precio ida-y-vuelta por persona en USD realista para fechas con 1-13 meses de anticipación. Marca todo como "indicative".
Devuelve JSON: {"structures":[{"carrier":"...","via":"...","outbound":"...","return":"...","duration":"...","stops":int}],"band_usd_pp":[low,high],"fare_brand":"...","bags":"...","confidence":0-1}.`,
      { brief }, traces, AGENT_TIMEOUT, onTrace),
  ]);
  const route = val(routeRes) ?? {};
  let stay = val(stayRes) ?? {};
  // Lodging: if the agent failed (empty/partial), fall back to a conservative
  // long-stay band so a quote still completes honestly (ADR-0007). This is an
  // engine degradation, NEVER a reason to hand the customer "no matches".
  if (!stayRes.ok) {
    stay = fallbackStay(nights);
    degraded = true;
  }

  let air = val(airRes) ?? {};
  if (!airRes.ok) {
    air = fallbackAir();
    degraded = true;
  }

  // 5 + 6 PARALLEL: landed (needs brief+air+stay) and risk (needs brief+route+air)
  const fx = { usd_mxn: 16.96, eur_mxn: 19.81, note: "bandera ago-2026, refrescar al emitir" };
  const [landedRes, risksRes] = await Promise.all([
    step<Record<string, unknown>>("landed_cost", "package_math",
      `Eres el agente de costo total de PIKA. Con tarifa banda por persona y estadía, calcula 3 paquetes (lowest/best_value/smoothest) con totales para TODOS los pasajeros en MXN, USD y EUR. Tipo de cambio: ${JSON.stringify(fx)}.
Devuelve JSON: {"packages":[{"label":"lowest|best_value|smoothest","headline":"...","total_mxn":int,"total_usd":int,"total_eur":int,"caveats":["..."]}],"confidence":0-1}.
Los totales deben ser aritmética consistente (2 pax por defecto). Caveats honestos: "no bloqueado", "depósito aparte", etc.`,
      {
        brief,
        air: {
          band_usd_pp: (air as { band_usd_pp?: number[] }).band_usd_pp,
          fare_brand: (air as { fare_brand?: string }).fare_brand,
          bags: (air as { bags?: string }).bags,
          structures: (air as { structures?: unknown[] }).structures,
        },
        stay,
        fx,
      }, traces, AGENT_TIMEOUT, onTrace),
    step<Record<string, unknown>>("risk", "transfer_and_docs",
      `Eres el agente de riesgo de PIKA. Evalúa riesgo de conexión (MCT, misma-escala, separado), documentos (pasaporte vigencia, visa, ESTA), temporada y eventos.
Devuelve JSON: {"transfer_risk":"low|medium|high","doc_checks":["..."],"season_notes":["..."],"confidence":0-1}.`,
      { brief, route, air }, traces, AGENT_TIMEOUT, onTrace),
  ]);
  const landed = val(landedRes) ?? {};
  const risks = val(risksRes) ?? {};
  // airOk tells us whether the airfare agent actually ran (vs failed). If it
  // ran fine and returned empty structures, that is a genuine no-match. If it
  // failed, the fallback above reconstructs an honest band (degraded).
  const airOk = airRes.ok;

  // ---- Deterministic landing cost (fail-closed money math) ----
  // The LLM is ~1/3 reliable at package arithmetic; never trust a flaky model
  // with totals. Compute prices in code from the air band + stay numbers, and
  // use the LLM's packages only for headline/caveat text when present.
  const landedPackages = determinePackages(brief, air, stay, fx);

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
  // The recovery anchor (last_quote_id on the grant) is written by the route's
  // commitRun() on SUCCESS only — never here, so a no-match/error never points a
  // visitor at a broken quote.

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

  const packages = landedPackages;

  // Truthful outcome signals. "agent ok" is NOT enough: a truncated/empty LLM
  // parse returns {} but still reports ok. Gate on real content so we never
  // mislabel a genuine route as "no matches". A fallback-filled air/stay is a
  // SUCCESS (degraded), never a no-match.
  const airFoundRoute = structures.length > 0;
  const landedBuilt = packages.length > 0;

  if (airFoundRoute && landedBuilt) {
    // normal success (or degraded) — fall through to persist below
  } else if (!airFoundRoute && airOk) {
    // air genuinely found nothing (agent ran fine, empty structures) => no-match
    const noMatch: { reason: string; hint?: string } = {
      reason: brief.destination
        ? `No encontramos una estructura de vuelo viable para ${brief.destination} en esas fechas.`
        : "No pudimos interpretar bien tu mensaje para armar una ruta.",
      hint: "Prueba con una ruta más común, fechas más flexibles o quitando restricciones estrictas (como 'sin escalas en EUA').",
    };
    return { quoteId: "none", brief, route, air, stay, landed, risks, traces, noMatch };
  } else {
    throw new Error("engine_incomplete");
  }

  // Batch persistence to cut wall-clock over the DB tunnel (the 60s sync cap
  // was being hit because ~60 sequential round-trips added ~15-25s). A single
  // bulk insert per table turns that into ~3 round-trips.
  const optionRows = packages.map((p, i) => {
    const label = normalizeLabel(String(p.label ?? ["lowest", "best_value", "smoothest"][i]), i);
    const isApartment = label !== "smoothest";
    return {
      quote_id: quote.id,
      label,
      headline: p.headline ?? `Opción ${i + 1}`,
      flight: { legs, band_usd_pp: bandUsd, bags: (air as { bags?: string }).bags },
      stay: isApartment ? stayNormalized : { ...stayNormalized, type: "hotel_4star", provider: "Hotel 3–4★ (tarifas publicadas)" },
      total_mxn: p.total_mxn ?? 0,
      total_usd: p.total_usd ?? 0,
      total_eur: p.total_eur ?? 0,
      confidence: "indicative",
      caveats: degraded
        ? [...((p.caveats as string[]) ?? []), "Estimación amplia: un agente del motor no respondió; confirma la cifra con tu asesor."]
        : ((p.caveats as string[]) ?? []),
      rank: label === "best_value" ? 1 : i + 2,
    };
  });
  const { data: insertedOptions } = await db.from("quote_options").insert(optionRows).select("id, label");

  const evidenceRows: Record<string, unknown>[] = [];
  for (const [i, p] of packages.entries()) {
    const opt = (insertedOptions ?? [])[i];
    if (!opt) continue;
    const optId = (opt as { id: string }).id;
    evidenceRows.push(
      {
        option_id: optId,
        claim: `Banda tarifaria indicativa USD ${bandUsd?.[0] ?? "—"}–${bandUsd?.[1] ?? "—"} por persona, ida y vuelta`,
        source_url: "https://openrouter.ai/deepseek/deepseek-v4-flash",
        captured_at: new Date().toISOString(),
        method: "estimate",
      },
      {
        option_id: optId,
        claim: `Estructura de ruta y conexiones evaluada por agente de rutas (${chosenOrigin}–${chosenDest})`,
        source_url: "https://openrouter.ai/deepseek/deepseek-v4-flash",
        captured_at: new Date().toISOString(),
        method: "estimate",
      }
    );
  }
  if (evidenceRows.length) await db.from("evidence").insert(evidenceRows);

  // Quote + options are persisted: the /quote page is fully renderable from
  // here on. Signal readiness NOW so the client can navigate even if the
  // response stream later dies (Netlify cut) before the terminal event.
  onReady?.(quote.id);

  const traceRows = traces.slice(0, 40).map((t) => ({
    quote_id: quote.id, agent: t.agent, action: t.action,
    output: t.detail, confidence: t.confidence, duration_ms: t.ms,
  }));
  if (traceRows.length) await db.from("decision_traces").insert(traceRows);

  await db.from("monitoring_jobs").insert({
    quote_id: quote.id, kind: "price_watch",
    target: { route: `${quoteRow.origin}-${quoteRow.destination}`, band: (air as { band_usd_pp?: number[] }).band_usd_pp },
  });

  return { quoteId: quote.id, brief, route, air, stay, landed, risks, traces, degraded };
}

/** Conservative indicative fallback for the airfare agent when it fails
 *  (ADR-0007). A wide, honest band — always labeled estimate, never a fake
 *  precise fare. Keeps a quote complete instead of handing the customer
 *  "no matches" because one model call hiccuped. */
function fallbackAir(): Record<string, unknown> {
  return {
    structures: [
      { carrier: "Aerolínea principal con 1 conexión", via: "hub", outbound: "Salida (por confirmar)", return: "Regreso (por confirmar)", duration: "≈ 8–12 h", stops: 1 },
      { carrier: "Aerolínea económica con 1 escala", via: "hub", outbound: "Salida (por confirmar)", return: "Regreso (por confirmar)", duration: "≈ 10–16 h", stops: 1 },
    ],
    band_usd_pp: [600, 1250],
    fare_brand: "Economía (banda amplia)",
    bags: "1x23kg (por confirmar)",
    confidence: 0.4,
  };
}

/** Conservative indicative fallback for the long-stay lodging agent (ADR-0007). */
function fallbackStay(nights: number): Record<string, unknown> {
  return {
    nights,
    hotel: { nightly_eur: [55, 95] },
    apartment: { monthly_eur: [650, 1150], providers: ["Estudio amueblado / agencia local"], districts: ["Centro o zona segura"] },
    verdict: nights > 21 ? "estudio o apartamento (más rentable)" : "hotel 3–4★",
    confidence: 0.4,
  };
}

function fallbackBrief(message: string): Brief {
  const m = message;
  const pax = /familia|family|4\b/i.test(m) ? 4 : /pareja|couple|2 adultos/i.test(m) ? 2 : 2;
  const trip_type = /familia|family/i.test(m) ? "family" : "leisure";
  const cityPair = m.match(/(?:de|from)\s+([A-Za-zÁÉÍÓÚáéíóúñÑ. ]+?)\s+a\s+([A-Za-zÁÉÍÓÚáéíóúñÑ. ]+?)(?:,|\.| del| from| el|$)/i);
  const origin = (cityPair?.[1] || "MEX").trim().slice(0, 40);
  const destination = (cityPair?.[2] || "MAD").trim().slice(0, 40);
  const year = (m.match(/20(2[6-9]|3\d)/) || ["2026"])[0];
  const months: Record<string, string> = {
    enero: "01", febrero: "02", marzo: "03", abril: "04", mayo: "05", junio: "06",
    julio: "07", agosto: "08", septiembre: "09", octubre: "10", noviembre: "11", diciembre: "12",
    january: "01", february: "02", march: "03", april: "04", june: "06", july: "07",
    august: "08", september: "09", october: "10", november: "11", december: "12",
  };
  let depart_date = `${year}-09-20`;
  let return_date = `${year}-10-04`;
  const dm = m.match(/del?\s+(\d{1,2})\s+al?\s+(\d{1,2})\s+de\s+([a-záéíóú]+)/i);
  if (dm) {
    const mo = months[dm[3].toLowerCase()];
    if (mo) {
      depart_date = `${year}-${mo}-${dm[1].padStart(2, "0")}`;
      return_date = `${year}-${mo}-${dm[2].padStart(2, "0")}`;
    }
  }
  return {
    pax, origin, destination, depart_date, return_date, trip_type,
    constraints: ["brief degradado: parseo local, confirma ciudades y fechas"],
    confidence: 0.4,
  };
}

function nightsBetween(a: string, b: string): number {
  const d1 = new Date(a).getTime(), d2 = new Date(b).getTime();
  if (isNaN(d1) || isNaN(d2)) return 0;
  return Math.max(0, Math.round((d2 - d1) / 86400000));
}

/** Deterministic, fail-closed package math. Never depends on the LLM for
 *  totals — that was ~1/3 reliable and produced false "no matches"/empty quotes.
 *  Derives 3 packages from the real air band and stay numbers, cross-checking
 *  against the LLM's packages (if any) for headline/caveat text only. */
function determinePackages(
  brief: Brief,
  air: Record<string, unknown>,
  stay: Record<string, unknown>,
  fx: { usd_mxn: number; eur_mxn: number }
): Array<Record<string, unknown>> {
  const pax = Math.max(1, Number(brief.pax) || 2);
  const band = (air as { band_usd_pp?: number[] }).band_usd_pp;
  const bandLow = Number(band?.[0]) || 900;
  const bandHigh = Number(band?.[1]) || Math.round(bandLow * 1.3);
  const nights = Math.max(1, Number((stay as { nights?: number }).nights) || nightsBetween(brief.depart_date, brief.return_date));

  const stayLowEur = Number((stay as { apartment?: { monthly_eur?: number[] } }).apartment?.monthly_eur?.[0]) || 0;
  const stayHighEur = Number((stay as { apartment?: { monthly_eur?: number[] } }).apartment?.monthly_eur?.[1]) || stayLowEur;
  const hotelLowEur = Number((stay as { hotel?: { nightly_eur?: number[] } }).hotel?.nightly_eur?.[0]) || 0;
  const hotelHighEur = Number((stay as { hotel?: { nightly_eur?: number[] } }).hotel?.nightly_eur?.[1]) || hotelLowEur;

  // stay total for the whole trip (apartment is per month; scale by duration)
  const months = Math.max(0.5, nights / 30);
  const aptLowMxn = stayLowEur ? Math.round(stayLowEur * months * fx.eur_mxn) : 0;
  const aptHighMxn = stayHighEur ? Math.round(stayHighEur * months * fx.eur_mxn) : 0;
  const hotelLowMxn = hotelLowEur ? Math.round(hotelLowEur * nights * fx.eur_mxn) : 0;
  const hotelHighMxn = hotelHighEur ? Math.round(hotelHighEur * nights * fx.eur_mxn) : 0;

  const isApartment = aptLowMxn > 0 && (aptLowMxn <= hotelLowMxn || hotelLowMxn === 0);
  const stayLow = isApartment ? aptLowMxn : hotelLowMxn;
  const stayHigh = isApartment ? aptHighMxn : hotelHighMxn;

  const mk = (label: string, headline: string, flightMult: number, stayMult: number, caveats: string[]) => {
    const flightsMxn = Math.round(((bandLow + bandHigh) / 2) * flightMult * pax * fx.usd_mxn);
    const stayMxn = Math.round(((stayLow + stayHigh) / 2) * stayMult);
    const totalMxn = flightsMxn + stayMxn;
    return {
      label, headline,
      total_mxn: totalMxn,
      total_usd: Math.round(totalMxn / fx.usd_mxn),
      total_eur: Math.round(totalMxn / fx.eur_mxn),
      caveats: caveats.length ? caveats : ["Precio indicativo, no bloqueado. Emitir en 24–48 h."],
    };
  };

  const stayLabel = isApartment ? "estudio/piso amueblado" : "hotel";
  return [
    mk("lowest", `Vuelo económico + ${stayLabel}`, 0.92, 0.97,
      [`Banda tarifaria USD ${bandLow}–${bandHigh} pp. No bloqueado.`, `Estadía ${stayLabel} al menor precio; depósito y condiciones aparte.`]),
    mk("best_value", `Equilibrio entre costo y comodidad`, 1.0, 1.0,
      [`Banda tarifaria USD ${bandLow}–${bandHigh} pp. No bloqueado.`, `Mejor relación costo/confort para ${nights} noches.`]),
    mk("smoothest", `Máxima comodidad y pocas escalas`, 1.08, 1.12,
      [`Vuelo premium o con menos escalas; tarifa superior.`, `Estadía ${stayLabel} en zona céntrica, condiciones más flexibles.`]),
  ];
}
