"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import useSWR, { mutate } from "swr";
import type {
  PoolTemplateName,
  ReferencePool,
  ServiceStatus,
  SessionInfo,
  TxResult,
} from "@/chain/contract";
import { ApiError, getJson, postJson } from "@/lib/api";
import { noteConfirmed, refreshAll } from "@/lib/refresh";
import { newInvestorKeypair, saveInvestorKeypair } from "@/lib/wallet";

const SESSION_STORAGE = "alpha.session";
const VIEW_STORAGE = "alpha.view";
const REFERENCE_STORAGE = "alpha.reference";
// A link may name the reference pool to open: /?pool=<id>.
const POOL_PARAM = "pool";
const CHANGE_EVENT = "alpha:storage";
// Longest delay a timer accepts.
const MAX_TIMER_MS = 2_147_483_647;

type View = "reference" | "mine";

interface StoredSession {
  cluster: string;
  programId: string;
  poolId: string;
  investor: string;
  counterparty: string;
  ineligibleWallet: string;
  unapprovedWallet: string;
  institution: string;
  // Absent in sessions stored before the choice existed: those are baseline.
  template?: PoolTemplateName;
}

// What the server's session cookie authorises; the cookie itself is not
// readable from scripts.
interface SessionGrant {
  poolId: string | null;
  // Epoch milliseconds.
  expiresAt: number | null;
}

