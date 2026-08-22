import { MetadataRoute } from "next";

const BASE = "https://trazar.mx";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: BASE, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${BASE}/agencias`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${BASE}/precios`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${BASE}/producto`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE}/motor`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE}/demo-paris`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
  ];
}
