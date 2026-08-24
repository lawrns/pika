"use client";
import { useEffect } from "react";
import { track } from "@/components/posthog-provider";

/** Fires a single first-party event on mount (e.g. quote_opened). Safe no-op when
 *  PostHog isn't configured (ADR-0006). */
export default function EventFired({ event, props }: { event: string; props?: Record<string, unknown> }) {
  useEffect(() => {
    track(event, props);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event]);
  return null;
}
