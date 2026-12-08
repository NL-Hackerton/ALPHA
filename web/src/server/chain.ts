import type { ChainService, ServiceStatus } from "@/chain/contract";
import { createChainService, loadChainConfigFromEnv } from "@/chain/service";

// One service per server process: it owns the RPC connection and role keys.
let instance: ChainService | null = null;

export function chain(): ChainService {
  instance ??= createChainService(loadChainConfigFromEnv(process.env));
  return instance;
}

// Public devnet RPC allows about one signature listing per second across all
// visitors, so reads stay cached until a mutation in this process clears them.
const READ_TTL_MS = 5000;
const reads = new Map<string, { at: number; value: Promise<unknown> }>();

/** Shares one in-flight or recent read between concurrent requests. */
export function cachedRead<T>(key: string, read: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = reads.get(key);
  if (hit && now - hit.at < READ_TTL_MS) return hit.value as Promise<T>;
  const value = read();
  reads.set(key, { at: now, value });
  // A failed read must not be served again from the cache.
  value.catch(() => {
    if (reads.get(key)?.value === value) reads.delete(key);
  });
  if (reads.size > 500) {
    for (const [k, entry] of reads) if (now - entry.at >= READ_TTL_MS) reads.delete(k);
  }
  return value;
}

/**
 * cachedRead for a caller that knows a slot the answer must include (it saw
 * a transaction confirmed there, possibly through another server instance).
 * A cached answer is used only if it was read at that slot or later;
 * otherwise the chain is read again, with the slot passed on so that a
 * lagging RPC node is waited for. Without `minSlot` this is cachedRead.
 */
export async function cachedReadFrom<T>(
  key: string,
  minSlot: number | null,
  read: (minSlot: number | null) => Promise<T>,
  slotOf: (value: T) => number,
): Promise<T> {
  if (minSlot === null) return cachedRead(key, () => read(null));
  const hit = reads.get(key);
  if (hit && Date.now() - hit.at < READ_TTL_MS) {
    const cached = await (hit.value as Promise<T>).catch(() => null);
    if (cached !== null && slotOf(cached) >= minSlot) return cached;
    // A concurrent request may have replaced the entry with a newer read.
    const newer = reads.get(key);
    if (newer && newer !== hit) {
      const value = await (newer.value as Promise<T>).catch(() => null);
      if (value !== null && slotOf(value) >= minSlot) return value;
    }
  }
  reads.delete(key);
  return cachedRead(key, () => read(minSlot));
}

/** Called after every state change so the next read reflects it. */
export function invalidateReads(): void {
  reads.clear();
}

const GUARD_TTL_MS = 5000;
let guard: { at: number; value: Promise<ServiceStatus> } | null = null;

/**
 * Status used by the request guards (reference pool id, relayer balance).
 * Cached for a few seconds and not dropped by invalidateReads, so guarding a
 * burst of calls costs one RPC round trip.
 */
export function guardStatus(): Promise<ServiceStatus> {
  const now = Date.now();
  if (guard && now - guard.at < GUARD_TTL_MS) return guard.value;
  const value = chain().status();
  guard = { at: now, value };
  const drop = () => {
    if (guard?.value === value) guard = null;
  };
  // An answer taken while the RPC was down says nothing about the balance;
  // the next request asks again.
  value.then((status) => {
    if (!status.rpcHealthy) drop();
  }, drop);
  return value;
}
