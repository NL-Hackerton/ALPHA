"use client";

import {
  ProgressIndicator,
  ProgressStep,
  StructuredListBody,
  StructuredListCell,
  StructuredListHead,
  StructuredListRow,
  StructuredListWrapper,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tile,
} from "@carbon/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type {
  BaselineCurveView,
  InvestorView,
  NoonReportRow,
  PoolView,
  SavingMethod,
  VesselView,
  VoyageView,
} from "@/chain/contract";
import {
  co2Kg,
  count,
  DASH,
  euCoverage,
  fixed,
  hours,
  int,
  kg,
  krw,
  kst,
  kstWithZone,
  nauticalMiles,
  negative,
  percent,
  tonnes,
  utcMinute,
  withUnit,
  ymd,
} from "@/lib/format";
import { FUEL_LABELS, LOADING_LABELS } from "@/lib/labels";
import {
  Address,
  BoolTag,
  carbonText,
  cx,
  DataBlock,
  Field,
  Fields,
  Hash,
  NoteTag,
  PendingTag,
  Term,
  ui,
  useSmallScreen,
} from "./basics";

export function voyageKey(voyage: { imo: number; voyageNo: number }): string {
  return `${voyage.imo}-${voyage.voyageNo}`;
}

export function vesselOf(pool: PoolView, imo: number): VesselView | undefined {
  return pool.vessels.find((vessel) => vessel.imo === imo);
}

export function voyageTitle(pool: PoolView, voyage: VoyageView): string {
  return `${vesselOf(pool, voyage.imo)?.displayName ?? voyage.imo} · 항차 ${voyage.voyageNo}`;
}

export function isSpread(item: { method: SavingMethod }): boolean {
  return item.method === "priceSpread";
}

/** A pool is shown in price-spread terms when every vessel in it is a scrubber vessel. */
export function poolIsSpread(pool: PoolView): boolean {
  return pool.vessels.length > 0 && pool.vessels.every(isSpread);
}

/** A verified voyage that pays nothing. */
export function noSaving(voyage: VoyageView): boolean {
  if (voyage.savings === null) return false;
  return isSpread(voyage)
    ? voyage.savings.payableKrw === 0
    : voyage.savings.creditableSavingKg === 0;
}

/** Status wording of such a voyage, in the terms of its saving method. */
export function noSavingText(voyage: VoyageView): string {
  if (!isSpread(voyage)) return "인정 절감 없음";
  return voyage.priceSpread?.eligibleFuelKg === 0 ? "가동 구간 없음" : "절감액 없음";
}

export function NoSavingTag({ voyage }: { voyage: VoyageView }) {
  return noSaving(voyage) ? <PendingTag text={noSavingText(voyage)} /> : null;
}

/** Name of the computed-result block and of its tab. */
export function resultTitle(item: { method: SavingMethod }): string {
  return isSpread(item) ? "절감액 산정" : "절감량 산정";
}

/** Name of the tab that holds the method's coefficients. */
export function factsTitle(item: { method: SavingMethod }): string {
  return isSpread(item) ? "산정 계수" : "기준선 계수";
}

/** One-line value of a confirmed verification, short enough for a narrow tile. */
export function verifiedSummary(voyage: VoyageView): string | null {
  if (voyage.priceSpread) {
    return `대상 ${tonnes(voyage.priceSpread.eligibleFuelKg)} · 지급액 ${krw(voyage.priceSpread.payableKrw)}`;
  }
  return voyage.savings
    ? `절감 ${tonnes(voyage.savings.creditableSavingKg)} · 지급액 ${krw(voyage.savings.payableKrw)}`
    : null;
}

/** Latest on-chain change of a voyage, 0 when nothing is on chain yet. */
export function lastChange(voyage: VoyageView): number {
  return Math.max(voyage.submittedAt, voyage.verifiedAt, voyage.settledAt);
}

const STEP_INDEX: Record<VoyageView["status"], number> = {
  NotSubmitted: 0,
  Rejected: 0,
  Submitted: 1,
  Verified: 2,
  Settled: 3,
};

