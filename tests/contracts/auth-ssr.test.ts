import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("@supabase/ssr session handling", () => {
  it("does not swallow cookie-set failures on the writable client", () => {
    const server = read("src/lib/supabase/server.ts");
    expect(server).toMatch(/createServerClient/);
    expect(server).toMatch(/setAll/);
    expect(server).not.toMatch(/catch\s*\{\s*\}/);
    expect(server).toMatch(/httpOnly:\s*true/);
    expect(server).toMatch(/sameSite:\s*["']lax["']/);
  });

  it("refreshes the session in Next.js 16 proxy, not localStorage", () => {
    const proxy = read("src/proxy.ts");
    expect(proxy).toMatch(/getUser\(/);
    expect(proxy).toMatch(/mutationAllowed|assertSameOrigin|origin/);
    const auth = read("src/lib/supabase/server.ts") + read("src/lib/supabase/browser.ts");
    expect(auth).not.toMatch(/window\.localStorage|localStorage\.setItem|localStorage\.getItem/);
  });

  it("exposes signup, login, logout, forgot, reset, and callback routes", () => {
    for (const p of [
      "src/app/(auth)/signup/page.tsx",
      "src/app/(auth)/login/page.tsx",
      "src/app/(auth)/forgot/page.tsx",
      "src/app/(auth)/reset/page.tsx",
      "src/app/auth/callback/route.ts",
      "src/app/api/auth/logout/route.ts",
    ]) {
      expect(read(p).length).toBeGreaterThan(20);
    }
  });
});
