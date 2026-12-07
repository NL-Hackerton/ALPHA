import { chain, guardStatus, invalidateReads } from "@/server/chain";
import {
  addressOf,
  issueSession,
  readBody,
  RequestError,
  respond,
  sessionSecret,
  takeSessionSlot,
} from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export function POST(request: Request) {
  return respond(
    async () => {
      // Fail before spending relayer funds if the token could not be signed.
      sessionSecret();
      const body = await readBody(request);
      const investor = addressOf(body.investor);
      const status = await guardStatus();
      if (!status.sessionsOpen) {
        throw new RequestError("새 데모 일시 중단 · 릴레이어 잔액 부족", 503);
      }
      takeSessionSlot(request);
      try {
        return await chain().createSession(investor);
      } finally {
        invalidateReads();
      }
    },
    (response, info) => issueSession(response, info),
  );
}
