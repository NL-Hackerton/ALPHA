"use client";

import { useEffect } from "react";
import useSWR, { mutate } from "swr";
import type { InvestorView, PoolView, TxRecord, UnsignedTx, TxResult } from "@/chain/contract";
import { ApiError, poolUrl, postJson } from "@/lib/api";
import { noteConfirmed, readChain } from "@/lib/refresh";
import { useSession } from "@/lib/session";
import { signWithInvestor } from "@/lib/wallet";

const OPTIONS = { revalidateOnFocus: false, keepPreviousData: true } as const;
const TRANSACTIONS_REFRESH_MS = 20_000;

export function usePool() {
  const { poolId, status, statusError, isReference, sessionChecking, dropSession } = useSession();
  const swr = useSWR<PoolView, ApiError>(poolId ? poolUrl(poolId) : null, readChain<PoolView>, OPTIONS);
  const waitingForStatus = !status && !statusError;
  // A session pool that the chain no longer has (the cluster was reset)
  // cannot come back; the screens fall back to the reference pool.
  const gone = !isReference && swr.error?.code === "not_found";
  useEffect(() => {
    if (gone) dropSession();
  }, [gone, dropSession]);
  // While another pool is being read (a session just started, or the view
  // switched) the previous pool's data is still in hand, and until the server
  // has confirmed the session its buttons are off. Both are waits: the screen
  // shows its skeleton instead of stale values or dead buttons.
  const pool =
    swr.data?.poolId === poolId && !(sessionChecking && !isReference) ? swr.data : undefined;
  return {
    pool,
    // No pool at all (no session, no reference pool) is an answer, not a wait.
    loading: waitingForStatus || (poolId !== null && !pool && !swr.error),
    error: statusError ?? swr.error?.reason ?? null,
    empty: !waitingForStatus && !statusError && poolId === null,
    // The failure may sit in the status answer or in the pool answer.
    reload: () => mutate(() => true),
  };
}

export function useInvestor(wallet: string | null | undefined) {
  const { poolId } = useSession();
  const swr = useSWR<InvestorView, ApiError>(
    poolId && wallet ? poolUrl(poolId, `/investors/${wallet}`) : null,
    readChain<InvestorView>,
    OPTIONS,
  );
  return { investor: swr.data, loading: !swr.data && !swr.error && Boolean(poolId && wallet) };
}

export function useTransactions(limit = 50) {
  const { poolId } = useSession();
  const swr = useSWR<TxRecord[], ApiError>(
    poolId ? poolUrl(poolId, `/transactions?limit=${limit}`) : null,
    readChain<TxRecord[]>,
    // Records of a pool made on another server instance arrive unnamed and
    // without fee figures at first; the open tab picks the details up.
    { ...OPTIONS, refreshInterval: TRANSACTIONS_REFRESH_MS },
  );
  return {
    records: swr.data,
    loading: poolId !== null && !swr.data && !swr.error,
    error: swr.error?.reason ?? null,
  };
}

export type StageSetter = (text: string) => void;

export async function roleAction(
  poolId: string,
  action: "submit" | "verify" | "settle" | "activate" | "reconcile" | "eligibility",
  body: Record<string, unknown>,
  stage: StageSetter,
): Promise<TxResult> {
  stage("확정 대기");
  const result = await postJson<TxResult>(poolUrl(poolId, `/actions/${action}`), body);
  // Reads that follow must include this confirmation, whichever server instance answers.
  noteConfirmed(poolId, result.slot);
  return result;
}

export async function investorAction(
  poolId: string,
  action: "subscribe" | "claim" | "transfer" | "direct-transfer",
  body: Record<string, unknown>,
  stage: StageSetter,
): Promise<TxResult> {
  stage("서명 중");
  const unsigned = await postJson<UnsignedTx>(poolUrl(poolId, `/actions/build-${action}`), body);
  const signed = signWithInvestor(unsigned.txBase64);
  stage("전송 중");
  const pending = postJson<TxResult>("/api/send", { txBase64: signed });
  stage("확정 대기");
  const result = await pending;
  noteConfirmed(poolId, result.slot);
  return result;
}
