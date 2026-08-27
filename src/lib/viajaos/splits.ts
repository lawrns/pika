export function equalSplit(total: bigint, n: number, remainderOwnerIndex: number): bigint[] {
  if (n < 1) throw new Error("split needs at least one traveler");
  if (remainderOwnerIndex < 0 || remainderOwnerIndex >= n) throw new Error("remainder owner out of range");
  const base = total / BigInt(n);
  const rem = total % BigInt(n);
  return Array.from({ length: n }, (_, i) => (i === remainderOwnerIndex ? base + rem : base));
}

export function customSplit(total: bigint, shares: bigint[]): bigint[] {
  const sum = shares.reduce((a, b) => a + b, BigInt(0));
  if (sum !== total) throw new Error("custom split must sum to total");
  return [...shares];
}
