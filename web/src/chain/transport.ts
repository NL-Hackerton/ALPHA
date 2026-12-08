// HTTP transport for the RPC client: one `fetch` implementation that paces
// requests, retries rate limits and transient failures with backoff, and
// fails over between endpoints. It is installed into a single web3.js
// Connection, so every RPC method goes through it.
//
// The public devnet endpoint limits each RPC method separately over a
// sliding window of 10 seconds and reports the limit in the response headers
// `x-ratelimit-method-limit` and `x-ratelimit-method-remaining` (observed:
// 10 for getTransaction, getSignatureStatuses and getSignaturesForAddress,
// 20 for sendTransaction, 50 for account reads). Rejected requests count
// against the window too, so running into the limit prolongs it, and bursts
// were rejected in testing even when the window should have been clear.
// Requests of one method are therefore spaced evenly at a rate below the
// reported limit, slowed further while the endpoint reports little room; a
// batch counts once per request it carries.
//
// Endpoints may share one limiter (devnet.rpcpool.com counts against the
// same quota as api.devnet.solana.com). An endpoint that answers 429 right
// after another one did, without having been used, is treated as sharing
// that limiter from then on.

import type { Cluster } from "./contract.ts";

export interface TransportLimits {
  /** Requests in flight at once. */
  concurrency: number;
  /** Requests of one method per window assumed until the endpoint reports its limit; 0 = unlimited. */
  defaultMethodLimit: number;
}

export const TRANSPORT_LIMITS: Record<Cluster, TransportLimits> = {
  localnet: { concurrency: 32, defaultMethodLimit: 0 },
  devnet: { concurrency: 4, defaultMethodLimit: 10 },
};

const RATE_WINDOW_MS = 10_000;
/** With this few requests left in the endpoint's window, the spacing is doubled. */
const LOW_REMAINING = 3;
const SHARED_LIMITER_MS = 5_000;
// Part of the reported limit this process uses; the rest is left for other
// server instances behind the same address.
const LIMIT_SHARE = 0.8;
const REQUEST_TIMEOUT_MS = 10_000;
// Total time one RPC request may spend on retries; well inside the 60 s
// limit of a serverless function even when a few requests run in sequence.
const RETRY_BUDGET_MS = 20_000;
const BACKOFF_BASE_MS = 400;
const BACKOFF_MAX_MS = 6_000;
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Counters over the life of the process, read by the scripts for their reports. */
export const transportStats = { requests: 0, rateLimited: 0, retries: 0, failovers: 0 };

interface Bucket {
  /** Time between two requests of the method. */
  intervalMs: number;
  /** Earliest time of the next request. */
  nextAt: number;
  /** Requests of this method reserved so far. */
  uses: number;
}

/** Rate state of one quota; shared by the endpoints that count against it. */
interface Limiter {
  buckets: Map<string, Bucket>;
  /** No request before this time (set after a 429). */
  blockedUntil: number;
  rateLimitedAt: number;
  strikes: number;
}

interface Endpoint {
  url: string;
  limiter: Limiter;
  /** Not used again before this time (set after a network failure or a server error). */
  blockedUntil: number;
  failures: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// A batch counts once per request it carries, against the method of its first entry.
function methodOf(body: unknown): { method: string; weight: number } {
  if (typeof body !== "string") return { method: "unknown", weight: 1 };
  try {
    const parsed: unknown = JSON.parse(body);
    const first: unknown = Array.isArray(parsed) ? parsed[0] : parsed;
    const method =
      typeof first === "object" && first !== null && "method" in first && typeof first.method === "string"
        ? first.method
        : "unknown";
    return { method, weight: Array.isArray(parsed) ? Math.max(1, parsed.length) : 1 };
  } catch {
    return { method: "unknown", weight: 1 };
  }
}

function backoff(attempts: number): number {
  // Jitter keeps parallel requests from retrying in step.
  return Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** attempts) * (0.5 + Math.random() / 2);
}

