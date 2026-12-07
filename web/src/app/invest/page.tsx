"use client";

import {
  Button,
  Dropdown,
  NumberInput,
  SkeletonText,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Tile,
} from "@carbon/react";
import { useState } from "react";
import type { InvestorView, PoolView } from "@/chain/contract";
import { Address, BlockHead, BoolTag, Cell, Field, Fields, NoteTag, ui } from "@/components/basics";
import { Screen, TableSkeleton, TileSkeleton } from "@/components/gate";
import { byInstruction, TxTable } from "@/components/TxTable";
import { TxAction } from "@/components/TxAction";
import { PlainList } from "@/components/voyage";
import { investorAction, useInvestor } from "@/lib/data";
import { DASH, int, krw, shortAddress, units } from "@/lib/format";
import { useSession } from "@/lib/session";

function Account({ pool, investor }: { pool: PoolView; investor: InvestorView | undefined }) {
  const { session, status, creating, startSession, busy } = useSession();
  if (session && !investor) {
    return (
      <Tile className={ui.tile}>
        <BlockHead title="내 계정" />
        <SkeletonText paragraph lineCount={9} />
      </Tile>
    );
  }
  return (
    <Tile className={ui.tile}>
      <BlockHead title="내 계정" />
      <div className={ui.stack}>
        <PlainList
          label="내 계정"
          head={["항목", "값"]}
          rows={
            investor
              ? [
                  ["지갑", <Address key="w" value={investor.wallet} />],
                  ["적격", <BoolTag key="e" value={investor.eligible} yes="적격" no="미적격" />],
                  ["tKRW 잔액", krw(investor.tkrwBalance)],
                  ["보유 좌수", units(investor.units)],
                  ["청약액", krw(investor.subscribedKrw)],
                  ["1인 한도", krw(pool.investorCapKrw)],
                  ["남은 한도", krw(investor.remainingCapKrw)],
                  ["청구 가능액", krw(investor.claimableKrw)],
                  ["청구 누계", krw(investor.claimedKrw)],
                ]
              : [
                  ["지갑", DASH],
                  ["적격", <BoolTag key="e" value={false} yes="적격" no="미적격" />],
                ]
          }
        />
        {session ? null : (
          <div>
            <Button
              kind="primary"
              size="md"
              disabled={!status?.sessionsOpen || creating || busy}
              onClick={() => void startSession()}
            >
              투자자 계정 만들기
            </Button>
          </div>
        )}
      </div>
    </Tile>
  );
}

function Subscribe({ pool, investor }: { pool: PoolView; investor: InvestorView }) {
  const [count, setCount] = useState(1);
  const amount = count * pool.unitPriceKrw;
  const over = amount - investor.remainingCapKrw;
  return (
    <div className={ui.stack}>
      <NumberInput
        id="subscribe-units"
        label="수량 (좌)"
        min={1}
        step={1}
        value={count}
        allowEmpty={false}
        onChange={(_event, state) => setCount(Math.max(1, Math.trunc(Number(state.value) || 1)))}
        warn={over > 0}
        warnText={`한도 초과 ${krw(over)}`}
      />
      <Fields>
        <Field label="1좌 가격">{krw(pool.unitPriceKrw)}</Field>
        <Field label="청약 금액">{krw(amount)}</Field>
        <Field label="남은 한도">{krw(investor.remainingCapKrw)}</Field>
        <Field label="풀 잔여">{units(pool.targetUnits - pool.soldUnits)}</Field>
      </Fields>
      <TxAction
        action="청약 반영"
        label="청약 반영"
        disabled={!investor.eligible}
        run={(stage) =>
          investorAction(
            pool.poolId,
            "subscribe",
            { investor: investor.wallet, units: count },
            stage,
          )
        }
        success={() => `${units(count)} · ${krw(amount)}`}
      />
    </div>
  );
}

function Claim({ pool, investor }: { pool: PoolView; investor: InvestorView }) {
  return (
    <div className={ui.stack}>
      <Fields>
        <Field label="청구 가능액" big>
          {krw(investor.claimableKrw)}
        </Field>
        <Field label="보유 좌수">{units(investor.units)}</Field>
        <Field label="청구 누계">{krw(investor.claimedKrw)}</Field>
      </Fields>
      <TxAction
        action="청구"
        label="청구"
        disabled={investor.claimableKrw === 0}
        run={(stage) => investorAction(pool.poolId, "claim", { investor: investor.wallet }, stage)}
        success={() => krw(investor.claimableKrw)}
      />
    </div>
  );
}

interface Target {
  id: string;
  text: string;
  wallet: string;
}

