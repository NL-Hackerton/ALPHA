"use client";

import {
  Dropdown,
  NumberInput,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tile,
} from "@carbon/react";
import { useState } from "react";
import type { InvestorView, PoolView } from "@/chain/contract";
import {
  Address,
  BlockHead,
  BoolTag,
  Cell,
  DataBlock,
  Field,
  Fields,
  PendingTag,
  PoolTag,
  ui,
} from "@/components/basics";
import { Screen, ScreenLink, TableSkeleton, TileSkeleton } from "@/components/gate";
import { byInstruction, TxTable } from "@/components/TxTable";
import { TxAction } from "@/components/TxAction";
import { roleAction, useInvestor } from "@/lib/data";
import { count, int, krw, kstWithZone, shortAddress, units } from "@/lib/format";
import { useSession } from "@/lib/session";

function Reconcile({ pool }: { pool: PoolView }) {
  const [edited, setEdited] = useState<number | null>(null);
  const registry = edited ?? pool.mintSupply;
  const diff = registry - pool.mintSupply;
  const reconciled = pool.reconciledAt > 0;
  return (
    <Tile className={ui.tile}>
      <BlockHead title="총량 대사">
        {reconciled ? (
          <BoolTag value={pool.supplyMatches} yes="일치" no="불일치" />
        ) : (
          <PendingTag text="미실행" />
        )}
      </BlockHead>
      <div className={ui.stack}>
        <NumberInput
          id="registry-supply"
          label="법적 장부 수량 (좌)"
          min={0}
          step={1}
          value={registry}
          allowEmpty={false}
          onChange={(_event, state) => setEdited(Math.max(0, Math.trunc(Number(state.value) || 0)))}
        />
        <Fields>
          <Field label="분배 명부 공급량">{units(pool.mintSupply)}</Field>
          <Field label="차이">{units(diff)}</Field>
          <Field label="대사 시각">{kstWithZone(pool.reconciledAt)}</Field>
        </Fields>
        <TxAction
          action="대사"
          label="대사 실행"
          roleSigned
          run={(stage) => roleAction(pool.poolId, "reconcile", { registrySupply: registry }, stage)}
          success={() =>
            diff === 0
              ? `일치 · ${units(registry)}`
              : `불일치 · 장부 ${units(registry)} · 분배 명부 ${units(pool.mintSupply)} · 차이 ${units(diff)}`
          }
        />
      </div>
    </Tile>
  );
}

function Activation({ pool }: { pool: PoolView }) {
  return (
    <Tile className={ui.tile}>
      <BlockHead title="풀 상태">
        <PoolTag status={pool.status} />
      </BlockHead>
      <div className={ui.stack}>
        <Fields>
          <Field label="청약">
            {int(pool.soldUnits)} / {units(pool.targetUnits)}
          </Field>
          <Field label="청약 대금">{krw(pool.subscriptionVaultKrw)}</Field>
        </Fields>
        <TxAction
          action="풀 활성화"
          label="풀 활성화"
          kind="tertiary"
          roleSigned
          disabled={pool.status !== "Subscribing"}
          run={(stage) => roleAction(pool.poolId, "activate", {}, stage)}
          success={() => `${pool.name} · ${units(pool.soldUnits)}`}
          after={<ScreenLink href="/report">데이터 제공자 화면</ScreenLink>}
        />
      </div>
    </Tile>
  );
}

function InvestorRow({ investor }: { investor: InvestorView }) {
  return (
    <TableRow>
      <TableCell>
        <Address value={investor.wallet} />
      </TableCell>
      <TableCell>
        <BoolTag value={investor.eligible} yes="적격" no="미적격" />
      </TableCell>
      <TableCell className={ui.numCell}>{investor.tier}</TableCell>
      <TableCell className={ui.numCell}>{int(investor.subscribedKrw)}</TableCell>
      <TableCell className={ui.numCell}>{int(investor.units)}</TableCell>
      <TableCell className={ui.numCell}>{int(investor.claimedKrw)}</TableCell>
    </TableRow>
  );
}

