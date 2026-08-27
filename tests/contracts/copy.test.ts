import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function walk(dir: string, acc: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next") continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, acc);
    else if (/\.(ts|tsx)$/.test(name)) acc.push(p);
  }
  return acc;
}

const src = walk(join(process.cwd(), "src"))
  .filter((p) => !p.includes("/tests/") && !p.endsWith(".test.ts"))
  .map((p) => readFileSync(p, "utf8"))
  .join("\n");

describe("unsupported marketing claims removed", () => {
  it("does not promise OXXO, automatic CFDI, SLA, API, SSO, fine-tune, or WhatsApp automation", () => {
    expect(src).not.toMatch(/\bOXXO\b/);
    expect(src).not.toMatch(/CFDI con IVA desglosado/i);
    expect(src).not.toMatch(/Alertas WhatsApp al cliente final/);
    expect(src).not.toMatch(/API \+ webhooks/);
    expect(src).not.toMatch(/SLA 99/);
    expect(src).not.toMatch(/Modelo fine-tuned/);
    expect(src).not.toMatch(/SSO \+/);
    expect(src).not.toMatch(/timbrado automático de CFDI|PAC stamping without/i);
  });

  it("pricing CTA routes to signup with plan and period", () => {
    const table = readFileSync(join(process.cwd(), "src/components/pricing-table.tsx"), "utf8");
    expect(table).toMatch(/signupHref|\/signup\?plan=/);
    expect(table).not.toMatch(/href=["']\/#consola["']/);
  });
});