export function createTransport(urls: readonly string[], limits: TransportLimits): typeof fetch {
  const paced = limits.defaultMethodLimit > 0;
  const endpoints: Endpoint[] = urls.map((url) => ({
    url,
    limiter: { buckets: new Map(), blockedUntil: 0, rateLimitedAt: 0, strikes: 0 },
    blockedUntil: 0,
    failures: 0,
  }));
  let inFlight = 0;
  const waiting: (() => void)[] = [];

  async function acquire(): Promise<void> {
    if (inFlight < limits.concurrency) {
      inFlight++;
      return;
    }
    // The releasing request hands its slot over, so the count stays unchanged.
    await new Promise<void>((resolve) => waiting.push(resolve));
  }

  function release(): void {
    const next = waiting.shift();
    if (next === undefined) inFlight--;
    else next();
  }

  function intervalFor(limit: number): number {
    return RATE_WINDOW_MS / Math.max(1, limit * LIMIT_SHARE);
  }

  function bucketOf(limiter: Limiter, method: string): Bucket {
    let bucket = limiter.buckets.get(method);
    if (bucket === undefined) {
      bucket = { intervalMs: intervalFor(limits.defaultMethodLimit), nextAt: 0, uses: 0 };
      limiter.buckets.set(method, bucket);
    }
    return bucket;
  }

  function blockedUntil(endpoint: Endpoint): number {
    return Math.max(endpoint.blockedUntil, endpoint.limiter.blockedUntil);
  }

  /** Reserves `count` requests of `method` and returns the time they may be sent. */
  function reserve(endpoint: Endpoint, method: string, count: number): number {
    const now = Date.now();
    if (!paced) return Math.max(now, blockedUntil(endpoint));
    const bucket = bucketOf(endpoint.limiter, method);
    const at = Math.max(now, blockedUntil(endpoint), bucket.nextAt);
    // Synchronous, so concurrent callers queue up in order.
    bucket.nextAt = at + bucket.intervalMs * count;
    bucket.uses += count;
    return at;
  }

  // The endpoint knows its limit and what other processes used; follow it.
  function learn(endpoint: Endpoint, method: string, headers: Headers): void {
    if (!paced) return;
    const limit = Number(headers.get("x-ratelimit-method-limit"));
    const remaining = Number(headers.get("x-ratelimit-method-remaining"));
    if (!Number.isFinite(limit) || limit <= 0 || !Number.isFinite(remaining)) return;
    const bucket = bucketOf(endpoint.limiter, method);
    bucket.intervalMs = intervalFor(limit);
    if (remaining <= LOW_REMAINING) bucket.nextAt = Math.max(bucket.nextAt, Date.now() + 2 * bucket.intervalMs);
  }

  function rateLimited(endpoint: Endpoint, method: string, retryAfterSeconds: number | null): void {
    const now = Date.now();
    // Rejected although this process had not used it: it counts against the
    // quota of the endpoint that was rejected just before.
    const unused = bucketOf(endpoint.limiter, method).uses <= 1;
    const other = endpoints.find(
      (candidate) => candidate.limiter !== endpoint.limiter && now - candidate.limiter.rateLimitedAt < SHARED_LIMITER_MS,
    );
    if (paced && unused && other !== undefined) endpoint.limiter = other.limiter;
    const limiter = endpoint.limiter;
    limiter.rateLimitedAt = now;
    limiter.blockedUntil =
      now + (retryAfterSeconds === null ? backoff(limiter.strikes) : Math.min(BACKOFF_MAX_MS, retryAfterSeconds * 1000));
    limiter.strikes++;
  }

  return async (_input, init) => {
    const { method, weight } = methodOf(init?.body);
    const deadline = Date.now() + RETRY_BUDGET_MS;
    let lastUsed: Endpoint | null = null;
    let lastResponse: Response | null = null;
    let lastError: unknown = null;

    for (;;) {
      // Endpoints are used in order of preference: a later one only while
      // the earlier ones are backing off. A full rate window is waited out.
      const now = Date.now();
      const endpoint =
        endpoints.find((candidate) => blockedUntil(candidate) <= now) ??
        endpoints.reduce((soonest, candidate) => (blockedUntil(candidate) < blockedUntil(soonest) ? candidate : soonest));
      const sendAt = reserve(endpoint, method, weight);
      if (sendAt > deadline) {
        if (lastResponse !== null) return lastResponse;
        throw lastError ?? new Error(`RPC request timed out waiting for the rate limit (${method})`);
      }
      if (lastUsed !== null) {
        transportStats.retries++;
        if (lastUsed !== endpoint) transportStats.failovers++;
      }
      lastUsed = endpoint;

      await sleep(Math.max(0, sendAt - Date.now()));
      await acquire();
      try {
        transportStats.requests++;
        const response = await fetch(endpoint.url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
        learn(endpoint, method, response.headers);
        if (!RETRYABLE_STATUS.has(response.status)) {
          endpoint.failures = 0;
          endpoint.limiter.strikes = 0;
          return response;
        }
        if (response.status === 429) {
          transportStats.rateLimited++;
          const retryAfter = Number(response.headers.get("retry-after"));
          rateLimited(endpoint, method, Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null);
        } else {
          endpoint.blockedUntil = Date.now() + backoff(endpoint.failures++);
        }
        // Read now: the body stream dies with the request timeout, and the
        // reply is returned as it is if the retry budget runs out.
        lastResponse = new Response(await response.text(), { status: response.status, headers: response.headers });
      } catch (error) {
        endpoint.blockedUntil = Date.now() + backoff(endpoint.failures++);
        lastError = error;
      } finally {
        release();
      }
    }
  };
}
