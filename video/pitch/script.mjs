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
    narration: "배를 고치는 돈은 선주가 냅니다. 그런데 아낀 연료비는 용선자가 가져갑니다. 그래서 연료를 줄이는 설비가 배에 잘 달리지 않습니다.",
    shots: [{ from: 0, scene: "problem" }],
  },
  {
    id: "flow",
    plan: [10, 30],
    narration:
      "ALPHA는 부산에서 실증 중인 선박 탄소저감 설비 토큰증권에 붙일 수 있는, 검증된 절감만 분배하는 장치입니다. 투자자가 설비 자금을 대고, 선주가 설비를 답니다. 항차가 끝나면 운항 데이터로 절감량을 검증합니다. 용선자는 검증된 절감액의 약정분만 입금하고, 그 돈이 투자자와 선주에게 분배됩니다. 검증되지 않으면 돈은 나가지 않습니다.",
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
    plan: [30, 50],
    narration:
      "ALPHA를 만든 {{presenter}}입니다. 유럽 공개 자료 17,528척에서 한국선급 검증 369척을 직접 집계했고, 프로그램 명령 12개와 테스트 52건을 혼자 만들었습니다. 해운과 증권 실무자는 아니어서, 공개 표준만으로 설계하고 확인하지 못한 것은 목록으로 밝혔습니다. 부산에서 이미 실증 중인 자산이라 이 문제를 골랐습니다.",
    shots: [
      { from: 0, scene: "team-work" },
      { from: 2, scene: "team-standards" },
    ],
  },
  {
    id: "scale",
    plan: [50, 95],
    narration:
      "부산에 본사를 둔 한국선급이 유럽 규제에 따라 배출량을 검증한 선박은 369척입니다. 이 선박들이 유럽 관련 항차에서 쓴 연료를 지금 가격으로 환산하면 한 해 약 1조 원, 배출권 비용은 약 2,000억 원입니다. 정기용선에서는 이 비용을 모두 용선자가 내고, 설비로 비용이 줄어도 그 돈을 선주와 나누는 틀이 없었습니다. 올해 10월 BIMCO 부속서로 계약의 틀은 생겼지만, 그 계약대로 절감을 평가하고 돈을 나누는 공용 도구가 없습니다.",
    shots: [
      { from: 0, scene: "scale-ships" },
      { from: 1, scene: "scale-cost" },
      { from: 2, scene: "scale-split" },
      { from: 3, scene: "scale-gap" },
    ],
  },
  {
    id: "pilot",
    plan: [95, 130],
    narration:
      "ALPHA는 부산의 실증과 경쟁하지 않습니다. 증권의 발행과 유통은 증권사가 허가형 원장에서 하고, ALPHA는 그 뒤에 붙는 부품입니다. 분배금이 실제 절감에서 나왔는지 항차마다 검증하고, 그 결과를 공개 원장에 남깁니다. 항차 한 건의 검증과 정산 수수료는 Solana에서 0.00002 SOL입니다. 증권사 실무자가 공개적으로 꼽은 병목은 건당 발행 비용입니다. 계약과 검증 절차가 표준이면 여러 척을 한 풀로 묶어 고정비를 나눌 수 있습니다. 투자자는 분배금이 어느 항차의 어떤 절감에서 나왔는지 직접 확인합니다. 연료를 많이 쓰는 선박만 편입하면 10년 예상 수익률은 연 9% 안팎이고, 절감이 없으면 분배도 없습니다. 예상이며 확정 수익이 아닙니다.",
    shots: [
      { from: 0, scene: "pilot-0" },
      { from: 1, scene: "pilot-1" },
      { from: 3, scene: "pilot-2" },
      { from: 4, scene: "pilot-cost" },
      { from: 6, scene: "pilot-3" },
      { from: 7, scene: "returns" },
    ],
  },
  {
    id: "path",
    plan: [130, 165],
    narration:
      "첫 석 달에는 부산 실증 과제에 검증과 분배 모듈을 제안합니다. 실증 설비 한 종의 석 달 치 운항보고가 있으면, 이 기준선이 실제로 맞는지 바로 검증하겠습니다. 다음 여섯 달에는 선사 한 곳, 설비 한 종으로 모의 원화 시범 정산을 합니다. 마지막 석 달에는 장외거래소 상품의 사후 공시와 연결합니다. 아직 협의된 곳은 없고, 제안 단계입니다. 수수료 매출은 내년 2월 제도 시행 뒤에 생깁니다.",
    shots: [
      { from: 0, scene: "path-1" },
      { from: 2, scene: "path-2" },
      { from: 3, scene: "path-3" },
      { from: 4, scene: "path-4" },
    ],
  },
  {
    id: "close",
    plan: [165, 180],
    narration:
      "제품은 Solana devnet에서 돌고, 지갑 없이 주소 하나로 직접 눌러 볼 수 있습니다. 다만 법률 검토 전이고, 항차별 운항 데이터는 모의이며, 현업 검증 전입니다. 검증된 절감만 분배합니다. ALPHA입니다.",
    // The product clip is cut from the demo recording; without it the segment is left out of a draft.
    shots: [
      { from: 0, clip: true, band: "close-limits" },
      { from: 2, scene: "close" },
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
  ["테스트 52건", "테스트 쉰두 건"],
  ["올해 10월", "올해 시월"],
  ["내년 2월", "내년 이월"],
  ["0.00002 SOL", "십만 분의 이 솔"],
  ["10년 예상", "열 해 예상"],
  ["연 9%", "연 구 퍼센트"],
  ["EU MRV", "이유 엠알브이"],
  ["noon report", "눈 리포트"],
  ["Schedule II", "스케줄 투"],
  ["Gold Standard", "골드 스탠더드"],
  ["Token-2022", "토큰 이천이십이"],
  ["BIMCO", "빔코"],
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
