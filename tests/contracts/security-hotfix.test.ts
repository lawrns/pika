import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), "utf8");

function walk(dir: string, acc: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next" || name === ".git") continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, acc);
    else if (/\.(ts|tsx|js|mjs|css|toml)$/.test(name)) acc.push(p);
  }
  return acc;
}

describe("FYV-2532 public /ops lockdown", () => {
  it("unauthenticated /ops does not dump codes or leads", () => {
    const src = read("src/app/ops/page.tsx");
    expect(src).toMatch(/notFound\(|redirect\(/);
    expect(src).not.toMatch(/from\(["']access_codes["']\)/);
    expect(src).not.toMatch(/from\(["']agency_leads["']\)/);
    expect(src).not.toMatch(/l\.whatsapp/);
    expect(src).not.toMatch(/c\.code/);
  });

  it("public nav and footer do not link /ops", () => {
    for (const p of ["src/components/site-nav.tsx", "src/components/site-footer.tsx"]) {
      expect(read(p)).not.toMatch(/href=["']\/ops["']/);
    }
  });

  it("operator UI never interpolates a raw access code", () => {
    const src = read("src/app/ops/page.tsx");
    expect(src).not.toMatch(/\{c\.code\}/);
    expect(src).not.toMatch(/access_codes["']\)\.select\(["']code/);
  });
});

describe("FYV-2532 engine abuse + grant honesty", () => {
  it("JSON and stream engine routes reject oversized prompts", () => {
    const jsonRoute = read("src/app/api/engine/route.ts");
    const streamRoute = read("src/app/api/engine/stream/route.ts");
    expect(jsonRoute).toMatch(/MAX_ENGINE_MESSAGE_CHARS|message\.length\s*>\s*2000/);
    expect(streamRoute).toMatch(/MAX_ENGINE_MESSAGE_CHARS|message\.length\s*>\s*2000/);
  });

  it("JSON engine does not consume a free grant on no-match", () => {
    const jsonRoute = read("src/app/api/engine/route.ts");
    expect(jsonRoute).toMatch(/shouldCommitGrant|if\s*\(!.*noMatch/);
    expect(jsonRoute).toMatch(/commitRun/);
  });
});

describe("FYV-2532 headers, robots, and private cache", () => {
  it("emits baseline security headers", () => {
    const netlify = read("netlify.toml");
    const nextCfg = read("next.config.ts");
    const combined = netlify + "\n" + nextCfg;
    for (const header of ["X-Frame-Options", "Referrer-Policy", "Permissions-Policy", "X-Content-Type-Options"]) {
      expect(combined).toMatch(new RegExp(header));
    }
  });

  it("private surfaces declare no-store and noindex", () => {
    const robots = read("src/app/robots.ts");
    expect(robots).toMatch(/\/ops/);
    expect(robots).toMatch(/\/app/);
    expect(robots).toMatch(/\/t\//);
    const nextCfg = read("next.config.ts");
    expect(nextCfg).toMatch(/noindex/);
    expect(nextCfg).toMatch(/no-store/);
  });
});

describe("FYV-2532 quote/hub copy and leak fixes", () => {
  it("public quote page does not select star or render source_message", () => {
    const page = read("src/app/(public)/quote/[id]/page.tsx");
    expect(page).not.toMatch(/select\(["']\*["']\)/);
    expect(page).not.toMatch(/source_message/);
  });

  it("does not advertise fake lock-in language", () => {
    const files = [
      "src/app/(public)/quote/[id]/quote-shell.tsx",
      "src/app/(public)/quote/[id]/ticket.tsx",
    ];
    for (const p of files) {
      const src = read(p);
      expect(src).not.toMatch(/Bloquear tarifa/i);
      expect(src).not.toMatch(/Bloquear esta opción/);
      expect(src).not.toMatch(/Lock in this deal/);
    }
  });

  it("ViajaOS hubs do not hardcode the demo WhatsApp number", () => {
    const home = read("src/app/(public)/page.tsx");
    expect(home).not.toMatch(/5216141234567/);
    const quote = read("src/app/(public)/quote/[id]/page.tsx");
    expect(quote).not.toMatch(/5216141234567/);
  });

  it("numeric CSS tokens are valid declarations, not a comma list", () => {
    const css = read("src/app/globals.css");
    expect(css).not.toMatch(/--fs-9:9\.0px,/);
    expect(css).toMatch(/--fs-95:\s*9\.5px/);
    expect(css).toMatch(/--fs-110:\s*11px/);
  });
});

describe("FYV-2532 no fake provider rails in source", () => {
  it("does not import legacy mock/demo payment adapters", () => {
    const files = walk(join(root, "src"));
    const joined = files.map((f) => readFileSync(f, "utf8")).join("\n");
    expect(joined).not.toMatch(/from ["']@\/lib\/payments\/(mock|demo)/);
    expect(joined).not.toMatch(/FakeStripe|DemoProcessor|MockSPEI/);
  });
});
