import { chain, invalidateReads } from "@/server/chain";
import {
  authorizeMutation,
  imoOf,
  integerOf,
  poolIdOf,
  readBody,
  RequestError,
  respond,
  unitsOf,
  voyageNoOf,
  walletOf,
} from "@/server/http";
import type { SessionClaims } from "@/server/token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Body = Record<string, unknown>;

// Each entry validates its own input and forwards to one ChainService method.
// Wallet inputs are limited to the wallets created for the caller's session.
const sessionWallets = (s: SessionClaims) => [
  s.investor,
  s.counterparty,
  s.ineligibleWallet,
  s.unapprovedWallet,
];
const self = (value: unknown, s: SessionClaims) =>
  walletOf(value, [s.investor], "세션 투자자 지갑만 가능");
const recipient = (value: unknown, s: SessionClaims) =>
  walletOf(
    value,
    [s.counterparty, s.ineligibleWallet, s.unapprovedWallet],
    "받는 지갑은 세션의 상대 지갑만 가능",
  );

const ACTIONS: Record<
  string,
  (poolId: string, body: Body, session: SessionClaims) => Promise<unknown>
> = {
  submit: (poolId, body) =>
    chain().submitVoyage(poolId, imoOf(body.imo), voyageNoOf(body.voyageNo)),
  verify: (poolId, body) => {
    if (typeof body.approve !== "boolean") throw new RequestError("승인 여부 누락");
    const reasonCode =
      body.reasonCode === undefined
        ? undefined
        : integerOf(body.reasonCode, 0, 255, "반려 사유 코드 범위 밖");
    return chain().verifyVoyage(
      poolId,
      imoOf(body.imo),
      voyageNoOf(body.voyageNo),
      body.approve,
      reasonCode,
    );
  },
  settle: (poolId, body) =>
    chain().settleVoyage(poolId, imoOf(body.imo), voyageNoOf(body.voyageNo)),
  activate: (poolId) => chain().activatePool(poolId),
  reconcile: (poolId, body) =>
    chain().reconcileSupply(
      poolId,
      integerOf(body.registrySupply, 0, 1_000_000_000, "수량 범위 밖"),
    ),
  eligibility: (poolId, body, session) => {
    if (typeof body.eligible !== "boolean") throw new RequestError("적격 여부 누락");
    const wallet = walletOf(body.wallet, sessionWallets(session), "세션의 지갑만 가능");
    return chain().setEligibility(poolId, wallet, body.eligible);
  },
  "build-subscribe": (poolId, body, session) =>
    chain().buildSubscribe(poolId, self(body.investor, session), unitsOf(body.units)),
  "build-claim": (poolId, body, session) =>
    chain().buildClaim(poolId, self(body.investor, session)),
  "build-transfer": (poolId, body, session) =>
    chain().buildTransfer(
      poolId,
      self(body.from, session),
      recipient(body.to, session),
      unitsOf(body.units),
    ),
  "build-direct-transfer": (poolId, body, session) =>
    chain().buildDirectTokenTransfer(
      poolId,
      self(body.from, session),
      recipient(body.to, session),
      unitsOf(body.units),
    ),
};

export function POST(
  request: Request,
  context: { params: Promise<{ poolId: string; action: string }> },
) {
  return respond(async () => {
    const params = await context.params;
    const poolId = poolIdOf(params.poolId);
    const action = Object.hasOwn(ACTIONS, params.action) ? ACTIONS[params.action] : null;
    if (!action) throw new RequestError("없는 행동", 404);
    const body = await readBody(request);
    const session = await authorizeMutation(request, poolId);
    try {
      return await action(poolId, body, session);
    } finally {
      invalidateReads();
    }
  });
}