export function VoyageSteps({ voyage, investor }: { voyage: VoyageView; investor?: InvestorView }) {
  const vertical = useSmallScreen();
  const index = STEP_INDEX[voyage.status];
  // A settled voyage without a creditable saving pays nothing to claim.
  const nothingDue = voyage.status === "Settled" && noSaving(voyage);
  const claimed =
    nothingDue ||
    (voyage.status === "Settled" &&
      investor !== undefined &&
      investor.claimableKrw === 0 &&
      investor.claimedKrw > 0);
  const settleLabel = noSaving(voyage)
    ? noSavingText(voyage)
    : voyage.status === "Settled" && voyage.savings
      ? krw(voyage.savings.payableKrw)
      : "대기";
  const claimLabel = nothingDue
    ? `지급액 ${krw(0)}`
    : claimed
      ? "청구 완료"
      : voyage.status === "Settled" && investor && investor.claimableKrw > 0
        ? `청구 가능 ${krw(investor.claimableKrw)}`
        : "대기";
  return (
    <ProgressIndicator
      aria-label="항차 진행"
      className={vertical ? undefined : ui.steps}
      spaceEqually={!vertical}
      vertical={vertical}
    >
      <ProgressStep
        label="제출"
        complete={index > 0}
        current={index === 0 && voyage.status !== "Rejected"}
        invalid={voyage.status === "Rejected"}
        secondaryLabel={voyage.submittedAt > 0 ? kst(voyage.submittedAt) : DASH}
        translateWithId={carbonText}
      />
      <ProgressStep
        label="검증"
        complete={index > 1}
        current={index === 1}
        secondaryLabel={index > 1 ? kst(voyage.verifiedAt) : "대기"}
        translateWithId={carbonText}
      />
      <ProgressStep
        label="정산"
        complete={index > 2}
        current={index === 2}
        secondaryLabel={index > 2 ? settleLabel : noSaving(voyage) ? settleLabel : "대기"}
        translateWithId={carbonText}
      />
      <ProgressStep
        label="청구"
        complete={claimed}
        current={index === 3 && !claimed}
        secondaryLabel={claimLabel}
        translateWithId={carbonText}
      />
    </ProgressIndicator>
  );
}

function ListRow({
  cells,
  head,
  numeric,
}: {
  cells: ReactNode[];
  head?: boolean;
  numeric: number[];
}) {
  return (
    <StructuredListRow head={head}>
      {cells.map((cell, i) => (
        <StructuredListCell
          key={i}
          head={head}
          className={numeric.includes(i) ? ui.numCell : undefined}
        >
          {cell}
        </StructuredListCell>
      ))}
    </StructuredListRow>
  );
}

export function PlainList({
  label,
  head,
  rows,
  numeric,
}: {
  label: string;
  head: string[];
  rows: ReactNode[][];
  // End-aligned columns; the last column unless stated otherwise.
  numeric?: number[];
}) {
  const ends = numeric ?? (head.length > 1 ? [head.length - 1] : []);
  return (
    <StructuredListWrapper isCondensed aria-label={label}>
      <StructuredListHead>
        <ListRow head cells={head} numeric={ends} />
      </StructuredListHead>
      <StructuredListBody>
        {rows.map((cells, i) => (
          <ListRow key={i} cells={cells} numeric={ends} />
        ))}
      </StructuredListBody>
    </StructuredListWrapper>
  );
}

