"use client";

import {
  Button,
  ProgressBar,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tile,
} from "@carbon/react";
import NextLink from "next/link";
import type { PoolView, VoyageView } from "@/chain/contract";
import {
  Cell,
  cx,
  DataBlock,
  BlockHead,
  BoolTag,
  Field,
  Fields,
  NoteTag,
  PendingTag,
  PoolTag,
  ui,
  VoyageTag,
} from "@/components/basics";
import { ScreenLink, Screen, TableSkeleton, TileSkeleton } from "@/components/gate";
import { MrvSamples, MrvSummary } from "@/components/mrv";
import {
  lastChange,
  NoSavingTag,
  poolIsSpread,
  PlainList,
  vesselOf,
  VoyageSteps,
  voyageKey,
  voyageTitle,
} from "@/components/voyage";
import { useInvestor } from "@/lib/data";
import {
  co2Tonnes,
  count,
  DASH,
  int,
  krw,
  kst,
  kstWithZone,
  percent,
  shareOf,
  ratio,
  route,
  tonnes,
  tonnesCell,
  units,
} from "@/lib/format";
import { useSession } from "@/lib/session";

const NEXT_SCREEN: Record<VoyageView["status"], { href: string; label: string }> = {
  NotSubmitted: { href: "/report", label: "데이터 제공자 화면" },
  Rejected: { href: "/report", label: "데이터 제공자 화면" },
  Submitted: { href: "/verify", label: "검증기관 화면" },
  Verified: { href: "/settle", label: "용선자 화면" },
  Settled: { href: "/invest", label: "투자자 화면" },
};

function latestVoyage(pool: PoolView): VoyageView | undefined {
  const onChain = pool.voyages.filter((voyage) => lastChange(voyage) > 0);
  if (onChain.length === 0) return pool.voyages[0];
  return onChain.reduce((a, b) => (lastChange(b) > lastChange(a) ? b : a));
}

/** Verified totals of a price-spread pool: fuel burnt with the scrubber running and the saving. */
function spreadTotals(voyages: VoyageView[]): { eligibleFuelKg: number; savingKrw: number } {
  return voyages.reduce(
    (sum, voyage) => ({
      eligibleFuelKg: sum.eligibleFuelKg + (voyage.priceSpread?.eligibleFuelKg ?? 0),
      savingKrw: sum.savingKrw + (voyage.priceSpread?.savingKrw ?? 0),
    }),
    { eligibleFuelKg: 0, savingKrw: 0 },
  );
}

function Kpis({ pool }: { pool: PoolView }) {
  const reconciled = pool.reconciledAt > 0;
  const spread = poolIsSpread(pool) ? spreadTotals(pool.voyages) : null;
  return (
    <>
      <Cell lg={4} md={4}>
        <Tile className={ui.tile}>
          <BlockHead title="설비 풀">
            <PoolTag status={pool.status} />
          </BlockHead>
          <div className={ui.stack}>
            <p className={ui.blockTitle}>{pool.name}</p>
            <Fields>
              <Field label="선박">{count(pool.vessels.length, "척")}</Field>
              <Field label="목표 조달액">{krw(pool.unitPriceKrw * pool.targetUnits)}</Field>
            </Fields>
            <ProgressBar
              label={`청약 ${int(pool.soldUnits)} / ${units(pool.targetUnits)}`}
              helperText={ratio(pool.soldUnits, pool.targetUnits)}
              value={pool.soldUnits}
              max={pool.targetUnits}
            />
          </div>
        </Tile>
      </Cell>
      <Cell lg={4} md={4}>
        <Tile className={ui.tile}>
          {/* A scrubber saves money, not fuel or CO₂; its totals are named for what they are. */}
          <BlockHead title={spread ? "대상 소모량 누계" : "검증 절감 누계"} />
          <div className={ui.stack}>
            <p className={ui.big}>
              {tonnes(spread ? spread.eligibleFuelKg : pool.totals.savedFuelKg)}
            </p>
            <Fields>
              {spread ? (
                <Field label="절감액 누계">{krw(spread.savingKrw)}</Field>
              ) : (
                <Field label="CO₂ 감축량">{co2Tonnes(pool.totals.avoidedCo2Kg)}</Field>
              )}
              <Field label="검증 항차">
                {int(pool.totals.verifiedVoyages)} / {count(pool.voyages.length, "건")}
              </Field>
            </Fields>
          </div>
        </Tile>
      </Cell>
      <Cell lg={4} md={4}>
        <Tile className={ui.tile}>
          <BlockHead title="투자자 분배 누계" />
          <div className={ui.stack}>
            <p className={ui.big}>{krw(pool.totalDistributedKrw)}</p>
            <Fields>
              <Field label="정산 누계">{krw(pool.totals.settledKrw)}</Field>
              <Field label="준비금">
                {int(pool.reserveKrw)} / {krw(pool.reserveTargetKrw)}
              </Field>
            </Fields>
          </div>
        </Tile>
      </Cell>
      <Cell lg={4} md={4}>
        <Tile className={ui.tile}>
          <BlockHead title="총량 대사">
            {reconciled ? (
              <BoolTag value={pool.supplyMatches} yes="일치" no="불일치" />
            ) : (
              <PendingTag text="미실행" />
            )}
          </BlockHead>
          <Fields column>
            <Field label="법적 장부">{reconciled ? units(pool.registrySupply) : DASH}</Field>
            <Field label="분배 명부 공급량">{units(pool.mintSupply)}</Field>
            <Field label="대사 시각">{kstWithZone(pool.reconciledAt)}</Field>
          </Fields>
        </Tile>
      </Cell>
    </>
  );
}

