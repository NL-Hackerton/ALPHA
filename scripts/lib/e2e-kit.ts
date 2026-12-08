// Step recording and checks shared by the end-to-end scripts.

import { Connection, Keypair, Transaction, type TransactionInstruction } from "@solana/web3.js";

import type { ChainService, TxResult } from "../../web/src/chain/contract.ts";
import { parsePoolId, poolAddress } from "../../web/src/chain/program.ts";
import type { ChainConfig, ServerKeyName } from "../../web/src/chain/service.ts";

export interface E2eStep {
  step: string;
  expected: "성공" | "거절";
  tx: TxResult;
}

/**
 * Sends a transaction the service itself never builds (a tampered report, a
 * zero price) the way the service would: relayer as fee payer, the named
 * server keys as signers, the pool appended so that the transaction shows in
 * the pool's list, and sendSigned so that a rejection lands on chain.
 */
export async function sendCustom(
  service: ChainService,
  config: ChainConfig,
  poolId: string,
  instruction: TransactionInstruction,
  signers: ServerKeyName[],
): Promise<TxResult> {
  const connection = new Connection(config.rpcUrl, "confirmed");
  const relayer = Keypair.fromSecretKey(config.secretKeys.relayer);
  instruction.keys.push({ pubkey: poolAddress(parsePoolId(poolId)), isSigner: false, isWritable: false });
  const tx = new Transaction().add(instruction);
  tx.feePayer = relayer.publicKey;
  tx.recentBlockhash = (await connection.getLatestBlockhash("confirmed")).blockhash;
  tx.sign(relayer, ...signers.map((name) => Keypair.fromSecretKey(config.secretKeys[name])));
  return service.sendSigned(tx.serialize().toString("base64"));
}

export interface Recorder {
  steps: E2eStep[];
  check(condition: boolean, message: string): void;
  equal<T>(actual: T, expected: T, label: string): void;
  /** Records a transaction that must have succeeded. */
  succeeded(step: string, tx: TxResult): TxResult;
  /** Records a transaction the program must have rejected with exactly this error. */
  rejected(step: string, tx: TxResult, code: number, name: string, reason: string): TxResult;
  /** Number of checks made so far. */
  checks(): number;
}

export function createRecorder(): Recorder {
  const steps: E2eStep[] = [];
  let count = 0;

  function check(condition: boolean, message: string): void {
    count++;
    if (!condition) throw new Error(`check failed: ${message}`);
  }

  function equal<T>(actual: T, expected: T, label: string): void {
    check(actual === expected, `${label}: expected ${String(expected)}, got ${String(actual)}`);
  }

  function succeeded(step: string, tx: TxResult): TxResult {
    steps.push({ step, expected: "성공", tx });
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

  return { steps, check, equal, succeeded, rejected, checks: () => count };
}