/** Result of the price-spread method: the scrubber's saving in money. */
function SpreadResult({ voyage, vessel }: { voyage: VoyageView; vessel: VesselView }) {
  const p = voyage.priceSpread;
  const counted = voyage.noonReports.filter((row) => row.excludedReason === null).length;
  return (
    <section className={cx(ui.stack, ui.fadeIn)}>
      <div className={ui.blockHead}>
        <h2 className={ui.blockTitle}>{resultTitle(voyage)}</h2>
        <NoteTag>모의 데이터</NoteTag>
        <NoSavingTag voyage={voyage} />
        {voyage.matchesReference !== null ? (
          <BoolTag value={voyage.matchesReference} yes="참조 구현 일치" no="참조 구현 불일치" />
        ) : null}
      </div>
      <dl className={ui.tiles}>
        <Tile className={ui.tile}>
          <Field label="대상 소모량" big>
            {p ? tonnes(p.eligibleFuelKg) : DASH}
          </Field>
        </Tile>
        <Tile className={ui.tile}>
          <Field label="가격차" big>
            {p ? `${krw(p.spreadKrwPerTonne)}/t` : DASH}
          </Field>
        </Tile>
        <Tile className={cx(ui.tile, ui.accentTile)}>
          <Field label="절감액" big>
            {p ? krw(p.savingKrw) : DASH}
          </Field>
        </Tile>
      </dl>
      {p ? (
        <Tile>
          <PlainList
            label="산정 내역"
            head={["항목", "적용", "값"]}
            rows={[
              [
                "가동 구간 / 제외 구간",
                `미가동 ${int(p.scrubberOffSegments)} · 시간 부족 ${int(p.shortSegments)}`,
                `${int(counted)} / ${count(voyage.noonReports.length - counted, "행")}`,
              ],
              ["대상 소모량", "", kg(p.eligibleFuelKg)],
              [
                "대체 연료비",
                `VLSFO ${krw(p.vlsfoPriceKrwPerTonne)}/t · 등가 보정 계수 ${negative(percent(p.equivalenceBps))}`,
                krw(p.substituteCostKrw),
              ],
              ["실제 연료비", `HSFO ${krw(p.hsfoPriceKrwPerTonne)}/t`, krw(p.actualCostKrw)],
              // The program's own difference: taken before rounding, it can be
              // 1 KRW under the two rounded costs above.
              ["차액", "대체 연료비 − 실제 연료비", krw(p.grossKrw)],
              [
                "계량 오차 계수",
                negative(percent(p.meteringErrorBps)),
                krw(p.savingKrw - p.grossKrw),
              ],
              ["절감액", "", krw(p.savingKrw)],
              [
                "용선자 지급액",
                `적용 비율 ${percent(vessel.chartererShareBps)}`,
                krw(p.payableKrw),
              ],
              ["가격 기준일", "", voyage.savings ? ymd(voyage.savings.priceDate) : DASH],
            ]}
          />
        </Tile>
      ) : null}
    </section>
  );
}

