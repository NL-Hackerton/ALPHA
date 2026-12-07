// Allowances for state-changing calls. Counters live in process memory: each
// server instance enforces the limits on its own.

const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const MAX_TRACKED = 10_000;

export type CallVerdict = "ok" | "minute" | "total";

/** Per-session allowance: calls per minute and calls over the session's life. */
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

export type SessionSlot =
  | { verdict: "ok"; release(): void }
  | { verdict: "ip" | "global" };

/**
 * Allowance for new sessions: per client address per day, and for the whole
 * instance per hour. A slot is taken before the session is created, so
 * concurrent requests cannot pass the limit together, and released when the
 * creation fails, so failures are not counted.
 */
export function createSessionLimiter(perIpDaily: number, perHourGlobal: number) {
  const byIp = new Map<string, { day: number; count: number }>();
  let hour = -1;
  let hourCount = 0;
  return function take(ip: string, nowMs: number): SessionSlot {
    const day = Math.floor(nowMs / DAY_MS);
    const thisHour = Math.floor(nowMs / HOUR_MS);
    if (thisHour !== hour) {
      hour = thisHour;
      hourCount = 0;
    }
    if (hourCount >= perHourGlobal) return { verdict: "global" };
    const known = byIp.get(ip);
    const entry = known && known.day === day ? known : { day, count: 0 };
    if (entry.count >= perIpDaily) return { verdict: "ip" };
    entry.count += 1;
    hourCount += 1;
    byIp.set(ip, entry);
    if (byIp.size > MAX_TRACKED) {
      for (const [key, value] of byIp) if (value.day !== day) byIp.delete(key);
    }
    let released = false;
    return {
      verdict: "ok",
      release() {
        if (released) return;
        released = true;
        if (entry.count > 0) entry.count -= 1;
        // The hour may have rolled over since the slot was taken.
        if (hour === thisHour && hourCount > 0) hourCount -= 1;
      },
    };
  };
}
