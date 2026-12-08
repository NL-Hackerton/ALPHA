// Fills the generated regions of README.md from the run records, so that the
// README never carries hand-copied signatures or measurements.
//
//   tsx scripts/readme-sync.ts --cluster localnet|devnet [--check]
//
// Regions
//   <!-- BEGIN:DEPLOY -->  ... <!-- END:DEPLOY -->   cluster, program id, links
//   <!-- BEGIN:ONCHAIN --> ... <!-- END:ONCHAIN -->  signatures, fees, compute units, costs
//
// Inputs
//   .private/onchain-<cluster>.json   written by scripts/tx-links.ts; when it is
//                                     absent, deck/data/onchain.json is used if
//                                     it records the same cluster
//   .private/e2e-<cluster>.json       optional: session and run costs
//   submission/links.json             optional: { "liveUrl", "demoVideoUrl",
//                                     "pitchVideoUrl", "deckUrl" }
//
// --check writes nothing and exits 1 when README.md is out of date.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import type { E2eReport } from "./e2e.ts";
import { ROOT, clusterFromArgs } from "./lib/cluster-env.ts";

interface OnchainStep {
  step: string;
  instruction: string;
  ok: boolean;
  errorName: string | null;
  reason: string | null;
  signature: string;
  explorerUrl: string;
  feeLamports: number | null;
  computeUnits: number | null;
}

interface OnchainRecord {
  cluster: string;
  programId: string;
  generatedAt: string;
  steps: OnchainStep[];
  voyageCost: { feeLamports: number; computeUnits: number };
  /** Scrubber pool (price-spread method); absent in records made before it existed. */
  priceSpread?: {
    poolId: string;
    poolName: string;
    spreadKrwPerTonne: number;
    voyages: {
      key: string;
      eligibleFuelKg: number;
      creditableFuelKg: number;
      savingKrw: number;
      payableKrw: number;
      verify: OnchainStep;
      settle: OnchainStep;
    }[];
  };
}

type Costs = Pick<E2eReport, "sessionCreateMs" | "sessionLamports" | "totalLamports" | "fullSessionLamports" | "voyage">;

const LINK_ROWS = [
  ["liveUrl", "라이브 데모"],
  ["demoVideoUrl", "데모 영상"],
  ["pitchVideoUrl", "피칭 영상"],
  ["deckUrl", "소개서"],
] as const;

/** Steps of one voyage shown in the README, by their name in scripts/e2e.ts. */
const VOYAGE_STEPS = ["운항보고 제출", "검증 승인", "정산", "분배금 청구"];
const SESSION_STEP = "세션 생성";
const LAMPORTS_PER_SOL = 1_000_000_000;

const cluster = clusterFromArgs(process.argv);
const checkOnly = process.argv.includes("--check");
const devnet = cluster === "devnet";
const clusterLabel = devnet ? "Solana devnet" : "로컬 검증자(localnet)";

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

function loadRecord(): OnchainRecord {
  const candidates = [join(ROOT, ".private", `onchain-${cluster}.json`), join(ROOT, "deck", "data", "onchain.json")];
  for (const path of candidates) {
    if (!existsSync(path)) continue;
    const record = readJson<OnchainRecord>(path);
    if (record.cluster === cluster) return record;
  }
  throw new Error(`no on-chain record for ${cluster}: run pnpm e2e:${cluster} and pnpm tx-links:${cluster} first`);
}

function loadCosts(programId: string): Costs | null {
  const path = join(ROOT, ".private", `e2e-${cluster}.json`);
  if (!existsSync(path)) return null;
  const report = readJson<E2eReport>(path);
  return report.cluster === cluster && report.programId === programId ? report : null;
}

function integer(value: number | null): string {
  return value === null ? "-" : value.toLocaleString("ko-KR");
}

function sol(lamports: number): string {
  return `${(lamports / LAMPORTS_PER_SOL).toFixed(6)} SOL`;
}

