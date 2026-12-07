"use client";

import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSelectRow,
} from "@carbon/react";
import type { ReactNode } from "react";
import type { PoolView, VoyageView } from "@/chain/contract";
import { DASH, int, kst } from "@/lib/format";
import { DataBlock, NoteTag, ui, VoyageTag } from "./basics";
import { vesselOf, voyageKey } from "./voyage";

/** Single-select voyage table used by the verifier and charterer screens. */
export function VoyagePicker({
  title,
  name,
  pool,
  voyages,
  selected,
  onSelect,
  last,
  empty,
}: {
  title: string;
  name: string;
  pool: PoolView;
  voyages: VoyageView[];
  selected: string | null;
  onSelect: (key: string) => void;
  last: "submitted" | "payable";
  empty: ReactNode;
}) {
  return (
    <DataBlock title={title}>
      <TableHead>
        <TableRow>
          <TableHeader aria-label="선택" />
          <TableHeader>선박</TableHeader>
          <TableHeader>항차</TableHeader>
          <TableHeader>상태</TableHeader>
          <TableHeader className={last === "payable" ? ui.numCell : undefined}>
            {last === "payable" ? "지급액 (원)" : "제출 (KST)"}
          </TableHeader>
        </TableRow>
      </TableHead>
      <TableBody>
        {voyages.length === 0 ? (
          <TableRow>
            <TableCell colSpan={5}>
              <span className={ui.row}>{empty}</span>
            </TableCell>
          </TableRow>
        ) : null}
        {voyages.map((voyage) => {
          const key = voyageKey(voyage);
          const vesselName = vesselOf(pool, voyage.imo)?.displayName ?? String(voyage.imo);
          return (
            <TableRow key={key} isSelected={key === selected}>
              <TableSelectRow
                radio
                id={`${name}-${key}`}
                name={name}
                aria-label={`${vesselName} 항차 ${voyage.voyageNo} 선택`}
                checked={key === selected}
                onSelect={() => onSelect(key)}
              />
              <TableCell>
                <span className={ui.address}>
                  {vesselName}
                  <NoteTag>모의</NoteTag>
                </span>
              </TableCell>
              <TableCell className={ui.nowrap}>항차 {voyage.voyageNo}</TableCell>
              <TableCell>
                <VoyageTag status={voyage.status} />
              </TableCell>
              {last === "payable" ? (
                <TableCell className={ui.numCell}>
                  {voyage.savings ? int(voyage.savings.payableKrw) : DASH}
                </TableCell>
              ) : (
                <TableCell className={ui.num}>{kst(voyage.submittedAt)}</TableCell>
              )}
            </TableRow>
          );
        })}
      </TableBody>
    </DataBlock>
  );
}
