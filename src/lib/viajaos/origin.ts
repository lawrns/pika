const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function extraAllowedHosts(): string[] {
  return (process.env.PIKA_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((origin) => {
      try {
        return new URL(origin).host.toLowerCase();
      } catch {
        return origin.toLowerCase().replace(/^https?:\/\//, "");
      }
    });
}

export function mutationAllowed(req: Request): { ok: true } | { ok: false; status: number } {
  const method = req.method.toUpperCase();
  if (SAFE_METHODS.has(method)) return { ok: true };

  const hostHeader = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const host = hostHeader?.split(",")[0]?.trim().toLowerCase();
  if (!host) return { ok: false, status: 403 };

  const allowed = new Set<string>([
    host,
    "pika.mx",
    "www.pika.mx",
    "localhost:3000",
    "127.0.0.1:3000",
    ...extraAllowedHosts(),
  ]);

  const origin = req.headers.get("origin");
  if (!origin) return { ok: false, status: 403 };

  try {
    const originHost = new URL(origin).host.toLowerCase();
    if (allowed.has(originHost)) return { ok: true };
  } catch {
    return { ok: false, status: 403 };
  }
  return { ok: false, status: 403 };
}

export function forbidUnlessSameOrigin(req: Request): Response | null {
  const r = mutationAllowed(req);
  if (r.ok) return null;
  return new Response(JSON.stringify({ error: "forbidden_origin" }), {
    status: 403,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}
