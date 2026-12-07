import { cachedRead, chain } from "@/server/chain";
import { imoOf, poolIdOf, respond, voyageNoOf } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(
  _request: Request,
  context: { params: Promise<{ poolId: string; imo: string; no: string }> },
) {
  return respond(async () => {
    const params = await context.params;
    const poolId = poolIdOf(params.poolId);
    const imo = imoOf(params.imo);
    const voyageNo = voyageNoOf(params.no);
    return cachedRead(`voyage:${poolId}:${imo}:${voyageNo}`, () =>
      chain().getVoyage(poolId, imo, voyageNo),
    );
  });
}
