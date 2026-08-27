"use client";

import { useEffect, useState } from "react";

export function MobileQuoteBar() {
  const [heroVisible, setHeroVisible] = useState(true);
  const [consoleVisible, setConsoleVisible] = useState(false);

  useEffect(() => {
    const hero = document.getElementById("hero-quote-cta");
    const consoleTarget = document.getElementById("consola");
    if (!hero || !consoleTarget || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === hero) setHeroVisible(entry.isIntersecting);
        if (entry.target === consoleTarget) setConsoleVisible(entry.isIntersecting);
      }
    }, { threshold: 0.12 });
    observer.observe(hero);
    observer.observe(consoleTarget);
    return () => observer.disconnect();
  }, []);

  const show = !heroVisible && !consoleVisible;
  return (
    <div className={`mobile-bottom-bar${show ? " show" : ""}`} aria-hidden={!show}>
      <a href="#consola" className="btn lime">
        <span className="es">Cotiza tu viaje gratis</span>
        <span className="en">Quote your trip for free</span>
      </a>
    </div>
  );
}
