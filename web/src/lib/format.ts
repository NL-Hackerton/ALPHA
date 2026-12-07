// Single home of every display format used by the screens.

const NBSP = "\u00a0";
const MINUS = "\u2212";
export const DASH = "\u2014";

const intFmt = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });
const fixedFmt = new Map<number, Intl.NumberFormat>();
const dateTimeFmt = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const dateTimeSecFmt = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function sign(text: string): string {
  return text.replace(/^-/, MINUS);
}

/** Integer with thousands separators. */
export function int(n: number): string {
  return sign(intFmt.format(Math.trunc(n)));
}

/** Fixed number of decimals with thousands separators. */
export function fixed(n: number, digits: number): string {
  let fmt = fixedFmt.get(digits);
  if (!fmt) {
    fmt = new Intl.NumberFormat("ko-KR", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    fixedFmt.set(digits, fmt);
  }
  return sign(fmt.format(n));
}

export function krw(n: number): string {
  return `${int(n)}원`;
}

export function units(n: number): string {
  return `${int(n)}좌`;
}

export function count(n: number, suffix: "건" | "척" | "명" | "행" | "일"): string {
  return `${int(n)}${suffix}`;
}

export function withUnit(value: string, unit: string): string {
  return `${value}${NBSP}${unit}`;
}

// Every tonnage derived from kilograms is floored to one decimal, so a
// headline never overstates a saving: 532,543 kg is 532.5 t and 17,575 kg is
// 17.5 t. Noon report rows are the exception: they show the source figure,
// which is recorded to 0.01 t.
function flooredTonnes(kg: number): number {
  return Math.floor(kg / 100) / 10;
}

/** kg -> tonnes, one decimal, floored, no unit (table cells). */
export function tonnesCell(kg: number): string {
  return fixed(flooredTonnes(kg), 1);
}

export function tonnes(kg: number): string {
  return withUnit(tonnesCell(kg), "t");
}

export function kg(n: number): string {
  return withUnit(int(n), "kg");
}

export function co2Tonnes(kgCo2: number): string {
  return withUnit(tonnesCell(kgCo2), "tCO₂");
}

export function co2Kg(kgCo2: number): string {
  return withUnit(int(kgCo2), "kgCO₂");
}

export function knots(kn: number): string {
  return withUnit(fixed(kn, 2), "kn");
}

export function nauticalMiles(nm: number): string {
  return withUnit(fixed(nm, 1), "NM");
}

export function hours(h: number): string {
  return withUnit(fixed(h, 1), "h");
}

/** Basis points -> percent, at most two decimals, trailing zeros removed. */
export function percent(basisPoints: number): string {
  const value = Math.round(basisPoints) / 100;
  const fmt = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 2 });
  return `${sign(fmt.format(value))}%`;
}

/**
 * Share of `part` in `part + other` as a percent figure without the sign,
 * at most two decimals: shareOf(8075, 1425) is "85".
 */
export function shareOf(part: number, other: number): string {
  const whole = part + other;
  const fmt = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 2 });
  return fmt.format(whole > 0 ? (part / whole) * 100 : 0);
}

/** Ratio 0..1 -> percent with one decimal. */
export function ratio(part: number, whole: number): string {
  return `${fixed(whole > 0 ? (part / whole) * 100 : 0, 1)}%`;
}

export function negative(text: string): string {
  return `${MINUS}${text}`;
}

export function shortAddress(address: string): string {
  return address.length <= 9 ? address : `${address.slice(0, 4)}…${address.slice(-4)}`;
}

export function shortSignature(signature: string): string {
  return `${signature.slice(0, 8)}…`;
}

export const shortHash = shortAddress;

/** Unix seconds -> "YYYY-MM-DD HH:mm" in KST, or a dash when unset. */
export function kst(ts: number): string {
  return ts > 0 ? dateTimeFmt.format(new Date(ts * 1000)) : DASH;
}

export function kstWithZone(ts: number): string {
  return ts > 0 ? withUnit(kst(ts), "KST") : DASH;
}

export function kstSeconds(ts: number): string {
  return ts > 0 ? dateTimeSecFmt.format(new Date(ts * 1000)) : DASH;
}

/** YYYYMMDD number -> "YYYY-MM-DD". */
export function ymd(date: number): string {
  if (date <= 0) return DASH;
  const text = String(date);
  return `${text.slice(0, 4)}-${text.slice(4, 6)}-${text.slice(6, 8)}`;
}

/** ISO minute-precision UTC string from the fixture -> "MM-DD HH:mm". */
export function utcMinute(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso);
  return match ? `${match[2]}-${match[3]} ${match[4]}:${match[5]}` : iso;
}

export function sol(lamports: number | null): string {
  if (lamports === null) return DASH;
  const fmt = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 9 });
  return withUnit(fmt.format(lamports / 1_000_000_000), "SOL");
}

export function computeUnits(cu: number | null): string {
  return cu === null ? DASH : withUnit(int(cu), "CU");
}

export function route(from: string, to: string): string {
  return `${from} → ${to}`;
}

export function euCoverage(basisPoints: number): string {
  if (basisPoints === 10000) return "역내 100%";
  if (basisPoints === 5000) return "역외 50%";
  return percent(basisPoints);
}
