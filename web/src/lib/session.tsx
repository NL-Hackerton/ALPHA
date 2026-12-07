"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import useSWR, { mutate } from "swr";
import type { ServiceStatus, SessionInfo, TxResult } from "@/chain/contract";
import { ApiError, getJson, postJson } from "@/lib/api";
import { createInvestorKeypair } from "@/lib/wallet";

const SESSION_STORAGE = "alpha.session";
const VIEW_STORAGE = "alpha.view";
const CHANGE_EVENT = "alpha:storage";

type View = "reference" | "mine";

interface StoredSession {
  cluster: string;
  programId: string;
  poolId: string;
  investor: string;
  counterparty: string;
  ineligibleWallet: string;
}

interface SessionContextValue {
  status: ServiceStatus | undefined;
  statusError: string | null;
  session: StoredSession | null;
  view: View;
  setView(view: View): void;
  // Pool shown on every screen; null until the status answer arrives or when
  // neither a session nor a reference pool exists.
  poolId: string | null;
  isReference: boolean;
  canMutate: boolean;
  creating: boolean;
  createError: string | null;
  setupTransactions: TxResult[] | null;
  startSession(): Promise<void>;
  dismissSetup(): void;
  // One transaction at a time across the whole app.
  busy: boolean;
  setBusy(busy: boolean): void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

function subscribe(listener: () => void): () => void {
  window.addEventListener("storage", listener);
  window.addEventListener(CHANGE_EVENT, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(CHANGE_EVENT, listener);
  };
}

function useStored(key: string): string | null {
  return useSyncExternalStore(
    subscribe,
    () => window.localStorage.getItem(key),
    () => null,
  );
}

function store(key: string, value: string): void {
  window.localStorage.setItem(key, value);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const { data: status, error } = useSWR<ServiceStatus, ApiError>("/api/status", getJson, {
    refreshInterval: 30_000,
  });
  const rawSession = useStored(SESSION_STORAGE);
  const rawView = useStored(VIEW_STORAGE);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [setupTransactions, setSetupTransactions] = useState<TxResult[] | null>(null);
  const [busy, setBusy] = useState(false);

  const session = useMemo<StoredSession | null>(() => {
    if (!rawSession || !status) return null;
    try {
      const parsed = JSON.parse(rawSession) as StoredSession;
      // A session made against another cluster or program build is stale.
      return parsed.cluster === status.cluster && parsed.programId === status.programId
        ? parsed
        : null;
    } catch {
      return null;
    }
  }, [rawSession, status]);

  const referencePoolId = status?.referencePoolId ?? null;
  const view: View =
    session && (rawView !== "reference" || !referencePoolId) ? "mine" : "reference";
  const poolId = view === "mine" && session ? session.poolId : referencePoolId;
  const isReference = view === "reference";

  const setView = useCallback((next: View) => store(VIEW_STORAGE, next), []);

  const startSession = useCallback(async () => {
    if (!status) return;
    setCreating(true);
    setCreateError(null);
    setSetupTransactions(null);
    try {
      const keypair = createInvestorKeypair();
      const info = await postJson<SessionInfo>("/api/session", {
        investor: keypair.publicKey.toBase58(),
      });
      const stored: StoredSession = {
        cluster: status.cluster,
        programId: status.programId,
        poolId: info.poolId,
        investor: info.investor,
        counterparty: info.counterparty,
        ineligibleWallet: info.ineligibleWallet,
      };
      store(SESSION_STORAGE, JSON.stringify(stored));
      store(VIEW_STORAGE, "mine");
      setSetupTransactions(info.setupTransactions);
      await mutate(() => true);
    } catch (cause) {
      setCreateError(cause instanceof ApiError ? cause.reason : "네트워크 응답 없음");
    } finally {
      setCreating(false);
    }
  }, [status]);

  const dismissSetup = useCallback(() => {
    setSetupTransactions(null);
    setCreateError(null);
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({
      status,
      statusError: error ? error.reason : null,
      session,
      view,
      setView,
      poolId,
      isReference,
      canMutate: !isReference && poolId !== null,
      creating,
      createError,
      setupTransactions,
      startSession,
      dismissSetup,
      busy,
      setBusy,
    }),
    [
      status,
      error,
      session,
      view,
      setView,
      poolId,
      isReference,
      creating,
      createError,
      setupTransactions,
      startSession,
      dismissSetup,
      busy,
    ],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("SessionProvider missing");
  return value;
}
