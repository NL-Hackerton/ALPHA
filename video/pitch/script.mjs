// Pitch narration: the single source for speech synthesis, subtitles and
// scene timing. docs/scripts/pitch.md carries the same text for people.
//
// narration: what is said and what the subtitle shows.
// shots: which scene image is on screen from which sentence (0-based) on.
// A sentence that contains {{presenter}} is dropped when no name is set.

export const GAP_SECONDS = 0.5;

export const segments = [
  {
    id: "problem",
    plan: [0, 10],
    narration: "배를 고치는 돈은 선주가 냅니다. 그런데 아낀 연료비는 용선자가 가져갑니다. 그래서 선박 설비 투자가 막힙니다.",
    shots: [{ from: 0, scene: "problem" }],
  },
  {
    id: "flow",
    plan: [10, 32],
    narration:
      "Tidemark는 부산에서 실증 중인 선박 설비 토큰증권에 붙일 수 있는, 검증된 절감만 분배하는 장치입니다. 투자자가 설비 자금을 대고, 선주가 설비를 답니다. 항차가 끝나면 운항 기록으로 절감액을 검증합니다. 용선자는 검증된 절감액의 약정분만 입금하고, 그 돈이 투자자와 선주에게 분배됩니다. 검증되지 않으면 돈은 나가지 않습니다.",
    shots: [
      { from: 0, scene: "flow-0" },
      { from: 1, scene: "flow-1" },
      { from: 2, scene: "flow-2" },
      { from: 3, scene: "flow-4" },
      { from: 4, scene: "flow-5" },
    ],
  },
  {
    id: "team",
    plan: [32, 46],
    narration:
      "저희 팀 ALPHA는 네 명입니다. 프로그램 명령 12개와 테스트 68건을 만들어 devnet에 올렸습니다. 저희는 해운과 증권 실무자가 아니어서, 공개 표준으로 설계하고 공개된 실선 자료로 직접 검증했습니다.",
    shots: [
      { from: 0, scene: "team-work" },
      { from: 2, scene: "team-standards" },
    ],
  },
  {
    id: "scale",
    plan: [46, 66],
    narration:
      "한국선급이 유럽 규제에 따라 배출량을 검증한 선박은 369척입니다. 이 선박들의 유럽 관련 항차 연료비는 지금 가격으로 한 해 약 1조 원, 배출권 비용은 약 2,000억 원입니다. 이 가운데 연료 소모 기준으로 절감 설비 후보가 될 수 있는 선박은 83척에서 120척입니다. 스크러버를 단 선박은 세계에 6,912척입니다.",
    shots: [
      { from: 0, scene: "scale-ships" },
      { from: 1, scene: "scale-cost" },
      { from: 2, scene: "scale-candidates" },
      { from: 3, scene: "scale-scrubber" },
    ],
  },
  {
    id: "pilot",
    plan: [66, 106],
    narration:
      "부산의 실증이 검토한 자산은 스크러버 리스입니다. 스크러버는 연료를 줄이지 않고, 값싼 고유황유를 쓰게 해 줍니다. 그래서 가격차 방식을 따로 구현했습니다. 스크러버가 켜진 구간의 소모량에 유종 가격차를 적용하고, 꺼진 구간은 빠집니다. 고장 난 항차는 지급액이 0원입니다. Tidemark는 실증과 경쟁하지 않습니다. 증권은 증권사가, 검증과 분배는 Tidemark가 맡습니다. 투자자는 분배금이 어느 항차에서 나왔는지 직접 확인합니다. 증권사 실무자가 공개적으로 꼽은 병목은 건당 발행 비용입니다. 산정 규칙과 검증 절차가 표준이면 여러 척을 한 풀로 묶어 고정비를 나눌 수 있습니다.",
    shots: [
      { from: 0, scene: "scrubber-asset" },
      { from: 2, scene: "scrubber-method" },
      { from: 5, scene: "pilot-0" },
      { from: 6, scene: "pilot-1" },
      { from: 7, scene: "pilot-2" },
      { from: 8, scene: "issuance" },
    ],
  },
  {
    id: "proof",
    plan: [106, 134],
    narration:
      "공개된 실선 자료에 연료 절감 기준선을 적용해 보니, 회귀만으로는 잡음을 덮지 못했습니다. 그래서 절감 설비는 켜고 끄는 시험을 붙인 다음 단계로 두고, 스크러버부터 적용합니다. 스크러버 풀의 계산값은 가격차가 지금 수준이면 10년 연 10% 안팎이고, 가격차가 좁아지면 손실입니다. 예상이며 확정 수익이 아닙니다.",
    shots: [
      { from: 0, scene: "realdata" },
      { from: 1, scene: "stages" },
      { from: 2, scene: "returns" },
    ],
  },
  {
    id: "path",
    plan: [134, 158],
    narration:
      "첫 석 달에는 실증에 가격차 모듈을 제안합니다. 실증 설비의 석 달 치 유종별 소모 기록과 가동 기록이 있으면 바로 검증하겠습니다. 다음 여섯 달에는 한 척으로 모의 원화 시범 정산을 하고, 이후 장외거래소 상품의 사후 공시와 연결합니다. 아직 협의된 곳은 없습니다. 수수료 매출은 내년 2월 제도 시행 뒤에 생깁니다.",
    shots: [
      { from: 0, scene: "path-1" },
      { from: 2, scene: "path-3" },
      { from: 3, scene: "path-4" },
    ],
  },
  {
    id: "close",
    plan: [158, 178],
    narration:
      "항차 한 건의 검증과 정산 수수료는 Solana에서 0.00002 SOL입니다. 제품은 Solana devnet에서 돌고, 지갑 없이 주소 하나로 직접 눌러 볼 수 있습니다. 다만 법률 검토 전이고, 항차별 운항 데이터는 모의이며, 현업 검증 전입니다. 검증된 절감만 분배합니다. Tidemark입니다.",
    // The product clip is cut from the demo recording; without it the segment is left out of a draft.
    shots: [
      { from: 0, scene: "fee" },
      { from: 1, clip: true, band: "close-limits" },
      { from: 3, scene: "close" },
    ],
  },
];

