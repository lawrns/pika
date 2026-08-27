const OR_URL = "https://openrouter.ai/api/v1/chat/completions";

export type Trace = {
  agent: string;
  action: string;
  detail: Record<string, unknown>;
  confidence: number | null;
  ms: number;
};

const MAX_RETRIES = 0; // Netlify gateway cuts ~40s; retrying empty LLM blows the budget. Fallbacks cover misses.

async function orChat(messages: { role: string; content: string }[], jsonMode = true): Promise<string> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY missing");
  let lastErr = "";
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(OR_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://pika.mx",
          "X-Title": "PIKA",
        },
        body: JSON.stringify({
          model: process.env.TRAZA_MODEL || "deepseek/deepseek-v4-flash",
          messages,
          temperature: 0.2,
          max_tokens: 900,
          ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        const t = await res.text();
        lastErr = `OpenRouter ${res.status}: ${t.slice(0, 300)}`;
        if (res.status >= 400 && res.status < 500) break; // 4xx not retryable
        await sleep(1000 * (attempt + 1));
        continue;
      }
      const data = await res.json();
      const content = data.choices?.[0]?.message?.content ?? "";
      const finish = data.choices?.[0]?.finish_reason;
      // Empty or truncated-but-empty content = the flake; retry with backoff.
      if (content && content.trim().length > 2 && finish !== "length") {
        return content;
      }
      lastErr = finish === "length" ? "truncated response" : "empty response";
      // If finish is "length" the model ran out of budget — shrink the payload
      // hint by retrying (the caller's prompt may differ) with a short pause.
      await sleep(800 * (attempt + 1));
    } catch (e) {
      lastErr = String(e instanceof Error ? e.message : e);
      await sleep(1000 * (attempt + 1));
    }
  }
  throw new Error(lastErr || "OpenRouter returned no usable content");
}

function sleep(ms: number) { return new Promise((r) => setTimeout(r, ms)); }

function safeParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    const m = raw.match(/\{[\s\S]*\}/);
    if (m) {
      try { return JSON.parse(m[0]) as T; } catch {}
    }
    return fallback;
  }
}

export async function runAgent<T>(
  agent: string,
  action: string,
  system: string,
  userPayload: Record<string, unknown>,
  onTrace?: (t: Trace) => void
): Promise<{ result: T; trace: Trace }> {
  const t0 = Date.now();
  const raw = await orChat([
    { role: "system", content: `${system}\nResponde SOLO con JSON válido. Español para textos de cliente.` },
    { role: "user", content: JSON.stringify(userPayload) },
  ]);
  const result = safeParse<T>(raw, {} as T);
  const trace: Trace = {
    agent,
    action,
    detail: { input_keys: Object.keys(userPayload), output_keys: Object.keys(result ?? {}) },
    confidence: typeof (result as { confidence?: number })?.confidence === "number" ? (result as { confidence: number }).confidence : null,
    ms: Date.now() - t0,
  };
  onTrace?.(trace);
  return { result, trace };
}
