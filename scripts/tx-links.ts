// Renders docs/TX-LINKS.md from the report of scripts/e2e.ts.
//
//   tsx scripts/tx-links.ts --cluster localnet|devnet

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { ROOT, clusterFromArgs } from "./lib/cluster-env.ts";
import type { E2eReport, E2eStep } from "./e2e.ts";

const cluster = clusterFromArgs(process.argv);
const reportFile = join(ROOT, ".private", `e2e-${cluster}.json`);
if (!existsSync(reportFile)) throw new Error(`missing ${reportFile}: run scripts/e2e.ts --cluster ${cluster} first`);
const report = JSON.parse(readFileSync(reportFile, "utf8")) as E2eReport;

const LAMPORTS_PER_SOL = 1_000_000_000;

function integer(value: number | null): string {
  return value === null ? "-" : value.toLocaleString("ko-KR");
}

function sol(lamports: number): string {
  return `${(lamports / LAMPORTS_PER_SOL).toFixed(6)} SOL`;
}

function stepRows(steps: E2eStep[]): string[] {
  return steps.map(({ step, expected, tx }, index) => {
    const outcome = tx.ok ? "성공" : "거절";
    const reason = tx.error === null ? "" : `${tx.error.reason} (${tx.error.name}, ${tx.error.code ?? "코드 없음"})`;
    const short = `${tx.signature.slice(0, 8)}…${tx.signature.slice(-4)}`;
    if (outcome !== expected) throw new Error(`step ${index + 1} (${step}) was expected to be ${expected}`);
    return `| ${index + 1} | ${step} | \`${tx.instruction}\` | ${outcome} | ${reason} | ${integer(tx.feeLamports)} | ${integer(tx.computeUnits)} | [${short}](${tx.explorerUrl}) |`;
  });
}

const rows = stepRows(report.steps);

function onchainStep({ step, tx }: E2eStep) {
  return {
    step,
    instruction: tx.instruction,
    ok: tx.ok,
    errorName: tx.error?.name ?? null,
    reason: tx.error?.reason ?? null,
    signature: tx.signature,
    explorerUrl: tx.explorerUrl,
    feeLamports: tx.feeLamports,
    computeUnits: tx.computeUnits,
  };
}

// Scrubber pool: verification and settlement of each voyage, by step name.
const spread = report.priceSpread;
const spreadVoyages = spread.voyages.map((voyage) => {
  const find = (suffix: string) => {
    const found = spread.steps.find((entry) => entry.step === `${voyage.key} ${suffix}`);
    if (found === undefined) throw new Error(`the e2e report has no step named ${voyage.key} ${suffix}`);
    return onchainStep(found);
  };
  return { ...voyage, submit: find("운항보고 제출"), verify: find("검증 승인"), settle: find("정산") };
});
const spreadFee = (spreadVoyages[0].verify.feeLamports ?? 0) + (spreadVoyages[0].settle.feeLamports ?? 0);
const spreadUnits = (spreadVoyages[0].verify.computeUnits ?? 0) + (spreadVoyages[0].settle.computeUnits ?? 0);

function singleStep(name: string): E2eReport["steps"][number]["tx"] {
  const found = report.steps.find((entry) => entry.step === name);
  if (found === undefined) throw new Error(`the e2e report has no step named ${name}`);
  return found.tx;
}

const submit = singleStep("운항보고 제출");
const verify = singleStep("검증 승인");
const settle = singleStep("정산");
const voyageFee = (verify.feeLamports ?? 0) + (settle.feeLamports ?? 0);
const voyageUnits = (verify.computeUnits ?? 0) + (settle.computeUnits ?? 0);
const rejectedCount = report.steps.filter((entry) => !entry.tx.ok).length;
const clusterNote =
  cluster === "devnet"
    ? "Solana devnet"
    : "로컬 검증자(localnet). 탐색기 링크는 같은 PC에서 검증자가 떠 있을 때만 열린다";

