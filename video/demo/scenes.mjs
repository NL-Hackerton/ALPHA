// Scene definitions of the demo video: the single place to edit when screen
// wording changes. Elements are found by role and Korean label.
//
// budget: seconds the scene takes in the edited video (the recorder pads up
// to it). captions[0] shows from the scene start; await d.caption(n) switches
// once the caption before it has been up for at least four seconds.
// "{cu}" in a caption becomes the compute units of the transaction the
// caption names (read from the recording), or nothing when there is none.
// d.tx() sends a real transaction and waits for the on-screen result.
// d.holdOrExplorer() also opens the signature on explorer.solana.com on devnet.

const nav = (d, label) =>
  d.page.getByRole("banner").getByRole("navigation", { name: "화면" }).first().getByRole("link", { name: label, exact: true });
const button = (d, name) => d.page.getByRole("button", { name, exact: true });
const heading = (d, name) => d.page.getByRole("heading", { name });
// Result notice by its title ("청약 반영 확정", "정산 거절", ...).
const notice = (d, title) => d.page.getByText(title).first();
const dialogButton = (d, name) => d.page.getByRole("dialog").getByRole("button", { name, exact: true });

async function go(d, label, title = label) {
  await d.returnToApp();
  await d.click(nav(d, label), { settle: 0 });
  // Loading the screen is a wait: the edit trims it like a confirmation.
  const from = d.now();
  await d.page.getByRole("heading", { level: 1, name: title, exact: true }).waitFor({ state: "visible" });
  await d.loaded();
  // Nothing of the load stays: its frames would show the loading skeleton.
  d.waits.push({ from, to: d.now(), head: 0.1, tail: 0 });
  await d.scrollTop();
  await d.hold(0.3);
}

async function pick(d, fieldLabel, optionText) {
  await d.click(d.page.getByRole("combobox", { name: fieldLabel }), { settle: 0.5 });
  await d.click(d.page.getByRole("option", { name: optionText }), { settle: 0.5 });
}

export const intro = { seconds: 5 };
export const outro = { seconds: 5 };

const quantity = (d) => d.page.getByRole("spinbutton", { name: "수량 (좌)" });
const text = (d, value) => d.page.getByText(value, { exact: true }).first();

/**
 * Starts a session pool of one kind from the "풀 종류" menu. About ten setup
 * transactions confirm behind the dialog; the edit keeps its first seconds.
 */
async function startSession(d, kind) {
  await d.scrollTop();
  const before = d.results.length;
  await d.click(button(d, "풀 종류"), { settle: 0.5 });
  await d.click(d.page.getByRole("menuitem", { name: kind }), { settle: 0 });
  const from = d.now();
  await d.page.getByRole("dialog").getByText("확정", { exact: true }).last().waitFor({ state: "visible", timeout: 180_000 });
  d.waits.push({ from, to: d.now(), head: 2.5 });
  if (d.results.length === before) throw new Error("session setup returned no transactions");
  await d.hold(1.6);
  await d.click(dialogButton(d, "닫기"), { settle: 0 });
  // The page behind reads the new pool for a few seconds.
  const closed = d.now();
  await d.loaded();
  d.waits.push({ from: closed, to: d.now(), head: 0.1, tail: 0 });
  await d.hold(0.5);
}

const row = (d, name) => d.page.getByRole("row", { name });

