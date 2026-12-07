// Pool ids are u64 values carried as decimal strings. Every comparison goes
// through the numeric value so that "0123" and "123" name the same pool.

const U64_MAX = (1n << 64n) - 1n;

/** Canonical decimal form of a pool id, or null when it is not a u64. */
export function normalizePoolId(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{1,20}$/.test(value)) return null;
  const id = BigInt(value);
  return id <= U64_MAX ? id.toString() : null;
}

export function samePoolId(a: string | null, b: string | null): boolean {
  const left = normalizePoolId(a);
  return left !== null && left === normalizePoolId(b);
}
