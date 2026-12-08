import { chain, guardStatus, invalidateReads } from "@/server/chain";
import {
  addressOf,
  issueSession,
  readBody,
  RequestError,
  respond,
  sessionOf,
  sessionSecret,
  takeSessionSlot,
} from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Tells the browser what its session cookie authorises: the cookie is
// httpOnly, so the screens cannot see whether it is still there.
export function GET(request: Request) {
  return respond(async () => {
    const claims = sessionOf(request);
    return claims
      ? { poolId: claims.poolId, expiresAt: claims.exp * 1000 }
      : { poolId: null, expiresAt: null };
  });
}

export function POST(request: Request) {
  return respond(
    async () => {
      // Fail before spending relayer funds if the token could not be signed.
      sessionSecret();
      const body = await readBody(request);
      const investor = addressOf(body.investor);
      // Which pool to build: three retrofit vessels (default) or one scrubber vessel.
      const template = body.template ?? "baseline";
      if (template !== "baseline" && template !== "priceSpread") {
        throw new RequestError("없는 세션 템플릿 · baseline 또는 priceSpread");
      }
      const status = await guardStatus();
      if (!status.sessionsOpen) {
        throw new RequestError(
          status.sessionsClosedReason === "rpc_unavailable"
            ? "새 데모 일시 중단 · RPC 응답 없음"
            : "새 데모 일시 중단 · 릴레이어 잔액 부족",
          503,
        );
      }
      const release = takeSessionSlot(request);
      try {
        return await chain().createSession(investor, { template });
      } catch (cause) {
        // A creation that failed does not use up the caller's allowance.
        release();
        throw cause;
      } finally {
        invalidateReads();
      }
    },
    (response, info) => issueSession(response, info),
  );
}
