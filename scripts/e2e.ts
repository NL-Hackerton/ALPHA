// End-to-end run of the demo flow through ChainService, with checks after
// every step. Each run creates its own session pool, so runs do not affect
// each other.
//
//   tsx scripts/e2e.ts --cluster localnet|devnet
//
// Writes .private/e2e-<cluster>.json (input of scripts/tx-links.ts).

import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { Connection, Keypair, SystemProgram, Transaction } from "@solana/web3.js";

import type { TxResult } from "../web/src/chain/contract.ts";
import { ChainError } from "../web/src/chain/failures.ts";
import {
  EXPECTED,
  POOL_TEMPLATES,
  PRICES,
  SCRUBBER_EXPECTED,
  SCRUBBER_VESSELS,
  SCRUBBER_VOYAGES,
  VESSELS,
  VOYAGES,
} from "../web/src/chain/fixtures.ts";
import { alphaProgram, parsePoolId, poolAddress, vesselAddress, voyageAddress } from "../web/src/chain/program.ts";
import { SCRUBBER_OFF_FLAG } from "../web/src/chain/reference/savings.ts";
import {
  SESSION_TERMS,
  createChainService,
  loadChainConfigFromEnv,
  submitVoyageArgs,
} from "../web/src/chain/service.ts";
import { transportStats } from "../web/src/chain/transport.ts";
import { ROOT, clusterEnvFile, clusterFromArgs, readEnvFile, signAndSend } from "./lib/cluster-env.ts";

export interface E2eStep {
  step: string;
  expected: "성공" | "거절";
  tx: TxResult;
}

export interface E2eReport {
  cluster: string;
  programId: string;
  poolId: string;
  poolAddressUrl: string;
  startedAt: string;
  feeBps: number;
  sessionCreateMs: number;
  /** Relayer lamports spent by createSession: fees plus rent of every account it creates. */
  sessionLamports: number;
  /** Relayer lamports spent by the demo flow with one voyage, rejections included. */
  totalLamports: number;
  /**
   * Relayer lamports spent by a session taken to the end: the flow above plus
   * the remaining voyages (submit, verify, settle), a second claim and the
   * approval of the unapproved wallet.
   */
  fullSessionLamports: number;
  /** RPC transport counters of the run: requests sent, 429 answers, retries, endpoint changes. */
  rpc: { requests: number; rateLimited: number; retries: number; failovers: number };
  /** Relayer balance when the run ended. */
  relayerLamports: number;
  voyage: { imo: number; voyageNo: number; payableKrw: number };
  steps: E2eStep[];
  /** The scrubber pool: one vessel settled by the price-spread method. */
  priceSpread: {
    poolId: string;
    poolAddressUrl: string;
    poolName: string;
    spreadKrwPerTonne: number;
    /** Relayer lamports spent by this pool from creation to the claim. */
    lamports: number;
    voyages: {
      key: string;
      imo: number;
      voyageNo: number;
      eligibleFuelKg: number;
      creditableFuelKg: number;
      savingKrw: number;
      payableKrw: number;
    }[];
    steps: E2eStep[];
  };
}

const cluster = clusterFromArgs(process.argv);
const config = loadChainConfigFromEnv(readEnvFile(clusterEnvFile(cluster)));
const service = createChainService(config);

const steps: E2eStep[] = [];
let checks = 0;

function check(condition: boolean, message: string): void {
  checks++;
  if (!condition) throw new Error(`check failed: ${message}`);
}

function equal<T>(actual: T, expected: T, label: string): void {
  check(actual === expected, `${label}: expected ${String(expected)}, got ${String(actual)}`);
}

function succeeded(step: string, tx: TxResult, into: E2eStep[] = steps): TxResult {
  into.push({ step, expected: "성공", tx });
  check(tx.ok, `${step}: expected success, got ${tx.error?.name} (${tx.error?.reason}) ${tx.signature}`);
  console.log(`  성공  ${step}  ${tx.instruction}  ${tx.feeLamports} lamports  ${tx.computeUnits} CU`);
  return tx;
}

function rejected(step: string, tx: TxResult, code: number, name: string, reason: string): TxResult {
  steps.push({ step, expected: "거절", tx });
  check(!tx.ok, `${step}: expected a rejection, but the transaction succeeded ${tx.signature}`);
  equal(tx.error?.code, code, `${step} error code`);
  equal(tx.error?.name, name, `${step} error name`);
  equal(tx.error?.reason, reason, `${step} reason`);
  console.log(`  거절  ${step}  ${tx.instruction}  ${name}(${code})  ${reason}`);
  return tx;
}

/** Same handler for fulfilment and rejection of a promise. */
function twice<T>(handler: T): [T, T] {
  return [handler, handler];
}

