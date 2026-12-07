"use client";

import { Tile } from "@carbon/react";
import { useState } from "react";
import type { PoolView } from "@/chain/contract";
import {
  Address,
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
import { DASH, krw, percent, shareOf } from "@/lib/format";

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
              <div className={ui.blockHead}>
                <h2 className={ui.blockTitle}>{voyageTitle(pool, voyage)}</h2>
                <VoyageTag status={voyage.status} />
                {noSaving(voyage) ? <PendingTag text="인정 절감 없음" /> : null}
              </div>
              <div className={ui.stack}>
                <Fields>
                  <Field label="지급액" big>
                    {payable === null ? DASH : krw(payable)}
                  </Field>
                  <Field label="tKRW 잔액">{charterer ? krw(charterer.tkrwBalance) : DASH}</Field>
                </Fields>
                {/* Always present, so settling fills the amounts in without moving the page. */}
                <section className={ui.action} aria-label="분배 결과">
                  <div className={ui.row}>
                    <h3 className={ui.fieldLabel}>분배 결과</h3>
                    <NoteTag>분배 명부 기준</NoteTag>
                  </div>
                  <dl className={ui.fieldGrid}>
                    <Field label={`1 수수료 ${percent(pool.feeBps)}`}>
                      {d ? krw(d.feeKrw) : DASH}
                    </Field>
                    <Field label={`2 준비금 ${percent(pool.reserveBps)}`}>
                      {d ? krw(d.reserveKrw) : DASH}
                    </Field>
                    <Field label={`3 투자자 ${shareOf(pool.investorBps, pool.ownerBps)}%`}>
                      {d ? krw(d.investorsKrw) : DASH}
                    </Field>
                    <Field label={`3 선주 ${shareOf(pool.ownerBps, pool.investorBps)}%`}>
                      {d ? krw(d.ownerKrw) : DASH}
                    </Field>
                  </dl>
                </section>
                <TxAction
                  key={voyageKey(voyage)}
                  action="정산"
                  label="지급액 입금"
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
                  next={{ href: "/invest", label: "투자자 화면" }}
                />
              </div>
            </Tile>
          </Cell>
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
      next={() => ({ href: "/invest", label: "투자자 화면" })}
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
