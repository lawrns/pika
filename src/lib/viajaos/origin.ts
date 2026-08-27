const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const DEFAULT_ALLOWED_HOSTS = [
  "pika.mx",
  "www.pika.mx",
  "localhost:3000",
  "localhost:3333",
  "127.0.0.1:3000",
  "127.0.0.1:3333",
];

export function getPublicOrigin(): string {
  const configured =
    process.env.PIKA_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL;
  if (configured) {
    return configured.replace(/\/$/, "");
  }
  return "https://pika.mx";
}

function allowedHosts(): Set<string> {
  const set = new Set<string>(DEFAULT_ALLOWED_HOSTS);
  const configured =
    process.env.PIKA_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL;
  if (configured) {
    try {
      set.add(new URL(configured).host.toLowerCase());
    } catch {
      set.add(configured.toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, ""));
    }
  }
  const extra = (process.env.PIKA_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const item of extra) {
    try {
      set.add(new URL(item).host.toLowerCase());
    } catch {
      set.add(item.toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, ""));
    }
  }
  return set;
}

export function mutationAllowed(req: Request): { ok: true } | { ok: false; status: number } {
  const method = req.method.toUpperCase();
  if (SAFE_METHODS.has(method)) return { ok: true };

  const hostHeader = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const host = hostHeader?.split(",")[0]?.trim().toLowerCase();
  if (!host) return { ok: false, status: 403 };

  const allowed = allowedHosts();
  const hostIsAllowed = allowed.has(host) || host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
  if (!hostIsAllowed) return { ok: false, status: 403 };

  const origin = req.headers.get("origin");
  if (!origin) return { ok: false, status: 403 };

  try {
    const originHost = new URL(origin).host.toLowerCase();
    if (allowed.has(originHost) || originHost.startsWith("localhost:") || originHost.startsWith("127.0.0.1:")) {
      return { ok: true };
    }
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