function Transfer({ pool, investor }: { pool: PoolView; investor: InvestorView }) {
  const { session } = useSession();
  // The server only accepts the two wallets created with this session.
  const targets: Target[] = session
    ? [
        {
          id: "counterparty",
          text: `상대 투자자 · 적격 · ${shortAddress(session.counterparty)}`,
          wallet: session.counterparty,
        },
        {
          id: "ineligible",
          text: `미적격 지갑 · ${shortAddress(session.ineligibleWallet)}`,
          wallet: session.ineligibleWallet,
        },
      ]
    : [];
  const [targetId, setTargetId] = useState("counterparty");
  const [count, setCount] = useState(1);
  const [checked, setChecked] = useState(false);
  const target = targets.find((item) => item.id === targetId) ?? targets[0];
  const tooMany = count > investor.units;
  const blocked = () => {
    setChecked(true);
    return tooMany;
  };
  const to = target?.wallet ?? "";
  const body = { from: investor.wallet, to, units: count };
  return (
    <div className={ui.stack}>
      <Dropdown
        id="transfer-target"
        titleText="받는 지갑"
        label="받는 지갑"
        items={targets}
        itemToString={(item) => item?.text ?? ""}
        selectedItem={target ?? null}
        disabled={targets.length === 0}
        onChange={({ selectedItem }) => {
          if (selectedItem) setTargetId(selectedItem.id);
        }}
      />
      <NumberInput
        id="transfer-units"
        label="수량 (좌)"
        min={1}
        step={1}
        value={count}
        allowEmpty={false}
        onChange={(_event, state) => setCount(Math.max(1, Math.trunc(Number(state.value) || 1)))}
        invalid={checked && tooMany}
        invalidText={`보유 좌수 초과 · 보유 ${units(investor.units)}`}
      />
      <Fields>
        <Field label="보유 좌수">{units(investor.units)}</Field>
      </Fields>
      <TxAction
        action="명의 변경 반영"
        label="명의 변경 반영"
        disabled={!investor.eligible || !target}
        blocked={blocked}
        run={(stage) => investorAction(pool.poolId, "transfer", body, stage)}
        success={() => `${units(count)} → ${shortAddress(to)}`}
      />
      <TxAction
        action="지갑 직접 전송"
        label="지갑 직접 전송"
        kind="tertiary"
        disabled={!investor.eligible || !target}
        blocked={blocked}
        run={(stage) => investorAction(pool.poolId, "direct-transfer", body, stage)}
        success={() => `${units(count)} → ${shortAddress(to)}`}
      />
    </div>
  );
}

function Body({ pool }: { pool: PoolView }) {
  const { session, isReference } = useSession();
  const wallet = isReference ? null : session?.investor;
  const { investor } = useInvestor(wallet);
  return (
    <>
      <Cell lg={10}>
        <Tile className={ui.tile}>
          {investor ? (
            <Tabs>
              <TabList aria-label="투자자 행동">
                <Tab>청약 반영</Tab>
                <Tab>청구</Tab>
                <Tab>명의 변경 반영</Tab>
              </TabList>
              <TabPanels>
                <TabPanel>
                  <Subscribe pool={pool} investor={investor} />
                </TabPanel>
                <TabPanel>
                  <Claim pool={pool} investor={investor} />
                </TabPanel>
                <TabPanel>
                  <Transfer pool={pool} investor={investor} />
                </TabPanel>
              </TabPanels>
            </Tabs>
          ) : wallet ? (
            <SkeletonText paragraph lineCount={9} />
          ) : (
            <Fields>
              <Field label="1좌 가격">{krw(pool.unitPriceKrw)}</Field>
              <Field label="1인 한도">{krw(pool.investorCapKrw)}</Field>
              <Field label="풀 잔여">{units(pool.targetUnits - pool.soldUnits)}</Field>
              <Field label="청약">
                {int(pool.soldUnits)} / {units(pool.targetUnits)}
              </Field>
            </Fields>
          )}
        </Tile>
      </Cell>
      <Cell lg={6}>
        <Account pool={pool} investor={wallet ? investor : undefined} />
      </Cell>
      <Cell>
        <TxTable
          title="투자자 트랜잭션"
          filter={byInstruction(
            "subscribe",
            "claim",
            "transfer_units",
            "transfer",
            "transfer_checked",
          )}
        />
      </Cell>
    </>
  );
}

export default function InvestPage() {
  return (
    <Screen
      title="투자자"
      tags={<NoteTag>브라우저 보관 키</NoteTag>}
      next={(pool) =>
        pool.status === "Subscribing" || pool.totals.settledVoyages > 0
          ? { href: "/registry", label: "계좌관리기관으로" }
          : { href: "/report", label: "데이터 제공자로" }
      }
      skeleton={
        <>
          <Cell lg={10}>
            <TileSkeleton />
          </Cell>
          <Cell lg={6}>
            <TileSkeleton />
          </Cell>
          <Cell>
            <TableSkeleton columns={9} />
          </Cell>
        </>
      }
    >
      {(pool) => <Body pool={pool} />}
    </Screen>
  );
}
