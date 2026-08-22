const OR_URL = "https://openrouter.ai/api/v1/chat/completions";

export type Trace = {
  agent: string;
  action: string;
  detail: Record<string, unknown>;
  confidence: number | null;
  ms: number;
};

async function orChat(messages: { role: string; content: string }[], jsonMode = true): Promise<string> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY missing");
  const res = await fetch(OR_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "http://127.0.0.1:3210",
      "X-Title": "TRAZA",
    },
    body: JSON.stringify({
      model: process.env.TRAZA_MODEL || "deepseek/deepseek-v4-flash",
      messages,
      temperature: 0.2,
      ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
    }),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`OpenRouter ${res.status}: ${t.slice(0, 300)}`);
  }
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "";
}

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
