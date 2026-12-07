"use client";

import { ArrowRight } from "@carbon/icons-react";
import {
  ActionableNotification,
  Button,
  DataTableSkeleton,
  Link,
  SkeletonPlaceholder,
  SkeletonText,
  Tile,
} from "@carbon/react";
import NextLink from "next/link";
import type { ReactNode } from "react";
import type { PoolView, RoleName } from "@/chain/contract";
import { usePool } from "@/lib/data";
import { useSession } from "@/lib/session";
import { Address, Cell, NoteTag, Page, PageTitle, ui } from "./basics";

export function NextStep({ href, label }: { href: string; label: string }) {
  return (
    <Button as={NextLink} href={href} kind="tertiary" size="md" renderIcon={ArrowRight}>
      {label}
    </Button>
  );
}

export function ScreenLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link as={NextLink} href={href}>
      {children}
    </Link>
  );
}

export function TileSkeleton() {
  return (
    <Tile className={ui.tile}>
      <div className={ui.stack}>
        <SkeletonText width="40%" />
        <SkeletonPlaceholder className={ui.skeletonBig} />
        <SkeletonText paragraph lineCount={3} />
      </div>
    </Tile>
  );
}

export function TableSkeleton({ columns, rows = 5 }: { columns: number; rows?: number }) {
  return (
    <DataTableSkeleton
      columnCount={columns}
      rowCount={rows}
      showHeader={false}
      showToolbar={false}
    />
  );
}

/** Title row plus the loading, failure and no-pool states shared by screens. */
export function Screen({
  title,
  role,
  tags,
  next,
  end,
  skeleton,
  children,
}: {
  title: string | ((pool: PoolView | undefined) => string);
  role?: RoleName;
  tags?: ReactNode;
  next?: (pool: PoolView) => { href: string; label: string } | null;
  end?: ReactNode;
  skeleton: ReactNode;
  children: (pool: PoolView) => ReactNode;
}) {
  const { pool, loading, error, empty, reload } = usePool();
  const { status } = useSession();
  const step = pool && next ? next(pool) : null;
  return (
    <Page>
      <Cell>
        <PageTitle
          title={typeof title === "function" ? title(pool) : title}
          end={
            step || end ? (
              <span className={ui.row}>
                {end}
                {step ? <NextStep href={step.href} label={step.label} /> : null}
              </span>
            ) : undefined
          }
        >
          {tags}
          {role ? <NoteTag>데모 역할 키로 서명</NoteTag> : null}
          {role && status ? <Address value={status.roles[role]} /> : null}
        </PageTitle>
      </Cell>
      {error && !pool ? (
        <Cell>
          <ActionableNotification
            inline
            lowContrast
            hasFocus={false}
            hideCloseButton
            kind="error"
            role="alert"
            title="조회 실패"
            subtitle={error}
            actionButtonLabel="다시 불러오기"
            onActionButtonClick={() => void reload()}
          />
        </Cell>
      ) : null}
      {empty ? (
        <Cell>
          <Tile>풀 0건</Tile>
        </Cell>
      ) : null}
      {loading && !pool ? skeleton : null}
      {pool ? children(pool) : null}
    </Page>
  );
}