function refusedWith(step: string, expectedMessage: string): (outcome: unknown) => void {
  return (outcome) => {
    const actual = outcome instanceof ChainError ? `${outcome.code}: ${outcome.message}` : `sent or failed otherwise: ${String(outcome)}`;
    equal(actual, `refused: ${expectedMessage}`, step);
    console.log(`  거부  ${step}  트랜잭션 없음  ${expectedMessage}`);
  };
}

async function relayerLamports(): Promise<number> {
  const lamports = (await service.status()).relayerLamports;
  if (lamports === null) throw new Error("relayer balance is unavailable");
  return lamports;
}

const status = await service.status();
const startLamports = await relayerLamports();
check(status.rpcHealthy, "RPC is not healthy");
check(status.sessionsOpen, `relayer balance ${status.relayerLamports} is below the session threshold`);
console.log(`e2e on ${cluster}: program ${status.programId}, relayer ${status.roles.relayer}`);

const investor = Keypair.generate();
const wallet = investor.publicKey.toBase58();
const first = VOYAGES[0];
const expected = EXPECTED.get(first.key);
if (expected === undefined) throw new Error(`no expected result for ${first.key}`);
// A voyage that is not next in its vessel's sequence.
const outOfOrder = VOYAGES.find((voyage) => voyage.voyage_no === 2);
if (outOfOrder === undefined) throw new Error("fixtures have no second voyage");

// Session.
const sessionStart = Date.now();
const session = await service.createSession(wallet);
const sessionCreateMs = Date.now() - sessionStart;
const sessionLamports = startLamports - (await relayerLamports());
session.setupTransactions.forEach((tx) => succeeded("세션 생성", tx));
const poolId = session.poolId;
console.log(`  pool ${poolId}, session created in ${sessionCreateMs} ms, ${sessionLamports} lamports`);

let pool = await service.getPool(poolId);
const capexTotal = VESSELS.reduce((sum, vessel) => sum + vessel.device_capex_krw, 0);
equal(pool.status, "Subscribing", "pool status after session");
equal(pool.vessels.length, VESSELS.length, "registered vessels");
equal(pool.targetUnits, capexTotal / SESSION_TERMS.unitPriceKrw, "target units");
equal(pool.investorCapKrw, SESSION_TERMS.investorCapKrw, "investor cap");
const presold = session.parties.institution.subscribedUnits + SESSION_TERMS.counterpartyUnits;
equal(pool.soldUnits, presold, "units sold to the institution and the counterparty");
equal(pool.mintSupply, presold, "mint supply after session");
equal(pool.targetUnits - presold, 5_000, "units left for the visitor");
equal(pool.investorBps + pool.ownerBps + pool.reserveBps, 10000, "split");
equal(pool.voyages.length, VOYAGES.length, "fixture voyages in the pool view");
check(pool.voyages.every((voyage) => voyage.status === "NotSubmitted"), "voyages start as NotSubmitted");
VESSELS.forEach((vessel, index) => {
  equal(pool.vessels[index].chartererShareBps, vessel.charterer_share_bps, `charterer share of ${vessel.imo}`);
});

let me = await service.getInvestor(poolId, wallet);
check(me.exists && me.eligible, "visitor is approved");
equal(me.tkrwBalance, SESSION_TERMS.visitorTkrw, "visitor tKRW");
equal(me.tokenAccountFrozen, true, "visitor security token account starts frozen");
equal(me.tier, 1, "visitor tier");
equal(me.tierName, "일반투자자", "visitor tier name");
equal(me.remainingCapKrw, SESSION_TERMS.investorCapKrw, "visitor cap before subscribing");
const ineligible = await service.getInvestor(poolId, session.ineligibleWallet);
check(ineligible.exists && !ineligible.eligible, "ineligible wallet has an Investor account marked not eligible");
const unapproved = await service.getInvestor(poolId, session.unapprovedWallet);
check(!unapproved.exists && !unapproved.eligible, "unapproved wallet has no Investor account");
const institution = await service.getInvestor(poolId, session.parties.institution.wallet);
equal(institution.tierName, "전문투자자", "institution tier name");
equal(institution.capApplies, false, "no cap for the professional investor");
equal(institution.units, session.parties.institution.subscribedUnits, "institution units");
check(institution.holdingKrw > pool.investorCapKrw, "the professional investor holds more than the retail cap");
equal(session.parties.counterparty.subscribedUnits, SESSION_TERMS.counterpartyUnits, "counterparty in session parties");

