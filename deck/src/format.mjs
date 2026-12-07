// Number formatting shared by all slides. Values come from data/figures.json.
const EOK = 1e8;
const comma = (x, d = 0) => (Math.round(x * 10 ** d + 1e-7) / 10 ** d).toLocaleString("ko-KR", { minimumFractionDigits: d, maximumFractionDigits: d });

export const int = (x) => comma(Math.round(x));
export const dec = (x, d = 1) => comma(x, d);
export const eok = (x, d = 1) => comma(x / EOK, d);
export const man = (x) => comma(Math.round(x / 1e4));
export const signedEok = (x, d = 2) => `${x < 0 ? "−" : "+"}${comma(Math.abs(x) / EOK, d)}`;
export const pct = (x, d = 1) => `${x < 0 ? "−" : ""}${comma(Math.abs(x) * 100, d)}%`;
// kg → t, one decimal, floored: the same rule as the product screen (web/src/lib/format.ts)
export const tonnes = (kg) => (Math.floor(kg / 100) / 10).toLocaleString("ko-KR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const bpsFloor = (ratio) => `${(Math.floor(ratio * 10000) / 100).toFixed(2)}%`;
// 1조 750억 (rounded to the given step in 억)
export const joEok = (x, stepEok = 10) => {
  const e = Math.round(x / EOK / stepEok) * stepEok;
  const jo = Math.floor(e / 10000);
  const rest = e - jo * 10000;
  return `${jo ? `${jo}조 ` : ""}${comma(rest)}억`;
};
export const usdMan = (usd) => comma(usd / 1e4);
export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const shortSig = (s) => `${s.slice(0, 8)}…${s.slice(-8)}`;
