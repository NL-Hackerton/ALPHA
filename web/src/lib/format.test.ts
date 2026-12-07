import assert from "node:assert/strict";
import { test } from "node:test";
import * as f from "./format.ts";

test("won, units and counts", () => {
  assert.equal(f.krw(10531316), "10,531,316원");
  assert.equal(f.krw(0), "0원");
  assert.equal(f.units(1240), "1,240좌");
});

test("tonnes are floored to one decimal", () => {
  assert.equal(f.tonnes(12890), "12.8\u00a0t");
  assert.equal(f.tonnes(0), "0.0\u00a0t");
  assert.equal(f.kg(-8252), "\u22128,252\u00a0kg");
  assert.equal(f.co2Tonnes(40139), "40.1\u00a0tCO₂");
});

test("speed, distance, hours", () => {
  assert.equal(f.knots(12.5), "12.50\u00a0kn");
  assert.equal(f.nauticalMiles(10912.5), "10,912.5\u00a0NM");
  assert.equal(f.hours(612.5), "612.5\u00a0h");
});

test("percent strips trailing zeros", () => {
  assert.equal(f.percent(5000), "50%");
  assert.equal(f.percent(250), "2.5%");
  assert.equal(f.percent(-200), "\u22122%");
  assert.equal(f.euCoverage(5000), "역외 50%");
});

test("addresses, signatures, time", () => {
  assert.equal(f.shortAddress("7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU"), "7xKX…gAsU");
  assert.equal(f.shortSignature("5Uf3kQ9xABCDEFG"), "5Uf3kQ9x…");
  assert.equal(f.kstWithZone(1796707920), "2026-12-08 14:32\u00a0KST");
  assert.equal(f.kst(0), "\u2014");
  assert.equal(f.ymd(20261205), "2026-12-05");
  assert.equal(f.sol(5000), "0.000005\u00a0SOL");
});

test("tonnes never round up", () => {
  assert.equal(f.tonnes(532543), "532.5\u00a0t");
  assert.equal(f.tonnes(17575), "17.5\u00a0t");
  assert.equal(f.tonnesCell(17599), "17.5");
});

test("shares of the remainder add up to one hundred", () => {
  assert.equal(f.shareOf(8075, 1425), "85");
  assert.equal(f.shareOf(1425, 8075), "15");
  assert.equal(f.shareOf(0, 0), "0");
});
