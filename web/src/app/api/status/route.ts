import { cachedRead, chain } from "@/server/chain";
import { respond } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return respond(() => cachedRead("status", () => chain().status()));
}
