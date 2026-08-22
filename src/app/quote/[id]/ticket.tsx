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

export default function Ticket({
  label, headline, legs, stay, totalMxn, totalUsd, totalEur,
  confidence, srcCount, caveats, pax = 2,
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
}) {
  const featured = label === "best_value";
  const mxn = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(totalMxn);
  const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(totalUsd);
  const eur = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(totalEur);

  return (
    <article className={`ticket ${featured ? "featured" : ""}`}>
      {/* MAIN — flight */}
      <div className="ticket-main">
        <div className="ticket-head">
          <span className="ticket-label">
            <span className="es">{LABEL[label]?.[0] ?? label}</span>
            <span className="en">{LABEL[label]?.[1] ?? label}</span>
          </span>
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
