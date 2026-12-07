"use client";

import { Button, ContentSwitcher, Switch } from "@carbon/react";
import { useState } from "react";
import { Address, Cell, ui } from "@/components/basics";
import { Screen, TableSkeleton } from "@/components/gate";
import { TxTable } from "@/components/TxTable";
import { useSession } from "@/lib/session";

const FILTERS = ["전체", "확정", "거절"] as const;

function Body() {
  const [index, setIndex] = useState(0);
  return (
    <>
      <Cell lg={6} md={4}>
        <ContentSwitcher
          aria-label="결과 필터"
          size="md"
          selectedIndex={index}
          onChange={({ index: next }) => setIndex(next ?? 0)}
        >
          {FILTERS.map((name) => (
            <Switch key={name} name={name} text={name} />
          ))}
        </ContentSwitcher>
      </Cell>
      <Cell>
        <TxTable
          title="트랜잭션"
          filter={index === 0 ? undefined : (record) => record.ok === (index === 1)}
          empty={index === 0 ? "트랜잭션 0건" : `${FILTERS[index]} 0건`}
          emptyAction={
            index === 0 ? undefined : (
              <Button kind="ghost" size="sm" onClick={() => setIndex(0)}>
                전체 보기
              </Button>
            )
          }
        />
      </Cell>
    </>
  );
}

export default function TxPage() {
  const { status } = useSession();
  return (
    <Screen
      title="기록"
      end={
        <span className={ui.row}>
          <span className={ui.fieldLabel}>프로그램</span>
          <Address value={status?.programId} />
        </span>
      }
      skeleton={
        <Cell>
          <TableSkeleton columns={9} rows={8} />
        </Cell>
      }
    >
      {() => <Body />}
    </Screen>
  );
}
