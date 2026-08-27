"use client";
import { useEffect } from "react";

/* Scroll-reveal: adds .in to .reveal elements as they enter viewport.
   Progressive enhancement — content is visible by default (CSS), this only
   adds the entrance animation. A safety timer force-reveals anything still
   hidden after 1.5s so a huge page can never render as a blank wall (which
   looked broken and sent users to hard-refresh). */
export default function Reveal() {
  useEffect(() => {
    document.documentElement.classList.add("js");
    const els = Array.from(document.querySelectorAll<HTMLElement>(".reveal"));
    if (els.length === 0) return;
    if (!("IntersectionObserver" in window)) {
      els.forEach((e) => e.classList.add("in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            const el = e.target as HTMLElement;
            el.style.transitionDelay = `${Math.min(80, el.dataset.d ? Number(el.dataset.d) : 0)}ms`;
            el.classList.add("in");
            io.unobserve(el);
          }
        });
      },
      { threshold: 0.12 }
    );
    els.forEach((e) => io.observe(e));
    // Safety net: never allow a section to stay invisible.
    const t = setTimeout(() => els.forEach((e) => { if (!e.classList.contains("in")) e.classList.add("in"); }), 1500);
    return () => { io.disconnect(); clearTimeout(t); };
  }, []);
  return null;
}
