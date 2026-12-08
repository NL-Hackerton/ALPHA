import { cachedReadFrom, chain } from "@/server/chain";
import { minSlotOf, poolIdOf, respondRead } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: Request, context: { params: Promise<{ poolId: string }> }) {
  return respondRead(async () => {
    const poolId = poolIdOf((await context.params).poolId);
    const minSlot = minSlotOf(request);
    const pool = await cachedReadFrom(
      `pool:${poolId}`,
      minSlot,
      (from) => chain().getPool(poolId, from === null ? undefined : { minSlot: from }),
      (view) => view.slot,
    );
    return { value: pool, slot: pool.slot, stale: minSlot !== null && pool.slot < minSlot };
  });
}
