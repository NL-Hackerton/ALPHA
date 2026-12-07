"use client";

import { ActionableNotification, Button, InlineLoading, Modal } from "@carbon/react";
import { useCallback, useState, type ReactNode } from "react";
import type { TxResult } from "@/chain/contract";
import { ApiError } from "@/lib/api";
import { refreshAll, type StageSetter } from "@/lib/data";
import { computeUnits, sol } from "@/lib/format";
import { useSession } from "@/lib/session";
import { NoteTag, ui } from "./basics";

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

export function TxAction({
  action,
  label,
  kind = "primary",
  disabled,
  roleSigned,
  confirm,
  run,
  success,
  summary = "before",
  after,
  blocked,
}: {
  // Noun used in the result title: "{action} 확정" / "{action} 거절".
  action: string;
  label: string;
  kind?: "primary" | "tertiary";
  disabled?: boolean;
  roleSigned?: boolean;
  confirm?: Confirm;
  run: (stage: StageSetter) => Promise<TxResult>;
  // Value line of the success notice. Read when the action starts unless
  // the value only exists after confirmation (summary="after").
  success: () => string;
  summary?: "before" | "after";
  after?: ReactNode;
  // Client-side validation; a returned line stops the send.
  blocked?: () => boolean;
}) {
  const { busy, setBusy, canMutate } = useSession();
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [confirming, setConfirming] = useState(false);
  const [captured, setCaptured] = useState("");

  const start = useCallback(async () => {
    setBusy(true);
    setCaptured(success());
    setPhase({ kind: "active", text: "서명 중" });
    try {
      const result = await run((text) => setPhase({ kind: "active", text }));
      setPhase({ kind: "result", result });
    } catch (cause) {
      setPhase({
        kind: "failed",
        reason: cause instanceof ApiError ? cause.reason : "네트워크 응답 없음",
      });
    } finally {
      // Screens re-read chain state after every attempt, confirmed or not.
      await refreshAll();
      setBusy(false);
    }
  }, [run, setBusy, success]);

  const onClick = () => {
    if (blocked?.()) return;
    if (confirm) setConfirming(true);
    else void start();
  };

  const active = phase.kind === "active";
  const result = phase.kind === "result" ? phase.result : null;

  return (
    <div className={ui.stack}>
      {result ? (
        <ActionableNotification
          inline
          lowContrast
          hasFocus={false}
          hideCloseButton
          className={ui.fadeIn}
          kind={result.ok ? "success" : "error"}
          role={result.ok ? "status" : "alert"}
          title={`${action} ${result.ok ? "확정" : "거절"}`}
          actionButtonLabel="탐색기"
          onActionButtonClick={() => window.open(result.explorerUrl, "_blank", "noreferrer")}
        >
          <span className={ui.noteLines}>
            <span>
              {result.ok
                ? summary === "after"
                  ? success()
                  : captured
                : (result.error?.reason ?? "프로그램 거절")}
            </span>
            {result.error ? <code className={ui.mono}>{result.error.name}</code> : null}
            <span className={ui.num}>
              수수료 {sol(result.feeLamports)} · 연산량 {computeUnits(result.computeUnits)}
            </span>
          </span>
        </ActionableNotification>
      ) : null}
      {phase.kind === "failed" ? (
        <ActionableNotification
          inline
          lowContrast
          hasFocus={false}
          hideCloseButton
          className={ui.fadeIn}
          kind="error"
          role="alert"
          title={`${action} 전송 실패`}
          subtitle={phase.reason}
          actionButtonLabel="다시 시도"
          onActionButtonClick={onClick}
        />
      ) : null}
      {result?.ok && after ? <div>{after}</div> : null}
      <div className={ui.row}>
        <Button kind={kind} size="md" disabled={disabled || busy || !canMutate} onClick={onClick}>
          {label}
        </Button>
        {roleSigned ? <NoteTag>데모 역할 키로 서명</NoteTag> : null}
        {active ? <InlineLoading status="active" description={phase.text} /> : null}
        {result ? (
          <InlineLoading
            status={result.ok ? "finished" : "error"}
            description={result.ok ? "확정" : "거절"}
          />
        ) : null}
        {phase.kind === "failed" ? <InlineLoading status="error" description="전송 실패" /> : null}
      </div>
      {confirm ? (
        <Modal
          open={confirming}
          size="sm"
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
      ) : null}
    </div>
  );
}
