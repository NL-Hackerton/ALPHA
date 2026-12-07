import { cachedRead, chain } from "@/server/chain";
import { integerOf, poolIdOf, respond } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Largest page a caller may ask for; the chain is always read at this size
// so that every page size shares one cached read.
const MAX_LIMIT = 100;

export function GET(request: Request, context: { params: Promise<{ poolId: string }> }) {
  return respond(async () => {
    const poolId = poolIdOf((await context.params).poolId);
    const raw = new URL(request.url).searchParams.get("limit") ?? "50";
    const limit = integerOf(raw, 1, MAX_LIMIT, "조회 건수 범위 밖");
    const records = await cachedRead(`tx:${poolId}`, () =>
      chain().listTransactions(poolId, MAX_LIMIT),
    );
    return records.slice(0, limit);
  });
}
