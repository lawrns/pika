import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const root=process.cwd();
const read=(p:string)=>fs.readFileSync(path.join(root,p),"utf8");

describe("mobile navigation and payment task contracts",()=>{
  it("keeps public login and signup reachable from compact navigation",()=>{
    const nav=read("src/components/site-nav.tsx");
    const mobileMenu=read("src/components/mobile-nav-menu.tsx");
    expect(nav).toMatch(/MobileNavMenu/);
    expect(nav).toMatch(/href="\/login"/);
    expect(nav).toMatch(/href="\/signup"/);
    expect(mobileMenu).toMatch(/usePathname/);
    expect(mobileMenu).toMatch(/pointerdown/);
    expect(mobileMenu).toMatch(/event\.key === "Escape"/);
    expect(read("src/app/globals.css")).toMatch(/header\.nav:has\(\.mobile-nav-menu\[open\]\)[\s\S]*z-index:\s*80/);
    expect(read("src/app/globals.css")).toMatch(/\.mobile-nav-panel[\s\S]*position:\s*fixed[\s\S]*left:\s*12px[\s\S]*right:\s*12px/);
    expect(read("src/components/lang-toggle.tsx")).toMatch(/className="lang-toggle"/);
    expect(read("src/components/mobile-quote-bar.tsx")).toMatch(/!heroVisible && !consoleVisible/);
  });

  it("keeps all agency destinations reachable on mobile",()=>{
    const layout=read("src/app/app/layout.tsx");
    expect(layout).toMatch(/MobileNavMenu/);
    for(const href of ["/app","/app/viajes","/app/billing","/app/payouts"]){
      expect(layout).toContain(`href: "${href}"`);
      expect(layout).toContain(`href="${href}"`);
    }
  });

  it("stacks mobile money rows with explicit labels",()=>{
    const home=read("src/app/app/page.tsx");
    for(const label of ["Viaje","Estado","Vence","Importe"]){expect(home).toContain(`data-label="${label}"`)}
    const css=read("src/app/globals.css");
    expect(css).toMatch(/table\.money td::before/);
  });

  it("lets token values wrap and disables tall sticky payment chrome on phones",()=>{
    const field=read("src/components/copy-field.tsx");
    const hub=read("src/app/t/[token]/page.tsx");
    const upload=read("src/components/receipt-upload.tsx");
    const css=read("src/app/globals.css");
    expect(field).toMatch(/copy-field-value/);
    expect(hub).toMatch(/traveler-action/);
    expect(upload).toMatch(/receipt-file/);
    expect(css).toMatch(/overflow-wrap:\s*anywhere/);
    expect(css).toMatch(/\.traveler-action[\s\S]*position:\s*static/);
    expect(css).toMatch(/\.receipt-file[\s\S]*max-width:\s*100%/);
    expect(field).toMatch(/disabled={!value}/);
  });

  it("plans a trip from a human brief instead of requiring internal UUIDs",()=>{
    const planner=read("src/app/app/viajes/nuevo/page.tsx");
    expect(planner).toMatch(/\/api\/engine\/stream/);
    expect(planner).toMatch(/\/api\/trips\/from-quote/);
    expect(planner).toMatch(/router\.push\(`\/app\/viajes\/\$\{json\.tripId\}`\)/);
    expect(planner).toMatch(/event\.type === "tick"/);
    expect(planner).toMatch(/JSON\.parse\(line\)[\s\S]*catch[\s\S]*return/);
    expect(planner).toMatch(/buffer \+= decoder\.decode\(\)/);
    expect(planner).toMatch(/chip-btn on-paper/);
    expect(read("src/lib/viajaos/engine-access.ts")).toMatch(/entitlement_required/);
    expect(read("src/app/api/engine/stream/route.ts")).toMatch(/reason: "entitlement_required"/);
    expect(planner).not.toMatch(/name="quoteId"/);
    expect(planner).not.toMatch(/name="optionId"/);
  });
});
