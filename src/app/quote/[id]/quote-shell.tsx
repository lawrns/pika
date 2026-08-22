"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import Ticket, { type Agency } from "./ticket";
import "./quote.css";

type Leg = {
  from: string; to: string; date: string; dep: string; arr: string;
  stops?: { airport: string; layover: string }[];
  duration: string; carrier: string; fare_brand: string; bags: string;
};
type Stay = {
  type: string; provider: string; districts?: string[]; locations?: string[];
  monthly_eur?: number[]; nightly_eur?: number[]; total_nights: number;
};
type Option = {
  id: string;
  label: string;
  headline: string;
  flight?: { legs?: Leg[]; band_usd_pp?: number[]; bags?: string };
  stay?: Stay | null;
  total_mxn: number; total_usd: number; total_eur: number;
  confidence: string;
  caveats?: string[];
  rank?: number;
};
type QuoteMeta = {
  title?: string; origin?: string; destination?: string;
  depart_date?: string; return_date?: string; nights?: number; pax?: number;
};

const LABEL_LONG: Record<string, [string, string]> = {
  lowest: ["Menor costo aceptable", "Lowest acceptable"],
  best_value: ["Mejor valor", "Best value"],
  smoothest: ["Más fluido", "Smoothest"],
};

export default function QuoteTickets({
  options, agency, quote,
}: {
  options: Option[];
  agency: Agency;
  quote: QuoteMeta;
}) {
  const [selected, setSelected] = useState<Option | null>(null);
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const openSelected = useCallback((o: Option) => { setSelected(o); setOpen(true); }, []);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  useEffect(() => {
    // focus the panel for a11y when it opens
    if (open) requestAnimationFrame(() => panelRef.current?.focus());
  }, [open]);

  const pax = quote.pax ?? 2;

  return (
    <>
      <div style={{ marginTop: 16 }}>
        {(options ?? []).map((o) => (
          <Ticket
            key={o.id}
            label={String(o.label)}
            headline={String(o.headline)}
            legs={o.flight?.legs ?? []}
            stay={o.stay}
            totalMxn={Number(o.total_mxn)}
            totalUsd={Number(o.total_usd)}
            totalEur={Number(o.total_eur)}
            confidence={String(o.confidence)}
            srcCount={(o as { srcCount?: number }).srcCount ?? 0}
            caveats={(o.caveats ?? []) as string[]}
            pax={pax}
            agency={agency}
            onOpen={() => openSelected(o)}
          />
        ))}
      </div>

      {/* backdrop */}
      <div className={`qs-backdrop ${open ? "open" : ""}`} onClick={close} aria-hidden="true" />

      {/* detail sidebar */}
      <aside
        className={`qs-panel ${open ? "open" : ""}`}
        ref={panelRef}
        tabIndex={-1}
        aria-hidden={!open}
        aria-label="Detalles de la opción"
      >
        {selected && (
          <>
            <div className="qs-head">
              <button className="qs-close" onClick={close} aria-label="Cerrar">✕</button>
              <div className="qs-brand">
                <span className="qs-logo">{agency.logoUrl ? <img src={agency.logoUrl} alt={agency.name} style={{width:"100%",height:"100%",objectFit:"cover",borderRadius:11}}/> : (agency.initials ?? agency.name.slice(0,2).toUpperCase())}</span>
                <div>
                  <div className="qs-name">{agency.name}</div>
                  <div className="qs-sub">{LABEL_LONG[selected.label]?.[0] ?? selected.label}</div>
                </div>
              </div>
              <div className="qs-title">{selected.headline}</div>
              <div className="qs-price">
                <span className="n">{new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(Number(selected.total_mxn))}</span>
                <span className="alt">≈ {new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(Number(selected.total_usd))} · {new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(Number(selected.total_eur))} · {pax} pax</span>
              </div>
            </div>

            <div className="qs-body">
              {/* flight legs */}
              <div className="qs-section">
                <div className="qs-kicker"><span className="es">Vuelos</span><span className="en">Flights</span></div>
                {(selected.flight?.legs ?? []).map((leg, i) => <LegDetail key={i} leg={leg} />)}
              </div>

              {/* stay */}
              {selected.stay && (
                <div className="qs-section">
                  <div className="qs-kicker"><span className="es">Alojamiento</span><span className="en">Stay</span></div>
                  <StayDetail stay={selected.stay} />
                </div>
              )}

              {/* cost breakdown */}
              <div className="qs-section">
                <div className="qs-kicker"><span className="es">Desglose de costo</span><span className="en">Cost breakdown</span></div>
                <CostBreakdown opt={selected} pax={pax} />
              </div>

              {/* caveats */}
              {(selected.caveats ?? []).length > 0 && (
                <div className="qs-section">
                  <div className="qs-kicker"><span className="es">Avisos</span><span className="en">Notes</span></div>
                  <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 8 }}>
                    {(selected.caveats ?? []).map((c, i) => (
                      <li key={i} style={{ display: "flex", gap: 8, fontFamily: "var(--font-fraunces), serif", fontSize: 12.5, color: "var(--muted)" }}>
                        <span style={{ color: "var(--orange)" }}>⚠</span>{c}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="qs-foot">
              <a
                href={`https://wa.me/${agency.whatsapp}?text=${encodeURIComponent(`Hola ${agency.name}, quiero asegurar la opción "${selected.headline}" (${new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(Number(selected.total_mxn))} para ${pax} viajeros). ¿Me ayudas a bloquearla?`)}`}
                target="_blank" rel="noopener noreferrer"
                style={{ display: "inline-flex", alignItems: "center", gap: 9, background: "#25d366", color: "#0b3d23", textDecoration: "none", fontFamily: "var(--font-fraunces), serif", fontWeight: 700, fontSize: 13, padding: "11px 18px", borderRadius: 999, transition: "transform .12s ease, box-shadow .12s ease" }}
              >
                <svg width="18" height="18" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path d="M16.04 3C9.42 3 4 8.42 4 15.04c0 2.12.55 4.19 1.6 6.02L4 29l8.15-1.53c1.77.96 3.77 1.47 5.89 1.47h.01c6.62 0 12.04-5.42 12.04-12.04C30.09 8.42 24.67 3 16.04 3zm0 2.16c5.44 0 9.89 4.45 9.89 9.89s-4.45 9.89-9.89 9.89c-1.7 0-3.34-.44-4.8-1.27l-.34-.2-4.79.9.9-4.68-.22-.35a9.83 9.83 0 0 1-1.51-5.29c0-5.44 4.45-9.89 9.89-9.89zm-4.9 4.95c-.22 0-.58.08-.88.41-.3.33-1.15 1.13-1.15 2.75s1.18 3.19 1.34 3.41c.16.22 2.27 3.62 5.61 4.94 2.78 1.1 3.35.88 3.95.83.6-.06 1.94-.79 2.21-1.56.27-.76.27-1.42.19-1.56-.08-.13-.3-.22-.62-.38-.33-.16-1.94-.96-2.24-1.07-.3-.11-.52-.16-.74.16-.22.33-.85 1.07-1.04 1.29-.19.22-.38.25-.71.08-.33-.16-1.38-.51-2.63-1.62-.97-.86-1.63-1.93-1.82-2.25-.19-.33-.02-.5.14-.66.15-.15.33-.38.49-.58.16-.19.22-.33.33-.55.11-.22.05-.41-.03-.58-.08-.16-.74-1.78-1.01-2.44-.27-.64-.54-.55-.74-.56l-.63-.01z"/></svg>
                <span><span className="es">Bloquear esta opción</span><span className="en">Lock in this deal</span></span>
              </a>
            </div>
          </>
        )}
      </aside>
    </>
  );
}

function LegDetail({ leg }: { leg: Leg }) {
  const stops = leg.stops?.length ? `${leg.stops.length}${"x"} ${leg.stops.map(s => s.airport).join(", ")}` : "nonstop";
  return (
    <div className="qs-leg">
      <div className="daterow">
        <span>{leg.from} → {leg.to}</span>
        <span className="mono">{leg.date}</span>
      </div>
      <div className="rt">
        <div className="e"><div className="t">{leg.dep}</div><div className="a">{leg.from}</div></div>
        <div className="mid">{leg.duration}<br />{stops}</div>
        <div className="e arr"><div className="t">{leg.arr}</div><div className="a">{leg.to}</div></div>
      </div>
      <div className="carrier"><span><b>{leg.carrier}</b> · {leg.fare_brand}</span><span>{leg.bags}</span></div>
    </div>
  );
}

function StayDetail({ stay }: { stay: Stay }) {
  const t: Record<string, [string, string]> = {
    furnished_studio: ["Estudio amueblado", "Furnished studio"],
    aparthotel: ["Aparthotel", "Aparthotel"],
    hotel_4star: ["Hotel 4★", "4★ hotel"],
  };
  const lab = t[stay.type] ?? [stay.type, stay.type];
  return (
    <div className="qs-stay">
      <div className="st"><span className="es">{lab[0]}</span><span className="en">{lab[1]}</span></div>
      <div className="pr">{stay.provider}</div>
      <div className="meta">
        {stay.monthly_eur && <span>€{stay.monthly_eur[0]}–{stay.monthly_eur[1]} <span className="es">/ mes</span><span className="en">/ mo</span></span>}
        {!stay.monthly_eur && stay.nightly_eur && <span>€{stay.nightly_eur[0]}–{stay.nightly_eur[1]} <span className="es">/ noche</span><span className="en">/ night</span></span>}
        <span>{stay.total_nights} <span className="es">noches</span><span className="en">nights</span></span>
        {(stay.districts ?? stay.locations)?.length ? <span>{(stay.districts ?? stay.locations)?.join(" · ")}</span> : null}
      </div>
    </div>
  );
}

function CostBreakdown({ opt, pax }: { opt: Option; pax: number }) {
  const mxn = Number(opt.total_mxn);
  const usd = Number(opt.total_usd);
  const eur = Number(opt.total_eur);

  // Derive a flight-share estimate from the per-person USD band, if present.
  const band = opt.flight?.band_usd_pp;
  const fx = 17.0; // indicative MXN per USD (refresh at issue)
  const flightShare = band ? Math.round(band[1] * pax * fx) : null;

  const flights = flightShare != null ? Math.min(flightShare, mxn) : null;
  const stayShare = flights != null ? mxn - flights : null;

  return (
    <div className="qs-rows">
      {flights != null && (
        <div className="qs-row"><span className="l"><span className="es">Vuelos</span><span className="en">Flights</span> ({pax} pax)</span><span className="v">{new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(flights)}</span></div>
      )}
      {stayShare != null && (
        <div className="qs-row"><span className="l"><span className="es">Estadía</span><span className="en">Stay</span></span><span className="v">{new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(stayShare)}</span></div>
      )}
      <div className="qs-row"><span className="l"><span className="es">Total</span><span className="en">Total</span> (indicativo)</span><span className="v">{new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(mxn)}</span></div>
      <div className="qs-row"><span className="l">USD</span><span className="v">{new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(usd)}</span></div>
      <div className="qs-row"><span className="l">EUR</span><span className="v">{new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(eur)}</span></div>
    </div>
  );
}
