"use client";

import { TableBody, TableCell, TableHead, TableHeader, TableRow, Tile } from "@carbon/react";
import mrv from "@/chain/fixtures/mrv-public.json" with { type: "json" };
import type { PoolView, VesselView } from "@/chain/contract";
import { count, DASH, fixed, int, tonnesCell, withUnit } from "@/lib/format";
import { BlockHead, DataBlock, Field, Fields, ui } from "./basics";

const SOURCE = `EMSA THETIS-MRV ${mrv.source.reporting_period} 공개본 v${mrv.source.version}`;

/** Overview block: published EU MRV figures for Korean Register verified ships. */
export function MrvSummary() {
  const kr = mrv.korean_register_verified;
  return (
    <Tile className={ui.tile}>
      <BlockHead title="EU MRV 공개값 · 한국선급 검증 선박" />
      <Fields>
        <Field label="출처">{SOURCE}</Field>
        <Field label="검증 선박" big>
          {count(kr.ships, "척")}
        </Field>
        <Field label="연료" big>
          {withUnit(int(kr.total_fuel_t), "t")}
        </Field>
        <Field label="CO₂" big>
          {withUnit(int(kr.total_co2_t), "tCO₂")}
        </Field>
        <Field label="EU ETS 대상 CO₂" big>
          {withUnit(int(kr.ets_co2_t), "tCO₂")}
        </Field>
      </Fields>
    </Tile>
  );
}

/** Overview block: the five sample bulk carriers from the same publication. */
export function MrvSamples() {
  return (
    <DataBlock title="EU MRV 공개값 · 표본 선박 · 벌크선" minWidth={56}>
      <TableHead>
        <TableRow>
          <TableHeader>선박</TableHeader>
          <TableHeader>IMO</TableHeader>
          <TableHeader className={ui.numCell}>연료 (t)</TableHeader>
          <TableHeader className={ui.numCell}>CO₂ (tCO₂)</TableHeader>
          <TableHeader className={ui.numCell}>EU ETS 대상 CO₂ (tCO₂)</TableHeader>
          <TableHeader className={ui.numCell}>해상 체류 시간 (h)</TableHeader>
          <TableHeader className={ui.numCell}>거리당 연료 (kg/NM)</TableHeader>
        </TableRow>
      </TableHead>
      <TableBody>
        {mrv.sample_ships.ships.map((ship) => (
          <TableRow key={ship.imo}>
            <TableCell className={ui.nowrap}>{ship.name}</TableCell>
            <TableCell className={ui.mono}>{ship.imo}</TableCell>
            <TableCell className={ui.numCell}>{fixed(ship.fuel_t, 1)}</TableCell>
            <TableCell className={ui.numCell}>{fixed(ship.co2_t, 1)}</TableCell>
            <TableCell className={ui.numCell}>{fixed(ship.ets_co2_t, 1)}</TableCell>
            <TableCell className={ui.numCell}>{fixed(ship.time_at_sea_h, 1)}</TableCell>
            <TableCell className={ui.numCell}>
              {fixed(ship.fuel_per_distance_kg_per_nm, 1)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </DataBlock>
  );
}

/** Voyage detail block: this mock vessel next to the published bulk carrier range. */
export function PublicCompare({ pool, vessel }: { pool: PoolView; vessel: VesselView }) {
  const voyages = pool.voyages.filter((voyage) => voyage.imo === vessel.imo);
  const fuelKg = voyages.reduce((sum, v) => sum + v.fuelConsumedKg, 0);
  const distanceNm = voyages.reduce((sum, v) => sum + v.distanceNm, 0);
  const hoursAtSea = voyages.reduce((sum, v) => sum + v.hoursAtSea, 0);
  const factor = voyages.find((v) => v.savings)?.savings?.emissionFactor ?? null;
  const bulk = mrv.bulk_carriers;
  const rows: [string, string, { q1: number; median: number; q3: number }, number][] = [
    ["연료 (t)", tonnesCell(fuelKg), bulk.fuel_t, 1],
    ["CO₂ (tCO₂)", factor === null ? DASH : tonnesCell(fuelKg * factor), bulk.co2_t, 1],
    ["해상 체류 시간 (h)", fixed(hoursAtSea, 1), bulk.time_at_sea_h, 1],
    [
      "거리당 연료 (kg/NM)",
      distanceNm > 0 ? fixed(fuelKg / distanceNm, 1) : DASH,
      bulk.fuel_per_distance_kg_per_nm,
      1,
    ],
    [
      "평균 속력 (kn)",
      hoursAtSea > 0 ? fixed(distanceNm / hoursAtSea, 2) : DASH,
      bulk.avg_speed_kn_derived,
      2,
    ],
  ];
  return (
    <div className={ui.stack}>
      <Fields>
        <Field label="출처">{SOURCE}</Field>
      </Fields>
      <DataBlock title="공개값 대조" minWidth={40}>
        <TableHead>
          <TableRow>
            <TableHeader>항목</TableHeader>
            <TableHeader className={ui.numCell}>
              모의 · {count(voyages.length, "건")} 합
            </TableHeader>
            <TableHeader className={ui.numCell}>EU MRV 공개값 1사분위</TableHeader>
            <TableHeader className={ui.numCell}>EU MRV 공개값 중앙값</TableHeader>
            <TableHeader className={ui.numCell}>EU MRV 공개값 3사분위</TableHeader>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map(([label, mock, range, digits]) => (
            <TableRow key={label}>
              <TableCell className={ui.nowrap}>{label}</TableCell>
              <TableCell className={ui.numCell}>{mock}</TableCell>
              <TableCell className={ui.numCell}>{fixed(range.q1, digits)}</TableCell>
              <TableCell className={ui.numCell}>{fixed(range.median, digits)}</TableCell>
              <TableCell className={ui.numCell}>{fixed(range.q3, digits)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </DataBlock>
    </div>
  );
}