function Latest({ pool }: { pool: PoolView }) {
  const { session, isReference } = useSession();
  const { investor } = useInvestor(isReference ? null : session?.investor);
  const voyage = latestVoyage(pool);
  if (!voyage) {
    return (
      <Tile>
        <div className={ui.row}>
          항차 0건
          <Button as={NextLink} href="/report" kind="primary" size="md">
            데이터 제공자 화면
          </Button>
        </div>
      </Tile>
    );
  }
  const next = NEXT_SCREEN[voyage.status];
  return (
    <Tile>
      <BlockHead title={`최근 항차 · ${voyageTitle(pool, voyage)}`}>
        <NoteTag>모의</NoteTag>
        <VoyageTag status={voyage.status} />
        <NoSavingTag voyage={voyage} />
        <span className={cx(ui.row, ui.titleEnd)}>
          <ScreenLink href={`/voyages/${voyage.imo}/${voyage.voyageNo}`}>항차 상세</ScreenLink>
          <Button as={NextLink} href={next.href} kind="primary" size="md">
            {next.label}
          </Button>
        </span>
      </BlockHead>
      <VoyageSteps voyage={voyage} investor={investor} />
    </Tile>
  );
}

function Body({ pool }: { pool: PoolView }) {
  const spread = poolIsSpread(pool);
  return (
    <>
      <Kpis pool={pool} />
      <Cell>
        <Latest pool={pool} />
      </Cell>
      <Cell>
        <DataBlock title="항차" minWidth="56md">
          <TableHead>
            <TableRow>
              <TableHeader>선박</TableHeader>
              <TableHeader>항차</TableHeader>
              <TableHeader className={ui.mdHide}>구간</TableHeader>
              <TableHeader className={ui.smHide}>도착 (KST)</TableHeader>
              <TableHeader>상태</TableHeader>
              <TableHeader className={cx(ui.numCell, ui.smHide)}>
                {spread ? "대상 소모량 (t)" : "인정 절감량 (t)"}
              </TableHeader>
              <TableHeader className={cx(ui.numCell, ui.smHide)}>
                {spread ? "절감액 (원)" : "CO₂ 감축량 (tCO₂)"}
              </TableHeader>
              <TableHeader className={ui.numCell}>지급액 (원)</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {pool.voyages.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8}>
                  <span className={ui.row}>
                    항차 0건
                    <ScreenLink href="/report">운항보고 제출</ScreenLink>
                  </span>
                </TableCell>
              </TableRow>
            ) : null}
            {pool.voyages.map((voyage) => (
              <TableRow key={voyageKey(voyage)}>
                <TableCell>
                  <span className={ui.address}>
                    {vesselOf(pool, voyage.imo)?.displayName ?? voyage.imo}
                    <NoteTag>모의</NoteTag>
                  </span>
                </TableCell>
                <TableCell className={ui.nowrap}>
                  <ScreenLink href={`/voyages/${voyage.imo}/${voyage.voyageNo}`}>
                    항차 {voyage.voyageNo}
                  </ScreenLink>
                </TableCell>
                <TableCell className={cx(ui.nowrap, ui.mdHide)}>
                  {route(voyage.departurePort, voyage.arrivalPort)}
                </TableCell>
                <TableCell className={cx(ui.num, ui.smHide)}>{kst(voyage.arrivalTs)}</TableCell>
                <TableCell>
                  <VoyageTag status={voyage.status} />
                </TableCell>
                <TableCell className={cx(ui.numCell, ui.smHide)}>
                  {voyage.priceSpread
                    ? tonnesCell(voyage.priceSpread.eligibleFuelKg)
                    : voyage.savings && !spread
                      ? tonnesCell(voyage.savings.creditableSavingKg)
                      : DASH}
                </TableCell>
                <TableCell className={cx(ui.numCell, ui.smHide)}>
                  {voyage.priceSpread
                    ? int(voyage.priceSpread.savingKrw)
                    : voyage.savings && !spread
                      ? tonnesCell(voyage.savings.avoidedCo2Kg)
                      : DASH}
                </TableCell>
                <TableCell className={ui.numCell}>
                  {voyage.savings ? int(voyage.savings.payableKrw) : DASH}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </DataBlock>
      </Cell>
      <Cell>
        <DataBlock title="선박" minWidth="40md">
          <TableHead>
            <TableRow>
              <TableHeader>선박</TableHeader>
              <TableHeader className={ui.smHide}>IMO</TableHeader>
              <TableHeader>설비</TableHeader>
              <TableHeader className={cx(ui.numCell, ui.smHide)}>항차</TableHeader>
              <TableHeader className={cx(ui.numCell, ui.smHide)}>
                {spread ? "대상 소모량 누계 (t)" : "연료 절감 누계 (t)"}
              </TableHeader>
              <TableHeader className={cx(ui.numCell, ui.smHide)}>
                {spread ? "절감액 누계 (원)" : "CO₂ 감축 누계 (tCO₂)"}
              </TableHeader>
              <TableHeader className={ui.numCell}>정산 누계 (원)</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {pool.vessels.map((vessel) => {
              const own = spreadTotals(pool.voyages.filter((voyage) => voyage.imo === vessel.imo));
              return (
                <TableRow key={vessel.imo}>
                  <TableCell>
                    <span className={ui.address}>
                      {vessel.displayName}
                      <NoteTag>모의</NoteTag>
                    </span>
                  </TableCell>
                  <TableCell className={cx(ui.mono, ui.smHide)}>{vessel.imo}</TableCell>
                  <TableCell className={ui.nowrap}>{vessel.deviceKind}</TableCell>
                  <TableCell className={cx(ui.numCell, ui.smHide)}>{vessel.voyageCount}</TableCell>
                  <TableCell className={cx(ui.numCell, ui.smHide)}>
                    {tonnesCell(spread ? own.eligibleFuelKg : vessel.savedFuelKg)}
                  </TableCell>
                  <TableCell className={cx(ui.numCell, ui.smHide)}>
                    {spread ? int(own.savingKrw) : tonnesCell(vessel.avoidedCo2Kg)}
                  </TableCell>
                  <TableCell className={ui.numCell}>{int(vessel.settledKrw)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </DataBlock>
      </Cell>
      <Cell lg={6}>
        <Tile className={ui.tile}>
          <BlockHead title="분배 구조" />
          <PlainList
            label="분배 구조"
            head={["순서", "대상", "비율"]}
            // The payment is split in this order; each step takes its share
            // of what the step before left.
            rows={[
              ["1", "수수료", percent(pool.feeBps)],
              ["2", "준비금 · 목표까지", percent(pool.reserveBps)],
              [
                "3",
                "투자자 : 선주",
                `${shareOf(pool.investorBps, pool.ownerBps)} : ${shareOf(pool.ownerBps, pool.investorBps)}`,
              ],
            ]}
          />
        </Tile>
      </Cell>
      <Cell lg={10}>
        <MrvSummary />
      </Cell>
      <Cell>
        <MrvSamples />
      </Cell>
    </>
  );
}

export default function OverviewPage() {
  return (
    <Screen
      title="개요"
      skeleton={
        <>
          {[0, 1, 2, 3].map((i) => (
            <Cell key={i} lg={4} md={4}>
              <TileSkeleton />
            </Cell>
          ))}
          <Cell>
            <TableSkeleton columns={8} rows={7} />
          </Cell>
        </>
      }
    >
      {(pool) => <Body pool={pool} />}
    </Screen>
  );
}
