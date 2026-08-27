"use client";

import { useState } from "react";

export function SplitForm({ tripId }: { tripId: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch(`/api/trips/${tripId}/splits`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        mode: "equal",
        count: Number(fd.get("count")),
        remainderOwner: 0,
      }),
    });
    const json = await res.json().catch(() => ({}));
    setMsg(res.ok ? `Creados ${json.shares?.length ?? 0} enlaces individuales` : String(json.error ?? "error"));
  }
  return (
    <form onSubmit={onSubmit} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
      <label>Viajeros
        <input name="count" type="number" min={2} max={17} defaultValue={3} style={{ display: "block", minHeight: 44, padding: 8 }} />
      </label>
      <button className="btn" type="submit">Reparto igual</button>
      {msg && <p role="status">{msg}</p>}
    </form>
  );
}