function Roster({ pool }: { pool: PoolView }) {
  const { session, isReference } = useSession();
  const known = isReference || !session ? null : session;
  const a = useInvestor(known?.investor).investor;
  const b = useInvestor(known?.counterparty).investor;
  const c = useInvestor(known?.ineligibleWallet).investor;
  const investors = [a, b, c].filter((item): item is InvestorView => item !== undefined);
  const choices = known
    ? [
        { wallet: known.investor, text: `투자자 · ${shortAddress(known.investor)}` },
        { wallet: known.counterparty, text: `상대 투자자 · ${shortAddress(known.counterparty)}` },
        {
          wallet: known.ineligibleWallet,
          text: `미적격 지갑 · ${shortAddress(known.ineligibleWallet)}`,
        },
      ]
    : [];
  const [picked, setPicked] = useState<string | null>(null);
  // The server only changes eligibility of wallets created with this session.
  const choice = choices.find((item) => item.wallet === picked) ?? choices[2] ?? null;
  const change = (eligible: boolean) => (stage: (text: string) => void) =>
    roleAction(pool.poolId, "eligibility", { wallet: choice?.wallet, eligible }, stage);
  return (
    <div className={ui.stack}>
      <Tile>
        <div className={ui.stack}>
          <Dropdown
            id="registry-wallet"
            titleText="지갑"
            label="지갑"
            items={choices}
            itemToString={(item) => item?.text ?? ""}
            selectedItem={choice}
            disabled={choices.length === 0}
            onChange={({ selectedItem }) => {
              if (selectedItem) setPicked(selectedItem.wallet);
            }}
          />
          <TxAction
            action="적격 승인"
            label="적격 승인"
            kind="tertiary"
            roleSigned
            disabled={!choice}
            run={change(true)}
            success={() => shortAddress(choice?.wallet ?? "")}
          />
          <TxAction
            action="적격 해제"
            label="적격 해제"
            kind="tertiary"
            roleSigned
            disabled={!choice}
            run={change(false)}
            success={() => shortAddress(choice?.wallet ?? "")}
          />
        </div>
      </Tile>
      <DataBlock title={`투자자 명부 · ${count(investors.length, "명")}`} minWidth={40}>
        <TableHead>
          <TableRow>
            <TableHeader>지갑</TableHeader>
            <TableHeader>적격</TableHeader>
            <TableHeader className={ui.numCell}>등급</TableHeader>
            <TableHeader className={ui.numCell}>청약액 (원)</TableHeader>
            <TableHeader className={ui.numCell}>보유 (좌)</TableHeader>
            <TableHeader className={ui.numCell}>청구 누계 (원)</TableHeader>
          </TableRow>
        </TableHead>
        <TableBody>
          {investors.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6}>
                <span className={ui.row}>
                  투자자 0명
                  <ScreenLink href="/invest">투자자 화면</ScreenLink>
                </span>
              </TableCell>
            </TableRow>
          ) : null}
          {investors.map((investor) => (
            <InvestorRow key={investor.wallet} investor={investor} />
          ))}
        </TableBody>
      </DataBlock>
    </div>
  );
}

function Body({ pool }: { pool: PoolView }) {
  return (
    <>
      <Cell lg={6}>
        <div className={ui.stack}>
          <Reconcile pool={pool} />
          <Activation pool={pool} />
        </div>
      </Cell>
      <Cell lg={10}>
        <Roster pool={pool} />
      </Cell>
      <Cell>
        <TxTable
          title="대사·승인 기록"
          filter={byInstruction(
            "reconcile_supply",
            "approve_investor",
            "set_eligibility",
            "activate_pool",
          )}
        />
      </Cell>
    </>
  );
}

export default function RegistryPage() {
  return (
    <Screen
      title="계좌관리기관"
      role="accountManager"
      next={(pool) =>
        pool.totals.settledVoyages > 0
          ? { href: "/tx", label: "기록으로" }
          : { href: "/report", label: "데이터 제공자로" }
      }
      skeleton={
        <>
          <Cell lg={6}>
            <TileSkeleton />
          </Cell>
          <Cell lg={10}>
            <TableSkeleton columns={6} rows={3} />
          </Cell>
        </>
      }
    >
      {(pool) => <Body pool={pool} />}
    </Screen>
  );
}
