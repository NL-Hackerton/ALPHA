import { cachedReadFrom, chain } from "@/server/chain";
import { imoOf, minSlotOf, poolIdOf, respondRead, voyageNoOf } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(
  request: Request,
  context: { params: Promise<{ poolId: string; imo: string; no: string }> },
) {
  return respondRead(async () => {
    const params = await context.params;
    const poolId = poolIdOf(params.poolId);
    const imo = imoOf(params.imo);
    const voyageNo = voyageNoOf(params.no);
    const minSlot = minSlotOf(request);
    const voyage = await cachedReadFrom(
      `voyage:${poolId}:${imo}:${voyageNo}`,
      minSlot,
      (from) => chain().getVoyage(poolId, imo, voyageNo, from === null ? undefined : { minSlot: from }),
      (view) => view.slot,
    );
    return { value: voyage, slot: voyage.slot, stale: minSlot !== null && voyage.slot < minSlot };
  });
}