// Order: the price-spread run comes right after the overview because it is the
// first application (scrubber lease); the baseline run follows with the rules
// the two methods share (caps, eligibility, transfer control).
export const scenes = [
  {
    id: "overview",
    title: "개요",
    budget: 6.5,
    captions: ["기준 풀 · 전 흐름이 체인에 확정된 조회용 풀. Solana에는 증권이 아니라 분배 명부만 둔다"],
    async run(d) {
      await d.moveTo(heading(d, "검증 절감 누계"));
      await d.hold(2);
      await d.moveTo(heading(d, "총량 대사"));
      await d.hold(2.6);
    },
  },
  {
    id: "scrubber-run",
    title: "스크러버 풀 생성과 운항보고 제출",
    budget: 17,
    captions: [
      "스크러버 리스 풀 생성 · 지갑 설치 없이 내 풀. 수수료와 계정 임대료는 릴레이어가 대납",
      "방문자가 직접 제출·검증·정산 · 풀 활성화 뒤 운항보고 제출. 스크러버 가동 기록이 항차 계정에 남는다",
    ],
    async run(d) {
      await startSession(d, /스크러버 리스 풀/);
      await go(d, "계좌관리기관");
      await d.tx(button(d, "풀 활성화"), { result: notice(d, "풀 활성화 확정") });
      await d.moveTo(notice(d, "풀 활성화 확정"));
      await d.hold(1.4);
      await d.caption(1);
      await go(d, "데이터 제공자");
      await d.tx(button(d, "운항보고 제출"), { result: notice(d, "제출 확정") });
      await d.moveTo(notice(d, "제출 확정"));
      await d.hold(1.8);
    },
  },
  {
    id: "scrubber-verify",
    title: "가격차 방식 검증과 정산",
    budget: 31,
    captions: [
      "가격차 방식 · 스크러버가 켜진 구간의 고유황유 소모량에 유종 가격차를 적용. 기준선이 필요 없다",
      "온체인 정수 산정 · verify_voyage{cu}. 대체 연료비와 실제 연료비의 차액이 절감액",
      "정산과 분배 · 용선자가 약정분을 입금하면 같은 트랜잭션에서 몫이 확정된다",
      "스크러버 고장 · 가동 구간 없음, 지급액 0원(기준 풀 조회)",
    ],
    async run(d) {
      await go(d, "검증기관");
      // The noon report table carries the scrubber on/off column.
      await d.reveal(d.page.getByRole("columnheader", { name: "스크러버", exact: true }), { top: 330, slow: true });
      await d.moveTo(d.page.getByRole("columnheader", { name: "스크러버", exact: true }));
      await d.hold(2);
      await d.scrollTop();
      await d.tx(button(d, "검증 승인"), {
        confirm: dialogButton(d, "승인"),
        result: notice(d, "검증 확정"),
      });
      await d.moveTo(notice(d, "검증 확정"));
      await d.hold(1.8);
      await d.caption(1);
      await d.reveal(heading(d, "절감액 산정"), { top: 64, slow: true });
      await d.moveTo(row(d, /^대체 연료비/));
      await d.hold(2.2);
      await d.reveal(row(d, /^용선자 지급액/), { top: 520, slow: true });
      await d.moveTo(row(d, /^절감액/));
      await d.hold(2.4);
      await d.caption(2);
      await go(d, "용선자");
      await d.tx(button(d, "지급액 입금"), {
        confirm: dialogButton(d, "입금"),
        result: notice(d, "정산 확정"),
      });
      await d.page.getByText("투자자 85%").first().waitFor({ state: "visible", timeout: 20_000 }).catch(() => {});
      await d.moveTo(text(d, "분배 결과"));
      await d.hold(2.6);
      await d.caption(3);
      // The failed voyage is read from the reference pool: running three voyages here would take too long.
      await go(d, "개요");
      await d.click(button(d, "기준 풀 보기"), { settle: 0.5 });
      await d.click(d.page.getByRole("menuitem", { name: /스크러버/ }), { settle: 0 });
      let from = d.now();
      await d.page.getByText("기준 풀", { exact: true }).first().waitFor({ state: "visible", timeout: 30_000 });
      await d.loaded();
      d.waits.push({ from, to: d.now(), head: 0.1, tail: 0 });
      const voyages = d.page.getByRole("table", { name: "항차" });
      await d.reveal(voyages, { top: 110 });
      await d.click(voyages.getByRole("link", { name: "항차 3", exact: true }), { settle: 0 });
      from = d.now();
      await d.page.getByRole("heading", { level: 1, name: /알파 라온.*항차 3/ }).waitFor({ state: "visible", timeout: 30_000 });
      await d.loaded();
      d.waits.push({ from, to: d.now(), head: 0.1, tail: 0 });
      await d.moveTo(d.page.getByText("가동 구간 없음").first());
      await d.hold(2.8);
    },
  },
  {
    id: "subscribe",
    title: "절감 설비 풀 생성과 청약 반영",
    budget: 24,
    captions: [
      "절감 설비 풀 생성 · 같은 주소에서 기준선 방식의 풀을 새로 만든다",
      "세션 구성 · 전문투자자 선청약 98.4%. 방문자는 일반투자자로 1인 한도 3,000만 원",
      "한도 초과 거절 · 3,001좌는 InvestorCapExceeded. 한도는 프로그램이 강제한다",
      "청약 반영 · subscribe. 투자자와 계좌관리기관 두 서명이 있어야 명부가 바뀐다",
    ],
    async run(d) {
      await go(d, "개요");
      await startSession(d, /절감 설비 풀/);
      await d.caption(1);
      await go(d, "투자자");
      await d.moveTo(text(d, "풀 잔여"));
      await d.hold(2.2);
      await d.caption(2);
      await d.type(quantity(d), 3001);
      await d.tx(button(d, "청약 반영"), { result: notice(d, "청약 반영 거절") });
      await d.moveTo(notice(d, "청약 반영 거절"));
      await d.hold(2.8);
      await d.caption(3);
      await d.type(quantity(d), 3000);
      await d.tx(button(d, "청약 반영"), { result: notice(d, "청약 반영 확정") });
      await d.moveTo(notice(d, "청약 반영 확정"));
      await d.hold(2.6);
    },
  },
  {
    id: "report",
    title: "풀 활성화, 운항보고 제출, 미검증 정산 거절",
    budget: 20,
    captions: [
      "풀 활성화 · 운영자가 청약을 마감하고 운용을 시작한다",
      "운항보고 제출 · 데이터 제공자 서명. noon report 25행과 EU MRV 항차 값이 항차 계정에 남는다",
      "미검증 항차 정산 거절 · 검증 승인이 정산의 전제다",
    ],
    async run(d) {
      await go(d, "계좌관리기관");
      await d.tx(button(d, "풀 활성화"), { result: notice(d, "풀 활성화 확정") });
      await d.moveTo(notice(d, "풀 활성화 확정"));
      await d.hold(1.8);
      await d.caption(1);
      await go(d, "데이터 제공자");
      await d.moveTo(text(d, "noon report 합"));
      await d.hold(1);
      await d.tx(button(d, "운항보고 제출"), { result: notice(d, "제출 확정") });
      await d.hold(2.2);
      await d.caption(2);
      await go(d, "용선자");
      await d.tx(button(d, "지급액 입금"), {
        confirm: dialogButton(d, "입금"),
        result: notice(d, "정산 거절"),
      });
      await d.moveTo(notice(d, "정산 거절"));
      await d.hold(2.6);
    },
  },
  {
    id: "verify",
    title: "기준선 방식 검증과 절감량 산정",
    budget: 33,
    captions: [
      "기준선 · 개조 전 운항 기록으로 맞춘 속력-연료 곡선과 필터, 보수 계수를 선박 계정에 고정",
      "온체인 정수 산정 · verify_voyage{cu}. 검증기관은 승인만, 숫자는 프로그램이 계산",
      "참조 구현 일치 · 같은 입력이면 누구나 같은 값을 다시 계산할 수 있다. 하한만 인정",
    ],
    async run(d) {
      await go(d, "검증기관");
      await d.click(d.page.getByRole("tab", { name: "기준선 계수" }), { settle: 0.4 });
      await d.reveal(d.page.getByRole("tab", { name: "기준선 계수" }), { top: 64 });
      await d.hold(3);
      await d.scrollTop();
      await d.caption(1);
      const verified = await d.tx(button(d, "검증 승인"), {
        confirm: dialogButton(d, "승인"),
        result: notice(d, "검증 확정"),
      });
      await d.moveTo(notice(d, "검증 확정"));
      await d.hold(2.2);
      await d.reveal(heading(d, "절감량 산정"), { top: 64, slow: true });
      await d.moveTo(text(d, "인정 절감량 (하한)"));
      await d.hold(3.6);
      await d.caption(2);
      await d.moveTo(text(d, "참조 구현 일치"));
      await d.hold(1.2);
      await d.reveal(text(d, "용선자 지급액"), { top: 520, slow: true });
      await d.moveTo(text(d, "용선자 지급액"));
      await d.holdOrExplorer(verified, 3.4);
    },
  },
  {
    id: "settle",
    title: "정산과 분배, 청구",
    budget: 16.5,
    captions: [
      "정산과 분배 · 수수료, 준비금, 투자자, 선주 몫이 정산 트랜잭션 하나에서 확정된다",
      "청구 · 방문자 몫은 보유 좌수 비례. SOL 없이 서명만 하고 수수료는 릴레이어가 낸다",
    ],
    async run(d) {
      await go(d, "용선자");
      await d.tx(button(d, "지급액 입금"), {
        confirm: dialogButton(d, "입금"),
        result: notice(d, "정산 확정"),
      });
      await d.page.getByText("투자자 85%").first().waitFor({ state: "visible", timeout: 20_000 }).catch(() => {});
      await d.moveTo(text(d, "분배 결과"));
      await d.hold(3.2);
      await d.caption(1);
      await go(d, "투자자");
      await d.click(d.page.getByRole("tab", { name: "청구" }), { settle: 0.8 });
      await d.tx(button(d, "청구"), { result: notice(d, "청구 확정") });
      await d.moveTo(notice(d, "청구 확정"));
      await d.hold(2.6);
    },
  },
  {
    id: "transfer",
    title: "명의 변경 반영과 이전 통제",
    budget: 12,
    captions: [
      "명의 변경 반영 · 법적 장부의 명의 변경을 영구 위임 권한으로 분배 명부에 옮긴다",
      "적격 해제 지갑 거절 · NotEligible. 적격이 풀린 지갑은 받을 수 없다",
    ],
    async run(d) {
      await d.click(d.page.getByRole("tab", { name: "명의 변경 반영" }), { settle: 0.8 });
      await d.tx(button(d, "명의 변경 반영"), { result: notice(d, "명의 변경 반영 확정") });
      await d.moveTo(notice(d, "명의 변경 반영 확정"));
      await d.hold(2);
      await d.caption(1);
      await pick(d, "받는 지갑", /적격 해제 지갑/);
      await d.tx(button(d, "명의 변경 반영"), { result: d.page.getByText("NotEligible").first() });
      await d.moveTo(notice(d, "명의 변경 반영 거절"));
      await d.hold(3);
    },
  },
];
