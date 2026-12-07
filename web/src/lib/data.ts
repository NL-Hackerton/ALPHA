"use client";

import { useEffect } from "react";
import useSWR, { mutate } from "swr";
import type { InvestorView, PoolView, TxRecord, UnsignedTx, TxResult } from "@/chain/contract";
import { ApiError, getJson, poolUrl, postJson } from "@/lib/api";
import { useSession } from "@/lib/session";
import { signWithInvestor } from "@/lib/wallet";

const OPTIONS = { revalidateOnFocus: false, keepPreviousData: true } as const;

export function usePool() {
  const { poolId, status, statusError, isReference, dropSession } = useSession();
  const swr = useSWR<PoolView, ApiError>(poolId ? poolUrl(poolId) : null, getJson, OPTIONS);
  const waitingForStatus = !status && !statusError;
  // A session pool that the chain no longer has (the cluster was reset)
  // cannot come back; the screens fall back to the reference pool.
  const gone = !isReference && swr.error?.code === "not_found";
  useEffect(() => {
    if (gone) dropSession();
  }, [gone, dropSession]);
  return {
    pool: swr.data,
    // No pool at all (no session, no reference pool) is an answer, not a wait.
    loading: waitingForStatus || (poolId !== null && !swr.data && !swr.error),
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
    getJson,
    OPTIONS,
  );
  return { investor: swr.data, loading: !swr.data && !swr.error && Boolean(poolId && wallet) };
}

export function useTransactions(limit = 50) {
  const { poolId } = useSession();
  const swr = useSWR<TxRecord[], ApiError>(
    poolId ? poolUrl(poolId, `/transactions?limit=${limit}`) : null,
    getJson,
    OPTIONS,
  );
  return { records: swr.data, loading: !swr.data && !swr.error, error: swr.error?.reason ?? null };
}

export function refreshAll(): Promise<unknown> {
  return mutate(() => true);
}

export type StageSetter = (text: string) => void;

export async function roleAction(
  poolId: string,
  action: "submit" | "verify" | "settle" | "activate" | "reconcile" | "eligibility",
  body: Record<string, unknown>,
  stage: StageSetter,
): Promise<TxResult> {
  stage("확정 대기");
  return postJson<TxResult>(poolUrl(poolId, `/actions/${action}`), body);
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
  return pending;
}
