"use client";

import { CheckmarkFilled, ErrorFilled } from "@carbon/icons-react";
import {
  DataTableSkeleton,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tag,
} from "@carbon/react";
import type { ReactNode } from "react";
import type { TxRecord } from "@/chain/contract";
import { useTransactions } from "@/lib/data";
import { computeUnits, DASH, kstSeconds, sol } from "@/lib/format";
import { instructionRole } from "@/lib/labels";
import { cx, DataBlock, SignatureLink, ui } from "./basics";

const HEADERS = [
  "시각 (KST)",
  "행동",
  "역할",
  "결과",
  "사유",
  "오류 코드",
  "수수료",
  "연산량",
  "서명",
];

export function TxTable({
  title,
  filter,
  empty = "트랜잭션 0건",
  emptyAction,
}: {
  title: string;
  filter?: (record: TxRecord) => boolean;
  empty?: string;
  emptyAction?: ReactNode;
}) {
  const { records, loading, error } = useTransactions(100);
  // Only an unanswered read is a wait; a failed one is shown as such.
  if (loading) {
    return (
      <DataTableSkeleton
        columnCount={HEADERS.length}
        rowCount={5}
        showHeader={false}
        showToolbar={false}
      />
    );
  }
  const all = records ?? [];
  const rows = filter ? all.filter(filter) : all;
  return (
    <DataBlock title={title} minWidth={72}>
      <TableHead>
        <TableRow>
          {HEADERS.map((header, i) => (
            <TableHeader
              key={header}
              className={i === 6 || i === 7 ? cx(ui.numCell, ui.xlgHide) : undefined}
            >
              {header}
            </TableHeader>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.length === 0 ? (
          <TableRow>
            <TableCell colSpan={HEADERS.length}>
              <span className={ui.row}>
                {records ? empty : `조회 실패 · ${error ?? "네트워크 응답 없음"}`}
                {records ? emptyAction : null}
              </span>
            </TableCell>
          </TableRow>
        ) : null}
        {rows.map((record) => (
          <TableRow key={record.signature}>
            <TableCell className={ui.num}>{kstSeconds(record.blockTime)}</TableCell>
            <TableCell>
              <span className={ui.nowrap}>{record.label}</span>
              {record.summary ? (
                <>
                  {" · "}
                  <span className={ui.nowrap}>{record.summary}</span>
                </>
              ) : null}
            </TableCell>
            <TableCell className={ui.nowrap}>{instructionRole(record.instruction)}</TableCell>
            <TableCell>
              <Tag
                type={record.ok ? "green" : "red"}
                size="md"
                renderIcon={record.ok ? CheckmarkFilled : ErrorFilled}
                className={ui.nowrap}
              >
                {record.ok ? "확정" : "거절"}
              </Tag>
            </TableCell>
            <TableCell>{record.error?.reason ?? DASH}</TableCell>
            <TableCell className={record.error ? ui.mono : undefined}>
              {record.error?.name ?? DASH}
            </TableCell>
            <TableCell className={cx(ui.numCell, ui.xlgHide)}>{sol(record.feeLamports)}</TableCell>
            <TableCell className={cx(ui.numCell, ui.xlgHide)}>
              {computeUnits(record.computeUnits)}
            </TableCell>
            <TableCell>
              <SignatureLink signature={record.signature} url={record.explorerUrl} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </DataBlock>
  );
}

const snake = (name: string) => name.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();

export function byInstruction(...names: string[]): (record: TxRecord) => boolean {
  return (record) => names.includes(snake(record.instruction));
}