/** A link on devnet; the short signature alone where no public explorer can open it. */
function signature(step: OnchainStep): string {
  const short = `${step.signature.slice(0, 8)}…${step.signature.slice(-4)}`;
  return devnet ? `[\`${short}\`](${step.explorerUrl})` : `\`${short}\``;
}

function programCell(programId: string): string {
  const id = `\`${programId}\``;
  return devnet ? `${id} ([Solana Explorer](https://explorer.solana.com/address/${programId}?cluster=devnet))` : id;
}

function deployRegion(record: OnchainRecord, links: Record<string, string>): string[] {
  const link = (key: string): string => {
    const url = (links[key] ?? "").trim();
    if (url === "") return "제출 시 추가";
    // Autolinks need an absolute URI; repository paths get a regular link.
    return /^https?:\/\//.test(url) ? `<${url}>` : `[${url}](${url})`;
  };
  const [live, ...media] = LINK_ROWS;
  return [
    "| 항목 | 값 |",
    "|---|---|",
    `| ${live[1]} | ${link(live[0])} |`,
    `| 프로그램 ID | ${programCell(record.programId)} |`,
    `| 클러스터 | ${devnet ? "Solana devnet" : "로컬 검증자(devnet 배포 전)"} |`,
    ...media.map(([key, label]) => `| ${label} | ${link(key)} |`),
    "| 프로그램 규격 | [docs/PROGRAM.md](docs/PROGRAM.md) |",
    "| 트랜잭션 서명 표 | [docs/TX-LINKS.md](docs/TX-LINKS.md) |",
  ];
}

/** Table of the scrubber voyages, with a trailing blank line; nothing when the record has none. */
function priceSpreadLines(record: OnchainRecord): string[] {
  const spread = record.priceSpread;
  if (spread === undefined) return [];
  return [
    `가격차 방식(스크러버) 풀 ${spread.poolName}의 항차는 다음과 같다. 절감액은 스크러버 가동 구간의 고유황유 소모량을 저유황유로 대체했을 때의 연료비(등가 보정 적용)에서 실제 고유황유 연료비를 뺀 값이고, 산정에 쓴 가격차는 ${integer(spread.spreadKrwPerTonne)}원/t이다.`,
    "",
    "| 항차 | 대상 소모량 Q(kg) | 인정 대상 소모량(kg) | 지급액(원) | 검증 연산량(CU) | 정산 연산량(CU) | 검증 서명 | 정산 서명 |",
    "|---|---|---|---|---|---|---|---|",
    ...spread.voyages.map(
      (voyage) =>
        `| ${voyage.key} | ${integer(voyage.eligibleFuelKg)} | ${integer(voyage.creditableFuelKg)} | ${integer(voyage.payableKrw)} | ${integer(voyage.verify.computeUnits)} | ${integer(voyage.settle.computeUnits)} | ${signature(voyage.verify)} | ${signature(voyage.settle)} |`,
    ),
    "",
  ];
}