// Subscription and the cap.
const units = 1_000;
succeeded("청약", await signAndSend(service, await service.buildSubscribe(poolId, wallet, units), investor));
me = await service.getInvestor(poolId, wallet);
equal(me.units, units, "units after subscription");
equal(me.tkrwBalance, SESSION_TERMS.visitorTkrw - units * pool.unitPriceKrw, "tKRW after subscription");
equal(me.remainingCapKrw, pool.investorCapKrw - units * pool.unitPriceKrw, "remaining cap");
equal(me.tokenAccountFrozen, true, "security token account is frozen again after subscription");

// One unit past the cap: 3,001 units in total.
const overCap = pool.investorCapKrw / pool.unitPriceKrw - units + 1;
rejected(
  "한도 초과 청약",
  await signAndSend(service, await service.buildSubscribe(poolId, wallet, overCap), investor),
  6003,
  "InvestorCapExceeded",
  `1인 한도 ${pool.investorCapKrw.toLocaleString("ko-KR")}원 초과`,
);
equal((await service.getInvestor(poolId, wallet)).units, units, "units unchanged after the rejected subscription");

// Activation.
succeeded("풀 활성화", await service.activatePool(poolId));
pool = await service.getPool(poolId);
equal(pool.status, "Active", "pool status after activation");
equal(pool.subscriptionVaultKrw, 0, "subscription vault is emptied on activation");
const soldUnits = pool.soldUnits;
equal(soldUnits, presold + units, "sold units");

// A baseline vessel's report may not carry the scrubber-idle bit. The service
// only submits fixtures as they are, so this one transaction is built here,
// signed with the relayer and data provider keys and sent through sendSigned.
{
  const connection = new Connection(config.rpcUrl, "confirmed");
  const relayer = Keypair.fromSecretKey(config.secretKeys.relayer);
  const dataProvider = Keypair.fromSecretKey(config.secretKeys.dataProvider);
  const poolKey = poolAddress(parsePoolId(poolId));
  const vessel = vesselAddress(poolKey, first.imo);
  const args = submitVoyageArgs(first.program_input);
  args.noonReports[1].beaufort |= SCRUBBER_OFF_FLAG;
  const instruction = await alphaProgram(connection)
    .methods.submitVoyage(args)
    .accountsStrict({
      dataProvider: dataProvider.publicKey,
      payer: relayer.publicKey,
      vessel,
      voyage: voyageAddress(vessel, first.voyage_no),
      systemProgram: SystemProgram.programId,
    })
    .instruction();
  // Named like every transaction of the pool, so that it shows in the pool's list.
  instruction.keys.push({ pubkey: poolKey, isSigner: false, isWritable: false });
  const tx = new Transaction().add(instruction);
  tx.feePayer = relayer.publicKey;
  tx.recentBlockhash = (await connection.getLatestBlockhash("confirmed")).blockhash;
  tx.sign(relayer, dataProvider);
  rejected(
    "기준선 선박의 운항보고에 스크러버 미가동 표시",
    await service.sendSigned(tx.serialize().toString("base64")),
    6019,
    "InvalidBeaufort",
    "보퍼트 값이 범위 밖(12 초과, 또는 스크러버가 아닌 선박의 미가동 표시)",
  );
}

// Voyage: submit, rejected settlement, verify, settle.
rejected(
  "순서가 어긋난 운항보고 제출",
  await service.submitVoyage(poolId, outOfOrder.imo, outOfOrder.voyage_no),
  6020,
  "InvalidVoyageNumber",
  "항차 번호가 다음 순번이 아님(앞 항차를 먼저 제출해야 함)",
);
succeeded("운항보고 제출", await service.submitVoyage(poolId, first.imo, first.voyage_no));
let voyage = await service.getVoyage(poolId, first.imo, first.voyage_no);
equal(voyage.status, "Submitted", "voyage status after submission");
equal(voyage.reportHash, first.program_input.report_hash, "report hash");
equal(voyage.noonReports.length, first.rows.length, "noon report count");
equal(voyage.matchesReference, null, "matchesReference before verification");

rejected(
  "미검증 항차 정산",
  await service.settleVoyage(poolId, first.imo, first.voyage_no),
  6008,
  "VoyageNotVerified",
  "검증되지 않은 항차",
);

