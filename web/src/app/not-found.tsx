"use client";

import { Tile } from "@carbon/react";
import { Cell, Page, PageTitle } from "@/components/basics";
import { ScreenLink } from "@/components/gate";

export default function NotFound() {
  return (
    <Page>
      <Cell>
        <PageTitle title="화면 없음" />
      </Cell>
      <Cell>
        <Tile>
          <ScreenLink href="/">개요</ScreenLink>
        </Tile>
      </Cell>
    </Page>
  );
}