function onchainRegion(record: OnchainRecord, costs: Costs | null): string[] {
  const step = (name: string): OnchainStep => {
    const found = record.steps.find((entry) => entry.step === name);
    if (found === undefined) throw new Error(`the on-chain record has no step named ${name}`);
    return found;
  };
  const rejected = record.steps.filter((entry) => !entry.ok);
  const sessionSteps = record.steps.filter((entry) => entry.step === SESSION_STEP).length;
  const voyage = costs === null ? "항차 한 건" : `항차 한 건(IMO ${costs.voyage.imo}의 ${costs.voyage.voyageNo}항차)`;

  const lines = [
    `**기록의 클러스터: ${clusterLabel}.** ${
      devnet
        ? "서명은 Solana Explorer로 연결된다."
        : "devnet 배포 전의 기록이다. 로컬 검증자의 서명은 공개 탐색기에서 열리지 않으므로 서명의 앞뒤만 적는다."
    }`,
    "",
    "| 항목 | 값 |",
    "|---|---|",
    `| 클러스터 | ${clusterLabel} |`,
    `| 프로그램 ID | ${programCell(record.programId)} |`,
    `| 기록 생성 시각(UTC) | ${record.generatedAt} |`,
    `| 트랜잭션 | ${record.steps.length}건(성공 ${record.steps.length - rejected.length}건, 거절 ${rejected.length}건) |`,
    "",
    `${voyage}의 제출, 검증, 정산, 청구는 다음과 같다.`,
    "",
    "| 단계 | 명령 | 수수료(lamports) | 연산량(CU) | 서명 |",
    "|---|---|---|---|---|",
    ...VOYAGE_STEPS.map(step).map(
      (entry) =>
        `| ${entry.step} | \`${entry.instruction}\` | ${integer(entry.feeLamports)} | ${integer(entry.computeUnits)} | ${signature(entry)} |`,
    ),
    `| 검증과 정산의 합 | | ${integer(record.voyageCost.feeLamports)} | ${integer(record.voyageCost.computeUnits)} | |`,
    "",
    ...priceSpreadLines(record),
    "프로그램이 거절한 트랜잭션은 다음과 같다. 사전 시뮬레이션 없이 보내 서명이 체인에 남는다.",
    "",
    "| 상황 | 명령 | 오류 | 사유 | 서명 |",
    "|---|---|---|---|---|",
    ...rejected.map(
      (entry) =>
        `| ${entry.step} | \`${entry.instruction}\` | \`${entry.errorName ?? "-"}\` | ${entry.reason ?? ""} | ${signature(entry)} |`,
    ),
  ];
  if (costs !== null) {
    lines.push(
      "",
      "릴레이어가 부담한 비용(수수료와 계정 임대료)은 다음과 같다.",
      "",
      "| 범위 | 비용 |",
      "|---|---|",
      `| 세션 생성(트랜잭션 ${sessionSteps}건, ${(costs.sessionCreateMs / 1000).toFixed(1)}초) | ${sol(costs.sessionLamports)} |`,
      `| 항차 한 건의 흐름(세션 생성과 거절 사례 포함) | ${sol(costs.totalLamports)} |`,
      `| 세션 완주(모든 항차의 제출·검증·정산 포함, 트랜잭션 ${record.steps.length}건) | ${sol(costs.fullSessionLamports)} |`,
    );
  }
  return lines;
}

function fill(text: string, name: string, body: string[]): string {
  const begin = `<!-- BEGIN:${name} -->`;
  const end = `<!-- END:${name} -->`;
  const from = text.indexOf(begin);
  const to = text.indexOf(end);
  if (from < 0 || to < from) throw new Error(`README.md has no ${begin} ... ${end} region`);
  const note = `<!-- Generated by \`pnpm readme:sync --cluster ${cluster}\`. Do not edit. -->`;
  return [text.slice(0, from + begin.length), note, ...body, text.slice(to)].join("\n");
}

const readmeFile = join(ROOT, "README.md");
const before = readFileSync(readmeFile, "utf8");
const record = loadRecord();
const linksFile = join(ROOT, "submission", "links.json");
const links = existsSync(linksFile) ? readJson<Record<string, string>>(linksFile) : {};
let after = fill(before, "DEPLOY", deployRegion(record, links));
after = fill(after, "ONCHAIN", onchainRegion(record, loadCosts(record.programId)));

if (after === before) {
  console.log(`README.md: up to date (${cluster}, record of ${record.generatedAt})`);
} else if (checkOnly) {
  console.error(`README.md: out of date, run pnpm readme:sync --cluster ${cluster}`);
  process.exit(1);
} else {
  writeFileSync(readmeFile, after);
  console.log(`README.md: regions written (${cluster}, record of ${record.generatedAt})`);
}
