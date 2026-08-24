"use client";

import posthog from "posthog-js";
import { useEffect } from "react";

/** First-party, cookie-less (localStorage), no-PII analytics (ADR-0006).
 *  Initialised only when NEXT_PUBLIC_POSTHOG_KEY+HOST are present, so prod runs
 *  without the key are a strict no-op. Never send emails/phones/names to
 *  PostHog — only funnel events and anonymous distinct-ids. */
export default function PostHogProvider() {
  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    const host = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";
    if (!key) return;
    if (typeof window === "undefined") return;
    try {
      posthog.init(key, {
        api_host: host,
        person_profiles: "identified_only",
        persistence: "localStorage",
        capture_pageview: true,
        capture_pageleave: false,
        loaded: (ph) => { ph.register({ site: "pika" }); },
      });
    } catch {
      // analytics must never throw or block the page
    }
  }, []);
  return null;
}

/** Fire a first-party event. Guaranteed no-op when PostHog isn't configured. */
export function track(event: string, props?: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  try {
    posthog.capture(event, props ?? {});
  } catch {
    // never let analytics break the user journey
  }
}
