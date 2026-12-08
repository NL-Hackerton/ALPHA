"use client";

import {
  Button,
  Column,
  Content,
  FeatureFlags,
  Grid,
  Header,
  HeaderContainer,
  HeaderGlobalBar,
  HeaderMenuButton,
  HeaderMenuItem,
  HeaderName,
  HeaderNavigation,
  MenuButton,
  MenuItem,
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
import { useRef, type ReactNode, type RefObject } from "react";
import type { PoolTemplateName, TxResult } from "@/chain/contract";
import { count, shortAddress } from "@/lib/format";
import { usePool } from "@/lib/data";
import { METHOD_LABELS, NAV_ITEMS, TEMPLATE_LABELS } from "@/lib/labels";
import { useSession } from "@/lib/session";
import { carbonText, Progress } from "./basics";
import { poolIsSpread } from "./voyage";
import styles from "./ui.module.scss";

function isCurrent(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" || pathname.startsWith("/voyages") : pathname === href;
}

const TEMPLATES: PoolTemplateName[] = ["baseline", "priceSpread"];

const SETUP_STEPS = [
  { label: "풀 생성", instructions: ["create_pool", "createPool"] },
  { label: "선박 등록", instructions: ["register_vessel", "registerVessel"] },
  { label: "적격 승인", instructions: ["approve_investor", "approveInvestor"] },
];

function SetupDialog({ launcher }: { launcher: RefObject<HTMLButtonElement | null> }) {
  const { creating, createError, setupTransactions, setupTemplate, dismissSetup } = useSession();
  const open = creating || createError !== null || setupTransactions !== null;
  const done = setupTransactions !== null;
  const confirmed = (step: (typeof SETUP_STEPS)[number]): TxResult[] =>
    (setupTransactions ?? []).filter((tx) => tx.ok && step.instructions.includes(tx.instruction));

  return (
    <Modal
      open={open}
      passiveModal
      size="sm"
      launcherButtonRef={launcher}
      modalHeading="새 데모 시작"
      closeButtonLabel="닫기"
      preventCloseOnClickOutside={creating}
      // Carbon keeps the handler of the render that opened the dialog, so the
      // "still creating" check lives in dismissSetup itself.
      onRequestClose={dismissSetup}
    >
      <p className={styles.setupPool}>{TEMPLATE_LABELS[setupTemplate]}</p>
      <ProgressIndicator vertical className={styles.setupSteps}>
        {SETUP_STEPS.map((step) => (
          <ProgressStep
            key={step.label}
            label={step.label}
            complete={done && confirmed(step).length > 0}
            current={creating}
            invalid={createError !== null}
            // The line is always present so the dialog keeps its height.
            secondaryLabel={done ? `확정 ${count(confirmed(step).length, "건")}` : "대기"}
            translateWithId={carbonText}
          />
        ))}
      </ProgressIndicator>
      {creating ? <Progress status="active" text="확정 대기" /> : null}
      {done ? <Progress status="finished" text="확정" /> : null}
      {createError ? <Progress status="error" text={createError} /> : null}
    </Modal>
  );
}

function PoolBar({ launcher }: { launcher: RefObject<HTMLButtonElement | null> }) {
  const {
    status,
    session,
    sessionExpired,
    setView,
    referencePools,
    referencePool,
    showReference,
    isReference,
    poolId,
    creating,
    startSession,
    busy,
  } = useSession();
  // Why the server takes no new session or no change at all right now.
  const closed = !status
    ? null
    : (status.sessionsClosedReason ??
      (status.mutationsOpen ? null : status.rpcHealthy ? "relayer_low" : "rpc_unavailable"));
  // Without a usable session nothing can be changed; starting one is then
  // the main action of every screen.
  const usable = session !== null && !sessionExpired;
  const startOff = !status || !status.sessionsOpen || creating || busy;
  const { pool } = usePool();
  // Saving method of the pool on screen: known at once for a reference pool,
  // from its vessels for a session pool.
  const method = isReference
    ? (referencePool?.method ?? null)
    : pool
      ? poolIsSpread(pool)
        ? "priceSpread"
        : "baseline"
      : null;
  return (
    <Grid>
      <Column lg={16} md={8} sm={4}>
        <div className={styles.poolBar}>
          <div className={styles.poolBarLead}>
            {/* Which pool is shown is unknown until the status answer arrives. */}
            {status ? (
              <Tag
                type={isReference ? "gray" : "blue"}
                size="md"
                // Dropped on small screens next to the expiry tag so the bar stays one row tall.
                className={sessionExpired ? styles.smHide : undefined}
              >
                {isReference ? "기준 풀" : "내 풀"}
              </Tag>
            ) : null}
            {/* Dropped on small screens so the bar stays one row tall. */}
            {poolId ? (
              <Tag type="outline" size="md" className={styles.smHide}>
                풀 {shortAddress(poolId)}
              </Tag>
            ) : null}
            {status && !usable ? (
              <Tag type={sessionExpired ? "red" : "gray"} size="md">
                {sessionExpired ? "세션 만료" : "세션 없음"}
              </Tag>
            ) : null}
            {method ? (
              <Tag type="outline" size="md" className={styles.smHide}>
                {METHOD_LABELS[method]}
              </Tag>
            ) : null}
            {referencePools.length > (isReference ? 1 : 0) ? (
              <MenuButton label="기준 풀 보기" kind="ghost" size="sm" menuAlignment="bottom-start">
                {referencePools.map((pool) => (
                  <MenuItem
                    key={pool.id}
                    label={`${pool.name} · ${METHOD_LABELS[pool.method]}`}
                    onClick={() => showReference(pool.id)}
                  />
                ))}
              </MenuButton>
            ) : null}
            {session && isReference ? (
              <Button kind="ghost" size="sm" onClick={() => setView("mine")}>
                내 풀 보기
              </Button>
            ) : null}
          </div>
          {closed ? (
            <Tag type="red" size="md">
              {closed === "rpc_unavailable" ? "RPC 응답 없음" : "릴레이어 잔액 부족"}
            </Tag>
          ) : null}
          <div className={styles.poolBarStart}>
            {/* The button after it makes a pool of the kind on screen; the menu names
                the kind. Carbon's menu button does not hydrate from server markup, so
                it mounts with the status answer, left of the button, which stays put. */}
            {status ? (
              <MenuButton
                label="풀 종류"
                kind="ghost"
                size="sm"
                menuAlignment="bottom-start"
                disabled={startOff}
              >
                {TEMPLATES.map((template) => (
                  <MenuItem
                    key={template}
                    label={TEMPLATE_LABELS[template]}
                    onClick={() => void startSession(template)}
                  />
                ))}
              </MenuButton>
            ) : null}
            <Button
              ref={launcher}
              kind={status && !usable ? "primary" : "tertiary"}
              size="sm"
              disabled={startOff}
              onClick={() => void startSession()}
            >
              새 데모 시작
            </Button>
          </div>
        </div>
      </Column>
    </Grid>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { status } = useSession();
  const launcher = useRef<HTMLButtonElement>(null);

  return (
    // Dialogs keep focus inside without Carbon's English-named sentinel nodes.
    <FeatureFlags enableFocusWrapWithoutSentinels>
      <Theme theme="g100">
        <HeaderContainer
          render={({ isSideNavExpanded, onClickSideNavExpand }) => (
            <Header aria-label="Tidemark">
              <SkipToContent>본문으로 이동</SkipToContent>
              <HeaderMenuButton
                aria-label={isSideNavExpanded ? "메뉴 닫기" : "메뉴 열기"}
                onClick={onClickSideNavExpand}
                isActive={isSideNavExpanded}
                aria-expanded={isSideNavExpanded}
              />
              <HeaderName as={NextLink} href="/" prefix="">
                Tidemark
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
        <PoolBar launcher={launcher} />
        {children}
      </Content>
      <SetupDialog launcher={launcher} />
    </FeatureFlags>
  );
}
