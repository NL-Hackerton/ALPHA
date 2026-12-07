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
import { Fragment, useState, type ReactNode } from "react";
import type { InvestorView, PoolView } from "@/chain/contract";
import {
  Address,
  BlockHead,
  BoolTag,
  carbonText,
  Cell,
  DataBlock,
  Field,
  Fields,
  NoteTag,
  PendingTag,
  PoolTag,
  ui,
} from "@/components/basics";
import { Screen, ScreenLink, TileSkeleton } from "@/components/gate";
import { byInstruction, TxTable } from "@/components/TxTable";
import { ActionGroup, TxAction } from "@/components/TxAction";
import { roleAction, useInvestor } from "@/lib/data";
import { count, DASH, int, krw, kstWithZone, shortAddress, units } from "@/lib/format";
import { useSession } from "@/lib/session";

function Reconcile({ pool }: { pool: PoolView }) {
  const [edited, setEdited] = useState<number | null>(null);
  const reconciled = pool.reconciledAt > 0;
  // Starts from the quantity of the last reconciliation, so the result tag,
  // the input and the difference describe the same comparison.
  const registry = edited ?? (reconciled ? pool.registrySupply : pool.mintSupply);
  const diff = registry - pool.mintSupply;
  return (
    <Tile>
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
          translateWithId={carbonText}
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
          run={(stage) => roleAction(pool.poolId, "reconcile", { registrySupply: registry }, stage)}
          success={() =>
            diff === 0 ? `일치 · ${units(registry)}` : `불일치 · 차이 ${units(diff)}`
          }
        />
      </div>
    </Tile>
  );
}

function Activation({ pool }: { pool: PoolView }) {
  return (
    <Tile>
      <BlockHead title="풀 상태">
        <PoolTag status={pool.status} />
        {/* The program takes pool activation from the operator, not from this screen's role. */}
        <NoteTag>운영자 키로 서명</NoteTag>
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
          disabled={pool.status !== "Subscribing"}
          run={(stage) => roleAction(pool.poolId, "activate", {}, stage)}
          success={() => `청약 ${units(pool.soldUnits)}`}
          next={{ href: "/report", label: "데이터 제공자 화면" }}
        />
      </div>
    </Tile>
  );
}

function InvestorRow({ investor }: { investor: InvestorView }) {
  return (
    <TableRow>
      <TableCell>
        <Address value={investor.wallet} copy={false} />
      </TableCell>
      <TableCell className={ui.nowrap}>{investor.tierName ?? DASH}</TableCell>
      <TableCell>
        <BoolTag value={investor.eligible} yes="적격" no="미적격" />
      </TableCell>
      <TableCell className={ui.numCell}>{int(investor.subscribedKrw)}</TableCell>
      <TableCell className={ui.numCell}>{int(investor.units)}</TableCell>
      <TableCell className={ui.numCell}>{int(investor.claimedKrw)}</TableCell>
    </TableRow>
  );
}

interface Choice {
  wallet: string;
  text: string;
}

function Roster({
  pool,
  choices,
  investors,
}: {
  pool: PoolView;
  choices: Choice[];
  investors: InvestorView[];
}) {
  const [picked, setPicked] = useState<string | null>(null);
  // The server only changes eligibility of wallets created with this session.
  const choice = choices.find((item) => item.wallet === picked) ?? choices[0] ?? null;
  const change = (eligible: boolean) => (stage: (text: string) => void) =>
    roleAction(pool.poolId, "eligibility", { wallet: choice?.wallet, eligible }, stage);
  return (
    <div className={ui.stack}>
      <Tile>
        <ActionGroup
          lead={
            <Dropdown
              id="registry-wallet"
              titleText="지갑"
              hideLabel
              label="지갑"
              items={choices}
              itemToString={(item) => item?.text ?? ""}
              selectedItem={choice}
              disabled={choices.length === 0}
              translateWithId={carbonText}
              onChange={({ selectedItem }) => {
                if (selectedItem) setPicked(selectedItem.wallet);
              }}
            />
          }
        >
          <TxAction
            action="적격 승인"
            label="적격 승인"
            kind="tertiary"
            disabled={!choice}
            run={change(true)}
            success={() => shortAddress(choice?.wallet ?? "")}
          />
          <TxAction
            action="적격 해제"
            label="적격 해제"
            kind="tertiary"
            disabled={!choice}
            run={change(false)}
            success={() => shortAddress(choice?.wallet ?? "")}
          />
        </ActionGroup>
      </Tile>
      <DataBlock title={`투자자 명부 · ${count(investors.length, "명")}`} minWidth={40}>
        <TableHead>
          <TableRow>
            <TableHeader>지갑</TableHeader>
            <TableHeader>구분</TableHeader>
            <TableHeader>적격</TableHeader>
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

function Body({ pool, skeleton }: { pool: PoolView; skeleton: ReactNode }) {
  const { session, isReference } = useSession();
  const known = isReference || !session ? null : session;
  const a = useInvestor(known?.investor);
  const b = useInvestor(known?.counterparty);
  const c = useInvestor(known?.ineligibleWallet);
  const d = useInvestor(known?.unapprovedWallet);
  const e = useInvestor(known?.institution);
  // The pool is activated once, before anything else on this screen; from
  // then on reconciliation is the action in use. The order is fixed for the
  // visit so that activating does not move the tiles.
  const [activationFirst] = useState(pool.status === "Subscribing");
  // The roster arrives after the pool; the screen appears once, complete.
  if (a.loading || b.loading || c.loading || d.loading || e.loading) return skeleton;
  // Wallets whose eligibility this screen changes come first; a wallet is on
  // the roster once it has an investor account.
  const investors = [a.investor, b.investor, c.investor, d.investor, e.investor].filter(
    (item): item is InvestorView => item !== undefined && item.exists,
  );
  const choices: Choice[] = known
    ? [
        {
          wallet: known.ineligibleWallet,
          text: `적격 해제 지갑 · ${shortAddress(known.ineligibleWallet)}`,
        },
        {
          wallet: known.unapprovedWallet,
          text: `미승인 지갑 · ${shortAddress(known.unapprovedWallet)}`,
        },
        { wallet: known.investor, text: `방문자 · ${shortAddress(known.investor)}` },
        {
          wallet: known.counterparty,
          text: `일반투자자 B · ${shortAddress(known.counterparty)}`,
        },
      ]
    : [];
  return (
    <>
      <Cell lg={6}>
        <div className={ui.stack}>
          {activationFirst ? <Activation pool={pool} /> : <Reconcile pool={pool} />}
          {activationFirst ? <Reconcile pool={pool} /> : <Activation pool={pool} />}
        </div>
      </Cell>
      <Cell lg={10}>
        <Roster pool={pool} choices={choices} investors={investors} />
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

// Keyed so the finished screen mounts fresh instead of sliding into place.
const SKELETON = (
  <Fragment key="skeleton">
    <Cell lg={6}>
      <TileSkeleton lines={14} />
    </Cell>
    <Cell lg={10}>
      <TileSkeleton lines={14} />
    </Cell>
  </Fragment>
);

export default function RegistryPage() {
  return (
    <Screen
      title="계좌관리기관"
      role="accountManager"
      next={(pool) =>
        pool && pool.totals.settledVoyages > 0
          ? { href: "/tx", label: "기록 화면" }
          : { href: "/report", label: "데이터 제공자 화면" }
      }
      skeleton={SKELETON}
    >
      {(pool) => <Body pool={pool} skeleton={SKELETON} />}
    </Screen>
  );
}
