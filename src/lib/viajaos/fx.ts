export type FxSnapshot = {
  source: string;
  sourceTimestamp: string;
  fetchedAt: string;
  base: string;
  quote: string;
  rateInteger: bigint;
  scale: number;
  stale: boolean;
  bufferBps?: number;
};

export function snapshotFx(input: FxSnapshot): FxSnapshot {
  if (input.rateInteger <= BigInt(0)) throw new Error("FX rate missing");
  if (!Number.isInteger(input.scale) || input.scale < 0) throw new Error("FX scale must be a non-negative integer");
  return { ...input };
}

export function convertMinor(amountMinor: bigint, snap: FxSnapshot, opts: { lock?: boolean } = {}): bigint {
  if (opts.lock && snap.stale) throw new Error("FX stale/vencido — lock creation fails closed");
  const denom = BigInt(10) ** BigInt(snap.scale);
  return (amountMinor * snap.rateInteger) / denom;
}
