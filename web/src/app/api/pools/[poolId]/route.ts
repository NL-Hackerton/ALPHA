import { cachedRead, chain } from "@/server/chain";
import { poolIdOf, respond } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(_request: Request, context: { params: Promise<{ poolId: string }> }) {
  return respond(async () => {
    const poolId = poolIdOf((await context.params).poolId);
    return cachedRead(`pool:${poolId}`, () => chain().getPool(poolId));
  });
}
