"use client";

import {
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
import { Fragment, useState, type ReactNode } from "react";
import type { InvestorView, PoolView } from "@/chain/contract";
import {
  Address,
  BlockHead,
  BoolTag,
  carbonText,
  Cell,
  Field,
  Fields,
  NoteTag,
  TAB_SCROLL,
  ui,
} from "@/components/basics";
import { Screen, TableSkeleton, TileSkeleton } from "@/components/gate";
import { byInstruction, TxTable } from "@/components/TxTable";
import { ActionGroup, TxAction } from "@/components/TxAction";
import { PlainList } from "@/components/voyage";
import { investorAction, useInvestor } from "@/lib/data";
import { DASH, int, krw, shortAddress, units } from "@/lib/format";
import { useSession } from "@/lib/session";

// Value shown where the per-investor cap does not apply to the investor class.
const NO_CAP = "해당 없음";
// Units offered for a transfer until the visitor types another quantity.
const TRANSFER_UNITS = 100;

function Account({ pool, investor }: { pool: PoolView; investor: InvestorView | undefined }) {
  const { session } = useSession();
  if (session && !investor) {
    return (
      <Tile className={ui.tile}>
        <BlockHead title="내 계정" />
        <SkeletonText paragraph lineCount={10} />
      </Tile>
    );
  }
  return (
    <Tile className={ui.tile}>
      <BlockHead title="내 계정" />
      <PlainList
        label="내 계정"
        head={["항목", "값"]}
        rows={
          investor
            ? [
                ["지갑", <Address key="w" value={investor.wallet} />],
                ["투자자 구분", investor.tierName ?? DASH],
                ["적격", <BoolTag key="e" value={investor.eligible} yes="적격" no="미적격" />],
                ["tKRW 잔액", krw(investor.tkrwBalance)],
                ["보유 좌수", units(investor.units)],
                ["청약액", krw(investor.subscribedKrw)],
                ["1인 한도", investor.capApplies ? krw(pool.investorCapKrw) : NO_CAP],
                ["남은 한도", investor.capApplies ? krw(investor.remainingCapKrw) : NO_CAP],
                ["청구 가능액", krw(investor.claimableKrw)],
                ["청구 누계", krw(investor.claimedKrw)],
              ]
            : [
                ["지갑", DASH],
                ["투자자 구분", DASH],
                ["적격", <BoolTag key="e" value={false} yes="적격" no="미적격" />],
              ]
        }
      />
    </Tile>
  );
}

function Subscribe({ pool, investor }: { pool: PoolView; investor: InvestorView }) {
  // Starts at the largest quantity the cap and the unsold remainder allow.
  const room = Math.max(1, Math.floor(investor.remainingCapKrw / pool.unitPriceKrw));
  const [edited, setEdited] = useState<number | null>(null);
  const count = edited ?? room;
  const amount = count * pool.unitPriceKrw;
  const over = amount - investor.remainingCapKrw;
  return (
    <div className={ui.stack}>
      <div className={ui.inputSlot}>
        <NumberInput
          id="subscribe-units"
          label="수량 (좌)"
          min={1}
          step={1}
          value={count}
          allowEmpty={false}
          translateWithId={carbonText}
          onChange={(_event, state) => setEdited(Math.max(1, Math.trunc(Number(state.value) || 1)))}
          // Only a typed quantity is flagged; the request still goes to the
          // program, which is what rejects it.
          warn={edited !== null && over > 0}
          warnText={`한도 초과 ${krw(over)}`}
        />
      </div>
      <Fields>
        <Field label="1좌 가격">{krw(pool.unitPriceKrw)}</Field>
        <Field label="청약 금액">{krw(amount)}</Field>
        <Field label="남은 한도">
          {investor.capApplies ? krw(investor.remainingCapKrw) : NO_CAP}
        </Field>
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
        next={{ href: "/registry", label: "계좌관리기관 화면" }}
        onConfirmed={() => setEdited(null)}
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
  // The server only accepts the wallets created with this session.
  const targets: Target[] = session
    ? [
        {
          id: "counterparty",
          text: `일반투자자 B · 적격 · ${shortAddress(session.counterparty)}`,
          wallet: session.counterparty,
        },
        {
          id: "ineligible",
          text: `적격 해제 지갑 · ${shortAddress(session.ineligibleWallet)}`,
          wallet: session.ineligibleWallet,
        },
        {
          id: "unapproved",
          text: `미승인 지갑 · ${shortAddress(session.unapprovedWallet)}`,
          wallet: session.unapprovedWallet,
        },
      ]
    : [];
  const [targetId, setTargetId] = useState("counterparty");
  const [edited, setEdited] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const target = targets.find((item) => item.id === targetId) ?? targets[0];
  const count = edited ?? Math.max(1, Math.min(TRANSFER_UNITS, investor.units));
  const tooMany = count > investor.units;
  const blocked = () => {
    setChecked(true);
    return tooMany;
  };
  const to = target?.wallet ?? "";
  const body = { from: investor.wallet, to, units: count };
  return (
    <div className={ui.stack}>
      <div className={ui.fieldRow}>
        <Dropdown
          id="transfer-target"
          titleText="받는 지갑"
          label="받는 지갑"
          items={targets}
          itemToString={(item) => item?.text ?? ""}
          selectedItem={target ?? null}
          disabled={targets.length === 0}
          translateWithId={carbonText}
          onChange={({ selectedItem }) => {
            if (selectedItem) setTargetId(selectedItem.id);
          }}
        />
        <div className={ui.inputSlot}>
          <NumberInput
            id="transfer-units"
            label="수량 (좌)"
            min={1}
            step={1}
            value={count}
            allowEmpty={false}
            translateWithId={carbonText}
            onChange={(_event, state) =>
              setEdited(Math.max(1, Math.trunc(Number(state.value) || 1)))
            }
            invalid={checked && tooMany}
            invalidText={`보유 좌수 초과 · 보유 ${units(investor.units)}`}
          />
        </div>
      </div>
      <ActionGroup>
        <TxAction
          action="명의 변경 반영"
          label="명의 변경 반영"
          disabled={!investor.eligible || !target}
          blocked={blocked}
          run={(stage) => investorAction(pool.poolId, "transfer", body, stage)}
          success={() => `${units(count)} → ${shortAddress(to)}`}
          onConfirmed={() => setEdited(null)}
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
      </ActionGroup>
    </div>
  );
}

function Body({ pool, skeleton }: { pool: PoolView; skeleton: ReactNode }) {
  const { session, isReference } = useSession();
  const wallet = isReference ? null : session?.investor;
  const { investor, loading } = useInvestor(wallet);
  // The account arrives after the pool; the screen appears once, complete.
  if (loading) return skeleton;
  return (
    <>
      <Cell lg={10}>
        <Tile className={ui.tile}>
          {investor ? (
            <Tabs>
              <TabList aria-label="투자자 행동" {...TAB_SCROLL}>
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

// Keyed so the finished screen mounts fresh instead of sliding into place.
const SKELETON = (
  <Fragment key="skeleton">
    <Cell lg={10}>
      <TileSkeleton lines={9} />
    </Cell>
    <Cell lg={6}>
      <TileSkeleton lines={9} />
    </Cell>
    <Cell>
      <TableSkeleton columns={9} />
    </Cell>
  </Fragment>
);

export default function InvestPage() {
  return (
    <Screen
      title="투자자"
      tags={<NoteTag>브라우저 보관 키</NoteTag>}
      next={(pool) =>
        !pool || pool.status === "Subscribing" || pool.totals.settledVoyages > 0
          ? { href: "/registry", label: "계좌관리기관 화면" }
          : { href: "/report", label: "데이터 제공자 화면" }
      }
      skeleton={SKELETON}
    >
      {(pool) => <Body pool={pool} skeleton={SKELETON} />}
    </Screen>
  );
}