export function SavingsResult({ voyage, vessel }: { voyage: VoyageView; vessel: VesselView }) {
  const s = voyage.savings;
  if (isSpread(voyage)) return <SpreadResult voyage={voyage} vessel={vessel} />;
  // Intermediate step of the two deductions; the final adjusted baseline is
  // the on-chain value.
  const afterBau = s ? Math.floor((s.baselineFuelKg * (10000 - vessel.bauBps)) / 10000) : 0;
  return (
    <section className={cx(ui.stack, ui.fadeIn)}>
      <div className={ui.blockHead}>
        <h2 className={ui.blockTitle}>{resultTitle(voyage)}</h2>
        <NoteTag>모의 데이터</NoteTag>
        <NoSavingTag voyage={voyage} />
        {voyage.matchesReference !== null ? (
          <BoolTag value={voyage.matchesReference} yes="참조 구현 일치" no="참조 구현 불일치" />
        ) : null}
      </div>
      <dl className={ui.tiles}>
        <Tile className={ui.tile}>
          <Field label="기대 소모량" big>
            {s ? tonnes(s.baselineFuelKg) : DASH}
          </Field>
        </Tile>
        <Tile className={ui.tile}>
          <Field label="실제 소모량" big>
            {tonnes(s ? s.actualFuelKg : voyage.fuelConsumedKg)}
          </Field>
        </Tile>
        <Tile className={cx(ui.tile, ui.accentTile)}>
          <Field label="인정 절감량 (하한)" big>
            {s ? tonnes(s.creditableSavingKg) : DASH}
          </Field>
        </Tile>
      </dl>
      {s ? (
        <Tile>
          <PlainList
            label="산정 내역"
            head={["항목", "적용", "값"]}
            rows={[
              ["유효일 / 제외일", "", `${int(s.validDays)} / ${count(s.excludedDays, "일")}`],
              ["기대 소모량", "기준선", kg(s.baselineFuelKg)],
              ["자연 개선분", negative(percent(vessel.bauBps)), kg(afterBau - s.baselineFuelKg)],
              [
                "보수 계수",
                negative(percent(vessel.uncertaintyBps)),
                kg(s.adjustedBaselineKg - afterBau),
              ],
              ["보정 기준선", "", kg(s.adjustedBaselineKg)],
              ["실제 소모량", "", kg(s.actualFuelKg)],
              ["인정 절감량 (하한)", "", kg(s.creditableSavingKg)],
              ["CO₂ 감축량", `배출계수 ${fixed(s.emissionFactor, 3)}`, co2Kg(s.avoidedCo2Kg)],
              ["연료비 절감", `${krw(s.fuelPriceKrwPerTonne)}/t`, krw(s.fuelSavingKrw)],
              [
                "배출권 절감",
                `${krw(s.euaPriceKrwPerTonne)}/tCO₂ · ${euCoverage(voyage.euCoverageBps)}`,
                krw(s.etsSavingKrw),
              ],
              ["절감액 합계", "", krw(s.fuelSavingKrw + s.etsSavingKrw)],
              [
                "용선자 지급액",
                `적용 비율 ${percent(vessel.chartererShareBps)}`,
                krw(s.payableKrw),
              ],
              ["가격 기준일", "", ymd(s.priceDate)],
            ]}
          />
        </Tile>
      ) : null}
    </section>
  );
}

export function VoyageSummary({ voyage, vessel }: { voyage: VoyageView; vessel?: VesselView }) {
  const rows: ReactNode[][] = [];
  if (vessel) {
    rows.push(
      [
        "선박",
        <span key="v" className={ui.address}>
          {vessel.displayName}
          <NoteTag>모의</NoteTag>
        </span>,
      ],
      [
        "IMO",
        <span key="i" className={ui.mono}>
          {vessel.imo}
        </span>,
      ],
      ["설비", vessel.deviceKind],
    );
  }
  rows.push(
    [
      <Term key="dp" ko="출발항" en="port of departure" />,
      `${voyage.departurePortName} ${voyage.departurePort}`,
    ],
    [
      <Term key="ap" ko="도착항" en="port of arrival" />,
      `${voyage.arrivalPortName} ${voyage.arrivalPort}`,
    ],
    [
      <Term key="dt" ko="출발 시각" en="date and hour of departure" />,
      kstWithZone(voyage.departureTs),
    ],
    [<Term key="at" ko="도착 시각" en="date and hour of arrival" />, kstWithZone(voyage.arrivalTs)],
    [<Term key="d" ko="항해 거리" en="distance travelled" />, nauticalMiles(voyage.distanceNm)],
    [<Term key="h" ko="해상 체류 시간" en="time spent at sea" />, hours(voyage.hoursAtSea)],
    [<Term key="c" ko="화물량" en="cargo carried" />, withUnit(int(voyage.cargoTonnes), "t")],
    ["적재 상태", LOADING_LABELS[voyage.loadingCondition]],
    [
      <Term key="f" ko="연료 소모량" en="amount of fuel consumed" />,
      `${FUEL_LABELS[voyage.fuelGrade]} · ${kg(voyage.fuelConsumedKg)}`,
    ],
    ["EU ETS 적용", euCoverage(voyage.euCoverageBps)],
    ["보고 해시", <Hash key="r" value={voyage.reportHash} />],
  );
  return <PlainList label="항차 요약" head={["항목", "값"]} rows={rows} />;
}

export function noonFuelKg(rows: NoonReportRow[]): number {
  // Fixture rows carry tonnes with two decimals; sum in 10 kg units.
  return rows.reduce((sum, row) => sum + Math.round(row.fuelTonnes * 100), 0) * 10;
}