// Reading notation for speech synthesis, longest patterns first. After
// these replacements no digit or Latin letter may remain.
export const READINGS = [
  ["17,528척", "만 칠천오백이십팔 척"],
  ["369척", "삼백육십구 척"],
  ["약 2,000억 원", "약 이천억 원"],
  ["약 1조 원", "약 일조 원"],
  ["명령 12개", "명령 열두 개"],
  ["테스트 68건", "테스트 예순여덟 건"],
  ["6,912척", "육천구백십이 척"],
  ["83척", "여든세 척"],
  ["120척", "백이십 척"],
  ["0원", "영 원"],
  ["올해 10월", "올해 시월"],
  ["내년 2월", "내년 이월"],
  ["0.00002 SOL", "십만 분의 이 솔"],
  ["10년 연 10%", "열 해 연 십 퍼센트"],
  ["EU MRV", "이유 엠알브이"],
  ["noon report", "눈 리포트"],
  ["Schedule II", "스케줄 투"],
  ["Gold Standard", "골드 스탠더드"],
  ["Token-2022", "토큰 이천이십이"],
  ["BIMCO", "빔코"],
  ["Tidemark", "타이드마크"],
  ["ALPHA", "알파"],
  ["Solana", "솔라나"],
  ["devnet", "데브넷"],
  ["STO", "에스티오"],
  ["EU", "이유"],
];

const SENTENCE_END = /(?<=[.?!])\s+/;

export function sentencesOf(text) {
  return text.split(SENTENCE_END).map((s) => s.trim()).filter(Boolean);
}

/** Narration sentences of a segment with the presenter's name applied. */
export function displaySentences(segment, presenter) {
  return sentencesOf(segment.narration)
    .map((sentence, index) => ({ sentence, index }))
    .filter(({ sentence }) => presenter || !sentence.includes("{{presenter}}"))
    .map(({ sentence, index }) => ({ index, text: sentence.replaceAll("{{presenter}}", presenter) }));
}

/** Speech text of one sentence in reading notation. */
export function spoken(text) {
  let out = text;
  for (const [from, to] of READINGS) out = out.replaceAll(from, to);
  const left = out.match(/[0-9A-Za-z]+/g);
  if (left) throw new Error(`no reading for "${left.join(", ")}" in: ${text}`);
  return out;
}