const lines = [
  "# 트랜잭션 링크 표",
  "",
  "이 문서는 `scripts/tx-links.ts`가 `scripts/e2e.ts`의 실행 기록으로 만든 생성물이다. 직접 고치지 않는다.",
  "",
  "| 항목 | 값 |",
  "|---|---|",
  `| 클러스터 | ${clusterNote} |`,
  `| 프로그램 | \`${report.programId}\` |`,
  `| 풀 | [${report.poolId}](${report.poolAddressUrl}) |`,
  `| 실행 시각(UTC) | ${report.startedAt} |`,
  `| 트랜잭션 | ${report.steps.length}건(성공 ${report.steps.length - rejectedCount}건, 거절 ${rejectedCount}건) |`,
  `| 세션 생성 시간 | ${(report.sessionCreateMs / 1000).toFixed(1)}초(트랜잭션 ${report.steps.filter((entry) => entry.step === "세션 생성").length}건) |`,
  `| 세션 하나의 비용 | ${sol(report.sessionLamports)}(수수료와 계정 임대료, 릴레이어 부담) |`,
  `| 항차 1건 흐름의 비용 | ${sol(report.totalLamports)}(세션 생성과 거절 시연 포함) |`,
  `| 세션 완주 비용 | ${sol(report.fullSessionLamports)}(항차 전부 제출·검증·정산, 청구 2회, 미승인 지갑 승인까지) |`,
  "",
  "<p>표 1. 실행 개요</p>",
  "",
  "## 1. 단계별 트랜잭션",
  "",
  "거절된 트랜잭션도 사전 시뮬레이션 없이 보내 서명이 체인에 남는다. 수수료 단위는 lamports, 연산량 단위는 CU다.",
  "",
  "| # | 단계 | 명령 | 결과 | 오류 사유 | 수수료 | 연산량 | 탐색기 |",
  "|---|---|---|---|---|---|---|---|",
  ...rows,
  "",
  "<p>표 2. 단계별 트랜잭션</p>",
  "",
  "## 2. 항차 1건의 산정·정산 비용",
  "",
  `대상은 IMO ${report.voyage.imo}의 ${report.voyage.voyageNo}항차이며 지급액은 ${integer(report.voyage.payableKrw)}원이다.`,
  "",
  "| 명령 | 수수료(lamports) | 연산량(CU) | 탐색기 |",
  "|---|---|---|---|",
  `| \`verify_voyage\`(절감량 산정) | ${integer(verify.feeLamports)} | ${integer(verify.computeUnits)} | [링크](${verify.explorerUrl}) |`,
  `| \`settle_voyage\`(분배) | ${integer(settle.feeLamports)} | ${integer(settle.computeUnits)} | [링크](${settle.explorerUrl}) |`,
  `| 합계 | ${integer(voyageFee)} (${sol(voyageFee)}) | ${integer(voyageUnits)} | |`,
  "",
  "<p>표 3. 산정과 정산의 수수료 합</p>",
  "",
  "## 3. 가격차 방식(스크러버) 풀",
  "",
  `풀은 [${spread.poolName} ${spread.poolId}](${spread.poolAddressUrl})이고 선박은 스크러버 1척이다. 절감액은 스크러버 가동 구간의 고유황유 소모량을 저유황유로 대체했을 때의 연료비(등가 보정 적용)에서 실제 고유황유 연료비를 뺀 값이다. 산정에 쓴 가격차는 ${integer(spread.spreadKrwPerTonne)}원/t이다. 이 풀의 생성부터 청구까지 릴레이어가 낸 비용은 ${sol(spread.lamports)}이다.`,
  "",
  "| 항차 | 대상 소모량(kg) | 인정량(kg) | 절감액(원) | 지급액(원) | 검증 연산량(CU) | 정산 연산량(CU) | 검증 | 정산 |",
  "|---|---|---|---|---|---|---|---|---|",
  ...spreadVoyages.map(
    (voyage) =>
      `| ${voyage.key} | ${integer(voyage.eligibleFuelKg)} | ${integer(voyage.creditableFuelKg)} | ${integer(voyage.savingKrw)} | ${integer(voyage.payableKrw)} | ${integer(voyage.verify.computeUnits)} | ${integer(voyage.settle.computeUnits)} | [링크](${voyage.verify.explorerUrl}) | [링크](${voyage.settle.explorerUrl}) |`,
  ),
  "",
  "<p>표 4. 스크러버 항차의 산정 결과와 연산량. 지급액 0은 스크러버 고장으로 전 구간 미가동인 항차다</p>",
  "",
  "| # | 단계 | 명령 | 결과 | 오류 사유 | 수수료 | 연산량 | 탐색기 |",
  "|---|---|---|---|---|---|---|---|",
  ...stepRows(spread.steps),
  "",
  "<p>표 5. 스크러버 풀의 단계별 트랜잭션</p>",
  "",
  `운항보고 제출(\`submit_voyage\`)은 수수료 ${integer(submit.feeLamports)} lamports, 연산량 ${integer(submit.computeUnits)} CU이고 항차 계정의 임대료가 따로 든다.`,
  "",
];

// Same content for the brochure build.
const onchain = {
  cluster: report.cluster,
  programId: report.programId,
  generatedAt: new Date().toISOString(),
  steps: report.steps.map(onchainStep),
  voyageCost: { feeLamports: voyageFee, computeUnits: voyageUnits },
  // Scrubber pool, settled by the price-spread method.
  priceSpread: {
    poolId: spread.poolId,
    poolName: spread.poolName,
    spreadKrwPerTonne: spread.spreadKrwPerTonne,
    lamports: spread.lamports,
    steps: spread.steps.map(onchainStep),
    voyages: spreadVoyages,
    voyageCost: { feeLamports: spreadFee, computeUnits: spreadUnits },
  },
};
const onchainFile = join(ROOT, ".private", `onchain-${cluster}.json`);
writeFileSync(onchainFile, JSON.stringify(onchain, null, 2) + "\n");
console.log(`${onchainFile}: written`);

const output = join(ROOT, "docs", "TX-LINKS.md");
writeFileSync(output, lines.join("\n"));
console.log(`${output}: ${report.steps.length} transactions from ${reportFile}`);
