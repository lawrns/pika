import { describe, expect, it } from "vitest";
import { POST as checkoutPost } from "@/app/api/checkout/route";
import { POST as confirmPost } from "@/app/api/payments/confirm/route";
import { POST as fromQuote } from "@/app/api/trips/from-quote/route";
import { POST as activate } from "@/app/api/operator/activate/route";

function jsonReq(url: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

describe("mutation origin + authority", () => {
  it("rejects evil Origin on checkout, confirm, from-quote, and operator activate", async () => {
    const headers = { origin: "https://evil.example", host: "pika.mx" };
    const responses = await Promise.all([
      checkoutPost(jsonReq("https://pika.mx/api/checkout", { plan: "despegue", period: "month" }, headers)),
      confirmPost(jsonReq("https://pika.mx/api/payments/confirm", { milestoneId: "x", eventId: "e" }, headers)),
      fromQuote(jsonReq("https://pika.mx/api/trips/from-quote", { quoteId: "x" }, headers)),
      activate(jsonReq("https://pika.mx/api/operator/activate", { subscriptionId: "x" }, headers)),
    ]);
    for (const res of responses) {
      expect(res.status).toBe(403);
    }
  });
});