const verifyTx = succeeded("검증 승인", await service.verifyVoyage(poolId, first.imo, first.voyage_no, true));
voyage = await service.getVoyage(poolId, first.imo, first.voyage_no);
equal(voyage.status, "Verified", "voyage status after verification");
const savings = voyage.savings;
if (savings === null) throw new Error("verified voyage has no savings");
equal(savings.validDays, expected.valid_days, "valid_days");
equal(savings.excludedDays, expected.excluded_days, "excluded_days");
equal(savings.baselineFuelKg, expected.baseline_fuel_kg, "baseline_fuel_kg");
equal(savings.adjustedBaselineKg, expected.adjusted_baseline_kg, "adjusted_baseline_kg");
equal(savings.actualFuelKg, expected.actual_fuel_kg, "actual_fuel_kg");
equal(savings.creditableSavingKg, expected.creditable_saving_kg, "creditable_saving_kg");
equal(savings.avoidedCo2Kg, expected.avoided_co2_kg, "avoided_co2_kg");
equal(savings.fuelSavingKrw, expected.fuel_saving_krw, "fuel_saving_krw");
equal(savings.etsSavingKrw, expected.ets_saving_krw, "ets_saving_krw");
equal(savings.payableKrw, expected.payable_krw, "payable_krw");
equal(savings.emissionFactor * 1000, expected.emission_factor_x1000, "emission factor");
equal(savings.fuelPriceKrwPerTonne, expected.fuel_price_krw_per_tonne, "fuel price");
equal(savings.euaPriceKrwPerTonne, expected.eua_price_krw_per_tonne, "EUA price");
equal(savings.priceDate, expected.price_date, "price date");
equal(voyage.matchesReference, true, "matchesReference");
equal(
  voyage.noonReports.filter((row) => row.excluded !== null).length,
  expected.excluded_days,
  "excluded noon report rows",
);

const settleTx = succeeded("정산", await service.settleVoyage(poolId, first.imo, first.voyage_no));
voyage = await service.getVoyage(poolId, first.imo, first.voyage_no);
pool = await service.getPool(poolId);
equal(voyage.status, "Settled", "voyage status after settlement");
const distribution = voyage.distribution;
if (distribution === null) throw new Error("settled voyage has no distribution");
const payable = expected.payable_krw;
equal(
  distribution.feeKrw + distribution.reserveKrw + distribution.investorsKrw + distribution.ownerKrw,
  payable,
  "distribution sums to the payable",
);
const fee = Math.floor((payable * pool.feeBps) / 10000);
const net = payable - fee;
const reserve = Math.min(Math.floor((net * pool.reserveBps) / 10000), pool.reserveTargetKrw);
const toInvestors = Math.floor(((net - reserve) * pool.investorBps) / (pool.investorBps + pool.ownerBps));
equal(distribution.feeKrw, fee, "fee");
equal(distribution.reserveKrw, reserve, "reserve");
equal(distribution.investorsKrw, toInvestors, "investors share");
equal(distribution.ownerKrw, net - reserve - toInvestors, "owner share");
equal(pool.vaultKrw, toInvestors, "distribution vault balance");
equal(pool.reserveKrw, reserve, "reserve vault balance");
equal(pool.totalDistributedKrw, toInvestors, "total distributed");
equal(pool.totals.settledKrw, payable, "settled total");
equal(pool.totals.settledVoyages, 1, "settled voyages");

// Repeats that could change nothing are refused before sending.
const beforeRepeats = await relayerLamports();
await service.settleVoyage(poolId, first.imo, first.voyage_no).then(...twice(refusedWith("정산된 항차 재정산", "이미 정산된 항차")));
await service.verifyVoyage(poolId, first.imo, first.voyage_no, true).then(...twice(refusedWith("검증된 항차 재검증", "이미 검증된 항차")));
await service.submitVoyage(poolId, first.imo, first.voyage_no).then(...twice(refusedWith("제출된 항차 재제출", "이미 제출된 항차")));
await service.activatePool(poolId).then(...twice(refusedWith("활성화된 풀 재활성화", "이미 활성화된 풀")));
equal(await relayerLamports(), beforeRepeats, "refused repeats cost the relayer nothing");

// Claim: the investor receives the investors' share in proportion to units held.
const accPerUnit = (BigInt(toInvestors) * 1_000_000_000_000n) / BigInt(soldUnits);
const claimable = Number((BigInt(units) * accPerUnit) / 1_000_000_000_000n);
equal(pool.accPerUnit, accPerUnit.toString(), "acc_per_unit");
me = await service.getInvestor(poolId, wallet);
equal(me.claimableKrw, claimable, "claimable before claim");
check(Math.abs(claimable - (toInvestors * units) / soldUnits) < 1, "claimable equals the holding ratio within 1 KRW");
const tkrwBeforeClaim = me.tkrwBalance;
succeeded("분배금 청구", await signAndSend(service, await service.buildClaim(poolId, wallet), investor));
me = await service.getInvestor(poolId, wallet);
equal(me.tkrwBalance - tkrwBeforeClaim, claimable, "tKRW received by the claim");
equal(me.claimedKrw, claimable, "claimed total");
equal(me.claimableKrw, 0, "claimable after claim");
rejected(
  "청구액 없는 청구",
  await signAndSend(service, await service.buildClaim(poolId, wallet), investor),
  6010,
  "NothingToClaim",
  "청구할 분배금이 없음",
);

