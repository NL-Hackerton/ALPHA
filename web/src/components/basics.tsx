"use client";

import { CheckmarkFilled, CircleDash, ErrorFilled, InProgress, Launch } from "@carbon/icons-react";
import { Column, CopyButton, Grid, Link, Table, TableContainer, Tag } from "@carbon/react";
import {
  useEffect,
  useRef,
  useSyncExternalStore,
  type ComponentProps,
  type ReactNode,
} from "react";
import type { PoolStatus, VoyageStatus } from "@/chain/contract";
import { shortAddress, shortSignature } from "@/lib/format";
import { useSession } from "@/lib/session";
import styles from "./ui.module.scss";

export { styles as ui };

export function cx(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(" ");
}

export function Page({ children }: { children: ReactNode }) {
  return <Grid className={styles.page}>{children}</Grid>;
}

type Span = ComponentProps<typeof Column>["lg"];

export function Cell({ lg = 16, md = 8, children }: { lg?: Span; md?: Span; children: ReactNode }) {
  return (
    <Column lg={lg} md={md} sm={4} className={styles.cell}>
      {children}
    </Column>
  );
}

/** Screen title. Takes focus on route change and names the document. */
export function PageTitle({
  title,
  documentTitle,
  children,
  end,
}: {
  title: string;
  documentTitle?: string;
  children?: ReactNode;
  end?: ReactNode;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  const name = documentTitle ?? title;
  useEffect(() => {
    document.title = `${name} · ALPHA`;
  }, [name]);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className={styles.titleRow}>
      <h1 ref={ref} tabIndex={-1} className={styles.title}>
        {title}
      </h1>
      {children}
      {end ? <div className={styles.titleEnd}>{end}</div> : null}
    </div>
  );
}

export function BlockHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className={styles.blockHead}>
      <h2 className={styles.blockTitle}>{title}</h2>
      {children}
    </div>
  );
}

export function Fields({ children, column }: { children: ReactNode; column?: boolean }) {
  return <dl className={column ? styles.fieldsColumn : styles.fields}>{children}</dl>;
}

export function Field({
  label,
  children,
  big,
}: {
  label: string;
  children: ReactNode;
  big?: boolean;
}) {
  return (
    <div className={styles.field}>
      <dt className={styles.fieldLabel}>{label}</dt>
      <dd className={cx(styles.fieldValue, big && styles.big)}>{children}</dd>
    </div>
  );
}

export function Num({ children }: { children: ReactNode }) {
  return <span className={styles.num}>{children}</span>;
}

/** Korean label followed by the EU MRV Article 9 source term. */
export function Term({ ko, en }: { ko: string; en: string }) {
  return (
    <>
      {ko}
      <span lang="en" className={styles.term}>
        {en}
      </span>
    </>
  );
}

export function Address({ value }: { value: string | null | undefined }) {
  const { status } = useSession();
  if (!value) return <>—</>;
  const cluster =
    status?.cluster === "localnet" ? "custom&customUrl=http%3A%2F%2Flocalhost%3A8899" : "devnet";
  return (
    <span className={styles.address}>
      <Link
        href={`https://explorer.solana.com/address/${value}?cluster=${cluster}`}
        target="_blank"
        rel="noreferrer"
        className={styles.mono}
        aria-label={`탐색기에서 주소 ${shortAddress(value)} 보기`}
      >
        {shortAddress(value)}
      </Link>
      <CopyButton
        size="sm"
        iconDescription="주소 복사"
        feedback="복사"
        onClick={() => void navigator.clipboard.writeText(value)}
      />
    </span>
  );
}

export function Hash({ value }: { value: string }) {
  return (
    <span className={styles.address}>
      <span className={styles.mono}>{shortAddress(value)}</span>
      <CopyButton
        size="sm"
        iconDescription="해시 복사"
        feedback="복사"
        onClick={() => void navigator.clipboard.writeText(value)}
      />
    </span>
  );
}

export function SignatureLink({ signature, url }: { signature: string; url: string }) {
  return (
    <Link
      href={url}
      target="_blank"
      rel="noreferrer"
      renderIcon={Launch}
      className={styles.mono}
      aria-label={`탐색기에서 트랜잭션 ${signature.slice(0, 8)} 보기`}
    >
      {shortSignature(signature)}
    </Link>
  );
}

type TagType = "gray" | "blue" | "green" | "red" | "outline";

function IconTag({ type, icon, text }: { type: TagType; icon: typeof CircleDash; text: string }) {
  return (
    <Tag type={type} size="md" renderIcon={icon} className={styles.nowrap}>
      {text}
    </Tag>
  );
}

const VOYAGE_TAGS: Record<VoyageStatus, [TagType, typeof CircleDash, string]> = {
  NotSubmitted: ["gray", CircleDash, "미제출"],
  Submitted: ["gray", CircleDash, "제출"],
  Verified: ["blue", InProgress, "검증"],
  Settled: ["green", CheckmarkFilled, "정산"],
  Rejected: ["red", ErrorFilled, "반려"],
};

export function VoyageTag({ status }: { status: VoyageStatus }) {
  const [type, icon, text] = VOYAGE_TAGS[status];
  return <IconTag type={type} icon={icon} text={text} />;
}

const POOL_TAGS: Record<PoolStatus, [TagType, typeof CircleDash, string]> = {
  Subscribing: ["blue", InProgress, "청약 중"],
  Active: ["green", CheckmarkFilled, "운용 중"],
  Closed: ["gray", CircleDash, "종료"],
};

export function PoolTag({ status }: { status: PoolStatus }) {
  const [type, icon, text] = POOL_TAGS[status];
  return <IconTag type={type} icon={icon} text={text} />;
}

export function BoolTag({ value, yes, no }: { value: boolean; yes: string; no: string }) {
  return value ? (
    <IconTag type="green" icon={CheckmarkFilled} text={yes} />
  ) : (
    <IconTag type="red" icon={ErrorFilled} text={no} />
  );
}

export function PendingTag({ text }: { text: string }) {
  return <IconTag type="gray" icon={CircleDash} text={text} />;
}

export function NoteTag({ children }: { children: string }) {
  return (
    <Tag type="outline" size="md" className={styles.nowrap}>
      {children}
    </Tag>
  );
}

const WIDTHS = {
  40: styles.wide40,
  56: styles.wide56,
  72: styles.wide72,
  // Tables that drop columns on small screens fit without scrolling there.
  "40md": styles.wide40md,
  "56md": styles.wide56md,
};

function subscribeSmall(listener: () => void): () => void {
  const query = window.matchMedia(SMALL_QUERY);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

// Carbon md breakpoint (42rem) expressed for matchMedia.
const SMALL_QUERY = "(max-width: 41.98rem)";

/** True below the Carbon md breakpoint. */
export function useSmallScreen(): boolean {
  return useSyncExternalStore(
    subscribeSmall,
    () => window.matchMedia(SMALL_QUERY).matches,
    () => false,
  );
}

/** Table inside its own horizontal scroll region. */
export function DataBlock({
  title,
  size = "md",
  minWidth,
  children,
}: {
  title: string;
  size?: "sm" | "md";
  minWidth?: keyof typeof WIDTHS;
  children: ReactNode;
}) {
  return (
    <TableContainer title={title}>
      <div className={styles.tableScroll} tabIndex={0} role="region" aria-label={title}>
        <Table size={size} className={minWidth ? WIDTHS[minWidth] : undefined}>
          {children}
        </Table>
      </div>
    </TableContainer>
  );
}
