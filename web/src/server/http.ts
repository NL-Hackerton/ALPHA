import { PublicKey } from "@solana/web3.js";
import { NextResponse } from "next/server";
import type { ChainErrorCode } from "@/chain/contract";
import { ChainError } from "@/chain/failures";
import { guardStatus } from "@/server/chain";
import { createCallLimiter, createSessionLimiter } from "./limits.ts";
import { postRejection } from "./origin.ts";
import { normalizePoolId, samePoolId } from "./pool-id.ts";
import { signSession, verifySession, type SessionClaims } from "./token.ts";

const CHAIN_ERROR_STATUS: Record<ChainErrorCode, number> = {
  not_found: 404,
  invalid_request: 400,
  refused: 409,
  rpc_unavailable: 503,
  rpc_failed: 502,
};

export class RequestError extends Error {
  constructor(
    public readonly reason: string,
    public readonly status = 400,
  ) {
    super(reason);
  }
}

/** Runs a handler and maps every failure to { error: { reason } }. */
export async function respond<T>(
  run: () => Promise<T>,
  finish?: (response: NextResponse, value: T) => void,
): Promise<NextResponse> {
  try {
    const value = await run();
    const response = NextResponse.json(value, { headers: { "cache-control": "no-store" } });
    finish?.(response, value);
    return response;
  } catch (cause) {
    if (cause instanceof RequestError) {
      return NextResponse.json({ error: { reason: cause.reason } }, { status: cause.status });
    }
    if (cause instanceof ChainError) {
      if (cause.code === "rpc_unavailable" || cause.code === "rpc_failed") console.error(cause);
      return NextResponse.json(
        { error: { reason: cause.message, code: cause.code } },
        { status: CHAIN_ERROR_STATUS[cause.code] },
      );
    }
    // Anything else is a fault of this server. Its message may name hosts,
    // paths or keys, so it stays in the server log.
    console.error(cause);
    return NextResponse.json({ error: { reason: "서버 오류" } }, { status: 500 });
  }
}

/**
 * JSON object body of a POST. Refuses requests that do not come from this
 * site's own pages or do not carry JSON before reading anything.
 */
export const SLOT_HEADER = "x-alpha-slot";
export const STALE_HEADER = "x-alpha-stale";

/** `?minSlot=`: the slot of a confirmation the caller has seen, or null. */
export function minSlotOf(request: Request): number | null {
  const raw = new URL(request.url).searchParams.get("minSlot");
  return raw === null ? null : integerOf(raw, 0, Number.MAX_SAFE_INTEGER, "슬롯 형식 아님");
}

/**
 * respond for chain reads: the slot the answer was read at and whether it is
 * older than the caller asked for travel in headers, so that list and object
 * answers are marked the same way.
 */
export function respondRead<T>(run: () => Promise<{ value: T; slot: number; stale: boolean }>): Promise<NextResponse> {
  let meta = { slot: 0, stale: false };
  return respond(
    async () => {
      const { value, ...rest } = await run();
      meta = rest;
      return value;
    },
    (response) => {
      response.headers.set(SLOT_HEADER, String(meta.slot));
      if (meta.stale) response.headers.set(STALE_HEADER, "1");
    },
  );
}

export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const host = request.headers.get("host") ?? new URL(request.url).host;
  const rejection = postRejection(request.headers, host);
  if (rejection) throw new RequestError(rejection.reason, rejection.status);
  try {
    const body: unknown = await request.json();
    if (body && typeof body === "object" && !Array.isArray(body)) {
      return body as Record<string, unknown>;
    }
  } catch {
    // Falls through to the same rejection as a non-object body.
  }
  throw new RequestError("요청 본문 형식 오류");
}

export function poolIdOf(value: unknown): string {
  const id = normalizePoolId(value);
  if (id === null) throw new RequestError("풀 id 형식 아님");
  return id;
}

export function addressOf(value: unknown): string {
  if (typeof value === "string" && value.length >= 32 && value.length <= 44) {
    try {
      return new PublicKey(value).toBase58();
    } catch {
      // Rejected below.
    }
  }
  throw new RequestError("Solana 주소 형식 아님");
}

export function integerOf(value: unknown, min: number, max: number, reason: string): number {
  const n = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value;
  if (typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max) return n;
  throw new RequestError(reason);
}

export const unitsOf = (value: unknown) => integerOf(value, 1, 1_000_000_000, "수량 범위 밖");
export const imoOf = (value: unknown) => integerOf(value, 1_000_000, 9_999_999, "IMO 형식 아님");
export const voyageNoOf = (value: unknown) => integerOf(value, 1, 65_535, "항차 번호 범위 밖");

