import assert from "node:assert/strict";
import { test } from "node:test";
import { createCallLimiter } from "./limits.ts";
import { normalizePoolId, samePoolId } from "./pool-id.ts";
import { signSession, verifySession, type SessionClaims } from "./token.ts";

test("leading zeros do not make a different pool id", () => {
  assert.equal(normalizePoolId("0004678338039330934734"), null); // over 20 digits
  assert.equal(normalizePoolId("04678338039330934734"), "4678338039330934734");
  assert.equal(samePoolId("04678338039330934734", "4678338039330934734"), true);
  assert.equal(samePoolId("00123", "123"), true);
  assert.equal(samePoolId("124", "123"), false);
});

test("pool ids outside u64 or not decimal are rejected", () => {
  assert.equal(normalizePoolId("18446744073709551615"), "18446744073709551615");
  assert.equal(normalizePoolId("18446744073709551616"), null);
  for (const bad of ["", "12a", "-1", "1.0", "0x10", " 12", 12, null]) {
    assert.equal(normalizePoolId(bad), null);
  }
  assert.equal(samePoolId(null, null), false);
});

const claims: SessionClaims = {
  poolId: "123",
  investor: "A",
  counterparty: "B",
  ineligibleWallet: "C",
  unapprovedWallet: "D",
  exp: 2000,
};

test("session token verifies only with its secret, intact and unexpired", () => {
  const token = signSession(claims, "secret-one");
  assert.deepEqual(verifySession(token, "secret-one", 1999), claims);
  assert.equal(verifySession(token, "secret-two", 1999), null);
  assert.equal(verifySession(token, "secret-one", 2000), null);
  const forged = Buffer.from(JSON.stringify({ ...claims, poolId: "999" })).toString("base64url");
  assert.equal(verifySession(`${forged}.${token.split(".")[1]}`, "secret-one", 1999), null);
  assert.equal(verifySession("garbage", "secret-one", 1999), null);
});

test("call limiter enforces the minute window and the session total", () => {
  const take = createCallLimiter(2, 3);
  assert.equal(take("s", 0), "ok");
  assert.equal(take("s", 1), "ok");
  assert.equal(take("s", 2), "minute");
  assert.equal(take("other", 2), "ok");
  assert.equal(take("s", 60_000), "ok");
  assert.equal(take("s", 120_000), "total");
});
