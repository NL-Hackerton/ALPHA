"use client";

import {
  Breadcrumb,
  BreadcrumbItem,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Tile,
} from "@carbon/react";
import NextLink from "next/link";
import { useParams } from "next/navigation";
import type { PoolView } from "@/chain/contract";
import { Address, BlockHead, Cell, NoteTag, PendingTag, ui, VoyageTag } from "@/components/basics";
import { Screen, ScreenLink, TableSkeleton, TileSkeleton } from "@/components/gate";
import { PublicCompare } from "@/components/mrv";
import {
  BaselineChart,
  BaselineFacts,
  NoonTable,
  noSaving,
  PlainList,
  SavingsResult,
  vesselOf,
  VoyageSteps,
  VoyageSummary,
} from "@/components/voyage";
import { useInvestor } from "@/lib/data";
import { kstWithZone } from "@/lib/format";
import { useSession } from "@/lib/session";

function Body({ pool, imo, no }: { pool: PoolView; imo: number; no: number }) {
  const { session, isReference } = useSession();
  const { investor } = useInvestor(isReference ? null : session?.investor);
  const voyage = pool.voyages.find((item) => item.imo === imo && item.voyageNo === no);
  const vessel = vesselOf(pool, imo);
  if (!voyage || !vessel) {
    return (
      <Cell>
        <Tile>
          <div className={ui.row}>
            항차 없음
            <ScreenLink href="/">개요</ScreenLink>
          </div>
        </Tile>
      </Cell>
    );
  }
  return (
    <>
      <Cell>
        <Breadcrumb noTrailingSlash aria-label="경로">
          <BreadcrumbItem>
            <NextLink href="/">개요</NextLink>
          </BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>
            {vessel.displayName} · 항차 {voyage.voyageNo}
          </BreadcrumbItem>
        </Breadcrumb>
      </Cell>
      <Cell>
        <div className={ui.row}>
          <NoteTag>모의 데이터</NoteTag>
          <VoyageTag status={voyage.status} />
          {noSaving(voyage) ? <PendingTag text="인정 절감 없음" /> : null}
        </div>
      </Cell>
      <Cell>
        <Tile>
          <VoyageSteps voyage={voyage} investor={investor} />
        </Tile>
      </Cell>
      <Cell lg={10}>
        <SavingsResult voyage={voyage} vessel={vessel} />
      </Cell>
      <Cell lg={6}>
        <Tile className={ui.tile}>
          <BlockHead title="항차 요약" />
          <VoyageSummary voyage={voyage} vessel={vessel} />
        </Tile>
      </Cell>
      <Cell>
        <Tabs>
          <TabList aria-label="항차 자료">
            <Tab>운항보고</Tab>
            <Tab>기준선 곡선</Tab>
            <Tab>공개값 대조</Tab>
            <Tab>서명 기록</Tab>
          </TabList>
          <TabPanels>
            <TabPanel>
              <NoonTable voyage={voyage} />
            </TabPanel>
            <TabPanel>
              <div className={ui.stack}>
                <BaselineChart vessel={vessel} voyage={voyage} />
                <BaselineFacts vessel={vessel} voyage={voyage} />
              </div>
            </TabPanel>
            <TabPanel>
              <PublicCompare pool={pool} vessel={vessel} />
            </TabPanel>
            <TabPanel>
              <PlainList
                label="서명 기록"
                head={["단계", "서명자", "시각"]}
                rows={[
                  [
                    "제출",
                    <Address key="s" value={voyage.submittedBy} />,
                    kstWithZone(voyage.submittedAt),
                  ],
                  [
                    "검증",
                    <Address key="v" value={voyage.verifiedBy} />,
                    kstWithZone(voyage.verifiedAt),
                  ],
                  [
                    "정산",
                    <Address key="t" value={voyage.settledBy} />,
                    kstWithZone(voyage.settledAt),
                  ],
                ]}
              />
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Cell>
    </>
  );
}

export default function VoyagePage() {
  const params = useParams<{ imo: string; no: string }>();
  const imo = Number(params.imo);
  const no = Number(params.no);
  return (
    <Screen
      title={(pool) => {
        const vessel = pool ? vesselOf(pool, imo) : undefined;
        return vessel ? `${vessel.displayName} · 항차 ${no}` : `항차 ${no}`;
      }}
      skeleton={
        <>
          <Cell lg={10}>
            <TileSkeleton />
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
      {(loaded) => <Body pool={loaded} imo={imo} no={no} />}
    </Screen>
  );
}
