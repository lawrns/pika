export const MAX_ENGINE_MESSAGE_CHARS = 2000;
export const MAX_JSON_BODY_BYTES = 32_768;

export function tooLongMessage(message: string): boolean {
  return message.length > MAX_ENGINE_MESSAGE_CHARS;
}

export function shouldCommitGrant(result: { noMatch?: unknown }): boolean {
  return !result.noMatch;
}

export function engineSubscriptionAllowed(
  status: string | null | undefined,
  pilotEndsAt: string | null | undefined,
  now = Date.now(),
): boolean {
  if (status === "active") return true;
  if (status !== "pilot") return false;
  return !pilotEndsAt || Date.parse(pilotEndsAt) >= now;
}

export async function readJsonLimited(req: Request, maxBytes = MAX_JSON_BODY_BYTES): Promise<unknown> {
  const len = Number(req.headers.get("content-length") ?? "0");
  if (len > maxBytes) throw Object.assign(new Error("payload too large"), { status: 413 });
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.byteLength > maxBytes) throw Object.assign(new Error("payload too large"), { status: 413 });
  if (!buf.byteLength) return {};
  return JSON.parse(buf.toString("utf8")) as unknown;
}
