// Probes devnet RPC endpoints for everything the chain layer calls and
// prints which ones can serve as ALPHA_RPC_FALLBACK_URL.
//
//   tsx scripts/check-rpc.ts [--write] [url ...]
//
// Without urls the built-in candidates (public, no API key) are probed.
// --write stores the endpoints that passed every check, in the order given,
// as ALPHA_RPC_FALLBACK_URL in the devnet env files.

import { Keypair, PublicKey, SystemProgram, Transaction } from "@solana/web3.js";

import { PROGRAM_ID } from "../web/src/chain/program.ts";
import { clusterEnvFile, envFilesFor, readEnvFile, writeEnvFile } from "./lib/cluster-env.ts";

const DEVNET_GENESIS = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";
const CANDIDATES = [
  "https://devnet.rpcpool.com",
  "https://solana-devnet.api.onfinality.io/public",
  "https://solana-devnet.gateway.tatum.io",
];
const PAUSE_MS = 400;

interface RpcReply {
  result?: unknown;
  error?: { code: number; message: string };
}

async function rpc(url: string, method: string, params: unknown[]): Promise<RpcReply> {
  await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) return { error: { code: response.status, message: `HTTP ${response.status}` } };
  return (await response.json()) as RpcReply;
}

/** Runs every check against one endpoint; returns the names of the checks that failed. */
async function probe(url: string, primary: string): Promise<string[]> {
  const failed: string[] = [];
  const expect = async (name: string, run: () => Promise<boolean>) => {
    try {
      if (!(await run())) failed.push(name);
    } catch (error) {
      failed.push(`${name} (${error instanceof Error ? error.message : String(error)})`);
    }
  };

  await expect("getHealth", async () => (await rpc(url, "getHealth", [])).result === "ok");
  await expect("getGenesisHash is devnet", async () => (await rpc(url, "getGenesisHash", [])).result === DEVNET_GENESIS);

  let blockhash = "";
  await expect("getLatestBlockhash", async () => {
    const reply = await rpc(url, "getLatestBlockhash", [{ commitment: "confirmed" }]);
    const value = (reply.result as { value?: { blockhash?: string } } | undefined)?.value;
    blockhash = value?.blockhash ?? "";
    return blockhash !== "";
  });
  await expect("isBlockhashValid", async () => {
    const reply = await rpc(url, "isBlockhashValid", [blockhash, { commitment: "processed" }]);
    return (reply.result as { value?: boolean } | undefined)?.value === true;
  });
  await expect("getBlockHeight", async () => typeof (await rpc(url, "getBlockHeight", [])).result === "number");
  await expect("getBalance", async () => {
    const reply = await rpc(url, "getBalance", [PROGRAM_ID.toBase58()]);
    return typeof (reply.result as { value?: number } | undefined)?.value === "number";
  });
  await expect("getMultipleAccounts sees the program", async () => {
    const reply = await rpc(url, "getMultipleAccounts", [[PROGRAM_ID.toBase58()], { encoding: "base64" }]);
    const value = (reply.result as { value?: ({ executable?: boolean } | null)[] } | undefined)?.value;
    return value?.[0]?.executable === true;
  });

  // The program's own history: the endpoint must serve address signatures,
  // statuses and transaction bodies, single and batched.
  let signature = "";
  await expect("getSignaturesForAddress", async () => {
    const reply = await rpc(url, "getSignaturesForAddress", [PROGRAM_ID.toBase58(), { limit: 2 }]);
    const list = reply.result as { signature: string }[] | undefined;
    signature = list?.[0]?.signature ?? "";
    return signature !== "";
  });
  await expect("getSignatureStatuses", async () => {
    const reply = await rpc(url, "getSignatureStatuses", [[signature], { searchTransactionHistory: false }]);
    return Array.isArray((reply.result as { value?: unknown[] } | undefined)?.value);
  });
  await expect("getTransaction", async () => {
    const reply = await rpc(url, "getTransaction", [signature, { commitment: "confirmed", maxSupportedTransactionVersion: 0 }]);
    return typeof reply.result === "object" && reply.result !== null;
  });
  await expect("batch request", async () => {
    await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify([
        { jsonrpc: "2.0", id: 1, method: "getHealth", params: [] },
        { jsonrpc: "2.0", id: 2, method: "getBlockHeight", params: [] },
      ]),
      signal: AbortSignal.timeout(10_000),
    });
    const replies: unknown = response.ok ? await response.json() : null;
    return Array.isArray(replies) && replies.length === 2;
  });

  // Mock send: a transfer from a new, unfunded key. With preflight on, the
  // node must answer with a simulation failure, which shows that it accepts
  // sendTransaction without anything landing.
  await expect("sendTransaction (mock, rejected by preflight)", async () => {
    const payer = Keypair.generate();
    const tx = new Transaction({ feePayer: payer.publicKey, recentBlockhash: blockhash }).add(
      SystemProgram.transfer({ fromPubkey: payer.publicKey, toPubkey: new PublicKey(PROGRAM_ID), lamports: 1 }),
    );
    tx.sign(payer);
    const reply = await rpc(url, "sendTransaction", [tx.serialize().toString("base64"), { encoding: "base64" }]);
    return reply.error !== undefined && /simulation failed|AccountNotFound|insufficient|no record of a prior credit/i.test(reply.error.message);
  });

  if (url === primary) failed.push("same as the primary endpoint");
  return failed;
}

const write = process.argv.includes("--write");
const given = process.argv.slice(2).filter((argument) => argument.startsWith("http"));
const primary = readEnvFile(clusterEnvFile("devnet")).ALPHA_RPC_URL ?? "https://api.devnet.solana.com";

const passed: string[] = [];
for (const url of given.length > 0 ? given : CANDIDATES) {
  const failed = await probe(url, primary);
  if (failed.length === 0) passed.push(url);
  console.log(`${failed.length === 0 ? "ok    " : "failed"}  ${url}${failed.length === 0 ? "" : `\n          ${failed.join("\n          ")}`}`);
}

if (write) {
  for (const file of envFilesFor("devnet")) {
    writeEnvFile(file, { ...readEnvFile(file), ALPHA_RPC_FALLBACK_URL: passed.join(",") });
    console.log(`ALPHA_RPC_FALLBACK_URL written to ${file}`);
  }
}
