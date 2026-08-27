import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/ops", "/ops/", "/app", "/app/", "/t/", "/api/", "/login", "/signup"] }],
    sitemap: "https://pika.mx/sitemap.xml",
  };
}
