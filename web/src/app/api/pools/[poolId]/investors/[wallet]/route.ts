import { cachedReadFrom, chain } from "@/server/chain";
import { addressOf, minSlotOf, poolIdOf, respondRead } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(
  request: Request,
  context: { params: Promise<{ poolId: string; wallet: string }> },
) {
  return respondRead(async () => {
    const params = await context.params;
    const poolId = poolIdOf(params.poolId);
    const wallet = addressOf(params.wallet);
    const minSlot = minSlotOf(request);
    const investor = await cachedReadFrom(
      `investor:${poolId}:${wallet}`,
      minSlot,
      (from) => chain().getInvestor(poolId, wallet, from === null ? undefined : { minSlot: from }),
      (view) => view.slot,
    );
    return { value: investor, slot: investor.slot, stale: minSlot !== null && investor.slot < minSlot };
  });
}