// Transfers.
const moved = 100;
succeeded(
  "적격자 간 이전",
  await signAndSend(service, await service.buildTransfer(poolId, wallet, session.counterparty, moved), investor),
);
equal((await service.getInvestor(poolId, wallet)).units, units - moved, "sender units after transfer");
const counterparty = await service.getInvestor(poolId, session.counterparty);
equal(counterparty.units, SESSION_TERMS.counterpartyUnits + moved, "recipient units after transfer");
equal(counterparty.tokenAccountFrozen, true, "recipient token account is frozen after transfer");

// The counterparty holds 2,600 units now; 401 more would put it one unit over its cap.
const pastRecipientCap = pool.investorCapKrw / pool.unitPriceKrw - counterparty.units + 1;
rejected(
  "받는 쪽 한도 초과 이전",
  await signAndSend(service, await service.buildTransfer(poolId, wallet, session.counterparty, pastRecipientCap), investor),
  6003,
  "InvestorCapExceeded",
  `받는 지갑의 1인 한도 ${pool.investorCapKrw.toLocaleString("ko-KR")}원 초과`,
);

rejected(
  "미적격 지갑 이전",
  await signAndSend(service, await service.buildTransfer(poolId, wallet, session.ineligibleWallet, moved), investor),
  6002,
  "NotEligible",
  "받는 지갑이 적격 투자자가 아님",
);

rejected(
  "승인된 적 없는 지갑 이전",
  await signAndSend(service, await service.buildTransfer(poolId, wallet, session.unapprovedWallet, moved), investor),
  3012,
  "AccountNotInitialized",
  "적격 승인을 받지 않은 지갑",
);

rejected(
  "자기 자신에게 이전",
  await signAndSend(service, await service.buildTransfer(poolId, wallet, wallet, moved), investor),
  6030,
  "SelfTransfer",
  "보내는 지갑과 받는 지갑이 같음",
);

succeeded("적격 해제", await service.setEligibility(poolId, session.counterparty, false));
rejected(
  "적격 해제된 지갑 이전",
  await signAndSend(service, await service.buildTransfer(poolId, wallet, session.counterparty, moved), investor),
  6002,
  "NotEligible",
  "받는 지갑이 적격 투자자가 아님",
);
succeeded("적격 승인", await service.setEligibility(poolId, session.counterparty, true));
// A repeated approval changes nothing and must not cost the relayer a transaction.
const repeated = await service.setEligibility(poolId, session.counterparty, true).then(
  () => null,
  (error: unknown) => (error instanceof ChainError ? `${error.code}: ${error.message}` : String(error)),
);
equal(repeated, "refused: 이미 적격 승인된 지갑", "repeated eligibility approval is refused before sending");
const missing = await service.listTransactions("1").then(
  () => null,
  (error: unknown) => (error instanceof ChainError ? error.code : String(error)),
);
equal(missing, "not_found", "listing a pool that does not exist");

rejected(
  "지갑 직접 전송",
  await signAndSend(service, await service.buildDirectTokenTransfer(poolId, wallet, session.counterparty, moved), investor),
  17,
  "AccountFrozen",
  "동결된 계정에서는 직접 이전할 수 없음",
);
equal((await service.getInvestor(poolId, wallet)).units, units - moved, "units unchanged after rejected transfers");

// Supply reconciliation.
pool = await service.getPool(poolId);
equal(pool.mintSupply, soldUnits, "mint supply equals units sold");
succeeded("총량 대사(일치)", await service.reconcileSupply(poolId, pool.mintSupply));
pool = await service.getPool(poolId);
equal(pool.supplyMatches, true, "supply matches");
equal(pool.registrySupply, pool.mintSupply, "registry supply recorded");
check(pool.reconciledAt > 0, "reconciliation time recorded");
succeeded("총량 대사(불일치)", await service.reconcileSupply(poolId, pool.mintSupply + 1));
pool = await service.getPool(poolId);
equal(pool.supplyMatches, false, "supply mismatch recorded");

