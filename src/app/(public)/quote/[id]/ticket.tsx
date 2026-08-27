import "./ticket.css";
import type { Leg, Stay } from "./page-types";

const LABEL: Record<string, [string, string]> = {
  lowest: ["A · Menor costo aceptable", "A · Lowest acceptable"],
  best_value: ["B · Mejor valor ★", "B · Best value ★"],
  smoothest: ["C · Más fluido", "C · Smoothest"],
};

function StayStub({ stay }: { stay: Stay }) {
  const t = TYPE_LABEL[stay.type] ?? [stay.type, stay.type];
  return (
    <>
      <span className="stub-title"><span className="es">{t[0]}</span><span className="en">{t[1]}</span></span>
      <span className="stub-provider">{stay.provider}</span>
      <span className="stub-meta">
        {stay.monthly_eur && <>€{stay.monthly_eur[0]}–{stay.monthly_eur[1]}<span className="es"> / mes</span><span className="en"> / mo</span></>}
        {!stay.monthly_eur && stay.nightly_eur && <>€{stay.nightly_eur[0]}–{stay.nightly_eur[1]}<span className="es"> / noche</span><span className="en"> / night</span></>}
        {(stay.districts ?? stay.locations)?.length ? <><br />{(stay.districts ?? stay.locations)?.join(" · ")}</> : null}
      </span>
      <span className="stub-nights">
        {stay.total_nights} <span className="es">noches</span><span className="en">nights</span>
      </span>
    </>
  );
}

const TYPE_LABEL: Record<string, [string, string]> = {
  furnished_studio: ["Estudio amueblado", "Furnished studio"],
  aparthotel: ["Aparthotel", "Aparthotel"],
  hotel_4star: ["Hotel 4★", "4★ hotel"],
};

export type Agency = {
  name: string;
  // initials shown in the logo tile when logoUrl is absent (white-label default)
  initials?: string;
  logoUrl?: string;
  whatsapp?: string; // digits only, intl format. Omit when the agency has not published one.
};

function WhatsAppIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
      <path d="M16.04 3C9.42 3 4 8.42 4 15.04c0 2.12.55 4.19 1.6 6.02L4 29l8.15-1.53c1.77.96 3.77 1.47 5.89 1.47h.01c6.62 0 12.04-5.42 12.04-12.04C30.09 8.42 24.67 3 16.04 3zm0 2.16c5.44 0 9.89 4.45 9.89 9.89s-4.45 9.89-9.89 9.89c-1.7 0-3.34-.44-4.8-1.27l-.34-.2-4.79.9.9-4.68-.22-.35a9.83 9.83 0 0 1-1.51-5.29c0-5.44 4.45-9.89 9.89-9.89zm-4.9 4.95c-.22 0-.58.08-.88.41-.3.33-1.15 1.13-1.15 2.75s1.18 3.19 1.34 3.41c.16.22 2.27 3.62 5.61 4.94 2.78 1.1 3.35.88 3.95.83.6-.06 1.94-.79 2.21-1.56.27-.76.27-1.42.19-1.56-.08-.13-.3-.22-.62-.38-.33-.16-1.94-.96-2.24-1.07-.3-.11-.52-.16-.74.16-.22.33-.85 1.07-1.04 1.29-.19.22-.38.25-.71.08-.33-.16-1.38-.51-2.63-1.62-.97-.86-1.63-1.93-1.82-2.25-.19-.33-.02-.5.14-.66.15-.15.33-.38.49-.58.16-.19.22-.33.33-.55.11-.22.05-.41-.03-.58-.08-.16-.74-1.78-1.01-2.44-.27-.64-.54-.55-.74-.56l-.63-.01z"/>
    </svg>
  );
}

