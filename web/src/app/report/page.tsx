"use client";

import { Dropdown, Tile } from "@carbon/react";
import { useState } from "react";
import type { PoolView, VoyageView } from "@/chain/contract";
import { BlockHead, carbonText, Cell, NoteTag, ui, VoyageTag } from "@/components/basics";
import { Screen, TableSkeleton, TileSkeleton } from "@/components/gate";
import { byInstruction, TxTable } from "@/components/TxTable";
import { TxAction } from "@/components/TxAction";
import {
  NoonTable,
  TotalsCheck,
  vesselOf,
  voyageKey,
  VoyageSummary,
  voyageTitle,
} from "@/components/voyage";
import { roleAction } from "@/lib/data";
import { count, route } from "@/lib/format";

function Body({ pool }: { pool: PoolView }) {
  const firstOpen = pool.voyages.find((voyage) => voyage.status === "NotSubmitted");
  const [picked, setPicked] = useState<string | null>(null);
  const voyage =
    pool.voyages.find((item) => voyageKey(item) === picked) ?? firstOpen ?? pool.voyages[0];
  if (!voyage) {
    return (
      <Cell>
        <Tile>제출할 보고 0건</Tile>
      </Cell>
    );
  }
  const vessel = vesselOf(pool, voyage.imo);
  const vesselVoyages = pool.voyages.filter((item) => item.imo === voyage.imo);
  const voyageText = (item: VoyageView | null) =>
    item
      ? `항차 ${item.voyageNo} · ${route(item.departurePort, item.arrivalPort)} · ${count(item.noonReports.length, "행")}`
      : "";
  return (
    <>
      <Cell>
        <div className={ui.rowEnd}>
          <Dropdown
            id="report-vessel"
            titleText="선박"
            label="선박"
            items={pool.vessels}
            itemToString={(item) => (item ? `${item.displayName} · ${item.imo}` : "")}
            selectedItem={vessel}
            translateWithId={carbonText}
            onChange={({ selectedItem }) => {
              const next =
                pool.voyages.find(
                  (item) => item.imo === selectedItem?.imo && item.status === "NotSubmitted",
                ) ?? pool.voyages.find((item) => item.imo === selectedItem?.imo);
              if (next) setPicked(voyageKey(next));
            }}
          />
          <Dropdown
            id="report-voyage"
            titleText="운항보고"
            label="운항보고"
            items={vesselVoyages}
            itemToString={voyageText}
            selectedItem={voyage}
            translateWithId={carbonText}
            onChange={({ selectedItem }) => {
              if (selectedItem) setPicked(voyageKey(selectedItem));
            }}
          />
          <span className={ui.fixed}>
            <NoteTag>모의 데이터</NoteTag>
            <VoyageTag status={voyage.status} />
          </span>
        </div>
      </Cell>
      <Cell lg={6}>
        <Tile className={ui.tile}>
          <BlockHead title="항차 요약" />
          <VoyageSummary voyage={voyage} />
        </Tile>
      </Cell>
      <Cell lg={10}>
        <Tile className={ui.tile}>
          <div className={ui.stack}>
            <TotalsCheck voyage={voyage} />
            <TxAction
              key={voyageKey(voyage)}
              action="제출"
              label="운항보고 제출"
              disabled={voyage.status !== "NotSubmitted"}
              run={(stage) => {
                // Pin the selection so the result stays with this voyage.
                setPicked(voyageKey(voyage));
                return roleAction(
                  pool.poolId,
                  "submit",
                  { imo: voyage.imo, voyageNo: voyage.voyageNo },
                  stage,
                );
              }}
              success={() =>
                `${voyageTitle(pool, voyage)} · ${count(voyage.noonReports.length, "행")}`
              }
              next={{ href: "/verify", label: "검증기관 화면" }}
            />
          </div>
        </Tile>
      </Cell>
      <Cell>
        <NoonTable voyage={voyage} />
      </Cell>
      <Cell>
        <TxTable title="제출 기록" filter={byInstruction("submit_voyage")} />
      </Cell>
    </>
  );
}

export default function ReportPage() {
  return (
    <Screen
      title="데이터 제공자"
      role="dataProvider"
      next={() => ({ href: "/verify", label: "검증기관 화면" })}
      skeleton={
        <>
          <Cell lg={6}>
            <TileSkeleton />
          </Cell>
          <Cell lg={10}>
            <TileSkeleton />
          </Cell>
          <Cell>
            <TableSkeleton columns={8} rows={10} />
          </Cell>
        </>
      }
    >
      {(pool) => <Body pool={pool} />}
    </Screen>
  );
}