/** Accepts an address only when it is one of the session's own wallets. */
export function walletOf(value: unknown, allowed: string[], reason: string): string {
  const address = addressOf(value);
  if (!allowed.includes(address)) throw new RequestError(reason, 403);
  return address;
}

export const SESSION_COOKIE = "alpha_session";
const SESSION_TTL_SECONDS = 7 * 86_400;
const MIN_SECRET_LENGTH = 32;

/** HMAC key for session tokens. Checked at server start by instrumentation. */
export function sessionSecret(): string {
  const secret = process.env.ALPHA_SESSION_SECRET;
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `환경 변수 ALPHA_SESSION_SECRET이 없거나 ${MIN_SECRET_LENGTH}자 미만임: 세션 토큰 서명에 필요함`,
    );
  }
  return secret;
}

export function issueSession(response: NextResponse, session: Omit<SessionClaims, "exp">): void {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const claims: SessionClaims = {
    poolId: session.poolId,
    investor: session.investor,
    counterparty: session.counterparty,
    ineligibleWallet: session.ineligibleWallet,
    unapprovedWallet: session.unapprovedWallet,
    exp,
  };
  response.cookies.set(SESSION_COOKIE, signSession(claims, sessionSecret()), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

function cookieOf(request: Request, name: string): string | null {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const eq = part.indexOf("=");
    if (eq > 0 && part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return null;
}

function limitOf(name: string, fallback: number): number {
  const value = Number(process.env[name] ?? fallback);
  return Number.isSafeInteger(value) && value >= 0 ? value : fallback;
}

let takeCall: ReturnType<typeof createCallLimiter> | null = null;

/** Claims of the caller's session token when it is valid and not expired. */
export function sessionOf(request: Request): SessionClaims | null {
  const token = cookieOf(request, SESSION_COOKIE);
  return token ? verifySession(token, sessionSecret(), Math.floor(Date.now() / 1000)) : null;
}

/**
 * Gate for every state-changing route. The caller must hold a valid session
 * token, may only touch the pool the token was issued for, never the
 * reference pool, and is held to the per-session call allowance. Nothing is
 * sent while the chain layer reports changes closed.
 */
export async function authorizeMutation(
  request: Request,
  poolId: string | null,
): Promise<SessionClaims> {
  const claims = sessionOf(request);
  if (!claims) throw new RequestError("세션 없음 또는 만료 · 새 데모 시작 필요", 401);
  if (poolId !== null && !samePoolId(poolId, claims.poolId)) {
    throw new RequestError("이 세션의 풀이 아님", 403);
  }
  const status = await guardStatus();
  if (status.referencePools.some((pool) => samePoolId(claims.poolId, pool.id))) {
    throw new RequestError("기준 풀은 조회 전용", 403);
  }
  if (!status.mutationsOpen) {
    throw new RequestError(
      status.rpcHealthy
        ? "트랜잭션 일시 중단 · 릴레이어 잔액 부족"
        : "트랜잭션 일시 중단 · RPC 응답 없음",
      503,
    );
  }
  takeCall ??= createCallLimiter(
    limitOf("SESSION_CALLS_PER_MINUTE", 30),
    limitOf("SESSION_CALLS_TOTAL", 300),
  );
  const verdict = takeCall(claims.poolId, Date.now());
  if (verdict === "minute") throw new RequestError("분당 호출 한도 도달 · 잠시 뒤 재시도", 429);
  if (verdict === "total") throw new RequestError("세션 호출 한도 도달 · 새 데모 시작 필요", 429);
  return claims;
}

// Only headers written by the hosting platform identify the client;
// x-forwarded-for is client-controlled and is ignored.
function clientIp(request: Request): string {
  const vercel = request.headers.get("x-vercel-forwarded-for");
  return vercel?.split(",")[0].trim() || request.headers.get("x-real-ip")?.trim() || "local";
}

let takeSession: ReturnType<typeof createSessionLimiter> | null = null;

/**
 * Takes one new-session slot for the caller and returns its release, to be
 * called when the creation fails. Counters live in process memory: each
 * server instance enforces the limits on its own.
 */
export function takeSessionSlot(request: Request): () => void {
  const daily = limitOf("SESSION_DAILY_LIMIT", 20);
  const hourly = limitOf("SESSION_HOURLY_GLOBAL_LIMIT", 30);
  takeSession ??= createSessionLimiter(daily, hourly);
  const slot = takeSession(clientIp(request), Date.now());
  if (slot.verdict !== "ok") {
    throw new RequestError(
      slot.verdict === "ip"
        ? `새 데모 하루 한도 도달 · ${daily}회`
        : "새 데모 시간당 한도 도달 · 잠시 뒤 재시도",
      429,
    );
  }
  return slot.release;
}