export default function Ticket({
  label, headline, legs, stay, totalMxn, totalUsd, totalEur,
  confidence, srcCount, caveats, pax = 2, agency, onOpen,
}: {
  label: string;
  headline: string;
  legs: Leg[];
  stay?: Stay | null;
  totalMxn: number;
  totalUsd: number;
  totalEur: number;
  confidence: string;
  srcCount: number;
  caveats: string[];
  pax?: number;
  agency: Agency;
  onOpen: () => void;
}) {
  const featured = label === "best_value";
  const mxn = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(totalMxn);
  const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(totalUsd);
  const eur = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(totalEur);
  const wa = agency.whatsapp
    ? `https://wa.me/${agency.whatsapp}?text=${encodeURIComponent(
      `Hola ${agency.name}, quiero continuar con la opción "${headline}" (${mxn} para ${pax} viajeros). Esta cotización es indicativa, no una tarifa bloqueada.`
    )}`
    : null;

  return (
    <article
      className={`ticket ${featured ? "featured" : ""}`}
      onClick={onOpen}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); } }}
      role="button"
      tabIndex={0}
      aria-label={`Ver detalles de ${label.replace("_", " ")} — ${mxn}`}
    >
      <span className="ticket-open" aria-hidden="true"><span className="es">Ver detalles</span><span className="en">View details</span> →</span>
      {/* MAIN — flight */}
      <div className="ticket-main">
        <div className="ticket-head">
          <div className="ticket-brand">
            <span className="ticket-logo">
              {agency.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- Dynamic agency logo URL
                <img src={agency.logoUrl} alt={agency.name} />
              ) : (
                agency.initials ?? agency.name.slice(0, 2).toUpperCase()
              )}
            </span>
            <span className="ticket-agency">
              <span className="ticket-agency-name">{agency.name}</span>
              <span className="ticket-label">
                <span className="es">{LABEL[label]?.[0] ?? label}</span>
                <span className="en">{LABEL[label]?.[1] ?? label}</span>
              </span>
            </span>
          </div>
          <span className="chips">
            <span className={`badge ${confidence}`}>{confidence.replace("_", " ")}</span>
            <span className="badge cached mono" title={srcCount + " sourced claims"}>{srcCount} src</span>
          </span>
        </div>

        <div className="ticket-price-row">
          <p className="ticket-headline">{headline}</p>
          <div className="ticket-price">
            {featured && <span className="best-flag"><span className="es">Mejor valor</span><span className="en">Best value</span></span>}
            <div className="n">{mxn}</div>
            <div className="alt">≈ {usd} · {eur} · {pax} pax</div>
          </div>
        </div>

        {/* boarding-pass route spine (first leg) */}
        {legs[0] && (() => {
          const leg = legs[0];
          return (
            <div>
              <div className="route-strip">
                <div className="endpoint">
                  <div className="time">{leg.dep}</div>
                  <div className="apt">{leg.from}</div>
                </div>
                <div className="flightpath">
                  <div className="line" />
                  <span className="plane">✈</span>
                  <span className="meta">
                    {leg.duration} · {leg.stops?.length ? `${leg.stops.length}× stop (${leg.stops.map(s => s.airport).join(", ")})` : "nonstop"}
                  </span>
                </div>
                <div className="endpoint arr">
                  <div className="time">{leg.arr}</div>
                  <div className="apt">{leg.to}</div>
                </div>
              </div>

              <div className="ticket-facts">
                <span><b>{leg.carrier}</b> · {leg.fare_brand}</span>
                <span>{leg.bags}</span>
                <span>{leg.date}</span>
                {legs[1] && (
                  <span>
                    <span className="es">Regreso</span><span className="en">Return</span>{" "}
                    <b>{legs[1].dep}</b> → <b>{legs[1].arr}</b> · {legs[1].from}→{legs[1].to}
                  </span>
                )}
              </div>
            </div>
          );
        })()}

        {caveats.length > 0 && (
          <ul className="ticket-caveats">
            {caveats.slice(0, 2).map((c, j) => <li key={j}>⚠ {c}</li>)}
          </ul>
        )}

        {wa && (
        <div className="ticket-actions">
          <a className="ticket-wa" href={wa} target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon />
            <span>
              <span className="es">Hablar con la agencia</span>
              <span className="en">Talk to the agency</span>
              <small>{agency.name} · WhatsApp</small>
            </span>
          </a>
        </div>
        )}
      </div>

      {/* STUB — stay */}
      {stay && (
        <aside className="ticket-stub">
          <StayStub stay={stay} />
        </aside>
      )}
    </article>
  );
}