// Transaction list of the pool: every step, failures included.
// Under rate limits a listing may leave some records without a body; later calls complete them.
let records = await service.listTransactions(poolId, 100);
for (let attempt = 0; attempt < 30 && records.some((record) => record.instruction === "unknown"); attempt++) {
  records = await service.listTransactions(poolId, 100);
}
const bySignature = new Map(records.map((record) => [record.signature, record]));
for (const { step, tx } of steps) {
  const record = bySignature.get(tx.signature);
  if (record === undefined) throw new Error(`check failed: ${step} (${tx.instruction}) is missing from listTransactions`);
  checks++;
  // Setup transactions are reported without a receipt; the list has it.
  tx.feeLamports ??= record.feeLamports;
  tx.computeUnits ??= record.computeUnits;
  equal(record.ok, tx.ok, `${step} listed ok`);
  equal(record.instruction, tx.instruction, `${step} listed instruction`);
  check(/[가-힣]/.test(record.label), `${step} has a Korean label, got ${record.label}`);
  equal(record.error?.reason, tx.error?.reason, `${step} listed reason`);
  equal(record.feeLamports, tx.feeLamports, `${step} listed fee`);
}
const labels = new Set(records.map((record) => record.label));
for (const label of ["적격 승인", "적격 해제", "모의 원화 지급", "청약 반영", "명의 변경 반영", "검증 승인", "총량 대사"]) {
  check(labels.has(label), `listTransactions has a record labelled ${label}`);
}
equal(
  records.find((record) => record.instruction === "transfer_units" && record.ok)?.summary,
  `${moved}좌`,
  "transfer summary",
);
check(records.every((record, index) => index === 0 || records[index - 1].blockTime >= record.blockTime), "most recent first");

const totalLamports = startLamports - (await relayerLamports());

// Take the session to its end to measure what one visitor can cost the relayer.
const serverKeyAsVisitor = await service.createSession(status.roles.admin).then(
  () => null,
  (error: unknown) => (error instanceof ChainError ? error.code : String(error)),
);
equal(serverKeyAsVisitor, "invalid_request", "a server key is refused as the visitor wallet");
for (const fixture of VOYAGES.slice(1)) {
  succeeded(`${fixture.key} 운항보고 제출`, await service.submitVoyage(poolId, fixture.imo, fixture.voyage_no));
  succeeded(`${fixture.key} 검증 승인`, await service.verifyVoyage(poolId, fixture.imo, fixture.voyage_no, true));
  succeeded(`${fixture.key} 정산`, await service.settleVoyage(poolId, fixture.imo, fixture.voyage_no));
}
succeeded("미승인 지갑 적격 승인", await service.setEligibility(poolId, session.unapprovedWallet, true));
succeeded("분배금 청구(2차)", await signAndSend(service, await service.buildClaim(poolId, wallet), investor));
pool = await service.getPool(poolId);
equal(pool.totals.settledVoyages, VOYAGES.length, "every fixture voyage settled");
check(pool.voyages.every((entry) => entry.matchesReference === true), "every voyage matches the reference implementation");
equal(
  pool.totals.settledKrw,
  [...EXPECTED.values()].reduce((sum, result) => sum + result.payable_krw, 0),
  "settled total equals the expected payables",
);
const fullSessionLamports = startLamports - (await relayerLamports());

// Scrubber pool: one vessel settled by the price-spread method.
const spreadSteps: E2eStep[] = [];
const spreadStart = await relayerLamports();
const spreadInvestor = Keypair.generate();
const spreadWallet = spreadInvestor.publicKey.toBase58();
const spreadTemplate = POOL_TEMPLATES.scrubberLease;
const spreadSession = await service.createSession(spreadWallet, { template: "scrubberLease" });
spreadSession.setupTransactions.forEach((tx) => succeeded("스크러버 풀 생성", tx, spreadSteps));
const spreadPoolId = spreadSession.poolId;
let spreadPool = await service.getPool(spreadPoolId);
const scrubberVessel = SCRUBBER_VESSELS[0];
equal(spreadPool.name, spreadTemplate.name, "scrubber pool name");
equal(spreadPool.targetUnits, scrubberVessel.device_capex_krw / SESSION_TERMS.unitPriceKrw, "scrubber pool target units");
equal(spreadPool.targetUnits - spreadPool.soldUnits, SESSION_TERMS.visitorRoomUnits, "units left for the visitor in the scrubber pool");
equal(spreadPool.vessels.length, 1, "scrubber pool vessels");
equal(spreadPool.vessels[0].method, "priceSpread", "scrubber vessel method");
equal(spreadPool.vessels[0].priceSpread?.equivalenceBps, scrubberVessel.bau_bps, "equivalence correction");
equal(spreadPool.vessels[0].priceSpread?.meteringErrorBps, scrubberVessel.uncertainty_bps, "metering error");
equal(spreadPool.voyages.length, SCRUBBER_VOYAGES.length, "scrubber pool voyages");
check(spreadPool.voyages.every((entry) => entry.method === "priceSpread" && entry.status === "NotSubmitted"), "scrubber voyages start as NotSubmitted");
check((await service.getPool(poolId)).vessels.every((entry) => entry.method === "baseline"), "retrofit pool vessels stay on the baseline method");

