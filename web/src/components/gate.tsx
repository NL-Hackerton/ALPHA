"use client";

import { ArrowRight } from "@carbon/icons-react";
import {
  Breadcrumb,
  BreadcrumbItem,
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
import { Address, Cell, NoteTag, Notice, Page, PageTitle, ui } from "./basics";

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

/** Loading stand-in for a tile; `lines` roughly matches the rows of the real tile. */
export function TileSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <Tile className={ui.tile}>
      <div className={ui.stack}>
        <SkeletonText width="40%" />
        <SkeletonPlaceholder className={ui.skeletonBig} />
        <SkeletonText paragraph lineCount={lines} />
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
  crumb,
  role,
  tags,
  next,
  end,
  skeleton,
  children,
}: {
  title: string | ((pool: PoolView | undefined) => string);
  // Parent screen, shown as a breadcrumb above the title.
  crumb?: { href: string; label: string };
  role?: RoleName;
  tags?: ReactNode | ((pool: PoolView | undefined) => ReactNode);
  // Called without a pool while loading, only to hold the button's room.
  next?: (pool: PoolView | undefined) => { href: string; label: string } | null;
  end?: ReactNode;
  skeleton: ReactNode;
  children: (pool: PoolView) => ReactNode;
}) {
  const { pool, loading, error, empty, reload } = usePool();
  const { status } = useSession();
  const step = next ? next(pool) : null;
  const name = typeof title === "function" ? title(pool) : title;
  return (
    <Page>
      <Cell>
        <div className={ui.stack}>
          {crumb ? (
            <Breadcrumb noTrailingSlash aria-label="경로">
              <BreadcrumbItem>
                <NextLink href={crumb.href}>{crumb.label}</NextLink>
              </BreadcrumbItem>
            </Breadcrumb>
          ) : null}
          <PageTitle
            title={name}
            end={
              step || end ? (
                <span className={ui.row}>
                  {end}
                  {step ? (
                    <span className={pool ? undefined : ui.invisible}>
                      <NextStep href={step.href} label={step.label} />
                    </span>
                  ) : null}
                </span>
              ) : undefined
            }
          >
            {typeof tags === "function" ? tags(pool) : tags}
            {role ? <NoteTag>데모 역할 키로 서명</NoteTag> : null}
            {role ? <Address value={status?.roles[role]} reserve /> : null}
          </PageTitle>
        </div>
      </Cell>
      {error && !pool ? (
        <Cell>
          <Notice
            kind="error"
            title="조회 실패"
            actionLabel="다시 불러오기"
            onAction={() => void reload()}
          >
            <span>{error}</span>
          </Notice>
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
