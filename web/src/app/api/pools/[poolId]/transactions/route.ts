import { cachedRead, chain } from "@/server/chain";
import { integerOf, poolIdOf, respond } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: Request, context: { params: Promise<{ poolId: string }> }) {
  return respond(async () => {
    const poolId = poolIdOf((await context.params).poolId);
    const raw = new URL(request.url).searchParams.get("limit") ?? "50";
    const limit = integerOf(raw, 1, 100, "조회 건수 범위 밖");
    return cachedRead(`tx:${poolId}:${limit}`, () => chain().listTransactions(poolId, limit));
  });
}