const spreadUnits = 1_000;
succeeded("청약", await signAndSend(service, await service.buildSubscribe(spreadPoolId, spreadWallet, spreadUnits), spreadInvestor), spreadSteps);
succeeded("풀 활성화", await service.activatePool(spreadPoolId), spreadSteps);
spreadPool = await service.getPool(spreadPoolId);

const spreadVoyages: E2eReport["priceSpread"]["voyages"] = [];
let spreadToInvestors = 0;
for (const fixture of SCRUBBER_VOYAGES) {
  const want = SCRUBBER_EXPECTED.get(fixture.key);
  if (want === undefined) throw new Error(`no expected result for ${fixture.key}`);
  succeeded(`${fixture.key} 운항보고 제출`, await service.submitVoyage(spreadPoolId, fixture.imo, fixture.voyage_no), spreadSteps);
  succeeded(`${fixture.key} 검증 승인`, await service.verifyVoyage(spreadPoolId, fixture.imo, fixture.voyage_no, true), spreadSteps);
  let view = await service.getVoyage(spreadPoolId, fixture.imo, fixture.voyage_no);
  const got = view.savings;
  if (got === null || view.priceSpread === null) throw new Error(`${fixture.key}: verified scrubber voyage has no savings`);
  equal(got.validDays, want.valid_days, `${fixture.key} valid segments`);
  equal(got.excludedDays, want.excluded_days, `${fixture.key} excluded segments`);
  equal(got.baselineFuelKg, 0, `${fixture.key} has no baseline`);
  equal(got.actualFuelKg, want.actual_fuel_kg, `${fixture.key} eligible fuel`);
  equal(got.creditableSavingKg, want.creditable_saving_kg, `${fixture.key} creditable fuel`);
  equal(got.avoidedCo2Kg, 0, `${fixture.key} avoids no CO2`);
  equal(got.etsSavingKrw, 0, `${fixture.key} has no ETS saving`);
  equal(got.fuelSavingKrw, want.fuel_saving_krw, `${fixture.key} saving`);
  equal(got.payableKrw, want.payable_krw, `${fixture.key} payable`);
  equal(got.fuelPriceKrwPerTonne, PRICES.fuel_price_krw_per_tonne.LFO, `${fixture.key} VLSFO price`);
  equal(got.euaPriceKrwPerTonne, PRICES.fuel_price_krw_per_tonne.HFO, `${fixture.key} HSFO price`);
  equal(view.priceSpread.spreadKrwPerTonne, PRICES.price_spread_krw_per_tonne, `${fixture.key} price spread`);
  equal(view.priceSpread.substituteCostKrw, want.substitute_cost_krw, `${fixture.key} substitute fuel cost`);
  equal(view.priceSpread.actualCostKrw, want.actual_cost_krw, `${fixture.key} actual fuel cost`);
  equal(view.matchesReference, true, `${fixture.key} matches the reference implementation`);
  equal(view.priceSpread.scrubberOffSegments, want.excluded_reasons.scrubber_off, `${fixture.key} idle segments`);
  equal(view.priceSpread.shortSegments, want.excluded_reasons.short_hours, `${fixture.key} short segments`);
  equal(view.priceSpread.creditableFuelKg, want.creditable_saving_kg, `${fixture.key} creditable fuel in the price-spread view`);
  equal(
    view.noonReports.filter((row) => row.excludedReason === "스크러버 미가동").length,
    want.excluded_reasons.scrubber_off,
    `${fixture.key} rows marked as scrubber idle`,
  );
  equal(view.noonReports.filter((row) => row.scrubberOn === false).length, fixture.rows.filter((row) => row.scrubber_on === false).length, `${fixture.key} scrubberOn flags`);
  check(view.noonReports.every((row) => row.beaufort <= 12), `${fixture.key} Beaufort shown without the idle bit`);

  succeeded(`${fixture.key} 정산`, await service.settleVoyage(spreadPoolId, fixture.imo, fixture.voyage_no), spreadSteps);
  view = await service.getVoyage(spreadPoolId, fixture.imo, fixture.voyage_no);
  equal(view.status, "Settled", `${fixture.key} settled`);
  const split = view.distribution;
  if (split === null) throw new Error(`${fixture.key}: settled voyage has no distribution`);
  equal(split.feeKrw + split.reserveKrw + split.investorsKrw + split.ownerKrw, want.payable_krw, `${fixture.key} distribution sums to the payable`);
  spreadToInvestors += split.investorsKrw;
  spreadVoyages.push({
    key: fixture.key,
    imo: fixture.imo,
    voyageNo: fixture.voyage_no,
    eligibleFuelKg: got.actualFuelKg,
    creditableFuelKg: got.creditableSavingKg,
    savingKrw: got.fuelSavingKrw,
    payableKrw: got.payableKrw,
  });
}
check(spreadVoyages.some((entry) => entry.payableKrw === 0), "one scrubber voyage settles at 0 KRW");

