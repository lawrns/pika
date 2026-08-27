export const SECURITY_HEADERS: Record<string, string> = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "X-DNS-Prefetch-Control": "off",
};

export const PRIVATE_HEADERS: Record<string, string> = {
  ...SECURITY_HEADERS,
  "Cache-Control": "no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow",
};

export function applyHeaders(headers: Headers, extra: Record<string, string> = SECURITY_HEADERS): void {
  for (const [k, v] of Object.entries(extra)) headers.set(k, v);
}
