import type { TxRecord } from "@/chain/contract";
import { cachedReadFrom, chain } from "@/server/chain";
import { integerOf, minSlotOf, poolIdOf, respondRead } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Largest page a caller may ask for; the chain is always read at this size
// so that every page size shares one cached read.
const MAX_LIMIT = 100;
// Signature listings are the scarcest RPC call, so a list that does not show
// the caller's transaction yet is read again only twice.
const CATCH_UP_READS = 2;
const CATCH_UP_WAIT_MS = 1500;

/** Records are newest first: the list is as fresh as its first entry. */
function newestSlot(records: TxRecord[]): number {
  return records[0]?.slot ?? 0;
}

// Every transaction of a pool names the pool account, so a list read after
// the caller's confirmation must contain a record from that slot or later.
async function listFrom(poolId: string, minSlot: number | null): Promise<TxRecord[]> {
  let records = await chain().listTransactions(poolId, MAX_LIMIT);
  for (let reads = 0; minSlot !== null && newestSlot(records) < minSlot && reads < CATCH_UP_READS; reads++) {
    await new Promise((resolve) => setTimeout(resolve, CATCH_UP_WAIT_MS));
    records = await chain().listTransactions(poolId, MAX_LIMIT);
  }
  return records;
}

export function GET(request: Request, context: { params: Promise<{ poolId: string }> }) {
  return respondRead(async () => {
    const poolId = poolIdOf((await context.params).poolId);
    const raw = new URL(request.url).searchParams.get("limit") ?? "50";
    const limit = integerOf(raw, 1, MAX_LIMIT, "조회 건수 범위 밖");
    const minSlot = minSlotOf(request);
    const records = await cachedReadFrom(`tx:${poolId}`, minSlot, (from) => listFrom(poolId, from), newestSlot);
    const slot = newestSlot(records);
    return { value: records.slice(0, limit), slot, stale: minSlot !== null && slot < minSlot };
  });
}
