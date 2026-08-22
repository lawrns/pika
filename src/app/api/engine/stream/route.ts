import { engineSSEResponse } from "@/lib/engine/stream";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(req: Request) {
  const { message } = await req.json().catch(() => ({ message: "" }));
  if (!message || typeof message !== "string" || message.trim().length < 10) {
    return new Response(JSON.stringify({ error: "message too short" }), { status: 400 });
  }
  return engineSSEResponse(message.trim());
}