spreadPool = await service.getPool(spreadPoolId);
equal(spreadPool.totals.settledVoyages, SCRUBBER_VOYAGES.length, "every scrubber voyage settled");
equal(spreadPool.totals.settledKrw, spreadTemplate.payableTotalKrw, "scrubber settled total");
equal(spreadPool.totals.savedFuelKg, 0, "a scrubber adds no saved fuel to the vessel totals");
equal(spreadPool.totals.avoidedCo2Kg, 0, "a scrubber adds no avoided CO2 to the vessel totals");
equal(spreadPool.totalDistributedKrw, spreadToInvestors, "scrubber pool total distributed");
const spreadBefore = await service.getInvestor(spreadPoolId, spreadWallet);
check(spreadBefore.claimableKrw > 0, "scrubber pool investor has a claim");
check(
  Math.abs(spreadBefore.claimableKrw - (spreadToInvestors * spreadUnits) / spreadPool.soldUnits) < SCRUBBER_VOYAGES.length,
  "scrubber claim equals the holding ratio",
);
succeeded("분배금 청구", await signAndSend(service, await service.buildClaim(spreadPoolId, spreadWallet), spreadInvestor), spreadSteps);
const spreadAfter = await service.getInvestor(spreadPoolId, spreadWallet);
equal(spreadAfter.tkrwBalance - spreadBefore.tkrwBalance, spreadBefore.claimableKrw, "tKRW received by the scrubber claim");

// Receipts of the scrubber pool's setup transactions come from its list.
let spreadRecords = await service.listTransactions(spreadPoolId, 100);
for (let attempt = 0; attempt < 30 && spreadRecords.some((record) => record.instruction === "unknown"); attempt++) {
  spreadRecords = await service.listTransactions(spreadPoolId, 100);
}
for (const { step, tx } of spreadSteps) {
  const record = spreadRecords.find((entry) => entry.signature === tx.signature);
  if (record === undefined) throw new Error(`check failed: ${step} is missing from the scrubber pool's transaction list`);
  tx.feeLamports ??= record.feeLamports;
  tx.computeUnits ??= record.computeUnits;
  equal(record.ok, true, `${step} listed ok`);
}
const spreadLamports = spreadStart - (await relayerLamports());
const report: E2eReport = {
  cluster,
  programId: status.programId,
  poolId,
  poolAddressUrl: service.explorerAddress(pool.address),
  startedAt: new Date(sessionStart).toISOString(),
  feeBps: pool.feeBps,
  sessionCreateMs,
  sessionLamports,
  totalLamports,
  fullSessionLamports,
  rpc: { ...transportStats },
  relayerLamports: await relayerLamports(),
  voyage: { imo: first.imo, voyageNo: first.voyage_no, payableKrw: payable },
  steps,
  priceSpread: {
    poolId: spreadPoolId,
    poolAddressUrl: service.explorerAddress(spreadPool.address),
    poolName: spreadTemplate.displayName,
    spreadKrwPerTonne: PRICES.price_spread_krw_per_tonne,
    lamports: spreadLamports,
    voyages: spreadVoyages,
    steps: spreadSteps,
  },
};
const reportFile = join(ROOT, ".private", `e2e-${cluster}.json`);
writeFileSync(reportFile, JSON.stringify(report, null, 2) + "\n");

const rejectedCount = steps.filter((entry) => entry.expected === "거절").length;
console.log(
  `e2e passed: ${checks} checks, ${steps.length - rejectedCount} successful and ${rejectedCount} rejected transactions, ` +
    `verify ${verifyTx.computeUnits} CU, settle ${settleTx.computeUnits} CU, ` +
    `session ${(sessionLamports / 1e9).toFixed(6)} SOL, one-voyage flow ${(totalLamports / 1e9).toFixed(6)} SOL, ` +
    `full session ${(fullSessionLamports / 1e9).toFixed(6)} SOL`,
);
console.log(
  `rpc: ${transportStats.requests} requests, ${transportStats.rateLimited} rate limited (429), ` +
    `${transportStats.retries} retries, ${transportStats.failovers} endpoint changes; ` +
    `session created in ${sessionCreateMs} ms; relayer ${(report.relayerLamports / 1e9).toFixed(6)} SOL`,
);
console.log(
  `scrubber pool ${spreadPoolId}: ${spreadSteps.length} transactions, payables ` +
    `${spreadVoyages.map((entry) => entry.payableKrw.toLocaleString("ko-KR")).join(" / ")} KRW, ${(spreadLamports / 1e9).toFixed(6)} SOL`,
);
console.log(`report: ${reportFile}`);