export function TotalsCheck({ voyage }: { voyage: VoyageView }) {
  const sum = noonFuelKg(voyage.noonReports);
  return (
    <Fields>
      <Field label="요약 연료">{kg(voyage.fuelConsumedKg)}</Field>
      <Field label="noon report 합">{kg(sum)}</Field>
      <Field label="대조">
        <BoolTag value={sum === voyage.fuelConsumedKg} yes="일치" no="불일치" />
      </Field>
    </Fields>
  );
}

export function NoonTable({ voyage }: { voyage: VoyageView }) {
  const rows = voyage.noonReports;
  const totalHours = rows.reduce((sum, row) => sum + Math.round(row.hours * 10), 0) / 10;
  const totalNm = rows.reduce((sum, row) => sum + Math.round(row.distanceNm * 10), 0) / 10;
  // Scrubber voyages report whether the scrubber ran in each segment.
  const scrubber = isSpread(voyage);
  return (
    <DataBlock
      title={`noon report · ${count(rows.length, "행")}`}
      tag={<NoteTag>모의</NoteTag>}
      size="sm"
      minWidth={40}
    >
      <TableHead>
        <TableRow>
          <TableHeader className={ui.numCell}>#</TableHeader>
          <TableHeader>일시 (UTC)</TableHeader>
          <TableHeader className={ui.numCell}>거리 (NM)</TableHeader>
          <TableHeader className={ui.numCell}>시간 (h)</TableHeader>
          <TableHeader className={ui.numCell}>속력 (kn)</TableHeader>
          <TableHeader className={ui.numCell}>풍력 (BF)</TableHeader>
          {scrubber ? <TableHeader>스크러버</TableHeader> : null}
          <TableHeader className={ui.numCell}>연료 (t)</TableHeader>
          <TableHeader>제외 사유</TableHeader>
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((row, i) => (
          <TableRow key={row.dateUtc}>
            <TableCell className={ui.numCell}>{i + 1}</TableCell>
            <TableCell className={ui.num}>{utcMinute(row.dateUtc)}</TableCell>
            <TableCell className={ui.numCell}>{fixed(row.distanceNm, 1)}</TableCell>
            <TableCell className={ui.numCell}>{fixed(row.hours, 1)}</TableCell>
            <TableCell className={ui.numCell}>{fixed(row.speedKn, 2)}</TableCell>
            <TableCell className={ui.numCell}>{row.beaufort}</TableCell>
            {scrubber ? (
              <TableCell>
                {row.scrubberOn === null ? (
                  DASH
                ) : row.scrubberOn ? (
                  <BoolTag value yes="가동" no="미가동" />
                ) : (
                  // Idle is a state of the segment, not a fault.
                  <PendingTag text="미가동" />
                )}
              </TableCell>
            ) : null}
            <TableCell className={ui.numCell}>{fixed(row.fuelTonnes, 2)}</TableCell>
            <TableCell className={ui.nowrap}>{row.excludedReason ?? DASH}</TableCell>
          </TableRow>
        ))}
        <TableRow>
          <TableCell />
          <TableCell>합계</TableCell>
          <TableCell className={ui.numCell}>{fixed(totalNm, 1)}</TableCell>
          <TableCell className={ui.numCell}>{fixed(totalHours, 1)}</TableCell>
          <TableCell className={ui.numCell}>{DASH}</TableCell>
          <TableCell className={ui.numCell}>{DASH}</TableCell>
          {scrubber ? <TableCell /> : null}
          <TableCell className={ui.numCell}>{fixed(noonFuelKg(rows) / 1000, 2)}</TableCell>
          <TableCell />
        </TableRow>
      </TableBody>
    </DataBlock>
  );
}

export function curveOf(vessel: VesselView, voyage: VoyageView): BaselineCurveView | undefined {
  return vessel.baseline.find((curve) => curve.loadingCondition === voyage.loadingCondition);
}

