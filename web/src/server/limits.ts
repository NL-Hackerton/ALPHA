// Per-session allowance for state-changing calls. Counters live in process
// memory: each server instance enforces the limits on its own.

const MINUTE_MS = 60_000;
const MAX_TRACKED = 10_000;

export type CallVerdict = "ok" | "minute" | "total";

export function createCallLimiter(perMinute: number, total: number) {
  const entries = new Map<string, { windowStart: number; windowCount: number; total: number }>();
  return function take(key: string, nowMs: number): CallVerdict {
    const entry = entries.get(key) ?? { windowStart: nowMs, windowCount: 0, total: 0 };
    if (entry.total >= total) return "total";
    if (nowMs - entry.windowStart >= MINUTE_MS) {
      entry.windowStart = nowMs;
      entry.windowCount = 0;
    }
    if (entry.windowCount >= perMinute) return "minute";
    entry.windowCount += 1;
    entry.total += 1;
    // Re-insert so iteration order is least recently used first.
    entries.delete(key);
    entries.set(key, entry);
    if (entries.size > MAX_TRACKED) {
      const oldest = entries.keys().next().value;
      if (oldest !== undefined) entries.delete(oldest);
    }
    return "ok";
  };
}
