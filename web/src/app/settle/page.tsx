"use client";

import { Tile } from "@carbon/react";
import { useState } from "react";
import type { PoolView } from "@/chain/contract";
import {
  Address,
  BlockHead,
  Cell,
  Field,
  Fields,
  NoteTag,
  PendingTag,
  ui,
  VoyageTag,
} from "@/components/basics";
import { Screen, ScreenLink, TableSkeleton, TileSkeleton } from "@/components/gate";
import { byInstruction, TxTable } from "@/components/TxTable";
import { TxAction } from "@/components/TxAction";
import {
  noSaving,
  PlainList,
  SavingsResult,
  vesselOf,
  voyageKey,
  voyageTitle,
} from "@/components/voyage";
import { VoyagePicker } from "@/components/VoyagePicker";
import { roleAction, useInvestor } from "@/lib/data";
import { DASH, int, krw, percent } from "@/lib/format";

function Body({ pool }: { pool: PoolView }) {
  const listed = pool.voyages.filter(
    (voyage) => voyage.status !== "NotSubmitted" && voyage.status !== "Rejected",
  );
  const [picked, setPicked] = useState<string | null>(null);
  const voyage =
    listed.find((item) => voyageKey(item) === picked) ??
    listed.find((item) => item.status === "Verified") ??
    listed[0];
  const vessel = voyage ? vesselOf(pool, voyage.imo) : undefined;
  const { investor: charterer } = useInvestor(vessel?.charterer);
  const payable = voyage?.savings?.payableKrw ?? null;
  const d = voyage?.distribution ?? null;
  return (
    <>
      <Cell lg={10}>
        <VoyagePicker
          title="항차"
          name="settle-voyage"
          pool={pool}
          voyages={listed}
          selected={voyage ? voyageKey(voyage) : null}
          onSelect={setPicked}
          last="payable"
          empty={
            <>
              항차 0건
              <ScreenLink href="/report">운항보고 제출</ScreenLink>
            </>
          }
        />
      </Cell>
      {voyage && vessel ? (
        <>
          <Cell lg={6}>
            <Tile className={ui.tile}>
              <BlockHead title="입금">
                {noSaving(voyage) ? <PendingTag text="인정 절감 없음" /> : null}
              </BlockHead>
              <div className={ui.stack}>
                <Fields column>
                  <Field label="항차">{voyageTitle(pool, voyage)}</Field>
                  <Field label="상태">
                    <VoyageTag status={voyage.status} />
                  </Field>
                  <Field label="지급액" big>
                    {payable === null ? DASH : krw(payable)}
                  </Field>
                  <Field label="tKRW 잔액">{charterer ? krw(charterer.tkrwBalance) : DASH}</Field>
                </Fields>
                <TxAction
                  key={voyageKey(voyage)}
                  action="정산"
                  label="지급액 입금"
                  roleSigned
                  disabled={voyage.status === "Settled"}
                  confirm={{
                    heading:
                      payable === null
                        ? `${voyageTitle(pool, voyage)} 입금`
                        : `지급액 ${krw(payable)} 입금`,
                    primary: "입금",
                    body: (
                      <PlainList
                        label="입금 대상"
                        head={["항목", "값"]}
                        rows={[
                          ["항차", voyageTitle(pool, voyage)],
                          ["상태", <VoyageTag key="s" status={voyage.status} />],
                          ["받는 곳 · 풀", <Address key="a" value={pool.address} />],
                        ]}
                      />
                    ),
                  }}
                  run={(stage) => {
                    setPicked(voyageKey(voyage));
                    return roleAction(
                      pool.poolId,
                      "settle",
                      { imo: voyage.imo, voyageNo: voyage.voyageNo },
                      stage,
                    );
                  }}
                  success={() =>
                    payable === null ? voyageTitle(pool, voyage) : `${krw(payable)} 분배`
                  }
                  after={<ScreenLink href="/invest">투자자 화면</ScreenLink>}
                />
              </div>
            </Tile>
          </Cell>
          {d ? (
            <Cell>
              <Tile>
                <BlockHead title="분배 결과">
                  <NoteTag>분배 명부 기준</NoteTag>
                </BlockHead>
                <PlainList
                  label="분배 결과"
                  head={["받는 곳", "비율", "금액 (원)"]}
                  rows={[
                    ["수수료", percent(pool.feeBps), int(d.feeKrw)],
                    ["준비금", percent(pool.reserveBps), int(d.reserveKrw)],
                    ["투자자", percent(pool.investorBps), int(d.investorsKrw)],
                    ["선주", percent(pool.ownerBps), int(d.ownerKrw)],
                    ["합계", "", int(d.feeKrw + d.reserveKrw + d.investorsKrw + d.ownerKrw)],
                  ]}
                />
              </Tile>
            </Cell>
          ) : null}
          <Cell>
            <SavingsResult voyage={voyage} vessel={vessel} />
          </Cell>
        </>
      ) : null}
      <Cell>
        <TxTable title="정산 기록" filter={byInstruction("settle_voyage")} />
      </Cell>
    </>
  );
}

export default function SettlePage() {
  return (
    <Screen
      title="용선자"
      role="charterer"
      next={() => ({ href: "/invest", label: "투자자로" })}
      skeleton={
        <>
          <Cell lg={10}>
            <TableSkeleton columns={5} />
          </Cell>
          <Cell lg={6}>
            <TileSkeleton />
          </Cell>
        </>
      }
    >
      {(pool) => <Body pool={pool} />}
    </Screen>
  );
}
