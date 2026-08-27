import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const privateHeaders = [
  ...securityHeaders,
  { key: "Cache-Control", value: "no-store, max-age=0" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

const nextConfig: NextConfig = {
  output: "standalone",
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/ops/:path*", headers: privateHeaders },
      { source: "/ops", headers: privateHeaders },
      { source: "/app/:path*", headers: privateHeaders },
      { source: "/t/:path*", headers: privateHeaders },
      { source: "/login", headers: privateHeaders },
      { source: "/signup", headers: privateHeaders },
      { source: "/forgot", headers: privateHeaders },
      { source: "/reset", headers: privateHeaders },
    ];
  },
};

export default nextConfig;