export function BaselineFacts({ vessel, voyage }: { vessel: VesselView; voyage: VoyageView }) {
  const curve = curveOf(vessel, voyage);
  return (
    <PlainList
      label="기준선 계수"
      head={["항목", "값"]}
      rows={[
        ["적재 상태", LOADING_LABELS[voyage.loadingCondition]],
        ...(curve
          ? [
              [
                "유효 속력 범위",
                `${fixed(curve.minSpeedKn, 2)}–${withUnit(fixed(curve.maxSpeedKn, 2), "kn")}`,
              ],
              ["적합 계수 a", fixed(curve.fitA, 3)],
              ["적합 계수 n", fixed(curve.fitN, 3)],
              ["적합 R²", fixed(curve.fitR2, 4)],
              ["기준 일수", count(curve.baselineDays, "일")],
            ]
          : []),
        ["풍력 상한", `보퍼트 ${vessel.maxBeaufort}`],
        ["최소 항해 시간", withUnit(int(vessel.minHours), "h")],
        ["자연 개선분", percent(vessel.bauBps)],
        ["보수 계수", percent(vessel.uncertaintyBps)],
        ["용선자 적용 비율", percent(vessel.chartererShareBps)],
        ["프로토콜 해시", <Hash key="p" value={vessel.protocolHash} />],
        ["검증기관", <Address key="v" value={vessel.verifier} />],
        ["데이터 제공자", <Address key="d" value={vessel.dataProvider} />],
        ["용선자", <Address key="c" value={vessel.charterer} />],
        ["선주", <Address key="o" value={vessel.owner} />],
      ]}
    />
  );
}

/** Coefficients of the price-spread method and the vessel's role keys. */
function SpreadFacts({ vessel }: { vessel: VesselView }) {
  const c = vessel.priceSpread;
  return (
    <PlainList
      label="산정 계수"
      head={["항목", "값"]}
      rows={[
        ["등가 보정 계수", c ? percent(c.equivalenceBps) : DASH],
        ["계량 오차 계수", c ? percent(c.meteringErrorBps) : DASH],
        // 0 marks a vessel registered before the bound existed.
        ["일 최대 소모량", c && c.dailyMaxFuelKg > 0 ? `${kg(c.dailyMaxFuelKg)}/일` : DASH],
        ["최소 항해 시간", withUnit(int(vessel.minHours), "h")],
        ["용선자 적용 비율", percent(vessel.chartererShareBps)],
        ["프로토콜 해시", <Hash key="p" value={vessel.protocolHash} />],
        ["검증기관", <Address key="v" value={vessel.verifier} />],
        ["데이터 제공자", <Address key="d" value={vessel.dataProvider} />],
        ["용선자", <Address key="c" value={vessel.charterer} />],
        ["선주", <Address key="o" value={vessel.owner} />],
      ]}
    />
  );
}

/** What the method computes with: the baseline curve, or the spread coefficients. */
export function MethodFacts({ vessel, voyage }: { vessel: VesselView; voyage: VoyageView }) {
  if (isSpread(voyage)) return <SpreadFacts vessel={vessel} />;
  return (
    <div className={ui.stack}>
      <BaselineChart vessel={vessel} voyage={voyage} />
      <BaselineFacts vessel={vessel} voyage={voyage} />
    </div>
  );
}

const H = 300;
const PAD = { left: 56, right: 24, top: 24, bottom: 44 };

