"use client";

import { Tab, TabList, TabPanel, TabPanels, Tabs, Tile } from "@carbon/react";
import { useState } from "react";
import type { PoolView } from "@/chain/contract";
import { Cell, NoteTag, PendingTag, TAB_SCROLL, ui, VoyageTag } from "@/components/basics";
import { Screen, ScreenLink, TableSkeleton, TileSkeleton } from "@/components/gate";
import { byInstruction, TxTable } from "@/components/TxTable";
import { TxAction } from "@/components/TxAction";
import {
  BaselineChart,
  BaselineFacts,
  NoonTable,
  noSaving,
  PlainList,
  SavingsResult,
  TotalsCheck,
  vesselOf,
  voyageKey,
  VoyageSummary,
  voyageTitle,
} from "@/components/voyage";
import { VoyagePicker } from "@/components/VoyagePicker";
import { roleAction } from "@/lib/data";
import { count, krw, tonnes } from "@/lib/format";
import { LOADING_LABELS } from "@/lib/labels";

const RESULT_TAB = 3;

function Body({ pool }: { pool: PoolView }) {
  const [picked, setPicked] = useState<string | null>(null);
  // Tab chosen by hand; it lasts until the voyage or its status changes.
  const [chosenTab, setChosenTab] = useState<{ of: string; index: number } | null>(null);
  // The voyage just verified stays listed so its result remains on screen.
  const listed = pool.voyages.filter(
    (voyage) => voyage.status === "Submitted" || voyageKey(voyage) === picked,
  );
  const voyage = listed.find((item) => voyageKey(item) === picked) ?? listed[0];
  const waiting = pool.voyages.filter((item) => item.status === "Submitted").length;
  const vessel = voyage ? vesselOf(pool, voyage.imo) : undefined;
  const tabOf = voyage ? `${voyageKey(voyage)}:${voyage.status}` : "";
  // Once verified, the computed result replaces the report in the same panel.
  const tab = chosenTab?.of === tabOf ? chosenTab.index : voyage?.savings ? RESULT_TAB : 0;
  return (
    <>
      <Cell lg={10}>
        <VoyagePicker
          title={`검증 대기 · ${count(waiting, "건")}`}
          name="verify-voyage"
          pool={pool}
          voyages={listed}
          selected={voyage ? voyageKey(voyage) : null}
          onSelect={setPicked}
          last="submitted"
          empty={
            <>
              검증 대기 0건
              <ScreenLink href="/report">운항보고 제출</ScreenLink>
            </>
          }
        />
      </Cell>
      {voyage && vessel ? (
        <>
          <Cell lg={6}>
            <Tile className={ui.tile}>
              <div className={ui.stack}>
                <div className={ui.blockHead}>
                  <h2 className={ui.blockTitle}>{voyageTitle(pool, voyage)}</h2>
                  <NoteTag>모의</NoteTag>
                  <VoyageTag status={voyage.status} />
                  {noSaving(voyage) ? <PendingTag text="인정 절감 없음" /> : null}
                </div>
                <TotalsCheck voyage={voyage} />
                <TxAction
                  key={voyageKey(voyage)}
                  action="검증"
                  label="검증 승인"
                  disabled={voyage.status !== "Submitted"}
                  confirm={{
                    heading: `${voyageTitle(pool, voyage)} 검증 승인`,
                    primary: "승인",
                    body: (
                      <PlainList
                        label="검증 대상"
                        head={["항목", "값"]}
                        rows={[
                          ["적재 상태", LOADING_LABELS[voyage.loadingCondition]],
                          ["noon report", count(voyage.noonReports.length, "행")],
                          ["상태", <VoyageTag key="s" status={voyage.status} />],
                        ]}
                      />
                    ),
                  }}
                  run={(stage) => {
                    setPicked(voyageKey(voyage));
                    return roleAction(
                      pool.poolId,
                      "verify",
                      { imo: voyage.imo, voyageNo: voyage.voyageNo, approve: true },
                      stage,
                    );
                  }}
                  summary="after"
                  success={() => {
                    const fresh = voyage.savings;
                    return fresh
                      ? `절감 ${tonnes(fresh.creditableSavingKg)} · 지급액 ${krw(fresh.payableKrw)}`
                      : voyageTitle(pool, voyage);
                  }}
                  next={{ href: "/settle", label: "용선자 화면" }}
                />
              </div>
            </Tile>
          </Cell>
          <Cell>
            <Tabs
              selectedIndex={tab}
              onChange={({ selectedIndex }) => setChosenTab({ of: tabOf, index: selectedIndex })}
            >
              <TabList aria-label="검토" {...TAB_SCROLL}>
                <Tab>운항보고</Tab>
                <Tab>기준선 계수</Tab>
                <Tab>항차 요약</Tab>
                <Tab>절감량 산정</Tab>
              </TabList>
              <TabPanels>
                <TabPanel>
                  <NoonTable voyage={voyage} />
                </TabPanel>
                <TabPanel>
                  <Tile>
                    <div className={ui.stack}>
                      <BaselineChart vessel={vessel} voyage={voyage} />
                      <BaselineFacts vessel={vessel} voyage={voyage} />
                    </div>
                  </Tile>
                </TabPanel>
                <TabPanel>
                  <Tile>
                    <VoyageSummary voyage={voyage} vessel={vessel} />
                  </Tile>
                </TabPanel>
                <TabPanel>
                  <SavingsResult voyage={voyage} vessel={vessel} />
                </TabPanel>
              </TabPanels>
            </Tabs>
          </Cell>
        </>
      ) : null}
      <Cell>
        <TxTable title="검증 기록" filter={byInstruction("verify_voyage")} />
      </Cell>
    </>
  );
}

export default function VerifyPage() {
  return (
    <Screen
      title="검증기관"
      role="verifier"
      next={() => ({ href: "/settle", label: "용선자 화면" })}
      skeleton={
        <>
          <Cell lg={10}>
            <TableSkeleton columns={5} rows={3} />
          </Cell>
          <Cell lg={6}>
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
