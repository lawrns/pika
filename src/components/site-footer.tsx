import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="site">
      <div className="wrap">
        <div className="footer-grid">
          <div className="footer-col">
            <span className="footer-title">Producto</span>
            <Link href="/producto">Producto</Link>
            <Link href="/motor">Motor</Link>
            <Link href="/demo-paris">Demo París</Link>
          </div>
          <div className="footer-col">
            <span className="footer-title">Empresa</span>
            <Link href="/agencias">Agencias</Link>
            <Link href="/precios">Precios</Link>
            <Link href="/login">Entrar</Link>
          </div>
          <div className="footer-col">
            <span className="footer-title">Confianza</span>
            <Link href="/producto">Evidencia</Link>
            <Link href="/demo-paris">Schengen 90 días</Link>
            <Link href="/aviso">Aviso de privacidad</Link>
          </div>
          <div className="footer-col">
            <span className="footer-title">Contacto</span>
            <a href="mailto:hola@pika.mx">hola@pika.mx</a>
          </div>
        </div>
        <div className="footer-bottom">
          <span>PIKA · Pica y Viaja</span>
          <span>
            Concepto estratégico · México · 2026 —{" "}
            <span className="es">cada precio con prueba</span>
            <span className="en">every price with proof</span>
          </span>
        </div>
      </div>
    </footer>
  );
}