/** Baseline curve of the voyage's loading condition with the daily actuals. */
export function BaselineChart({ vessel, voyage }: { vessel: VesselView; voyage: VoyageView }) {
  const curve = curveOf(vessel, voyage);
  // Drawn at the container's real width so text keeps its token size.
  const frame = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      setW(Math.max(280, Math.round(entry.contentRect.width)));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  if (!curve) return null;
  const grid = curve.fuelKgPerDay.map((kgPerDay, i) => ({
    x: curve.minSpeedKn + curve.stepKn * i,
    y: kgPerDay / 1000,
  }));
  const points = voyage.noonReports
    .filter((row) => row.hours > 0)
    .map((row) => ({
      x: row.speedKn,
      y: (row.fuelTonnes / row.hours) * 24,
      excluded: row.excluded !== null,
    }));
  const xs = [...grid, ...points].map((p) => p.x);
  const ys = [...grid, ...points].map((p) => p.y);
  const x0 = Math.floor(Math.min(...xs));
  const x1 = Math.ceil(Math.max(...xs));
  const yStep = Math.max(1, Math.ceil(Math.max(...ys) / 4 / 5) * 5);
  const y1 = yStep * Math.ceil(Math.max(...ys) / yStep);
  const px = (x: number) => PAD.left + ((x - x0) / (x1 - x0)) * (W - PAD.left - PAD.right);
  const py = (y: number) => H - PAD.bottom - (y / y1) * (H - PAD.top - PAD.bottom);
  const xEvery = W < 480 ? 2 : 1;
  const xTicks = Array.from({ length: x1 - x0 + 1 }, (_, i) => x0 + i).filter(
    (_, i) => i % xEvery === 0,
  );
  const yTicks = Array.from({ length: Math.round(y1 / yStep) + 1 }, (_, i) => i * yStep);
  const last = grid[grid.length - 1];
  const loading = LOADING_LABELS[curve.loadingCondition];
  // The lowest valid point has free space underneath for its label.
  const labelValid = points.filter((p) => !p.excluded).sort((a, b) => a.y - b.y)[0];
  const labelExcluded = points.filter((p) => p.excluded).sort((a, b) => a.x - b.x)[0];
  return (
    <div ref={frame}>
      <svg
        className={ui.chart}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`기준선 ${loading} 곡선과 일별 실제 소모량`}
      >
        {yTicks.map((tick) => (
          <g key={tick}>
            <line
              className={ui.chartGrid}
              x1={PAD.left}
              x2={W - PAD.right}
              y1={py(tick)}
              y2={py(tick)}
            />
            <text className={ui.chartText} x={PAD.left - 8} y={py(tick) + 4} textAnchor="end">
              {int(tick)}
            </text>
          </g>
        ))}
        {xTicks.map((tick) => (
          <text
            key={tick}
            className={ui.chartText}
            x={px(tick)}
            y={H - PAD.bottom + 16}
            textAnchor="middle"
          >
            {int(tick)}
          </text>
        ))}
        <line className={ui.chartAxis} x1={PAD.left} x2={W - PAD.right} y1={py(0)} y2={py(0)} />
        <line className={ui.chartAxis} x1={PAD.left} x2={PAD.left} y1={PAD.top} y2={py(0)} />
        <text className={ui.chartText} x={W - PAD.right} y={H - 8} textAnchor="end">
          속력 (kn)
        </text>
        <text className={ui.chartText} x={PAD.left} y={14} textAnchor="start">
          소모량 (t/일)
        </text>
        <polyline
          className={ui.chartLine}
          strokeWidth={2}
          points={grid.map((p) => `${px(p.x)},${py(p.y)}`).join(" ")}
        />
        {grid.map((p) => (
          <circle key={p.x} className={ui.chartGridPoint} cx={px(p.x)} cy={py(p.y)} r={2} />
        ))}
        <text className={ui.chartLabel} x={px(last.x) - 8} y={py(last.y) - 10} textAnchor="end">
          기준선 · {loading}
        </text>
        {points.map((p, i) =>
          p.excluded ? (
            <path
              key={i}
              className={ui.chartExcluded}
              strokeWidth={2}
              d={`M${px(p.x) - 4},${py(p.y) - 4}l8,8m0,-8l-8,8`}
            />
          ) : (
            <circle key={i} className={ui.chartValid} cx={px(p.x)} cy={py(p.y)} r={3.5} />
          ),
        )}
        {labelValid ? (
          <text className={ui.chartLabel} x={px(labelValid.x) + 8} y={py(labelValid.y) + 16}>
            ● 실제 · 유효일
          </text>
        ) : null}
        {labelExcluded ? (
          <text className={ui.chartLabel} x={px(labelExcluded.x) + 8} y={py(labelExcluded.y) - 8}>
            × 제외일
          </text>
        ) : null}
      </svg>
    </div>
  );
}
