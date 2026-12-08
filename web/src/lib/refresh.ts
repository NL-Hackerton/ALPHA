"use client";

import { mutate } from "swr";
import { ApiError } from "@/lib/api";

// Read-your-writes across server instances. Every confirmed change returns
// the slot it landed in; the browser keeps the latest one per pool and sends
// it with each read of that pool (?minSlot=). The server then answers from
// that slot or later, or marks the answer stale when the RPC node has not
// caught up, in which case the read is repeated a little later.

const SLOT_HEADER = "x-alpha-slot";
const STALE_HEADER = "x-alpha-stale";
const STALE_RETRY_MS = 2000;
const STALE_RETRIES = 3;

function slotKey(poolId: string): string {
  return `alpha.confirmedSlot.${poolId}`;
}

/** Records the slot of a confirmed change to the pool. */
export function noteConfirmed(poolId: string, slot: number | null | undefined): void {
  if (typeof slot !== "number" || !Number.isSafeInteger(slot) || slot <= 0) return;
  if (slot > (confirmedSlot(poolId) ?? 0)) window.sessionStorage.setItem(slotKey(poolId), String(slot));
}

function confirmedSlot(poolId: string): number | null {
  const stored = Number(window.sessionStorage.getItem(slotKey(poolId)));
  return Number.isSafeInteger(stored) && stored > 0 ? stored : null;
}

// Newest answer shown per URL, so that an older one arriving late (another
// instance's cache, a lagging node) cannot put the screen back.
const shown = new Map<string, { slot: number; data: unknown }>();
const staleRetries = new Map<string, number>();

/** SWR fetcher for the chain reads under /api/pools/<poolId>. */
export async function readChain<T>(url: string): Promise<T> {
  const poolId = /^\/api\/pools\/([^/?]+)/.exec(url)?.[1];
  const minSlot = poolId === undefined ? null : confirmedSlot(decodeURIComponent(poolId));
  const target = minSlot === null ? url : `${url}${url.includes("?") ? "&" : "?"}minSlot=${minSlot}`;

  let response: Response;
  try {
    response = await fetch(target, { cache: "no-store" });
  } catch {
    throw new ApiError("네트워크 응답 없음", 0);
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error =
      typeof body === "object" && body !== null && "error" in body && typeof body.error === "object" ? body.error : null;
    const reason = error !== null && "reason" in error && typeof error.reason === "string" ? error.reason : "네트워크 응답 없음";
    const code = error !== null && "code" in error && typeof error.code === "string" ? error.code : null;
    throw new ApiError(reason, response.status, code);
  }

  if (response.headers.get(STALE_HEADER) === "1") {
    const retries = staleRetries.get(url) ?? 0;
    if (retries < STALE_RETRIES) {
      staleRetries.set(url, retries + 1);
      window.setTimeout(() => void mutate(url), STALE_RETRY_MS);
    }
  } else {
    staleRetries.delete(url);
  }

  const slot = Number(response.headers.get(SLOT_HEADER) ?? 0);
  const previous = shown.get(url);
  if (previous !== undefined && slot < previous.slot) return previous.data as T;
  shown.set(url, { slot, data: body });
  return body as T;
}

/** Re-reads every chain value on screen. */
export function refreshAll(): Promise<unknown> {
  return mutate(() => true);
}
