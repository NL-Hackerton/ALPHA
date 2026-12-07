import assert from "node:assert/strict";
import { test } from "node:test";
import { createCallLimiter, createSessionLimiter } from "./limits.ts";
import { postRejection } from "./origin.ts";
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

test("session limiter counts per address per day and per instance per hour", () => {
  const take = createSessionLimiter(2, 3);
  assert.equal(take("a", 0).verdict, "ok");
  assert.equal(take("a", 1).verdict, "ok");
  assert.equal(take("a", 2).verdict, "ip");
  assert.equal(take("b", 3).verdict, "ok");
  assert.equal(take("c", 4).verdict, "global");
  // The hourly cap reopens with the next hour, the daily one with the next day.
  assert.equal(take("c", 3_600_000).verdict, "ok");
  assert.equal(take("a", 3_600_001).verdict, "ip");
  assert.equal(take("a", 86_400_000).verdict, "ok");
});

test("a released session slot is not counted", () => {
  const take = createSessionLimiter(1, 1);
  const slot = take("a", 0);
  assert.equal(slot.verdict, "ok");
  assert.equal(take("a", 1).verdict, "global");
  if (slot.verdict === "ok") {
    slot.release();
    slot.release();
  }
  assert.equal(take("a", 2).verdict, "ok");
  assert.equal(take("b", 3).verdict, "global");
});

const headers = (values: Record<string, string>) => ({
  get: (name: string) => values[name] ?? null,
});

test("posts from another site or without a JSON body are refused", () => {
  const json = { "content-type": "application/json; charset=utf-8" };
  assert.equal(postRejection(headers(json), "alpha.example"), null);
  assert.equal(
    postRejection(
      headers({ ...json, "sec-fetch-site": "same-origin", origin: "https://alpha.example" }),
      "alpha.example",
    ),
    null,
  );
  for (const site of ["cross-site", "same-site", "none"]) {
    assert.equal(postRejection(headers({ ...json, "sec-fetch-site": site }), "alpha.example")?.status, 403);
  }
  for (const origin of ["https://evil.example", "null", "https://alpha.example.evil.example"]) {
    assert.equal(postRejection(headers({ ...json, origin }), "alpha.example")?.status, 403);
  }
  for (const type of [undefined, "text/plain", "application/x-www-form-urlencoded"]) {
    const given: Record<string, string> = type ? { "content-type": type } : {};
    assert.equal(postRejection(headers(given), "alpha.example")?.status, 400);
  }
});
