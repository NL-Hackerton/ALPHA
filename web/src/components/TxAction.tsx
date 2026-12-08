"use client";

import { Button, Modal } from "@carbon/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import type { TxResult } from "@/chain/contract";
import { ApiError } from "@/lib/api";
import type { StageSetter } from "@/lib/data";
import { computeUnits, sol } from "@/lib/format";
import { refreshAll } from "@/lib/refresh";
import { useSession } from "@/lib/session";
import { Notice, Progress, ui } from "./basics";
import { NextStep } from "./gate";

type Phase =
  | { kind: "idle" }
  | { kind: "active"; text: string }
  | { kind: "result"; result: TxResult }
  | { kind: "failed"; reason: string };

interface Confirm {
  heading: string;
  primary: string;
  body: ReactNode;
}

interface Group {
  host: HTMLElement | null;
  // The action used last; only its progress and result are shown.
  owner: string | null;
  claim(id: string): void;
}

const GroupContext = createContext<Group | null>(null);

/** Actions on one row that share one result slot. */
export function ActionGroup({ lead, children }: { lead?: ReactNode; children: ReactNode }) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [owner, setOwner] = useState<string | null>(null);
  const group = useMemo<Group>(() => ({ host, owner, claim: setOwner }), [host, owner]);
  return (
    <GroupContext.Provider value={group}>
      <div className={ui.action} data-action>
        <div className={ui.groupRow}>
          {lead ? <div className={ui.groupLead}>{lead}</div> : null}
          {children}
        </div>
        <div className={ui.resultSlot} ref={setHost} />
      </div>
    </GroupContext.Provider>
  );
}

export function TxAction({
  action,
  label,
  kind = "primary",
  disabled,
  confirm,
  run,
  success,
  summary = "before",
  next,
  blocked,
  onConfirmed,
}: {
  // Noun used in the result title: "{action} 확정" / "{action} 거절".
  action: string;
  label: string;
  kind?: "primary" | "tertiary";
  disabled?: boolean;
  confirm?: Confirm;
  run: (stage: StageSetter) => Promise<TxResult>;
  // Value line of the success notice. Read when the action starts unless
  // the value only exists after confirmation (summary="after").
  success: () => string;
  summary?: "before" | "after";
  // Screen of the role that acts next, offered once the action is confirmed.
  next?: { href: string; label: string };
  // Client-side validation; true stops the send.
  blocked?: () => boolean;
  // Runs once the action is confirmed and the screens have fresh state.
  onConfirmed?: () => void;
}) {
  const { busy, setBusy, canMutate, recheckSession, startSession } = useSession();
  const group = useContext(GroupContext);
  const id = useId();
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [confirming, setConfirming] = useState(false);
  const [captured, setCaptured] = useState("");
  const launcher = useRef<HTMLButtonElement>(null);
  // Set synchronously so a second click in the same frame sends nothing.
  const running = useRef(false);

  // The button is disabled while the action runs and drops focus; once the
  // outcome is in, focus returns to the button, or to the next control of
  // this action when the button stays disabled.
  const refocus = useRef(false);
  const settled = (phase.kind === "result" || phase.kind === "failed") && !busy;
  useEffect(() => {
    if (!settled || !refocus.current) return;
    refocus.current = false;
    if (document.activeElement !== document.body) return;
    const self = launcher.current;
    if (self && !self.disabled) self.focus();
    else {
      self
        ?.closest("[data-action]")
        ?.querySelector<HTMLElement>("button:not(:disabled), a[href]")
        ?.focus();
    }
  }, [settled]);

  const claim = group?.claim;
  const start = useCallback(async () => {
    if (running.current) return;
    refocus.current = true;
    running.current = true;
    claim?.(id);
    setBusy(true);
    setCaptured(success());
    setPhase({ kind: "active", text: "서명 중" });
    let outcome: Phase;
    try {
      const result = await run((text) => setPhase({ kind: "active", text }));
      outcome = { kind: "result", result };
    } catch (cause) {
      // Fetch failures arrive as ApiError; anything else happened in this
      // browser (for example the stored signing key is gone).
      const reason =
        cause instanceof ApiError
          ? cause.reason
          : cause instanceof Error && cause.message
            ? cause.message
            : "요청 처리 실패";
      outcome = { kind: "failed", reason };
      // The server refused the session; the screens ask it again and switch
      // every change off.
      if (cause instanceof ApiError && cause.status === 401) recheckSession();
    }
    // Chain state is re-read after every attempt, confirmed or not, and the
    // result appears together with the refreshed values.
    await refreshAll();
    setPhase(outcome);
    if (outcome.kind === "result" && outcome.result.ok) onConfirmed?.();
    setBusy(false);
    running.current = false;
  }, [run, setBusy, success, onConfirmed, claim, id, recheckSession]);

  const onClick = () => {
    if (blocked?.()) return;
    if (confirm) setConfirming(true);
    else void start();
  };

  const result = phase.kind === "result" ? phase.result : null;
  const shown = !group || group.owner === id;

  const button = (
    <Button
      ref={launcher}
      kind={kind}
      size="md"
      disabled={disabled || busy || !canMutate}
      onClick={onClick}
    >
      {label}
    </Button>
  );
  const progress =
    phase.kind === "active" ? <Progress status="active" text={phase.text} /> : null;
  const notice = (
    <>
      {result ? (
        <Notice
          kind={result.ok ? "success" : "error"}
          title={`${action} ${result.ok ? "확정" : "거절"}`}
          code={result.error?.name}
          actionLabel="탐색기"
          onAction={() => window.open(result.explorerUrl, "_blank", "noreferrer")}
        >
          <span>
            {result.ok
              ? summary === "after"
                ? success()
                : captured
              : (result.error?.reason ?? "프로그램 거절")}
          </span>
          <span className={ui.tabular}>
            수수료 {sol(result.feeLamports)} · 연산량 {computeUnits(result.computeUnits)}
          </span>
        </Notice>
      ) : null}
      {phase.kind === "failed" ? (
        <Notice
          kind="error"
          title={`${action} 전송 실패`}
          // Without a session a retry cannot succeed; the way on is a new one.
          actionLabel={canMutate ? "다시 시도" : "새 데모 시작"}
          onAction={canMutate ? onClick : () => void startSession()}
        >
          <span>{phase.reason}</span>
        </Notice>
      ) : null}
    </>
  );
  const dialog = confirm ? (
    <Modal
      open={confirming}
      size="sm"
      launcherButtonRef={launcher}
      modalHeading={confirm.heading}
      primaryButtonText={confirm.primary}
      secondaryButtonText="취소"
      closeButtonLabel="닫기"
      onRequestClose={() => setConfirming(false)}
      onRequestSubmit={() => {
        setConfirming(false);
        void start();
      }}
    >
      {confirm.body}
    </Modal>
  ) : null;

  if (group) {
    return (
      <>
        {button}
        {dialog}
        {shown && group.host
          ? createPortal(
              <>
                {progress}
                {notice}
              </>,
              group.host,
            )
          : null}
      </>
    );
  }

  return (
    <div className={ui.action} data-action>
      <div className={ui.row}>
        {button}
        {progress}
        {result?.ok && next ? <NextStep href={next.href} label={next.label} /> : null}
      </div>
      {/* The result lands under the button, in room that is already there. */}
      <div className={ui.resultSlot}>{notice}</div>
      {dialog}
    </div>
  );
}
