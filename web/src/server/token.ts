import { createHmac, timingSafeEqual } from "node:crypto";

// Session token: base64url(JSON claims) + "." + base64url(HMAC-SHA256).
// It binds a browser to the pool and wallets created for it by /api/session.

export interface SessionClaims {
  poolId: string;
  investor: string;
  counterparty: string;
  ineligibleWallet: string;
  unapprovedWallet: string;
  /** Expiry, unix seconds. */
  exp: number;
}

function mac(payload: string, secret: string): Buffer {
  return createHmac("sha256", secret).update(payload).digest();
}

export function signSession(claims: SessionClaims, secret: string): string {
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `${payload}.${mac(payload, secret).toString("base64url")}`;
}

/** Claims of a token with a valid signature that has not expired, else null. */
export function verifySession(
  token: string,
  secret: string,
  nowSeconds: number,
): SessionClaims | null {
  const dot = token.indexOf(".");
  if (dot <= 0 || dot !== token.lastIndexOf(".")) return null;
  const payload = token.slice(0, dot);
  const given = Buffer.from(token.slice(dot + 1), "base64url");
  const expected = mac(payload, secret);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  let claims: Partial<SessionClaims>;
  try {
    claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  const { poolId, investor, counterparty, ineligibleWallet, unapprovedWallet, exp } = claims;
  if (
    typeof poolId !== "string" ||
    typeof investor !== "string" ||
    typeof counterparty !== "string" ||
    typeof ineligibleWallet !== "string" ||
    typeof unapprovedWallet !== "string" ||
    typeof exp !== "number" ||
    exp <= nowSeconds
  ) {
    return null;
  }
  return { poolId, investor, counterparty, ineligibleWallet, unapprovedWallet, exp };
}
