"use client";

import {
  Button,
  Content,
  Header,
  HeaderContainer,
  HeaderGlobalBar,
  HeaderMenuButton,
  HeaderMenuItem,
  HeaderName,
  HeaderNavigation,
  InlineLoading,
  Modal,
  ProgressIndicator,
  ProgressStep,
  SideNav,
  SideNavItems,
  SideNavLink,
  SkipToContent,
  Tag,
  Theme,
} from "@carbon/react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { TxResult } from "@/chain/contract";
import { count, shortAddress } from "@/lib/format";
import { NAV_ITEMS } from "@/lib/labels";
import { useSession } from "@/lib/session";
import styles from "./ui.module.scss";

function isCurrent(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" || pathname.startsWith("/voyages") : pathname === href;
}

const SETUP_STEPS = [
  { label: "풀 생성", instructions: ["create_pool", "createPool"] },
  { label: "선박 등록", instructions: ["register_vessel", "registerVessel"] },
  { label: "적격 승인", instructions: ["approve_investor", "approveInvestor"] },
];

function SetupDialog() {
  const { creating, createError, setupTransactions, dismissSetup } = useSession();
  const open = creating || createError !== null || setupTransactions !== null;
  const done = setupTransactions !== null;
  const confirmed = (step: (typeof SETUP_STEPS)[number]): TxResult[] =>
    (setupTransactions ?? []).filter((tx) => tx.ok && step.instructions.includes(tx.instruction));

  return (
    <Modal
      open={open}
      passiveModal
      size="sm"
      modalHeading="새 데모 시작"
      closeButtonLabel="닫기"
      preventCloseOnClickOutside={creating}
      onRequestClose={() => {
        if (!creating) dismissSetup();
      }}
    >
      <ProgressIndicator vertical className={styles.setupSteps}>
        {SETUP_STEPS.map((step) => (
          <ProgressStep
            key={step.label}
            label={step.label}
            complete={done && confirmed(step).length > 0}
            current={creating}
            invalid={createError !== null}
            secondaryLabel={done ? `확정 ${count(confirmed(step).length, "건")}` : undefined}
          />
        ))}
      </ProgressIndicator>
      {creating ? <InlineLoading status="active" description="확정 대기" /> : null}
      {done ? <InlineLoading status="finished" description="확정" /> : null}
      {createError ? <InlineLoading status="error" description={createError} /> : null}
    </Modal>
  );
}

function PoolBar() {
  const { status, session, view, setView, isReference, poolId, creating, startSession, busy } =
    useSession();
  return (
    <div className={styles.poolBar}>
      <Tag type={isReference ? "gray" : "blue"} size="md">
        {isReference ? "기준 풀" : "내 풀"}
      </Tag>
      {poolId ? (
        <Tag type="outline" size="md">
          풀 {shortAddress(poolId)}
        </Tag>
      ) : null}
      {session && status?.referencePoolId ? (
        <Button
          kind="ghost"
          size="sm"
          onClick={() => setView(view === "mine" ? "reference" : "mine")}
        >
          {view === "mine" ? "기준 풀 보기" : "내 풀 보기"}
        </Button>
      ) : null}
      <span className={styles.poolBarSpacer} />
      <Button
        kind="tertiary"
        size="sm"
        disabled={!status || !status.sessionsOpen || creating || busy}
        onClick={() => void startSession()}
      >
        새 데모 시작
      </Button>
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { status } = useSession();

  return (
    <>
      <Theme theme="g100">
        <HeaderContainer
          render={({ isSideNavExpanded, onClickSideNavExpand }) => (
            <Header aria-label="ALPHA">
              <SkipToContent>본문으로 이동</SkipToContent>
              <HeaderMenuButton
                aria-label={isSideNavExpanded ? "메뉴 닫기" : "메뉴 열기"}
                onClick={onClickSideNavExpand}
                isActive={isSideNavExpanded}
                aria-expanded={isSideNavExpanded}
              />
              <HeaderName as={NextLink} href="/" prefix="">
                ALPHA
              </HeaderName>
              <HeaderNavigation aria-label="화면">
                {NAV_ITEMS.map((item) => (
                  <HeaderMenuItem
                    key={item.href}
                    as={NextLink}
                    href={item.href}
                    isActive={isCurrent(pathname, item.href)}
                    aria-current={isCurrent(pathname, item.href) ? "page" : undefined}
                  >
                    {item.label}
                  </HeaderMenuItem>
                ))}
              </HeaderNavigation>
              <HeaderGlobalBar>
                <div className={styles.headerTags}>
                  {status ? (
                    <Tag type="outline" size="md">
                      {status.cluster}
                    </Tag>
                  ) : null}
                  <Tag type="outline" size="md">
                    시험용 tKRW
                  </Tag>
                </div>
              </HeaderGlobalBar>
              <SideNav
                aria-label="화면"
                expanded={isSideNavExpanded}
                isPersistent={false}
                onSideNavBlur={onClickSideNavExpand}
              >
                <SideNavItems>
                  {NAV_ITEMS.map((item) => (
                    <SideNavLink
                      key={item.href}
                      as={NextLink}
                      href={item.href}
                      isActive={isCurrent(pathname, item.href)}
                      aria-current={isCurrent(pathname, item.href) ? "page" : undefined}
                      onClick={isSideNavExpanded ? onClickSideNavExpand : undefined}
                    >
                      {item.label}
                    </SideNavLink>
                  ))}
                </SideNavItems>
              </SideNav>
            </Header>
          )}
        />
      </Theme>
      <Content id="main-content" className={styles.content}>
        <PoolBar />
        {children}
      </Content>
      <SetupDialog />
    </>
  );
}
