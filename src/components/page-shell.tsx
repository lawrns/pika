import Image from "next/image";
import MeshGradient from "@/components/mesh-gradient";

/** Uniform hero for the four sub-pages. Same silhouette everywhere:
 *  navy field + mesh shader + optional photo + kicker/serif-display/lead
 *  + a mono stat strip under the lead. Content varies per page; structure never does. */
export function Hero({
  kicker, title, lead, stats = [], image, children,
}: {
  kicker: string;
  title: React.ReactNode;
  lead: string;
  stats?: { value: string; label: string }[];
  image?: string; // public path; photo sits under the navy gradient
  children?: React.ReactNode; // CTAs etc.
}) {
  return (
    <section style={{ position: "relative", background: "var(--night)", color: "var(--white)", overflow: "hidden" }}>
      {image && (
        <div style={{ position: "absolute", inset: 0, opacity: 0.5 }}>
          <Image src={image} alt="" fill priority sizes="100vw" style={{ objectFit: "cover", objectPosition: "center 38%" }} />
        </div>
      )}
      {!image && <div style={{ position: "absolute", inset: 0, opacity: 0.4 }}><MeshGradient speed={5} grain={0.7} /></div>}
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(rgba(16,25,39,.8), rgba(16,25,39,.92))" }} />
      <div className="wrap" style={{ position: "relative", zIndex: 2, padding: "78px 0 60px" }}>
        <div className="kicker on-dark">{kicker}</div>
        <h1 className="display" style={{ fontSize: "clamp(36px,5.8vw,68px)", margin: "16px 0 16px", maxWidth: "17ch" }}>{title}</h1>
        <p className="lead" style={{ color: "var(--cream-muted)", maxWidth: "60ch" }}>{lead}</p>
        {children}
        {stats.length > 0 && (
          <div className="stat-strip" style={{ maxWidth: 720 }}>
            {stats.map((s) => (
              <div className="s" key={s.label}><b>{s.value}</b><span>{s.label}</span></div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/** Full-bleed tinted band with a big serif statement + optional side note. */
export function Band({ tone = "sand", children, style = {} }: { tone?: "sand" | "night"; children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <section className={`band-band ${tone === "night" ? "band-night" : "band-sand"}`} style={style}>
      <div className="wrap" style={{ padding: "58px 0" }}>{children}</div>
    </section>
  );
}

/** Editorial closing: brand statement + CTA, shared. */
export function Closing({ statement, cta }: { statement: string; cta: { href: string; label: string } }) {
  return (
    <section className="block-tight wrap-tight" style={{ textAlign: "center", paddingBottom: 78 }}>
      <h2 className="h2 serif reveal" style={{ maxWidth: "20ch", margin: "0 auto" }}>{statement}</h2>
      <div className="reveal" data-d="80" style={{ marginTop: 26 }}>
        <a href={cta.href} className="btn lime">{cta.label} ↗</a>
      </div>
    </section>
  );
}