interface SessionContextValue {
  status: ServiceStatus | undefined;
  statusError: string | null;
  session: StoredSession | null;
  view: View;
  setView(view: View): void;
  // Read-only pools every visitor can look at; the chosen one is shown while
  // the view is "reference".
  referencePools: ReferencePool[];
  referencePool: ReferencePool | null;
  showReference(id: string): void;
  // Pool shown on every screen; null until the status answer arrives or when
  // neither a session nor a reference pool exists.
  poolId: string | null;
  isReference: boolean;
  // The server no longer accepts changes for the stored session (cookie
  // missing, expired or issued for another pool); its pool stays readable.
  sessionExpired: boolean;
  // The server has not yet said what the stored session authorises.
  sessionChecking: boolean;
  // Asks the server again, after it has refused a change.
  recheckSession(): void;
  // Forgets a session whose pool is gone from the chain.
  dropSession(): void;
  canMutate: boolean;
  creating: boolean;
  createError: string | null;
  setupTransactions: TxResult[] | null;
  // Which pool the open setup dialog is about.
  setupTemplate: PoolTemplateName;
  // Without an argument the new pool is of the kind on screen.
  startSession(template?: PoolTemplateName): Promise<void>;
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

function usePast(deadline: number | undefined): boolean {
  const wait = useCallback(
    (listener: () => void) => {
      const left = deadline === undefined ? 0 : deadline - Date.now();
      if (left <= 0) return () => {};
      const timer = window.setTimeout(listener, Math.min(left, MAX_TIMER_MS));
      return () => window.clearTimeout(timer);
    },
    [deadline],
  );
  return useSyncExternalStore(
    wait,
    () => deadline !== undefined && deadline <= Date.now(),
    () => false,
  );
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
  const [setupTemplate, setSetupTemplate] = useState<PoolTemplateName>("baseline");
  const [busy, setBusy] = useState(false);
  // Read by handlers that outlive the render they were created in.
  const creatingNow = useRef(false);

  const session = useMemo<StoredSession | null>(() => {
    if (!rawSession || !status) return null;
    try {
      const parsed = JSON.parse(rawSession) as StoredSession;
      // A session made against another cluster or program build, or stored
      // by an earlier build of this app, is stale.
      return parsed.cluster === status.cluster &&
        parsed.programId === status.programId &&
        parsed.unapprovedWallet &&
        parsed.institution
        ? parsed
        : null;
    } catch {
      return null;
    }
  }, [rawSession, status]);

  const rawReference = useStored(REFERENCE_STORAGE);
  const referencePools = useMemo(() => status?.referencePools ?? [], [status]);
  const referencePool =
    referencePools.find((pool) => pool.id === rawReference) ?? referencePools[0] ?? null;
  const referencePoolId = referencePool?.id ?? null;
  const view: View =
    session && (rawView !== "reference" || !referencePoolId) ? "mine" : "reference";
  const poolId = view === "mine" && session ? session.poolId : referencePoolId;
  const isReference = view === "reference";
  const grantKey = session ? `/api/session?pool=${session.poolId}` : null;
  const { data: grant, error: grantError } = useSWR<SessionGrant, ApiError>(grantKey, getJson);
  const lapsed = usePast(grant?.expiresAt ?? undefined);
  const sessionExpired =
    session !== null && grant !== undefined && (grant.poolId !== session.poolId || lapsed);

  // Kind of the pool on screen; a new session follows it unless told otherwise.
  const shownTemplate: PoolTemplateName =
    (isReference ? referencePool?.method : session?.template) ?? "baseline";

  const setView = useCallback((next: View) => store(VIEW_STORAGE, next), []);

  const showReference = useCallback((id: string) => {
    store(REFERENCE_STORAGE, id);
    store(VIEW_STORAGE, "reference");
  }, []);

  // The address is read once, when the pools are known; after that the
  // visitor's own choice stands.
  const addressRead = useRef(false);
  useEffect(() => {
    if (addressRead.current || referencePools.length === 0) return;
    addressRead.current = true;
    const id = new URLSearchParams(window.location.search).get(POOL_PARAM);
    if (id && referencePools.some((pool) => pool.id === id)) showReference(id);
  }, [referencePools, showReference]);

  const recheckSession = useCallback(() => {
    if (grantKey) void mutate(grantKey);
  }, [grantKey]);

  const dropSession = useCallback(() => {
    window.localStorage.removeItem(SESSION_STORAGE);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  const startSession = useCallback(
    async (chosen?: PoolTemplateName) => {
      if (!status || creatingNow.current) return;
      const template = chosen ?? shownTemplate;
      creatingNow.current = true;
      setSetupTemplate(template);
      setCreating(true);
      setCreateError(null);
      setSetupTransactions(null);
      try {
        const keypair = newInvestorKeypair();
        const info = await postJson<SessionInfo>("/api/session", {
          investor: keypair.publicKey.toBase58(),
          template,
        });
        const stored: StoredSession = {
          cluster: status.cluster,
          programId: status.programId,
          poolId: info.poolId,
          investor: info.investor,
          counterparty: info.counterparty,
          ineligibleWallet: info.ineligibleWallet,
          unapprovedWallet: info.unapprovedWallet,
          institution: info.parties.institution.wallet,
          template: info.template,
        };
        // The key replaces the previous one only once its session exists.
        saveInvestorKeypair(keypair);
        store(SESSION_STORAGE, JSON.stringify(stored));
        store(VIEW_STORAGE, "mine");
        noteConfirmed(info.poolId, info.slot);
        setSetupTransactions(info.setupTransactions);
        // The session exists from here on: the dialog reports the outcome and
        // can be closed while the screens behind it re-read the new pool,
        // which takes seconds on a rate-limited RPC.
        creatingNow.current = false;
        setCreating(false);
        void refreshAll();
      } catch (cause) {
        setCreateError(cause instanceof ApiError ? cause.reason : "네트워크 응답 없음");
      } finally {
        creatingNow.current = false;
        setCreating(false);
      }
    },
    [status, shownTemplate],
  );

  const dismissSetup = useCallback(() => {
    // The dialog stays up until the setup transactions have an outcome.
    if (creatingNow.current) return;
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
      referencePools,
      referencePool,
      showReference,
      poolId,
      isReference,
      sessionExpired,
      // A failed check is an answer too: the pool is shown with its buttons
      // off instead of an endless wait.
      sessionChecking: session !== null && grant === undefined && !grantError,
      recheckSession,
      dropSession,
      // Off until the server has confirmed the session.
      canMutate:
        !isReference &&
        poolId !== null &&
        grant !== undefined &&
        !sessionExpired &&
        status?.mutationsOpen === true,
      creating,
      createError,
      setupTransactions,
      setupTemplate,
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
      referencePools,
      referencePool,
      showReference,
      poolId,
      isReference,
      sessionExpired,
      recheckSession,
      dropSession,
      grant,
      grantError,
      creating,
      createError,
      setupTransactions,
      setupTemplate,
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
