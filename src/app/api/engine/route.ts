import { NextResponse } from "next/server";
import { runEngine } from "@/lib/engine/run";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(req: Request) {
  try {
    const { message } = await req.json();
    if (!message || typeof message !== "string" || message.trim().length < 10) {
      return NextResponse.json({ error: "message too short" }, { status: 400 });
    }
    const result = await runEngine(message.trim());
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: String(e instanceof Error ? e.message : e) }, { status: 500 });
  }
}
