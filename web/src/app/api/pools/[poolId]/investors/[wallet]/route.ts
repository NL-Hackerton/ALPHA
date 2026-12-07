import { cachedRead, chain } from "@/server/chain";
import { addressOf, poolIdOf, respond } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(
  _request: Request,
  context: { params: Promise<{ poolId: string; wallet: string }> },
) {
  return respond(async () => {
    const params = await context.params;
    const poolId = poolIdOf(params.poolId);
    const wallet = addressOf(params.wallet);
    return cachedRead(`investor:${poolId}:${wallet}`, () => chain().getInvestor(poolId, wallet));
  });
}
